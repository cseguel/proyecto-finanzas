// Script post-build: inyecta un identificador único de versión en el Service Worker
// y en index.html, y genera version.json para que la app pueda detectar en runtime
// si hay una versión más nueva publicada en el servidor (ver checkVersionMismatch
// en app.component.ts). Esto es necesario porque en PWAs instaladas (sobre todo iOS)
// el Service Worker y los headers Cache-Control no siempre garantizan que se cargue
// la última versión.
const fs = require('fs');
const path = require('path');

const buildDate = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const distDir = path.join(__dirname, '..', 'dist', 'proyecto-finanzas');

// 1. Inyectar BUILD_DATE en el Service Worker (nombre de caché único por build)
const swFile = path.join(distDir, 'nuestrapp-sw.js');
let swContent = fs.readFileSync(swFile, 'utf8');
swContent = swContent.replace('__BUILD_DATE__', buildDate);
fs.writeFileSync(swFile, swContent);

// 2. Inyectar BUILD_DATE en index.html como window.__APP_VERSION__
const indexFile = path.join(distDir, 'index.html');
let indexContent = fs.readFileSync(indexFile, 'utf8');
indexContent = indexContent.replace('__BUILD_DATE__', buildDate);
fs.writeFileSync(indexFile, indexContent);

// 3. Generar version.json (se consulta periódicamente desde la app en runtime)
fs.writeFileSync(
  path.join(distDir, 'version.json'),
  JSON.stringify({ version: buildDate })
);

console.log('SW cache version: nuestrapp-' + buildDate);
