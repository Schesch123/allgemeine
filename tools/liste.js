// Erzeugt fragen/VERWENDET.md: Liste aller bisher verwendeten Fragen (gegen Wiederholungen)
const vm = require('vm'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(R, 'js/themen.js'), 'utf8'), ctx);
const dateien = fs.readdirSync(path.join(R, 'fragen')).filter(d => /^level\d\d\.js$/.test(d)).sort();
for (const d of dateien) vm.runInContext(fs.readFileSync(path.join(R, 'fragen', d), 'utf8'), ctx);
let out = '# Verwendete Fragen\n\nAutomatisch erzeugt mit `node tools/liste.js`. ' + ctx.window.FRAGEN.length + ' Fragen.\n';
let lv = 0;
for (const f of ctx.window.FRAGEN) {
  if (f.level !== lv) { lv = f.level; out += '\n## Level ' + lv + '\n\n'; }
  out += '- ' + f.id + ' · ' + f.thema + ' · ' + f.frage + ' → ' + f.richtig + '\n';
}
fs.writeFileSync(path.join(R, 'fragen/VERWENDET.md'), out);
console.log('VERWENDET.md: ' + ctx.window.FRAGEN.length + ' Fragen');
