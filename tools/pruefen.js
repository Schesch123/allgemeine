/* Prüfskript für die Fragen von Allgemeine.
   Aufruf:  node tools/pruefen.js          (Endkontrolle: alle 34 Level Pflicht)
            node tools/pruefen.js --teil   (prüft nur die schon vorhandenen Level)
   Beendet sich mit Code 1, wenn ein Fehler gefunden wurde. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const TEIL = process.argv.includes('--teil');
const LAENGEN = process.argv.includes('--laengen');
const auffaellig = [];
const LEVEL_ANZAHL = 34;
const PRO_LEVEL = 30;

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/themen.js'), 'utf8'), ctx);
const THEMEN = ctx.window.ALLG_THEMEN.map((t) => t.name);
const FILM = 'Filme & Serien';
const ANDERE = THEMEN.filter((t) => t !== FILM);

const fehler = [];
const warnungen = [];
const F = (t) => fehler.push(t);
const W = (t) => warnungen.push(t);

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

/* Sollverteilung: In Level L haben zwei der zehn Nicht-Film-Themen nur 2 Fragen,
   rotierend, damit über alle Level gleichmäßig verteilt wird. */
function soll(level) {
  const s = { [FILM]: 2 };
  const a = (2 * (level - 1)) % 10;
  const b = (2 * (level - 1) + 1) % 10;
  ANDERE.forEach((t, i) => { s[t] = (i === a || i === b) ? 2 : 3; });
  return s;
}

