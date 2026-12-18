/* ========== Allgemeine – App-Logik ========== */
(function () {
  'use strict';

  var APP_VERSION = '1.1.0';
  var SPEICHER_SCHLUESSEL = 'allgemeine.fortschritt';
  var LEVEL_ANZAHL = 34;
  var PRO_LEVEL = 30;
  var GESAMT = LEVEL_ANZAHL * PRO_LEVEL;
  var ZEIT_MS = 35000;
  var WARN_MS = 5000;

  var THEMEN = window.ALLG_THEMEN;
  var ICONS = window.ALLG_ICONS;
  var THEMA_ICON = {};
  var THEMA_FARBE = {};
  THEMEN.forEach(function (t) { THEMA_ICON[t.name] = t.icon; THEMA_FARBE[t.name] = t.farbe; });
  var FARBREIHE = ['coral', 'senf', 'sage', 'petrol', 'rose'];

  /* ---------- Fragen indizieren ---------- */
  var FRAGEN = Array.isArray(window.FRAGEN) ? window.FRAGEN : [];
  var nachId = new Map();
  var nachLevel = new Map();
  FRAGEN.forEach(function (f) {
    if (!f || !f.id || nachId.has(f.id)) return;
    nachId.set(f.id, f);
    if (!nachLevel.has(f.level)) nachLevel.set(f.level, []);
    nachLevel.get(f.level).push(f);
  });

  /* ---------- Hilfsfunktionen ---------- */
  var $app = document.getElementById('app');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(name, cls) {
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }
  function hash(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function zufallAusSeed(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mischen(arr, zufall) {
    zufall = zufall || Math.random;
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(zufall() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function quote(richtig, beantwortet) {
    return beantwortet ? Math.round((richtig / beantwortet) * 100) : null;
  }
  function fmtQuote(q) { return q === null ? '–' : q + ' %'; }
  function reduzierteBewegung() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ---------- Level-Reihenfolge (fest pro Level, Themen gemischt) ---------- */
  var reihenfolgeCache = new Map();
  function levelReihenfolge(level) {
    if (reihenfolgeCache.has(level)) return reihenfolgeCache.get(level);
    var qs = (nachLevel.get(level) || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    mischen(qs, zufallAusSeed(hash('allgemeine-level-' + level)));
    // gleiches Thema möglichst nicht direkt hintereinander
    for (var i = 1; i < qs.length; i++) {
      if (qs[i].thema === qs[i - 1].thema) {
        for (var j = i + 1; j < qs.length; j++) {
          if (qs[j].thema !== qs[i - 1].thema) {
            var t = qs[i]; qs[i] = qs[j]; qs[j] = t;
            break;
          }
        }
      }
    }
    reihenfolgeCache.set(level, qs);
    return qs;
  }

  /* ---------- Speicher ---------- */
  var speicherOk = true;
  function standardZustand() {
    return {
      version: 1,
      antworten: {},
      wiederholen: [],
      freigeschaltet: 1,
      offen: null,
      einstellungen: { ton: true }
    };
  }
  function bereinigen(s) {
    var d = standardZustand();
    if (!s || typeof s !== 'object') return d;
    var antworten = {};
    if (s.antworten && typeof s.antworten === 'object') {
      Object.keys(s.antworten).forEach(function (id) {
        var a = s.antworten[id];
        if (a && typeof a === 'object' && typeof a.ok === 'boolean') {
          antworten[id] = {
            ok: a.ok,
            zeit: !!a.zeit,
            wahl: typeof a.wahl === 'string' ? a.wahl : null,
            t: typeof a.t === 'number' ? a.t : 0
          };
        }
      });
    }
    var wdh = Array.isArray(s.wiederholen) ? s.wiederholen.filter(function (x, i, arr) {
      return typeof x === 'string' && arr.indexOf(x) === i;
    }) : [];
    var frei = parseInt(s.freigeschaltet, 10);
    if (!(frei >= 1)) frei = 1;
    if (frei > LEVEL_ANZAHL) frei = LEVEL_ANZAHL;
    var offen = null;
    if (s.offen && typeof s.offen === 'object' && typeof s.offen.id === 'string') {
      offen = { level: s.offen.level, id: s.offen.id, rest: Math.max(1000, Math.min(ZEIT_MS, Number(s.offen.rest) || ZEIT_MS)) };
    }
    var einstellungen = Object.assign({}, d.einstellungen, (s.einstellungen && typeof s.einstellungen === 'object') ? s.einstellungen : {});
    return { version: 1, antworten: antworten, wiederholen: wdh, freigeschaltet: frei, offen: offen, einstellungen: einstellungen };
  }
  function laden() {
    try {
      var roh = window.localStorage.getItem(SPEICHER_SCHLUESSEL);
      if (roh) return bereinigen(JSON.parse(roh));
    } catch (e) { speicherOk = false; }
    return standardZustand();
  }
  function speichern() {
    try {
      window.localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(state));
      speicherOk = true;
    } catch (e) {
      if (speicherOk) hinweis('Speichern nicht möglich. Bitte ein Backup exportieren.');
      speicherOk = false;
    }
  }

  var state = laden();
  freischaltungPruefen();

  if (navigator.storage && navigator.storage.persist) {
    try { navigator.storage.persist().catch(function () {}); } catch (e) { /* egal */ }
  }

  /* ---------- Auswertung ---------- */
  function levelStand(level) {
    var qs = nachLevel.get(level) || [];
    var b = 0, r = 0;
    qs.forEach(function (q) {
      var a = state.antworten[q.id];
      if (a) { b++; if (a.ok) r++; }
    });
    return { anzahl: qs.length, beantwortet: b, richtig: r };
  }
  function gesamtStand() {
    var b = 0, r = 0;
    Object.keys(state.antworten).forEach(function (id) {
      if (nachId.has(id)) { b++; if (state.antworten[id].ok) r++; }
    });
    return { beantwortet: b, richtig: r };
  }
  function levelFertig(level) {
    var s = levelStand(level);
    return s.anzahl > 0 && s.beantwortet >= s.anzahl;
  }
  function levelVorhanden(level) { return (nachLevel.get(level) || []).length > 0; }
  function levelFrei(level) { return level <= state.freigeschaltet; }
  function freischaltungPruefen() {
    for (var l = 1; l < LEVEL_ANZAHL; l++) {
      if (levelFertig(l) && state.freigeschaltet < l + 1) state.freigeschaltet = l + 1;
    }
  }
  function wiederholenListe() {
    return state.wiederholen.filter(function (id) { return nachId.has(id); });
  }
  function aktuellesLevel() {
    // erstes freigeschaltetes, vorhandenes Level, das noch nicht fertig ist
    for (var l = 1; l <= LEVEL_ANZAHL; l++) {
      if (!levelFrei(l)) break;
      if (levelVorhanden(l) && !levelFertig(l)) return l;
    }
    return null;
  }
  function naechsteFrage(level) {
    var liste = levelReihenfolge(level);
    for (var i = 0; i < liste.length; i++) {
      if (!state.antworten[liste[i].id]) return liste[i];
    }
    return null;
  }

  /* ---------- Töne (Web Audio, sehr leise) ---------- */
  var audio = null;
  function audioStart() {
    try {
      if (!audio) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio = new AC();
      }
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  document.addEventListener('pointerdown', audioStart, { passive: true });
  document.addEventListener('touchend', audioStart, { passive: true });

  function note(freq, start, dauer, laut, typ) {
    var o = audio.createOscillator();
    var g = audio.createGain();
    o.type = typ || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(laut, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
    o.connect(g);
    g.connect(audio.destination);
    o.start(start);
    o.stop(start + dauer + 0.05);
  }
  function ton(art) {
    if (!state.einstellungen.ton || !audio) return;
    try {
      if (audio.state === 'suspended') audio.resume();
      var t = audio.currentTime + 0.02;
      if (art === 'richtig') {
        note(659.25, t, 0.28, 0.07);
        note(987.77, t + 0.11, 0.42, 0.055);
      } else if (art === 'falsch') {
        note(311.13, t, 0.3, 0.06, 'triangle');
        note(233.08, t + 0.15, 0.42, 0.05, 'triangle');
      } else {
        note(440, t, 0.16, 0.045, 'triangle');
        note(440, t + 0.22, 0.16, 0.045, 'triangle');
        note(293.66, t + 0.44, 0.45, 0.05, 'triangle');
      }
    } catch (e) { /* Ton ist optional */ }
  }

  /* ---------- Timer ---------- */
  var timer = { rest: ZEIT_MS, laeuft: false, zuletzt: 0, raf: 0, letzteSek: -1, letztesSpeichern: 0 };
  var UMFANG = 2 * Math.PI * 23;

  function timerZeichnen() {
    var ring = document.getElementById('timerRing');
    var zahl = document.getElementById('timerZahl');
    var box = document.getElementById('timer');
    if (!ring || !zahl || !box) return;
    var anteil = Math.max(0, timer.rest) / ZEIT_MS;
    ring.style.strokeDashoffset = String(UMFANG * (1 - anteil));
    var sek = Math.ceil(Math.max(0, timer.rest) / 1000);
    if (sek !== timer.letzteSek) {
      zahl.textContent = String(sek);
      box.setAttribute('aria-label', 'Noch ' + sek + ' Sekunden');
      timer.letzteSek = sek;
    }
    box.classList.toggle('warn', timer.rest <= WARN_MS);
  }
  function timerSchritt(jetzt) {
    if (!timer.laeuft) return;
    var delta = jetzt - timer.zuletzt;
    timer.zuletzt = jetzt;
    // sehr große Sprünge (App war eingefroren) nicht abziehen
    if (delta > 0 && delta < 1000) timer.rest -= delta;
    timerZeichnen();
    if (spiel && spiel.modus === 'level' && jetzt - timer.letztesSpeichern > 4000) {
      timer.letztesSpeichern = jetzt;
      offenMerken();
    }
    if (timer.rest <= 0) {
      timer.rest = 0;
      timer.laeuft = false;
      timerZeichnen();
      antworten(null);
      return;
    }
    timer.raf = requestAnimationFrame(timerSchritt);
  }
  function timerStart() {
    if (timer.laeuft) return;
    timer.laeuft = true;
    timer.zuletzt = performance.now();
    timer.letztesSpeichern = timer.zuletzt;
    timer.raf = requestAnimationFrame(timerSchritt);
  }
  function timerStopp() {
    if (timer.laeuft) {
      var jetzt = performance.now();
      var delta = jetzt - timer.zuletzt;
      if (delta > 0 && delta < 1000) timer.rest -= delta;
    }
    timer.laeuft = false;
    cancelAnimationFrame(timer.raf);
  }

  /* ---------- Spielzustand ---------- */
  var spiel = null;
  /* spiel = { modus: 'level'|'wdh', level, frage, optionen, beantwortet, pausiert,
               schlange (wdh), wdhRichtig, wdhGespielt, wdhGesamt } */

  function offenMerken() {
    if (!spiel || spiel.modus !== 'level' || spiel.beantwortet || !spiel.frage) return;
    state.offen = { level: spiel.level, id: spiel.frage.id, rest: Math.max(1000, Math.round(timer.rest)) };
    speichern();
  }

  function levelStarten(level) {
    if (!levelVorhanden(level)) { hinweis('Level ' + level + ' wird gerade noch erstellt.'); return; }
    if (!levelFrei(level)) { hinweis('Beantworte zuerst alle Fragen von Level ' + (level - 1) + '.'); return; }
    var q = naechsteFrage(level);
    if (!q) { zeigeErgebnis(level); return; }
    spiel = { modus: 'level', level: level };
    var rest = (state.offen && state.offen.id === q.id) ? state.offen.rest : ZEIT_MS;
    frageZeigen(q, rest);
  }

  function wiederholenStarten() {
    var liste = wiederholenListe();
    if (!liste.length) { hinweis('Im Moment gibt es nichts zu wiederholen.'); return; }
    spiel = {
      modus: 'wdh',
      schlange: mischen(liste.slice()),
      wdhRichtig: 0,
      wdhGespielt: 0,
      wdhGesamt: liste.length
    };
    frageZeigen(nachId.get(spiel.schlange.shift()), ZEIT_MS);
  }

  function frageZeigen(q, rest) {
    timerStopp();
    spiel.frage = q;
    spiel.optionen = mischen(q.antworten.slice());
    spiel.beantwortet = false;
    spiel.pausiert = false;
    timer.rest = rest;
    timer.letzteSek = -1;
    if (spiel.modus === 'level') {
      state.offen = { level: spiel.level, id: q.id, rest: Math.round(rest) };
      speichern();
    }
    renderSpiel();
    timerZeichnen();
    if (document.hidden) {
      pausieren();
    } else {
      timerStart();
    }
  }

  function antworten(wahlIndex) {
    if (!spiel || spiel.beantwortet) return;
    spiel.beantwortet = true;
    timerStopp();
    var q = spiel.frage;
    var wahl = (wahlIndex === null || wahlIndex === undefined) ? null : spiel.optionen[wahlIndex];
    var ok = wahl !== null && wahl === q.richtig;
    var zeitUm = wahl === null;

    if (spiel.modus === 'level') {
      if (!state.antworten[q.id]) {
        state.antworten[q.id] = { ok: ok, zeit: zeitUm, wahl: wahl, t: Date.now() };
      }
      if (!ok && state.wiederholen.indexOf(q.id) === -1) state.wiederholen.push(q.id);
      state.offen = null;
      freischaltungPruefen();
    } else {
      spiel.wdhGespielt++;
      if (ok) {
        spiel.wdhRichtig++;
        state.wiederholen = state.wiederholen.filter(function (id) { return id !== q.id; });
      }
    }
    speichern();
    ton(ok ? 'richtig' : (zeitUm ? 'zeit' : 'falsch'));

    if (wahlIndex !== null && wahlIndex !== undefined) {
      var btn = $app.querySelector('.antwort[data-i="' + wahlIndex + '"]');
      if (btn) btn.classList.add('gewaehlt');
    }
    rueckseiteFuellen(q, wahl, ok, zeitUm);
    standAktualisieren();
    umdrehen();
  }

  function weiter() {
    if (!spiel) { renderStart(); return; }
    if (spiel.modus === 'level') {
      var q = naechsteFrage(spiel.level);
      if (q) frageZeigen(q, ZEIT_MS);
      else zeigeErgebnis(spiel.level);
    } else {
      if (spiel.schlange.length) frageZeigen(nachId.get(spiel.schlange.shift()), ZEIT_MS);
      else zeigeWdhEnde();
    }
  }

  function verlassen() {
    if (spiel && !spiel.beantwortet) {
      timerStopp();
      offenMerken();
    }
    timerStopp();
    spiel = null;
    renderStart();
  }

  function pausieren() {
    if (!spiel || spiel.beantwortet || spiel.pausiert) return;
    timerStopp();
    spiel.pausiert = true;
    offenMerken();
    var p = document.getElementById('pause');
    if (p) p.hidden = false;
    var ant = $app.querySelector('.antworten');
    if (ant) ant.setAttribute('inert', '');
  }
  function fortsetzen() {
    if (!spiel || !spiel.pausiert) return;
    spiel.pausiert = false;
    var p = document.getElementById('pause');
    if (p) p.hidden = true;
    var ant = $app.querySelector('.antworten');
    if (ant) ant.removeAttribute('inert');
    timerStart();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pausieren();
  });
  window.addEventListener('pagehide', function () { pausieren(); });
  window.addEventListener('blur', function () {
    // iOS: z. B. Kontrollzentrum heruntergezogen
    if (spiel && !spiel.beantwortet && document.hidden) pausieren();
  });

  /* ---------- Darstellung: Spiel ---------- */
  function standHtml() {
    var g = gesamtStand();
    if (spiel.modus === 'level') {
      var s = levelStand(spiel.level);
      return '' +
        '<div class="stand">' +
          '<div class="stand-item"><span class="label">Level ' + spiel.level + '</span>' +
            '<div class="stand-zeile"><span class="stand-wert" id="standLevel">' + s.beantwortet + '/' + s.anzahl + '</span>' +
            '<span class="stand-quote" id="quoteLevel" aria-label="Richtig-Quote im Level">' + fmtQuote(quote(s.richtig, s.beantwortet)) + '</span></div></div>' +
          '<div class="stand-item"><span class="label">Gesamt</span>' +
            '<div class="stand-zeile"><span class="stand-wert" id="standGesamt">' + g.beantwortet + '/' + GESAMT + '</span>' +
            '<span class="stand-quote" id="quoteGesamt" aria-label="Richtig-Quote gesamt">' + fmtQuote(quote(g.richtig, g.beantwortet)) + '</span></div></div>' +
        '</div>' +
        '<div class="balken level-fortschritt" aria-hidden="true"><i id="levelBalken" style="width:' + (s.anzahl ? (s.beantwortet / s.anzahl * 100) : 0) + '%"></i></div>';
    }
    var offen = wiederholenListe().length;
    return '' +
      '<div class="stand">' +
        '<div class="stand-item"><span class="label">Wiederholen</span>' +
          '<div class="stand-zeile"><span class="stand-wert" id="standLevel">' + spiel.wdhGespielt + '/' + spiel.wdhGesamt + '</span>' +
          '<span class="stand-quote" id="quoteLevel">' + spiel.wdhRichtig + ' richtig</span></div></div>' +
        '<div class="stand-item"><span class="label">Noch offen</span>' +
          '<div class="stand-zeile"><span class="stand-wert" id="standGesamt">' + offen + '</span>' +
          '<span class="stand-quote" id="quoteGesamt">' + (offen === 1 ? 'Frage' : 'Fragen') + '</span></div></div>' +
      '</div>' +
      '<div class="balken level-fortschritt coral" aria-hidden="true"><i id="levelBalken" style="width:' + (spiel.wdhGesamt ? spiel.wdhGespielt / spiel.wdhGesamt * 100 : 0) + '%"></i></div>';
  }

  function standAktualisieren() {
    var alt = $app.querySelector('.stand');
    var altBalken = $app.querySelector('.level-fortschritt');
    if (!alt || !altBalken) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = standHtml();
    alt.replaceWith(tmp.querySelector('.stand'));
    var neuBalken = tmp.querySelector('.level-fortschritt');
    // Breite animiert übernehmen
    altBalken.firstElementChild.style.width = neuBalken.firstElementChild.style.width;
  }

  function renderSpiel() {
    var q = spiel.frage;
    var titel = spiel.modus === 'level' ? 'Level ' + spiel.level : 'Wiederholen';
    var nr;
    if (spiel.modus === 'level') {
      nr = 'Frage ' + (levelStand(spiel.level).beantwortet + 1) + ' von ' + levelStand(spiel.level).anzahl;
    } else {
      nr = 'Wiederholung ' + (spiel.wdhGespielt + 1) + ' von ' + spiel.wdhGesamt;
    }
    var antwortenHtml = spiel.optionen.map(function (a, i) {
      return '<button class="antwort" data-action="antwort" data-i="' + i + '">' + esc(a) + '</button>';
    }).join('');

    $app.innerHTML = '' +
      '<div class="screen spiel">' +
        '<header class="kopf">' +
          '<button class="icon-btn" data-action="verlassen" aria-label="' + (spiel.modus === 'level' ? 'Level verlassen, später fortsetzen' : 'Wiederholen beenden') + '">' + icon('zurueck') + '</button>' +
          '<div class="titel-mitte">' + titel + '</div>' +
          '<span class="platzhalter"></span>' +
        '</header>' +
        standHtml() +
        '<div class="karte-wrap">' +
          '<div class="karte" id="karte">' +
            '<section class="seite vorne" id="vorne" aria-label="Frage">' +
              '<div class="karte-kopf">' +
                '<span class="thema-chip f-' + THEMA_FARBE[q.thema] + '">' + icon(THEMA_ICON[q.thema]) + esc(q.thema) + '</span>' +
                '<div class="timer" id="timer" role="timer" aria-live="off">' +
                  '<svg viewBox="0 0 54 54" aria-hidden="true"><circle class="timer-bg" cx="27" cy="27" r="23"/>' +
                  '<circle class="timer-ring" id="timerRing" cx="27" cy="27" r="23" stroke-dasharray="' + UMFANG.toFixed(2) + '" stroke-dashoffset="0"/></svg>' +
                  '<span id="timerZahl">35</span>' +
                '</div>' +
              '</div>' +
              '<p class="frage-nr">' + nr + '</p>' +
              '<h2 class="frage" lang="de">' + esc(q.frage) + '</h2>' +
              '<div class="antworten">' + antwortenHtml + '</div>' +
              '<div class="pause" id="pause" hidden>' +
                '<div class="rund">' + icon('pause') + '</div>' +
                '<h2 class="frage" style="margin:0">Pausiert</h2>' +
                '<p>Die Zeit ist angehalten.</p>' +
                '<button class="btn btn-primary" data-action="fortsetzen">Fortsetzen</button>' +
              '</div>' +
            '</section>' +
            '<section class="seite hinten" id="hinten" aria-label="Auflösung" inert aria-hidden="true"></section>' +
          '</div>' +
        '</div>' +
        '<p class="sr-only" id="ansage" aria-live="polite"></p>' +
      '</div>';
    window.scrollTo(0, 0);
  }

  function rueckseiteFuellen(q, wahl, ok, zeitUm) {
    var hinten = document.getElementById('hinten');
    if (!hinten) return;
    var titel = ok ? 'Richtig!' : (zeitUm ? 'Zeit abgelaufen' : 'Leider falsch');
    var symbol = ok ? 'check' : (zeitUm ? 'uhr' : 'kreuz');
    var deine = zeitUm
      ? '<div class="ergebnis-zeile nein">' + icon('uhr') + '<div><small>Deine Antwort</small><b>Keine – die Zeit war um</b></div></div>'
      : '<div class="ergebnis-zeile ' + (ok ? 'ok' : 'nein') + '">' + icon(ok ? 'check' : 'kreuz') + '<div><small>Deine Antwort</small><b>' + esc(wahl) + '</b></div></div>';
    var richtigeZeile = '<div class="ergebnis-zeile ok">' + icon('check') + '<div><small>Richtige Antwort</small><b>' + esc(q.richtig) + '</b></div></div>';
    var letzte;
    if (spiel.modus === 'level') letzte = !naechsteFrage(spiel.level);
    else letzte = spiel.schlange.length === 0;
    var weiterText = letzte ? (spiel.modus === 'level' ? 'Zum Ergebnis' : 'Abschließen') : 'Weiter';
    var wdhHinweis = '';
    if (spiel.modus === 'wdh') {
      wdhHinweis = ok
        ? '<p class="untertext" style="margin-bottom:16px">Diese Frage ist jetzt aus dem Wiederholen-Stapel entfernt.</p>'
        : '<p class="untertext" style="margin-bottom:16px">Die Frage bleibt im Wiederholen-Stapel.</p>';
    }
    hinten.innerHTML = '' +
      '<div class="urteil ' + (ok ? 'ok' : 'nein') + '">' +
        '<div class="rund">' + icon(symbol) + '</div>' +
        '<div><h2 tabindex="-1" id="urteilTitel">' + titel + '</h2><p>' + esc(q.thema) + '</p></div>' +
      '</div>' +
      '<p class="rueck-frage">' + esc(q.frage) + '</p>' +
      '<div class="ergebnis-zeilen">' + deine + (ok ? '' : richtigeZeile) + '</div>' +
      '<p class="erklaerung">' + esc(q.erklaerung) + '</p>' +
      wdhHinweis +
      '<button class="btn btn-primary btn-block" data-action="weiter">' + weiterText + icon('pfeil') + '</button>';
    var ansage = document.getElementById('ansage');
    if (ansage) ansage.textContent = titel + '. Richtige Antwort: ' + q.richtig;
  }

  function umdrehen() {
    var karte = document.getElementById('karte');
    var vorne = document.getElementById('vorne');
    var hinten = document.getElementById('hinten');
    if (!karte) return;
    karte.classList.add('umgedreht');
    vorne.setAttribute('inert', '');
    vorne.setAttribute('aria-hidden', 'true');
    hinten.removeAttribute('inert');
    hinten.removeAttribute('aria-hidden');
    var wrap = karte.parentElement;
    var oben = wrap.getBoundingClientRect().top + window.scrollY - 16;
    setTimeout(function () {
      var titel = document.getElementById('urteilTitel');
      if (titel) titel.focus({ preventScroll: true });
      if (window.scrollY > oben) window.scrollTo({ top: Math.max(0, oben), behavior: reduzierteBewegung() ? 'auto' : 'smooth' });
    }, reduzierteBewegung() ? 50 : 450);
  }

  /* ---------- Darstellung: Start ---------- */
  function renderStart() {
    timerStopp();
    spiel = null;
    var g = gesamtStand();
    var aktuell = aktuellesLevel();
    var wdh = wiederholenListe().length;
    var vorhandeneLevel = 0;
    for (var l = 1; l <= LEVEL_ANZAHL; l++) if (levelVorhanden(l)) vorhandeneLevel++;

    var hauptText, hauptAktion = '';
    if (aktuell) {
      var st = levelStand(aktuell);
      hauptText = st.beantwortet > 0 ? 'Level ' + aktuell + ' fortsetzen' : 'Level ' + aktuell + ' starten';
      hauptAktion = 'data-action="level" data-level="' + aktuell + '"';
    } else if (g.beantwortet >= GESAMT) {
      hauptText = 'Alle Level geschafft';
    } else {
      hauptText = 'Neue Level folgen bald';
    }

    var kacheln = '';
    for (var n = 1; n <= LEVEL_ANZAHL; n++) {
      var s = levelStand(n);
      var klasse = 'level-kachel';
      var info, label;
      if (!levelVorhanden(n) || !levelFrei(n)) {
        klasse += ' gesperrt';
        info = icon('schloss');
        label = 'Level ' + n + ', gesperrt';
      } else if (levelFertig(n)) {
        klasse += ' fertig f-' + FARBREIHE[(n - 1) % FARBREIHE.length];
        var q = quote(s.richtig, s.beantwortet);
        info = icon('check') + q + '%';
        label = 'Level ' + n + ', abgeschlossen, ' + q + ' Prozent richtig';
      } else {
        info = s.beantwortet + '/' + s.anzahl;
        label = 'Level ' + n + ', ' + s.beantwortet + ' von ' + s.anzahl + ' beantwortet';
      }
      if (n === aktuell) klasse += ' aktuell';
      kacheln += '<button class="' + klasse + '" data-action="level" data-level="' + n + '" aria-label="' + label + '">' +
        '<span class="nr">' + n + '</span><span class="info">' + info + '</span></button>';
    }

    $app.innerHTML = '' +
      '<div class="screen start">' +
        '<header class="kopf">' +
          '<h1>Allgemeine</h1>' +
          '<button class="icon-btn" data-action="statistik" aria-label="Statistik">' + icon('statistik') + '</button>' +
          '<button class="icon-btn" data-action="einstellungen" aria-label="Einstellungen">' + icon('einstellungen') + '</button>' +
        '</header>' +
        '<section class="flaeche held">' +
          '<p class="label">Gesamtfortschritt</p>' +
          '<p class="grosszahl">' + g.beantwortet + '<small> / ' + GESAMT + '</small></p>' +
          '<div class="balken" style="margin-top:12px" aria-hidden="true"><i style="width:' + (g.beantwortet / GESAMT * 100) + '%"></i></div>' +
          '<div class="kennzahlen">' +
            '<div class="kennzahl"><span class="label">Richtig-Quote</span><b>' + fmtQuote(quote(g.richtig, g.beantwortet)) + '</b></div>' +
            '<div class="kennzahl"><span class="label">Richtig</span><b>' + g.richtig + '</b></div>' +
          '</div>' +
          '<button class="btn btn-primary btn-block" ' + hauptAktion + (aktuell ? '' : ' disabled') + '>' + hauptText + (aktuell ? icon('pfeil') : '') + '</button>' +
        '</section>' +
        '<button class="wdh-karte" data-action="wiederholen" aria-disabled="' + (wdh ? 'false' : 'true') + '">' +
          '<span class="rund">' + icon('wiederholen') + '</span>' +
          '<span class="text"><b>Wiederholen</b><span>' +
            (wdh ? wdh + (wdh === 1 ? ' Frage wartet' : ' Fragen warten') + ' auf dich' : 'Gerade nichts zu wiederholen') +
          '</span></span>' + icon('pfeil') +
        '</button>' +
        '<h2 class="sektion-titel">Level</h2>' +
        '<div class="level-grid">' + kacheln + '</div>' +
        (vorhandeneLevel < LEVEL_ANZAHL ? '<p class="fussnote">' + vorhandeneLevel + ' von ' + LEVEL_ANZAHL + ' Leveln sind schon spielbar.</p>' : '') +
      '</div>';
    window.scrollTo(0, 0);
  }

  /* ---------- Ergebnis ---------- */
  function ringHtml(prozent) {
    var u = 2 * Math.PI * 64;
    var p = prozent === null ? 0 : prozent;
    return '<div class="ergebnis-ring"><svg viewBox="0 0 150 150" aria-hidden="true">' +
      '<circle class="bg" cx="75" cy="75" r="64"/>' +
      '<circle class="fg" cx="75" cy="75" r="64" stroke-dasharray="' + u.toFixed(2) + '" stroke-dashoffset="' + (u * (1 - p / 100)).toFixed(2) + '"/>' +
      '</svg><div>' + fmtQuote(prozent) + '</div></div>';
  }

  function zeigeErgebnis(level) {
    timerStopp();
    spiel = null;
    var s = levelStand(level);
    var q = quote(s.richtig, s.beantwortet);
    var naechstes = level + 1;
    var knopf;
    if (level >= LEVEL_ANZAHL) {
      knopf = '<button class="btn btn-primary btn-block" data-action="start">Zur Übersicht</button>';
    } else if (levelVorhanden(naechstes) && levelFrei(naechstes)) {
      knopf = '<button class="btn btn-primary btn-block" data-action="level" data-level="' + naechstes + '">Weiter zu Level ' + naechstes + icon('pfeil') + '</button>';
    } else {
      knopf = '<button class="btn btn-primary btn-block" disabled>Level ' + naechstes + ' folgt bald</button>';
    }
    var wdh = wiederholenListe().length;
    var satz;
    if (q === null) satz = '';
    else if (q >= 90) satz = 'Hervorragend – fast alles gewusst.';
    else if (q >= 70) satz = 'Starkes Ergebnis.';
    else if (q >= 50) satz = 'Solide! Mit Wiederholen holst du noch mehr heraus.';
    else satz = 'Jede Frage bleibt dir im Wiederholen-Modus erhalten.';

    $app.innerHTML = '' +
      '<div class="screen ergebnis">' +
        '<header class="kopf"><button class="icon-btn" data-action="start" aria-label="Zur Übersicht">' + icon('zurueck') + '</button>' +
        '<div class="titel-mitte">Level ' + level + '</div><span class="platzhalter"></span></header>' +
        '<section class="flaeche zentriert">' +
          '<p class="label">Richtig-Quote</p>' +
          ringHtml(q) +
          '<p style="font-size:19px;font-weight:600">' + s.richtig + ' von ' + s.anzahl + ' richtig</p>' +
          '<p class="untertext" style="margin-top:4px">' + satz + '</p>' +
          '<div class="btn-reihe">' + knopf +
            (wdh ? '<button class="btn btn-zweit btn-block" data-action="wiederholen">' + icon('wiederholen') + 'Wiederholen (' + wdh + ')</button>' : '') +
            '<button class="btn btn-leise btn-block" data-action="start">Zur Übersicht</button>' +
          '</div>' +
        '</section>' +
      '</div>';
    window.scrollTo(0, 0);
  }

  function zeigeWdhEnde() {
    var sp = spiel;
    timerStopp();
    spiel = null;
    var rest = wiederholenListe().length;
    $app.innerHTML = '' +
      '<div class="screen ergebnis">' +
        '<header class="kopf"><button class="icon-btn" data-action="start" aria-label="Zur Übersicht">' + icon('zurueck') + '</button>' +
        '<div class="titel-mitte">Wiederholen</div><span class="platzhalter"></span></header>' +
        '<section class="flaeche zentriert">' +
          '<p class="label">Diese Runde</p>' +
          ringHtml(quote(sp.wdhRichtig, sp.wdhGespielt)) +
          '<p style="font-size:19px;font-weight:600">' + sp.wdhRichtig + ' von ' + sp.wdhGespielt + ' jetzt gewusst</p>' +
          '<p class="untertext" style="margin-top:4px">' +
            (rest ? 'Noch ' + rest + (rest === 1 ? ' Frage' : ' Fragen') + ' im Stapel.' : 'Der Stapel ist leer.') +
          '</p>' +
          '<div class="btn-reihe">' +
            (rest ? '<button class="btn btn-primary btn-block" data-action="wiederholen">Noch eine Runde' + icon('pfeil') + '</button>' : '') +
            '<button class="btn ' + (rest ? 'btn-leise' : 'btn-primary') + ' btn-block" data-action="start">Zur Übersicht</button>' +
          '</div>' +
        '</section>' +
      '</div>';
    window.scrollTo(0, 0);
  }

  /* ---------- Statistik ---------- */
  function renderStatistik() {
    var g = gesamtStand();
    var proThema = THEMEN.map(function (t) { return { name: t.name, icon: t.icon, farbe: t.farbe, b: 0, r: 0 }; });
    var index = {};
    proThema.forEach(function (t, i) { index[t.name] = i; });
    Object.keys(state.antworten).forEach(function (id) {
      var f = nachId.get(id);
      if (!f || index[f.thema] === undefined) return;
      var t = proThema[index[f.thema]];
      t.b++;
      if (state.antworten[id].ok) t.r++;
    });
    var MIN = 3;
    var bewertbar = proThema.filter(function (t) { return t.b >= MIN; });
    var stark = null, schwach = null;
    if (bewertbar.length >= 2) {
      bewertbar.forEach(function (t) {
        var q = t.r / t.b;
        // bei Gleichstand zählt das Thema mit mehr beantworteten Fragen
        if (!stark || q > stark.r / stark.b || (q === stark.r / stark.b && t.b > stark.b)) stark = t;
        if (!schwach || q < schwach.r / schwach.b || (q === schwach.r / schwach.b && t.b > schwach.b)) schwach = t;
      });
      if (stark && schwach && stark.r / stark.b === schwach.r / schwach.b) { stark = null; schwach = null; }
    }
    var sortiert = proThema.slice().sort(function (a, b) {
      var qa = a.b ? a.r / a.b : -1, qb = b.b ? b.r / b.b : -1;
      return qb - qa;
    });
    var zeilen = sortiert.map(function (t) {
      var q = quote(t.r, t.b);
      var marke = '';
      if (t === stark) marke = '<span class="marke stark">' + icon('stern') + 'Stärkstes Thema</span>';
      if (t === schwach) marke = '<span class="marke schwach">' + icon('pfeilhoch') + 'Ausbaufähig</span>';
      return '<div class="thema-zeile f-' + t.farbe + '">' +
        '<div class="oben"><span class="rund">' + icon(t.icon) + '</span>' +
        '<span class="name">' + esc(t.name) + (marke ? '<br>' + marke : '') + '</span>' +
        '<span class="wert">' + fmtQuote(q) + '</span></div>' +
        '<div class="balken" aria-hidden="true"><i style="width:' + (q || 0) + '%"></i></div>' +
        '<p class="detail">' + t.r + ' von ' + t.b + ' richtig</p>' +
      '</div>';
    }).join('');

    var levelZeilen = '';
    for (var l = 1; l <= LEVEL_ANZAHL; l++) {
      var s = levelStand(l);
      if (!s.beantwortet) continue;
      var lq = quote(s.richtig, s.beantwortet);
      levelZeilen += '<div class="zeile"><span>Level ' + l + '</span>' +
        '<div class="balken" aria-hidden="true"><i style="width:' + lq + '%"></i></div>' +
        '<span class="q">' + lq + ' %</span></div>';
    }

    $app.innerHTML = '' +
      '<div class="screen statistik">' +
        '<header class="kopf"><button class="icon-btn" data-action="start" aria-label="Zurück">' + icon('zurueck') + '</button>' +
        '<div class="titel-mitte">Statistik</div><span class="platzhalter"></span></header>' +
        '<section class="flaeche gruen">' +
          '<p class="label">Richtig-Quote gesamt</p>' +
          '<p class="grosszahl">' + fmtQuote(quote(g.richtig, g.beantwortet)) + '</p>' +
          '<div class="kennzahlen" style="margin-bottom:0">' +
            '<div class="kennzahl"><span class="label">Beantwortet</span><b>' + g.beantwortet + '/' + GESAMT + '</b></div>' +
            '<div class="kennzahl"><span class="label">Richtig</span><b>' + g.richtig + '</b></div>' +
          '</div>' +
        '</section>' +
        '<h2 class="sektion-titel">Nach Thema</h2>' +
        '<section class="flaeche">' + zeilen +
          (bewertbar.length < 2 ? '<p class="detail" style="color:var(--ink-2);font-size:14px;margin-top:8px">Stärkstes und schwächstes Thema erscheinen, sobald du in mindestens zwei Themen je ' + MIN + ' Fragen beantwortet hast.</p>' : '') +
        '</section>' +
        '<h2 class="sektion-titel">Nach Level</h2>' +
        '<section class="flaeche">' + (levelZeilen ? '<div class="level-liste">' + levelZeilen + '</div>' : '<p class="untertext">Noch keine Antworten.</p>') + '</section>' +
        '<p class="fussnote">Es zählt immer die erste Antwort auf eine Frage.</p>' +
      '</div>';
    window.scrollTo(0, 0);
  }

  /* ---------- Einstellungen ---------- */
  function renderEinstellungen() {
    var an = !!state.einstellungen.ton;
    $app.innerHTML = '' +
      '<div class="screen einstellungen">' +
        '<header class="kopf"><button class="icon-btn" data-action="start" aria-label="Zurück">' + icon('zurueck') + '</button>' +
        '<div class="titel-mitte">Einstellungen</div><span class="platzhalter"></span></header>' +
        '<section class="flaeche">' +
          '<button class="einstellung" role="switch" aria-checked="' + an + '" data-action="ton">' + icon('ton') +
            '<span class="text">Töne<small>Dezente Klänge bei richtig, falsch und Zeitablauf</small></span><span class="schalter" aria-hidden="true"></span></button>' +
        '</section>' +
        '<h2 class="sektion-titel">Backup</h2>' +
        '<section class="flaeche">' +
          '<button class="einstellung" data-action="export">' + icon('export') +
            '<span class="text">Backup exportieren<small>Fortschritt als Datei sichern, z. B. in „Dateien“</small></span>' + icon('pfeil') + '</button>' +
          '<button class="einstellung" data-action="import">' + icon('import') +
            '<span class="text">Backup importieren<small>Fortschritt aus einer Backup-Datei laden</small></span>' + icon('pfeil') + '</button>' +
          '<input type="file" id="importDatei" accept=".json,application/json,text/plain" hidden>' +
        '</section>' +
        '<h2 class="sektion-titel">Zurücksetzen</h2>' +
        '<section class="flaeche">' +
          '<button class="einstellung gefahr" data-action="reset">' + icon('muell') +
            '<span class="text">Fortschritt löschen<small>Alle Antworten und den Wiederholen-Stapel entfernen</small></span></button>' +
        '</section>' +
        '<p class="fussnote">Allgemeine ' + APP_VERSION + ' · ' + FRAGEN.length + ' Fragen geladen<br>Dein Fortschritt wird nur auf diesem Gerät gespeichert.</p>' +
      '</div>';
    window.scrollTo(0, 0);
  }

  function datumHeute() {
    var d = new Date();
    function z(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }

  function exportieren() {
    var daten = JSON.stringify({
      app: 'Allgemeine',
      format: 1,
      version: APP_VERSION,
      exportiert: new Date().toISOString(),
      fortschritt: state
    });
    var name = 'allgemeine-backup-' + datumHeute() + '.json';
    var datei = null;
    try { datei = new File([daten], name, { type: 'application/json' }); } catch (e) { datei = null; }

    if (datei && navigator.canShare && navigator.share) {
      var kannTeilen = false;
      try { kannTeilen = navigator.canShare({ files: [datei] }); } catch (e) { kannTeilen = false; }
      if (kannTeilen) {
        navigator.share({ files: [datei], title: 'Allgemeine Backup' }).then(function () {
          hinweis('Backup erstellt.');
        }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          herunterladen(daten, name);
        });
        return;
      }
    }
    herunterladen(daten, name);
  }
  function herunterladen(daten, name) {
    try {
      var blob = new Blob([daten], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      hinweis('Backup-Datei wird gespeichert.');
    } catch (e) {
      hinweis('Export hier nicht möglich.');
    }
  }

  function importieren(datei) {
    var leser = new FileReader();
    leser.onload = function () {
      var obj;
      try { obj = JSON.parse(String(leser.result)); } catch (e) { obj = null; }
      if (!obj || obj.app !== 'Allgemeine' || !obj.fortschritt) {
        hinweis('Das ist keine gültige Backup-Datei.');
        return;
      }
      var neu = bereinigen(obj.fortschritt);
      var anzahl = Object.keys(neu.antworten).length;
      dialog('Backup laden?', 'Das Backup enthält ' + anzahl + ' beantwortete Fragen. Dein aktueller Fortschritt auf diesem Gerät wird dadurch ersetzt.', 'Laden', function () {
        state = neu;
        freischaltungPruefen();
        speichern();
        hinweis('Backup geladen.');
        renderStart();
      });
    };
    leser.onerror = function () { hinweis('Die Datei konnte nicht gelesen werden.'); };
    leser.readAsText(datei);
  }

  /* ---------- Dialog & Hinweis ---------- */
  function dialog(titel, text, okText, beiOk) {
    var hg = document.createElement('div');
    hg.className = 'dialog-hg';
    hg.innerHTML = '<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlgT" aria-describedby="dlgX">' +
      '<h2 id="dlgT">' + esc(titel) + '</h2><p id="dlgX">' + esc(text) + '</p>' +
      '<div class="btn-reihe"><button class="btn btn-zweit" data-dlg="nein">Abbrechen</button>' +
      '<button class="btn btn-primary" data-dlg="ja">' + esc(okText) + '</button></div></div>';
    document.body.appendChild(hg);
    $app.setAttribute('inert', '');
    function zu() { hg.remove(); $app.removeAttribute('inert'); }
    hg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dlg]');
      if (e.target === hg) { zu(); return; }
      if (!b) return;
      zu();
      if (b.dataset.dlg === 'ja') beiOk();
    });
    var nein = hg.querySelector('[data-dlg="nein"]');
    if (nein) nein.focus({ preventScroll: true });
  }

  var hinweisTimer = 0;
  function hinweis(text) {
    var alt = document.querySelector('.hinweis');
    if (alt) alt.remove();
    var el = document.createElement('div');
    el.className = 'hinweis';
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.appendChild(el);
    clearTimeout(hinweisTimer);
    hinweisTimer = setTimeout(function () { el.remove(); }, 2800);
  }

  /* ---------- Ereignisse ---------- */
  $app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    switch (a) {
      case 'start': renderStart(); break;
      case 'statistik': renderStatistik(); break;
      case 'einstellungen': renderEinstellungen(); break;
      case 'level': levelStarten(parseInt(el.dataset.level, 10)); break;
      case 'wiederholen': wiederholenStarten(); break;
      case 'antwort':
        if (spiel && !spiel.beantwortet && !spiel.pausiert) antworten(parseInt(el.dataset.i, 10));
        break;
      case 'weiter': weiter(); break;
      case 'verlassen': verlassen(); break;
      case 'fortsetzen': fortsetzen(); break;
      case 'ton':
        state.einstellungen.ton = !state.einstellungen.ton;
        speichern();
        el.setAttribute('aria-checked', String(state.einstellungen.ton));
        if (state.einstellungen.ton) { audioStart(); ton('richtig'); }
        break;
      case 'export': exportieren(); break;
      case 'import':
        var inp = document.getElementById('importDatei');
        if (inp) { inp.value = ''; inp.click(); }
        break;
      case 'reset':
        dialog('Fortschritt löschen?', 'Alle Antworten, Quoten und der Wiederholen-Stapel werden gelöscht. Das lässt sich nicht rückgängig machen – außer mit einem Backup.', 'Löschen', function () {
          state = standardZustand();
          speichern();
          hinweis('Fortschritt gelöscht.');
          renderStart();
        });
        break;
    }
  });
  $app.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'importDatei' && e.target.files && e.target.files[0]) {
      importieren(e.target.files[0]);
    }
  });

  /* ---------- Offline (Service Worker) ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        try { reg.update(); } catch (e) { /* egal */ }
      }).catch(function () { /* z. B. in Vorschau-Umgebungen nicht erlaubt */ });
    });
  }

  /* Für automatische Tests */
  window.__allgemeine = {
    get state() { return state; },
    get spiel() { return spiel; },
    timer: timer,
    levelReihenfolge: levelReihenfolge
  };

  renderStart();
})();
