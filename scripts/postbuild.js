// Script post-build: calcula la versión de la app, la inyecta en el Service Worker
// y en index.html, y genera version.json para que la app detecte si hay una versión
// más nueva publicada y la descargue (ver src/app/actualizacion.service.ts).
//
// La versión depende del contenido: publicar de nuevo sin cambios no obliga a
// nadie a descargar otra vez.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const distDir = process.argv[2] || path.join(__dirname, '..', 'dist', 'proyecto-finanzas');

function listar(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listar(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

// Número que ve la persona al final del inicio
const numero = process.argv[3] || require('../package.json').version;

const hash = crypto.createHash('sha256').update(numero);
for (const archivo of listar(distDir).sort()) {
  if (path.basename(archivo) === 'version.json') continue;
  hash.update(path.relative(distDir, archivo)).update(fs.readFileSync(archivo));
}
const version = hash.digest('hex').slice(0, 16);

// 1. Service Worker (nombre de caché único por versión) e index.html (window.__APP_VERSION__)
for (const nombre of ['nuestrapp-sw.js', 'index.html']) {
  const archivo = path.join(distDir, nombre);
  fs.writeFileSync(archivo, fs.readFileSync(archivo, 'utf8').replace('__BUILD_DATE__', version).replace('__NUMERO__', numero));
}

// 2. version.json: versión y archivos con hash en el nombre, con su tamaño para mostrar el avance
const archivos = fs.readdirSync(distDir)
  .filter((f) => /\.[0-9a-f]{16}\.(js|css)$/.test(f))
  .map((f) => ({ url: '/' + f, bytes: fs.statSync(path.join(distDir, f)).size }));
fs.writeFileSync(path.join(distDir, 'version.json'), JSON.stringify({ version, numero, archivos }));

console.log(`Versión ${numero} (${version}), ${archivos.length} archivos`);
