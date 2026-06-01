const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const outDir = path.join(__dirname, 'src', 'assets', 'icons');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

function makeSVG(size) {
  const r = Math.round(size * 0.22);
  const cx = size / 2, cy = size / 2;
  const hs = size * 0.36;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="${size}" y2="${size}" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs><rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="url(#g)"/><path fill="white" opacity="0.95" d="M ${cx} ${cy+hs*0.42} C ${cx-hs*0.58} ${cy-hs*0.08},${cx-hs*0.98} ${cy-hs*0.48},${cx-hs*0.5} ${cy-hs*0.68} C ${cx-hs*0.18} ${cy-hs*0.88},${cx} ${cy-hs*0.52},${cx} ${cy-hs*0.28} C ${cx} ${cy-hs*0.52},${cx+hs*0.18} ${cy-hs*0.88},${cx+hs*0.5} ${cy-hs*0.68} C ${cx+hs*0.98} ${cy-hs*0.48},${cx+hs*0.58} ${cy-hs*0.08},${cx} ${cy+hs*0.42} Z"/></svg>`);
}

async function main() {
  for (const size of sizes) {
    await sharp(makeSVG(size), { density: 300 }).resize(size, size).png().toFile(path.join(outDir, `icon-${size}x${size}.png`));
    console.log(`icon-${size}x${size}.png OK`);
  }
  console.log('Listo!');
}
main().catch(console.error);
