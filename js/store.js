// store.js — ukladanie piesní do localStorage (Fáza 1).
// Dátový model piesne:
//   { id, title, key, playKey (preladenie; akordy ostávajú v key), tempo, timeSig, accomp, artic, styles,
//     bars: [ { chords: ["a", ""], k2 } ], reps: [ { a, b, v } ], grips,
//     loop: { a, b, on } (slučka na učenie: prvý a posledný takt, či je zapnutá),
//     style, region, difficulty, videoUrl, createdAt, updatedAt }
// Akordy sú tokeny, ktoré pozná Theory.parseChord ("a", "G7", "g6", "A0", "Cis"...).
// Opakovanie: a = prvý takt, b = posledný, v = kde sa začína 1. koniec (alebo null);
// takty 2. konca majú k2: true. Refrén je teda zapísaný raz a prehrá sa dvakrát.
// Neskôr sa localStorage vymení za backend — API ostane rovnaké.
(function (global) {
  'use strict';

  const KEY = 'harmonizacia.songs.v1';
  const SEEDED = 'harmonizacia.seeded.v1';

  function uid() {
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function now() { return new Date().toISOString(); }

  function readAll() {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeAll(arr) {
    try { localStorage.setItem(KEY, JSON.stringify(arr)); return true; }
    catch (e) { return false; }
  }

  // Prázdna pieseň pre editor.
  function blank() {
    return {
      id: null,
      title: '',
      key: 'C-dur',
      tempo: 100,
      timeSig: '2/4',
      accomp: 'estam',
      artic: 'auto',
      style: '',
      region: '',
      difficulty: '',
      videoUrl: '',
      bars: [ { chords: [] } ],
      reps: [],
      createdAt: null,
      updatedAt: null
    };
  }

  function list() {
    return readAll().slice().sort(function (a, b) {
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }
  function get(id) {
    return readAll().find(function (s) { return s.id === id; }) || null;
  }
  function save(song) {
    const all = readAll();
    const s = Object.assign({}, song);
    if (!s.id) { s.id = uid(); s.createdAt = now(); }
    s.updatedAt = now();
    const i = all.findIndex(function (x) { return x.id === s.id; });
    if (i >= 0) all[i] = s; else all.push(s);
    writeAll(all);
    return s;
  }
  function remove(id) {
    writeAll(readAll().filter(function (s) { return s.id !== id; }));
  }

  // Vráti práve zmazanú pieseň tak, ako bola (aj s dátumom, aby ostala na svojom mieste).
  function restore(song) {
    const all = readAll();
    if (!all.some(function (s) { return s.id === song.id; })) { all.push(song); writeAll(all); }
  }

  // Štýly spodkov (rytmický sprievod basy a kontry) podľa J. Ambrózovej:
  // Analýza rytmického sprievodu v ľudových hudbách na Slovensku (Musicologica Slovaca, 2011),
  // príklad 1 (kontra a–e) a príklad 2 (kontrabas a–d). Rytmy samotné sú v audio.js.
  // Bežných päť sa dajú prepnúť pri každej piesni v párnom takte, valčík patrí k 3/4;
  // „Štvrte" a „Osminy" ostávajú len piesňam, ktoré ich už majú.
  const ACCOMP = [
    { id: 'duvaj8', label: 'Duvaj' },    // osminový duvaj: dve osminy v jednom ťahu, všetko rovnako
    { id: 'dupla', label: 'Dupľa' },     // podpoliansky duvaj: zastavený sláčik, prízvuk na druhej
    { id: 'duvaj4', label: 'Čardáš' },   // štvrťový duvaj: štvrte viazané po dvoch
    { id: 'estam',  label: 'Estam' },    // basa na dobu, kontra medzi dobami
    { id: 'hupavy', label: 'Hupavý' },   // Horehronie: úder na dobu, ticho, tichšie „a“ vtiahnuté do ďalšej doby
    { id: 'valcik', label: 'Valčík' },   // basa na 1. dobu, kontra na 2. a 3.
    { id: 'stvrte', label: 'Štvrte' },   // archaický: obaja štvrť na každú dobu
    { id: 'osminy', label: 'Osminy' }    // kontra štyri samostatné osminy
  ];
  const EVEN_STYLES = ['duvaj8', 'dupla', 'duvaj4', 'estam', 'hupavy'];
  // Štýly, ktoré sa pri piesni ponúkajú.
  function stylesFor(song) {
    const now = accompOf(song);
    const ids = song.timeSig === '3/4' ? ['valcik'] : EVEN_STYLES.slice();
    if (ids.indexOf(now) === -1) ids.push(now);
    return ACCOMP.filter(function (a) { return ids.indexOf(a.id) !== -1; });
  }
  // Artikulácia es-tamu a valčíka (Ambrózová, príloha B: S, T, P).
  const ARTIC = [
    { id: 'staccato', label: 'Krátko' },
    { id: 'tenuto', label: 'Naplno' },
    { id: 'tempo', label: 'Podľa tempa' }
  ];
  // Kým si používateľ nevyberie ('auto'), hrá sa krátko. Voľba podľa tempa — tempá hráčov v štúdii: P 80–100, S 100–150, T 180–190.
  function resolveArtic(artic, bpm) {
    if (artic !== 'tempo') return artic && artic !== 'auto' ? artic : 'staccato';
    if (bpm >= 170) return 'tenuto';
    if (bpm < 100) return 'presah';
    return 'staccato';
  }
  // Štýl piesne; staršie piesne bez nastavenia odhadne zo žánru a metra.
  function accompOf(song) {
    // staršie piesne mali dupľu ako duvaj s prízvukom na druhej
    if (song.accomp === 'duvaj8' && song.accent === '1212') return 'dupla';
    if (song.accomp && ACCOMP.some(function (a) { return a.id === song.accomp; })) return song.accomp;
    const st = (song.style || '').toLowerCase();
    if (song.timeSig === '3/4') return 'valcik';
    if (st.indexOf('duvaj') !== -1) return 'duvaj8';
    if (st.indexOf('čardáš') !== -1 || st.indexOf('cardas') !== -1) return 'duvaj4';
    return 'estam';
  }

  // Prepne štýl piesne. Dĺžku tónu si pieseň pamätá pre každý štýl zvlášť.
  function rememberStyle(song) {
    const id = accompOf(song), all = song.styles = Object.assign({}, song.styles);
    all[id] = Object.assign({}, all[id], { artic: song.artic || 'auto' });
  }
  function setAccomp(song, id) {
    rememberStyle(song);
    song.accomp = id;
    song.artic = (song.styles[id] && song.styles[id].artic) || 'auto';
    delete song.accent; delete song.lengths; // staré nastavenia, dnes ich určuje štýl
  }
  // Čo sa dá pri štýle nastaviť: riadky s možnosťami a práve platnou hodnotou.
  function styleRows(song) {
    const id = accompOf(song);
    if (id !== 'estam' && id !== 'valcik') return [];
    const a = song.artic || 'auto';
    return [{ field: 'artic', label: 'Dĺžka tónu', items: ARTIC, value: a === 'presah' ? 'tenuto' : a === 'auto' ? 'staccato' : a }];
  }
  function setStyleField(song, field, value) {
    song[field] = value;
    rememberStyle(song);
  }

  // Počet políčok (dôb) v takte podľa metra. 6/8 sa v ľudovke počíta „na dve".
  function slotsFor(timeSig) {
    const map = { '2/4': 2, '3/4': 3, '4/4': 4, '6/8': 2 };
    return map[timeSig] || 2;
  }
  // Zarovná každý takt na presný počet políčok ('' = prázdne políčko).
  function normalizeSlots(song) {
    const n = slotsFor(song.timeSig);
    (song.bars || []).forEach(function (b) {
      const c = (b.chords || []).slice(0, n);
      while (c.length < n) c.push('');
      b.chords = c;
    });
    return song;
  }
  // Akord znejúci v každom zapísanom políčku (null, kým žiadny nezaznel). Prázdne políčko
  // drží predchádzajúci akord; 2. koniec nadväzuje na takt pred 1. koncom.
  function writtenChords(song) {
    const n = slotsFor(song.timeSig), out = [];
    (song.bars || []).forEach(function (bar, t) {
      let last = t ? out[t * n - 1] : null;
      const rep = (song.reps || []).find(function (r) { return r.b === t - 1 && r.v !== null; });
      if (rep && bar.k2) last = rep.v > 0 ? out[rep.v * n - 1] : null;
      for (let s = 0; s < n; s++) {
        const c = (bar.chords || [])[s];
        if (c && global.Theory.parseChord(c)) last = c;
        out.push(last);
      }
    });
    return out;
  }

  // Poradie, v akom sa takty naozaj hrajú (s opakovaniami), od taktu `from`.
  function playOrder(song, from) {
    const out = [];
    for (let i = from || 0; i < song.bars.length; i++) {
      out.push(i);
      const r = (song.reps || []).find(function (x) { return x.b === i; });
      if (!r) continue;
      const end = r.v === null ? r.b : r.v - 1;
      for (let j = r.a; j <= end; j++) out.push(j);
    }
    return out;
  }

  // Uložená slučka piesne { a, b, on }, alebo null, keď nie je alebo už nesedí s taktmi.
  function loopOf(song) {
    const l = song.loop;
    return l && l.a >= 0 && l.a <= l.b && l.b < (song.bars || []).length ? { a: l.a, b: l.b, on: !!l.on } : null;
  }

  // Nastavenia používateľa platné pre celú aplikáciu (rola, nástroj kontry…).
  //   role: 'basista' | 'kontras',  inst: 'viola' | 'husle' (nástroj kontry)
  const PREFS_KEY = 'harmonizacia.prefs.v1';
  const PREF_DEFAULTS = { role: 'kontras', inst: 'viola' };
  function prefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Object.assign({}, PREF_DEFAULTS, p && typeof p === 'object' ? p : {});
    } catch (e) { return Object.assign({}, PREF_DEFAULTS); }
  }
  function setPref(name, value) {
    const p = prefs();
    p[name] = value;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) { /* súkromný režim */ }
    return p;
  }

  function exportJSON() { return JSON.stringify(readAll(), null, 2); }
  function importJSON(str, replace) {
    let incoming;
    try { incoming = JSON.parse(str); } catch (e) { return { ok: false, error: 'Neplatný JSON' }; }
    if (!Array.isArray(incoming)) return { ok: false, error: 'Očakával sa zoznam piesní' };
    if (replace) { writeAll(incoming); return { ok: true, count: incoming.length }; }
    const all = readAll();
    const byId = {};
    all.forEach(function (s) { byId[s.id] = true; });
    incoming.forEach(function (s) { if (!s.id || byId[s.id]) s.id = uid(); all.push(s); });
    writeAll(all);
    return { ok: true, count: incoming.length };
  }

  // Ukážkové piesne pri prvom spustení (nech knižnica nie je prázdna).
  const SAMPLES = [
    { title: 'A keď sa ja', key: 'a-mol', tempo: 100, timeSig: '2/4',
      style: 'Horehronský duvaj', region: 'Horehronie', difficulty: 'zaciatocnik', videoUrl: '',
      bars: [ {chords:['a','a']}, {chords:['d','d']}, {chords:['E7','E7']}, {chords:['a','a']} ] },
    { title: 'Tancuj, tancuj', key: 'G-dur', tempo: 132, timeSig: '2/4',
      style: 'Čardáš', region: 'Zemplín', difficulty: 'mierne', videoUrl: '',
      bars: [ {chords:['G','G']}, {chords:['D7','D7']}, {chords:['G','G']}, {chords:['C','G']} ] },
    { title: 'Kysucký valčík', key: 'D-dur', tempo: 116, timeSig: '3/4',
      style: 'Valčík', region: 'Kysuce', difficulty: 'zaciatocnik', videoUrl: '',
      bars: [ {chords:['D','D','D']}, {chords:['A7','A7','A7']}, {chords:['D','D','D']}, {chords:['A7','A7','D']} ] },
    // Prepis z notovníka (fotka od používateľa): predohra + sloha, refrén s 1. a 2. koncom.
    { title: 'Pod úbočou', key: 'c-mol', tempo: 100, timeSig: '2/4',
      style: '', region: '', difficulty: '', videoUrl: '',
      bars: ('c|c|c|B|D|D7|g D|g B7|Es|Es|F|F F7|B F|B B7|' +
             'Es|Es|F|F F7|B|g|c|B|D|D7|g D7|g B7|g|g')
        .split('|').map(function (t, i) {
          const a = t.split(' ');
          return { chords: [a[0], a[1] || ''], k2: i > 25 };
        }),
      reps: [{ a: 14, b: 25, v: 25 }] },
    // Prepis zo snímky nôt od používateľa: dve časti, každá sa opakuje.
    { title: 'Sebechlebskí úradníci', key: 'g-mol', tempo: 100, timeSig: '2/4',
      style: '', region: '', difficulty: '', videoUrl: '',
      bars: ('g A0|g6 H0|c Cis0|D Dis0|E0 D7|g g|' +
             'g A0|g6 H0|c D7|g g|D7 D7|g g7|c c7|c6 Fis0|g A0|g6 H0|c Cis0|D Dis0|E0 D7|g g')
        .split('|').map(function (t) { return { chords: t.split(' ') }; }),
      reps: [{ a: 0, b: 5, v: null }, { a: 6, b: 19, v: null }] },
    // Prepis z nôt od používateľa: všetko raz, potom sa opakuje od 13. taktu do konca.
    { title: 'Jaj Anička, aká si parádna', key: 'g-mol', tempo: 100, timeSig: '2/4',
      style: '', region: '', difficulty: '', videoUrl: '',
      bars: ('g Dis0|E0 Fis0|c c6|D D7|g D7|g g|' +
             'g Cis0|d D7|d6 C7|F F7|B F7|B D7|' +
             'g Cis0|d D7|d6 C7|F F7|B F7|B D7|g Dis0|E0 Fis0|c c6|D D7|g D7|g g')
        .split('|').map(function (t) { return { chords: t.split(' ') }; }),
      reps: [{ a: 12, b: 23, v: null }],
      grips: { kontrabas: { '5': { chord: 'c6', grip: '3' }, '41': { chord: 'c6', grip: '3' } } } }, // basa Es ako v notách
    // Prepis z nôt od používateľa; basa podľa nôt okrem prechodných tónov A (takt 4) a C (takt 5).
    { title: 'Tadeto, tadeto', key: 'D-dur', tempo: 100, timeSig: '2/4',
      style: '', region: '', difficulty: '', videoUrl: '',
      bars: ('D Fis7|h E7|A D7|G G|g6 g6|D A|D C|H7 Dis0|e E7|A B0|h A7|D A7|' +
             'D A7|C0 H7|g6 E7|A E|A A7|D D')
        .split('|').map(function (t) { return { chords: t.split(' ') }; }),
      reps: [],
      grips: { kontrabas: {
        '1': { chord: 'Fis7', grip: '0:2' }, '3': { chord: 'E7', grip: '2:2' }, '5': { chord: 'D7', grip: '2:0' },
        '6': { chord: 'G', grip: '0:3' }, '8': { chord: 'g6', grip: '1:1' }, '11': { chord: 'A', grip: '2:2' },
        '12': { chord: 'D', grip: '0:2' }, '14': { chord: 'H7', grip: '1:2' }, '16': { chord: 'e', grip: '2:2' },
        '23': { chord: 'A7', grip: '2:2' }, '27': { chord: 'H7', grip: '1:2' }, '28': { chord: 'g6', grip: '1:1' },
        '29': { chord: 'E7', grip: '0:4' }, '31': { chord: 'E', grip: '1:2' }, '32': { chord: 'A', grip: '1:4' },
        '33': { chord: 'A7', grip: '2:2' } } } },
    // Prepis z nôt od používateľa, basa podľa nôt.
    { title: 'Keď mi prišla karta narukovať', key: 'd-mol', tempo: 100, timeSig: '2/4',
      style: '', region: '', difficulty: '', videoUrl: '',
      bars: ('d d7|d6 g6|A A7|d F7|B D7|g G7|C C7|F F7|' +
             'B D7|g G7|C C7|F g6|d d7|d6 g6|A A7|d F7|d d')
        .split('|').map(function (t, i) { return { chords: t.split(' '), k2: i > 15 }; }),
      reps: [{ a: 8, b: 15, v: 15 }],
      grips: { kontrabas: {
        '7': { chord: 'F7', grip: '1:0' }, '8': { chord: 'B', grip: '1:1' }, '9': { chord: 'D7', grip: '0:2' },
        '10': { chord: 'g', grip: '0:3' }, '13': { chord: 'C7', grip: '0:0' }, '14': { chord: 'F', grip: '0:1' },
        '15': { chord: 'F7', grip: '1:0' }, '16': { chord: 'B', grip: '1:1' }, '17': { chord: 'D7', grip: '0:2' },
        '18': { chord: 'g', grip: '0:3' }, '21': { chord: 'C7', grip: '0:0' }, '22': { chord: 'F', grip: '0:1' },
        '23': { chord: 'g6', grip: '1:1' } } } },
    // Prepis z nôt od používateľa, basa podľa nôt; pri C7 je v notách H (mimo akordu, asi chýba béčko), tu je B.
    { title: 'Hromy bijú', key: 'e-mol', tempo: 100, timeSig: '2/4',
      style: '', region: '', difficulty: '', videoUrl: '',
      bars: ('e Dis0|e7 e6|H C0|Cis0 Dis0|e D|C C7|a A7|D D7|G Gis0|A0 H0|' +
             'C C7|a A7|D D7|G G|H0 H0|e Dis0|e7 e6|H H7|e6 Fis0|e D|e e')
        .split('|').map(function (t, i) { return { chords: t.split(' '), k2: i > 19 }; }),
      reps: [{ a: 10, b: 19, v: 19 }],
      grips: { kontrabas: {
        '8': { chord: 'e', grip: '0:0' }, '11': { chord: 'C7', grip: '1:1' }, '21': { chord: 'C7', grip: '1:1' },
        '25': { chord: 'D7', grip: '0:2' }, '26': { chord: 'G', grip: '0:3' }, '28': { chord: 'H0', grip: '0:1' },
        '30': { chord: 'e', grip: '0:0' }, '35': { chord: 'H7', grip: '1:0' }, '36': { chord: 'e6', grip: '0:3' } } } }
  ];
  // Pôvodné znenie piesne, ktorá prišla s aplikáciou (podľa názvu), alebo null.
  function original(song) {
    const t = String(song.title || '').trim().toLowerCase();
    const s = SAMPLES.find(function (x) { return x.title.toLowerCase() === t; });
    return s ? normalizeSlots(JSON.parse(JSON.stringify(s))) : null;
  }
  // Piesne pridané neskôr: doplnia sa raz aj tam, kde už aplikácia bežala. Keď ich
  // používateľ zmaže, už sa nevrátia.
  const ADDED = 'harmonizacia.added.v1';
  const LATER = ['Sebechlebskí úradníci', 'Jaj Anička, aká si parádna', 'Tadeto, tadeto',
    'Keď mi prišla karta narukovať', 'Hromy bijú'];
  function addLater() {
    try {
      const done = JSON.parse(localStorage.getItem(ADDED) || '[]');
      LATER.filter(function (t) { return done.indexOf(t) === -1; }).forEach(function (t) {
        if (!readAll().some(function (x) { return x.title === t; })) save(SAMPLES.find(function (x) { return x.title === t; }));
        done.push(t);
      });
      localStorage.setItem(ADDED, JSON.stringify(done));
    } catch (e) { /* súkromný režim a pod. */ }
  }
  function seedIfEmpty() {
    try {
      if (localStorage.getItem(SEEDED)) return;
      if (readAll().length === 0) {
        SAMPLES.forEach(function (s) { save(s); });
      }
      localStorage.setItem(SEEDED, '1');
    } catch (e) { /* súkromný režim a pod. */ }
  }

  seedIfEmpty();
  addLater();

  global.Store = {
    blank: blank,
    list: list,
    get: get,
    save: save,
    remove: remove,
    restore: restore,
    original: original,
    accompOf: accompOf,
    stylesFor: stylesFor,
    setAccomp: setAccomp,
    styleRows: styleRows,
    setStyleField: setStyleField,
    resolveArtic: resolveArtic,
    slotsFor: slotsFor,
    normalizeSlots: normalizeSlots,
    writtenChords: writtenChords,
    playOrder: playOrder,
    loopOf: loopOf,
    prefs: prefs,
    setPref: setPref,
    exportJSON: exportJSON,
    importJSON: importJSON
  };
})(window);
