/**
 * Script para extraer precios de perfumes desde parfums.cl
 * Uso: node scrape-precios.js
 */

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
const fs = require('fs');
const path = require('path');

const RUT = process.env.PARFUMS_RUT || '18.725.280-6';
const PASSWORD = process.env.PARFUMS_PASS || '11319720';
const BASE_URL = 'https://parfums.cl';

async function cargarTodo(page) {
  let intentos = 0;
  while (intentos < 30) {
    const botones = await page.$$('button.secondary-button');
    let encontrado = false;
    for (const btn of botones) {
      const texto = await page.evaluate(el => el.innerText, btn);
      if (texto.includes('Cargar')) {
        await btn.click();
        await new Promise(r => setTimeout(r, 2500));
        encontrado = true;
        break;
      }
    }
    if (!encontrado) break;
    intentos++;
  }
}

async function extraerProductos(page, categoria) {
  return page.evaluate((cat) => {
    const items = [];
    const precios = document.querySelectorAll('p.final-price');
    precios.forEach(precioEl => {
      const precio = precioEl.innerText.trim();
      const contenedor = precioEl.closest('.grid.content-start');
      if (!contenedor) return;
      const nombre = contenedor.querySelector('p.text-base')?.innerText?.trim();
      const link = contenedor.previousElementSibling?.querySelector('a')?.href || '';
      if (nombre && precio) items.push({ nombre, precio, link, categoria: cat });
    });
    return items;
  }, categoria);
}

async function scrapePrecios() {
  console.log('Iniciando navegador...');
  const launchArgs = process.env.CI
    ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    : [];
  const browser = await puppeteer.launch({ headless: true, args: launchArgs });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  try {
    console.log('Iniciando sesion...');
    await page.goto(`${BASE_URL}/customer/login`, { waitUntil: 'networkidle2' });

    // Screenshot y HTML para debug
    await page.screenshot({ path: 'debug-login.png', fullPage: true });
    console.log('Screenshot guardado en debug-login.png');
    fs.writeFileSync('debug-login.html', await page.content());
    console.log('HTML de login guardado en debug-login.html');

    // Esperar a que Vue renderice el formulario (intentar varios selectores)
    const selectorRut = await Promise.race([
      page.waitForSelector('input[name="rut"]', { timeout: 20000 }).then(() => 'input[name="rut"]'),
      page.waitForSelector('input[id="rut"]', { timeout: 20000 }).then(() => 'input[id="rut"]'),
      page.waitForSelector('input[placeholder*="RUT" i]', { timeout: 20000 }).then(() => 'input[placeholder*="RUT" i]'),
    ]).catch(() => null);

    if (!selectorRut) {
      // Último intento: primer input de texto del formulario
      await page.waitForSelector('form input[type="text"], form input:not([type="password"])', { timeout: 5000 });
      console.log('Usando selector genérico para RUT');
    }

    const rutSelector = selectorRut || 'form input[type="text"], form input:not([type="password"])';
    console.log('Selector RUT encontrado:', rutSelector);
    await page.type(rutSelector, RUT);
    await page.type('input[name="password"], input[id="password"], input[type="password"]', PASSWORD);
    await Promise.all([
      page.click('button[type="submit"]'),
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
    ]);

    if (page.url().includes('login')) throw new Error('Login fallido.');
    console.log('Login exitoso.');

    await page.goto(BASE_URL, { waitUntil: 'networkidle2' });
    const categorias = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('header a'));
      return [...new Set(
        links.map(a => a.href).filter(h =>
          h.includes('parfums.cl') && !h.includes('login') && !h.includes('checkout')
          && !h.includes('customer') && h !== 'https://parfums.cl/' && h !== 'https://parfums.cl'
        )
      )];
    });
    console.log(`Categorias encontradas: ${categorias.length}`, categorias);

    const todosLosProductos = [];
    const vistos = new Set();

    for (const url of categorias) {
      const nombreCat = url.split('/').pop();
      console.log(`\nCategoria: ${nombreCat}`);
      await page.goto(url, { waitUntil: 'networkidle2' });
      await new Promise(r => setTimeout(r, 1500));
      await cargarTodo(page);

      const productos = await extraerProductos(page, nombreCat);
      const nuevos = productos.filter(p => !vistos.has(p.nombre));
      nuevos.forEach(p => vistos.add(p.nombre));
      todosLosProductos.push(...nuevos);
      console.log(`  ${nuevos.length} productos`);
    }

    if (todosLosProductos.length === 0) {
      console.log('No se encontraron productos.');
      const html = await page.content();
      fs.writeFileSync('debug-page.html', html);
    } else {
      const json = JSON.stringify(todosLosProductos, null, 2);
      fs.writeFileSync('precios-parfums.json', json);
      const csv = ['Nombre,Precio,Categoria,Link',
        ...todosLosProductos.map(p => `"${p.nombre}","${p.precio}","${p.categoria}","${p.link}"`)
      ].join('\n');
      fs.writeFileSync('precios-parfums.csv', csv);

      // Copiar automáticamente a src/assets de la app Angular
      const assetsPath = path.join(__dirname, '..', 'src', 'assets', 'precios-parfums.json');
      try {
        fs.writeFileSync(assetsPath, json);
        console.log(`Copiado a assets: ${assetsPath}`);
      } catch (e) {
        console.warn('No se pudo copiar a assets:', e.message);
      }

      console.log(`\n${todosLosProductos.length} productos extraidos.`);
      console.log('Archivos: precios-parfums.json y precios-parfums.csv');
      todosLosProductos.slice(0, 10).forEach(p => console.log(`  [${p.categoria}] ${p.nombre}: ${p.precio}`));
    }

  } catch (err) {
    console.error('Error:', err.message);
    await page.screenshot({ path: 'debug-screenshot.png' });
  } finally {
    await browser.close();
  }
}

scrapePrecios();