const norm = (s) => String(s).toLowerCase().replace(/[„“”"'‚‘’«»?!.,:;()\-–—]/g, ' ').replace(/\s+/g, ' ').trim();

const alle = [];
const ids = new Map();
const fragenText = new Map();
let vorhanden = 0;

for (let l = 1; l <= LEVEL_ANZAHL; l++) {
  const name = 'level' + String(l).padStart(2, '0') + '.js';
  const datei = path.join(ROOT, 'fragen', name);
  if (!fs.existsSync(datei)) {
    if (!TEIL) F(`Datei fragen/${name} fehlt`);
    continue;
  }
  vorhanden++;
  if (!indexHtml.includes(`fragen/${name}`)) F(`fragen/${name} ist nicht in index.html eingebunden`);
  if (!swJs.includes(`./fragen/${name}`)) F(`fragen/${name} fehlt in der Offline-Liste von sw.js`);

  const c = { window: {} };
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/themen.js'), 'utf8'), c);
  try {
    vm.runInContext(fs.readFileSync(datei, 'utf8'), c, { filename: name });
  } catch (e) {
    F(`${name}: Syntaxfehler – ${e.message}`);
    continue;
  }
  const liste = c.window.FRAGEN || [];
  if (liste.length !== PRO_LEVEL) F(`${name}: ${liste.length} statt ${PRO_LEVEL} Fragen`);

  const zaehler = {};
  liste.forEach((q, i) => {
    const wo = `${name} #${i + 1} (${q && q.id})`;
    for (const feld of ['id', 'level', 'thema', 'frage', 'antworten', 'richtig', 'erklaerung']) {
      if (q[feld] === undefined || q[feld] === null || q[feld] === '') F(`${wo}: Feld „${feld}“ fehlt`);
    }
    if (q.level !== l) F(`${wo}: level ist ${q.level}, Datei gehört zu Level ${l}`);
    if (typeof q.id !== 'string' || !/^L\d{2}-\d{2,3}$/.test(q.id)) F(`${wo}: ID-Format ungültig`);
    else if (!q.id.startsWith('L' + String(l).padStart(2, '0') + '-')) F(`${wo}: ID passt nicht zum Level`);
    if (ids.has(q.id)) F(`${wo}: ID doppelt (auch in ${ids.get(q.id)})`);
    ids.set(q.id, name);
    if (!THEMEN.includes(q.thema)) F(`${wo}: unbekanntes Thema „${q.thema}“`);
    zaehler[q.thema] = (zaehler[q.thema] || 0) + 1;

    if (!Array.isArray(q.antworten) || q.antworten.length !== 4) F(`${wo}: nicht genau 4 Antworten`);
    else {
      const n = q.antworten.map(norm);
      if (new Set(n).size !== 4) F(`${wo}: Antworten nicht verschieden`);
      if (q.antworten.some((a) => typeof a !== 'string' || !a.trim())) F(`${wo}: leere Antwort`);
      const treffer = q.antworten.filter((a) => a === q.richtig).length;
      if (treffer !== 1) F(`${wo}: richtige Antwort kommt ${treffer}-mal in den Antworten vor`);
      const lr = q.richtig.length;
      const andere = q.antworten.filter((a) => a !== q.richtig).map((a) => a.length);
      if (lr >= Math.max(...andere) * 1.2 && lr - Math.max(...andere) >= 6) {
        auffaellig.push(q.id);
        if (LAENGEN) console.log(`${q.id}\t${lr}/${Math.max(...andere)}\t${q.richtig}  ||  ${q.antworten.filter((x) => x !== q.richtig).join(' | ')}`);
      }
    }
    const nf = norm(q.frage);
    if (fragenText.has(nf)) F(`${wo}: Frage doppelt (auch ${fragenText.get(nf)})`);
    fragenText.set(nf, q.id);

    const e = String(q.erklaerung);
    if (/antwort\s+[abcd]\b|option\s+[abcd]\b|\b(erste|zweite|dritte|vierte|letzte)\s+antwort/i.test(e)) F(`${wo}: Erklärung verweist auf eine Antwortposition`);
    const saetze = e.split(/(?<=[.!?])(?<!\b\d{1,2}\.)(?<!Chr\.)\s+(?=[A-ZÄÖÜ„0-9])/).filter((s) => s.trim()).length;
    if (saetze < 2 || saetze > 4) W(`${wo}: Erklärung hat ${saetze} Sätze`);
    if (/todo|platzhalter|lorem|xxx/i.test(q.frage + e + q.antworten.join(' '))) F(`${wo}: Platzhalter-Text gefunden`);
    if (!/[?]$/.test(q.frage.trim()) && !/:$/.test(q.frage.trim())) W(`${wo}: Frage endet nicht mit „?“`);
    alle.push(q);
  });

  const s = soll(l);
  for (const t of THEMEN) {
    if ((zaehler[t] || 0) !== s[t]) F(`${name}: ${t} hat ${zaehler[t] || 0} Fragen, Soll ${s[t]}`);
  }
}

// gleiche richtige Antwort im gleichen Thema mehrfach → Hinweis auf mögliche inhaltliche Dopplung
const proAntwort = new Map();
for (const q of alle) {
  const k = q.thema + '|' + norm(q.richtig);
  if (!proAntwort.has(k)) proAntwort.set(k, []);
  proAntwort.get(k).push(q.id);
}
for (const [k, v] of proAntwort) {
  if (v.length > 1 && norm(k.split('|')[1]).length > 2 && !/^\d+$/.test(k.split('|')[1])) W(`gleiche Lösung „${k.split('|')[1]}“ im Thema ${k.split('|')[0]}: ${v.join(', ')} – auf Dopplung prüfen`);
}

// Länge der richtigen Antwort im Schnitt
let laengste = 0;
let kuerzeste = 0;
for (const q of alle) {
  const max = Math.max(...q.antworten.map((a) => a.length));
  if (q.richtig.length === max && q.antworten.filter((a) => a.length === max).length === 1) laengste++;
  const min = Math.min(...q.antworten.map((a) => a.length));
  if (q.richtig.length === min && q.antworten.filter((a) => a.length === min).length === 1) kuerzeste++;
}

const themenGesamt = {};
alle.forEach((q) => { themenGesamt[q.thema] = (themenGesamt[q.thema] || 0) + 1; });

console.log(`Level vorhanden: ${vorhanden}/${LEVEL_ANZAHL}`);
console.log(`Fragen: ${alle.length}${TEIL ? '' : '/' + LEVEL_ANZAHL * PRO_LEVEL}`);
console.log('Fragen pro Thema: ' + THEMEN.map((t) => `${t} ${themenGesamt[t] || 0}`).join(' · '));
if (alle.length) console.log(`Richtige Antwort ist allein die längste: ${laengste} von ${alle.length} (${Math.round(laengste / alle.length * 100)} %, ideal um 25 %)`);
if (alle.length) console.log(`Richtige Antwort auffällig länger (≥ 20 %): ${auffaellig.length} von ${alle.length} (${Math.round(auffaellig.length / alle.length * 100)} %)`);
if (alle.length && auffaellig.length / alle.length > 0.08) F(`Zu viele richtige Antworten fallen durch ihre Länge auf (${auffaellig.length}, erlaubt höchstens 8 %) – mit --laengen auflisten`);
if (alle.length) console.log(`Richtige Antwort ist allein die kürzeste: ${kuerzeste} von ${alle.length} (${Math.round(kuerzeste / alle.length * 100)} %, ideal um 25 %)`);
if (alle.length && kuerzeste / alle.length > 0.35) F(`Richtige Antwort ist zu oft allein die kürzeste (${Math.round(kuerzeste / alle.length * 100)} %, erlaubt höchstens 35 %)`);
if (alle.length && laengste / alle.length > 0.35) F(`Richtige Antwort ist zu oft allein die längste (${Math.round(laengste / alle.length * 100)} %, erlaubt höchstens 35 %)`);
if (!TEIL && alle.length !== LEVEL_ANZAHL * PRO_LEVEL) F(`Insgesamt ${alle.length} statt ${LEVEL_ANZAHL * PRO_LEVEL} Fragen`);

if (warnungen.length) {
  console.log(`\nHinweise (${warnungen.length}):`);
  warnungen.forEach((w) => console.log('  · ' + w));
}
if (fehler.length) {
  console.log(`\nFEHLER (${fehler.length}):`);
  fehler.forEach((f) => console.log('  ✗ ' + f));
  process.exit(1);
}
console.log('\nAlle Prüfungen bestanden.');
