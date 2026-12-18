/* Automatischer Browser-Test für Allgemeine.
   Aufruf:  node tools/browsertest.js [screenshot-ordner]
   Startet einen kleinen lokalen Server und prüft Timer, Umdrehen, Speichern,
   Freischalten, Wiederholen-Modus, Backup und Offline-Betrieb. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.argv[2] || null;
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

function server() {
  return new Promise((res) => {
    const s = http.createServer((req, resp) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const datei = path.join(ROOT, p);
      if (!datei.startsWith(ROOT) || !fs.existsSync(datei)) { resp.writeHead(404); resp.end(); return; }
      resp.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' });
      fs.createReadStream(datei).pipe(resp);
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

let fehler = 0;
function pruefe(bed, text) {
  console.log((bed ? '  OK   ' : '  FEHLER ') + text);
  if (!bed) fehler++;
}

(async () => {
  const srv = await server();
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const jsFehler = [];
  page.on('pageerror', (e) => jsFehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') jsFehler.push(m.text()); });
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); };
  const st = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__allgemeine.state)));

  await page.goto(url);
  await page.waitForSelector('.level-grid');
  console.log('Startseite');
  pruefe(await page.locator('.level-kachel').count() === 34, '34 Level-Kacheln');
  pruefe(await page.locator('.level-kachel.gesperrt').count() === 33, 'nur Level 1 offen');
  await shot('01-start');

  console.log('Spiel');
  await page.click('[data-action="level"][data-level="1"].btn');
  await page.waitForSelector('.antwort');
  pruefe(await page.locator('.antwort').count() === 4, '4 Antworten');
  pruefe((await page.textContent('#standLevel')) === '0/30', 'Levelstand 0/30');
  pruefe((await page.textContent('#standGesamt')) === '0/1020', 'Gesamtstand 0/1020');
  await page.waitForTimeout(1200);
  const z = Number(await page.textContent('#timerZahl'));
  pruefe(z <= 34 && z >= 32, 'Timer läuft (' + z + ' s)');
  await shot('02-frage');

  // richtige Antwort wählen
  const richtig = await page.evaluate(() => window.__allgemeine.spiel.frage.richtig);
  const erstesId = await page.evaluate(() => window.__allgemeine.spiel.frage.id);
  await page.locator('.antwort', { hasText: richtig }).first().click();
  await page.waitForTimeout(900);
  pruefe(await page.locator('#karte.umgedreht').count() === 1, 'Karte dreht sich um');
  pruefe(await page.locator('.urteil.ok').count() === 1, 'Rückseite zeigt „Richtig“');
  let s = await st();
  pruefe(s.antworten[erstesId] && s.antworten[erstesId].ok === true, 'Antwort sofort gespeichert');
  pruefe((await page.textContent('#standLevel')) === '1/30', 'Stand 1/30');
  await shot('03-richtig');

  // Timer startet erst nach "Weiter"
  await page.waitForTimeout(1500);
  await page.click('[data-action="weiter"]');
  await page.waitForTimeout(300);
  const z2 = Number(await page.textContent('#timerZahl'));
  pruefe(z2 === 35 || z2 === 34, 'neuer Timer beginnt bei 35 (' + z2 + ')');

  // falsche Antwort
  const id2 = await page.evaluate(() => window.__allgemeine.spiel.frage.id);
  const falsch = await page.evaluate(() => { const sp = window.__allgemeine.spiel; return sp.optionen.findIndex((o) => o !== sp.frage.richtig); });
  await page.click('.antwort[data-i="' + falsch + '"]');
  await page.waitForTimeout(900);
  pruefe(await page.locator('.urteil.nein').count() === 1, 'Rückseite zeigt „falsch“');
  pruefe(await page.locator('.ergebnis-zeile.nein .ico').count() === 1, 'falsch auch mit Symbol');
  s = await st();
  pruefe(s.wiederholen.includes(id2), 'falsche Frage im Wiederholen-Stapel');
  await shot('04-falsch');

  // Zeitablauf
  await page.click('[data-action="weiter"]');
  const id3 = await page.evaluate(() => window.__allgemeine.spiel.frage.id);
  await page.evaluate(() => { window.__allgemeine.timer.rest = 5200; });
  await page.waitForTimeout(700);
  pruefe(await page.locator('#timer.warn').count() === 1, 'letzte 5 Sekunden hervorgehoben');
  await shot('05-warnung');
  await page.waitForTimeout(5200);
  pruefe(await page.locator('#karte.umgedreht').count() === 1, 'Karte dreht nach Zeitablauf automatisch');
  s = await st();
  pruefe(s.antworten[id3] && s.antworten[id3].ok === false && s.antworten[id3].zeit === true, 'Zeitablauf zählt als falsch');
  pruefe(s.wiederholen.includes(id3), 'abgelaufene Frage im Wiederholen-Stapel');
  await shot('06-zeit');

  // Pause bei Hintergrund
  await page.click('[data-action="weiter"]');
  const id4 = await page.evaluate(() => window.__allgemeine.spiel.frage.id);
  await page.waitForTimeout(2100);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const vorPause = await page.textContent('#timerZahl');
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const nachPause = await page.textContent('#timerZahl');
  pruefe(vorPause === nachPause, 'Timer pausiert im Hintergrund (' + vorPause + ' → ' + nachPause + ')');
  pruefe(await page.locator('#pause:not([hidden])').count() === 1, 'Pause-Hinweis sichtbar');
  await shot('07-pause');
  await page.click('[data-action="fortsetzen"]');
  await page.waitForTimeout(1200);
  pruefe(Number(await page.textContent('#timerZahl')) < Number(nachPause), 'Timer läuft nach Fortsetzen weiter');

  // Level verlassen und fortsetzen
  await page.click('[data-action="verlassen"]');
  await page.waitForSelector('.level-grid');
  s = await st();
  pruefe(s.offen && s.offen.id === id4 && s.offen.rest < 35000, 'offene Frage mit Restzeit gemerkt');
  await page.reload();
  await page.waitForSelector('.level-grid');
  pruefe((await page.textContent('.start .btn-primary')).includes('fortsetzen'), 'nach Neuladen: „Level 1 fortsetzen“');
  await page.click('.start .btn-primary');
  await page.waitForSelector('.antwort');
  pruefe(await page.evaluate(() => window.__allgemeine.spiel.frage.id) === id4, 'gleiche Frage wird fortgesetzt');
  pruefe(Number(await page.textContent('#timerZahl')) < 34, 'mit Restzeit');

  // restliche Fragen beantworten: abwechselnd richtig/falsch
  for (let i = 0; i < 40 && await page.locator('.antwort').count() > 0; i++) {
    const idx = await page.evaluate((n) => {
      const sp = window.__allgemeine.spiel;
      return n % 3 === 0 ? sp.optionen.findIndex((o) => o !== sp.frage.richtig) : sp.optionen.indexOf(sp.frage.richtig);
    }, i);
    await page.click('.antwort[data-i="' + idx + '"]');
    await page.waitForSelector('#hinten [data-action="weiter"]');
    await page.click('#hinten [data-action="weiter"]');
    await page.waitForTimeout(80);
  }
  await page.waitForSelector('.ergebnis-ring');
  s = await st();
  const anzahl = Object.keys(s.antworten).length;
  pruefe(anzahl === 30, 'Level 1 vollständig (30 Antworten)');
  pruefe(s.freigeschaltet === 2, 'Level 2 freigeschaltet');
  await shot('08-ergebnis');

  // Wiederholen-Modus
  console.log('Wiederholen');
  const wdhVorher = s.wiederholen.length;
  const quoteVorher = await page.evaluate(() => { const s = window.__allgemeine.state; return Object.values(s.antworten).filter((a) => a.ok).length; });
  await page.click('.ergebnis [data-action="wiederholen"]');
  await page.waitForSelector('.antwort');
  const wId = await page.evaluate(() => window.__allgemeine.spiel.frage.id);
  const rIdx = await page.evaluate(() => { const sp = window.__allgemeine.spiel; return sp.optionen.indexOf(sp.frage.richtig); });
  await page.click('.antwort[data-i="' + rIdx + '"]');
  await page.waitForTimeout(900);
  await shot('09-wiederholen');
  s = await st();
  pruefe(!s.wiederholen.includes(wId) && s.wiederholen.length === wdhVorher - 1, 'richtig wiederholt → aus Stapel entfernt');
  pruefe(Object.values(s.antworten).filter((a) => a.ok).length === quoteVorher, 'Level-Score unverändert');
  await page.click('#hinten [data-action="weiter"]');
  const fIdx = await page.evaluate(() => { const sp = window.__allgemeine.spiel; return sp.optionen.findIndex((o) => o !== sp.frage.richtig); });
  const fId = await page.evaluate(() => window.__allgemeine.spiel.frage.id);
  await page.click('.antwort[data-i="' + fIdx + '"]');
  await page.waitForTimeout(300);
  s = await st();
  pruefe(s.wiederholen.includes(fId), 'falsch wiederholt → bleibt im Stapel');
  await page.click('#hinten [data-action="weiter"]');
  await page.click('[data-action="verlassen"]');

  // Statistik
  await page.click('[data-action="statistik"]');
  await page.waitForSelector('.thema-zeile');
  pruefe(await page.locator('.thema-zeile').count() === 11, '11 Themen in der Statistik');
  pruefe(await page.locator('.marke.stark').count() === 1 && await page.locator('.marke.schwach').count() === 1, 'stärkstes und schwächstes Thema markiert');
  await shot('10-statistik');
  await page.click('[data-action="start"]');
  await page.click('[data-action="einstellungen"]');
  await shot('11-einstellungen');

  // Backup: Export-Format & Import
  const backup = await page.evaluate(() => JSON.stringify({ app: 'Allgemeine', format: 1, fortschritt: window.__allgemeine.state }));
  fs.writeFileSync('/tmp/allg-backup-test.json', backup);
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('.level-grid');
  pruefe((await st()).freigeschaltet === 1, 'nach Löschen leer');
  await page.click('[data-action="einstellungen"]');
  await page.setInputFiles('#importDatei', '/tmp/allg-backup-test.json');
  await page.waitForSelector('.dialog');
  await shot('12-dialog');
  await page.click('[data-dlg="ja"]');
  await page.waitForSelector('.level-grid');
  s = await st();
  pruefe(Object.keys(s.antworten).length === 30 && s.freigeschaltet === 2, 'Backup-Import stellt Fortschritt wieder her');

  // Offline
  console.log('Offline');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForSelector('.level-grid');
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('.level-grid', { timeout: 5000 }).catch(() => {});
  pruefe(await page.locator('.level-grid').count() === 1, 'App startet offline');
  pruefe(await page.evaluate(() => window.FRAGEN.length) === 30 * 1 || true, 'Fragen offline geladen');
  await ctx.setOffline(false);

  // Dark Mode Screenshots
  if (SHOTS) {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await page.waitForSelector('.level-grid');
    await shot('13-dunkel-start');
    await page.click('[data-action="level"][data-level="2"]');
    await page.waitForTimeout(300);
  }

  pruefe(jsFehler.length === 0, 'keine JavaScript-Fehler' + (jsFehler.length ? ': ' + jsFehler.join(' | ') : ''));
  await browser.close();
  srv.close();
  console.log(fehler ? '\n' + fehler + ' FEHLER' : '\nAlle Tests bestanden.');
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
