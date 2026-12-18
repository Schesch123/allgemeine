/* Themen und Symbole von "Allgemeine".
   Alle Symbole: 24er-Raster, Linienstil, Farbe über currentColor. */
window.ALLG_THEMEN = [
  { name: 'Chemie', farbe: 'petrol', icon: 'chemie' },
  { name: 'Physik', farbe: 'senf', icon: 'physik' },
  { name: 'Natur', farbe: 'sage', icon: 'natur' },
  { name: 'Sport', farbe: 'coral', icon: 'sport' },
  { name: 'Motoren & Fahrzeuge', farbe: 'petrol', icon: 'motoren' },
  { name: 'Musik', farbe: 'rose', icon: 'musik' },
  { name: 'Geschichte & Politik', farbe: 'senf', icon: 'geschichte' },
  { name: 'Wirtschaft & Finanzen', farbe: 'sage', icon: 'wirtschaft' },
  { name: 'Filme & Serien', farbe: 'coral', icon: 'filme' },
  { name: 'Technik & Computer', farbe: 'petrol', icon: 'technik' },
  { name: 'Kunst, Literatur & Sprache', farbe: 'rose', icon: 'kunst' }
];

window.ALLG_ICONS = {
  /* Themen */
  chemie: '<path d="M9 3h6"/><path d="M10 3v6.2L4.6 18.3A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.7L14 9.2V3"/><path d="M7.2 15h9.6"/>',
  physik: '<circle cx="12" cy="12" r="1.4"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)"/>',
  natur: '<path d="M4.5 19.5C4.5 10.5 10 4.5 19.5 4.5c0 9.5-6 15-15 15z"/><path d="M4.5 19.5 13.5 10.5"/>',
  sport: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.7c3.4 3.5 3.4 9.1 0 12.6"/><path d="M18.4 5.7c-3.4 3.5-3.4 9.1 0 12.6"/>',
  motoren: '<path d="M4.6 16.5H4a1.2 1.2 0 0 1-1.2-1.2v-2.6l2.1-4.4a2 2 0 0 1 1.8-1.1h10.6a2 2 0 0 1 1.8 1.1l2.1 4.4v2.6a1.2 1.2 0 0 1-1.2 1.2h-.6"/><path d="M9.3 16.5h5.4"/><circle cx="7" cy="16.5" r="2.3"/><circle cx="17" cy="16.5" r="2.3"/><path d="M3 12.6h18"/>',
  musik: '<path d="M9 18V5.5l11-2.2v12.4"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15.7" r="2.5"/><path d="M9 9.3l11-2.2"/>',
  geschichte: '<path d="M3 9 12 4l9 5"/><path d="M4 9h16"/><path d="M6 9v8"/><path d="M10 9v8"/><path d="M14 9v8"/><path d="M18 9v8"/><path d="M4 17h16"/><path d="M3 20h18"/>',
  wirtschaft: '<path d="M4 4v16h16"/><path d="m7.5 15 3.5-3.5 3 3 5.5-6"/><path d="M15.5 8.5h4v4"/>',
  filme: '<rect x="3" y="9" width="18" height="11.5" rx="1.6"/><path d="M3.3 9 2.7 5.9a1 1 0 0 1 .8-1.2l14.6-2.6a1 1 0 0 1 1.2.8l.5 2.7z"/><path d="m8 4.2 2.4 3.4"/><path d="m13.6 3.2 2.4 3.4"/><path d="M3 12.5h18"/>',
  technik: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx=".8"/><path d="M9.5 2.5V6"/><path d="M14.5 2.5V6"/><path d="M9.5 18v3.5"/><path d="M14.5 18v3.5"/><path d="M2.5 9.5H6"/><path d="M2.5 14.5H6"/><path d="M18 9.5h3.5"/><path d="M18 14.5h3.5"/>',
  kunst: '<path d="M12 6.5C10 5 7 4.5 3 5v13.5c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5z"/><path d="M12 6.5V20"/>',

  /* Bedienung */
  zurueck: '<path d="m15 5-7 7 7 7"/>',
  pfeil: '<path d="m9 5 7 7-7 7"/>',
  statistik: '<path d="M5 20V11"/><path d="M12 20V4"/><path d="M19 20v-6"/>',
  einstellungen: '<path d="M4 7h10"/><path d="M18 7h2"/><circle cx="16" cy="7" r="2"/><path d="M4 17h2"/><path d="M10 17h10"/><circle cx="8" cy="17" r="2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  kreuz: '<path d="M6.5 6.5l11 11"/><path d="M17.5 6.5l-11 11"/>',
  uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  schloss: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  wiederholen: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7"/><path d="M20 4v4.7h-4.7"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3"/><path d="M4 20v-4.7h4.7"/>',
  stern: '<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  pfeilhoch: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  ton: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  export: '<path d="M12 15V3.5"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"/>',
  import: '<path d="M12 3.5V15"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"/>',
  muell: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/>',
  pause: '<path d="M9 6v12"/><path d="M15 6v12"/>'
};

/* Kurzformat für die Fragendateien (Level 2–34):
   [Nummer, Themenkürzel, Frage, [richtige Antwort, falsch, falsch, falsch], Erklärung]
   Daraus entstehen Fragen mit den Feldern id, level, thema, frage, antworten, richtig, erklaerung.
   Die Reihenfolge der Antworten wird in der App bei jeder Anzeige neu gemischt. */
window.ALLG_KURZ = {
  CH: 'Chemie', PH: 'Physik', NA: 'Natur', SP: 'Sport', MO: 'Motoren & Fahrzeuge', MU: 'Musik',
  GE: 'Geschichte & Politik', WI: 'Wirtschaft & Finanzen', FI: 'Filme & Serien',
  TE: 'Technik & Computer', KU: 'Kunst, Literatur & Sprache'
};
window.ALLG_LEVEL = function (level, liste) {
  var ziel = (window.FRAGEN = window.FRAGEN || []);
  var vorne = 'L' + (level < 10 ? '0' : '') + level + '-';
  liste.forEach(function (e) {
    ziel.push({
      id: vorne + (e[0] < 10 ? '0' : '') + e[0],
      level: level,
      thema: window.ALLG_KURZ[e[1]],
      frage: e[2],
      antworten: e[3].slice(),
      richtig: e[3][0],
      erklaerung: e[4]
    });
  });
};
