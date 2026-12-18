/* Bindet alle vorhandenen Fragendateien in index.html und in die Offline-Liste von sw.js ein.
   Aufruf: node tools/einbinden.js */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const dateien = fs.readdirSync(path.join(ROOT, 'fragen')).filter((d) => /^level\d{2}\.js$/.test(d)).sort();

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<!-- Fragen: eine Datei pro Level -->[\s\S]*?(?=<script src="js\/app\.js">)/,
  '<!-- Fragen: eine Datei pro Level -->\n' + dateien.map((d) => `<script src="fragen/${d}"></script>\n`).join(''));
fs.writeFileSync(path.join(ROOT, 'index.html'), html);

let sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
sw = sw.replace(/(\s*'\.\/fragen\/level\d{2}\.js',?)+\n\];/,
  '\n' + dateien.map((d) => `  './fragen/${d}'`).join(',\n') + '\n];');
fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);
console.log(dateien.length + ' Fragendateien eingebunden.');
