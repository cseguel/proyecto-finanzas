// Script para generar íconos PWA desde foto
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const outDir = path.join(__dirname, 'src', 'assets', 'icons');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const sourcePhoto = path.join(__dirname, 'src', 'assets', 'cyk.jpeg');

// Genera un SVG de máscara circular para el tamaño dado
function circleMask(size) {
  const r = size / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="white"/></svg>`
  );
}

// Genera fondo oscuro con borde sutil
function bgSvg(size) {
  const r = size / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <circle cx="${r}" cy="${r}" r="${r}" fill="#07091a"/>
      <circle cx="${r}" cy="${r}" r="${r - 2}" fill="none" stroke="#7c3aed" stroke-width="${Math.max(2, size * 0.01)}"/>
    </svg>`
  );
}

async function main() {
  // Obtener dimensiones originales
  const meta = await sharp(sourcePhoto).metadata();
  const origW = meta.width;
  const origH = meta.height;

  // Recortar zona de rostros: tomar franja central del ancho completo
  // y recortar un cuadrado centrado verticalmente en los rostros
  const cropW = origW;
  const cropH = origW; // cuadrado del ancho completo
  const cropLeft = 0;
  // Los rostros están aprox entre 10% y 70% del alto — centrar en ese rango
  const faceCenter = Math.round(origH * 0.38);
  const cropTop = Math.max(0, faceCenter - Math.round(cropH / 2));

  for (const size of sizes) {
    // 1. Recortar y redimensionar la foto
    const foto = await sharp(sourcePhoto)
      .extract({ left: cropLeft, top: cropTop, width: cropW, height: cropH })
      .resize(size, size, { fit: 'cover', position: 'centre' })
      .toBuffer();

    // 2. Aplicar máscara circular
    const fotoCircular = await sharp(foto)
      .composite([{ input: circleMask(size), blend: 'dest-in' }])
      .png()
      .toBuffer();

    // 3. Componer sobre fondo oscuro
    await sharp(bgSvg(size))
      .composite([{ input: fotoCircular, blend: 'over' }])
      .png()
      .toFile(path.join(outDir, `icon-${size}x${size}.png`));

    console.log(`✓ icon-${size}x${size}.png`);
  }
  console.log('\n¡Íconos generados desde foto!');
}
main().catch(console.error);
