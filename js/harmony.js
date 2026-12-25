// harmony.js — „slovník" harmonizácie pre tréning: stupne v tónine, šablóny (typické
// postupy z praxe) po úrovniach, lekcie a pomôcky pre basu. Zdroje: docs/vyskum.md.
// Akordy sú tokeny pre Theory.parseChord (D, h, A7…). Jeden prvok šablóny = jeden takt 2/4.
(function (global) {
  'use strict';

  // Tóniny, v ktorých muzika používateľa hrá najčastejšie — v tomto poradí sa učia.
  const KEY_ORDER = ['D-dur', 'G-dur', 'C-dur', 'a-mol'];
  const MAX_LEVEL = 5;

  // Texty môžu obsahovať značky, ktoré sa nahradia skutočnými akordmi zvolenej tóniny:
  //   {V7} → A7 (v D dur), {V7:3} → tercia toho akordu (Cis), {I:1} → základný tón (D),
  //   {key} → názov tóniny (D dur). Začiatočník tak vidí vždy konkrétne akordy, nie skratky.

  // Stupne: index v stupnici (0 = I), druh akordu, funkcia (T/S/D…), krátky štítok pod akord
  // a popis pre začiatočníka. V mole je stupnica prirodzená (a h c d e f g) — III, VI, VII = C, F, G.
  const DEGREES = {
    dur: {
      'I':   { i: 0, q: 'dur', fn: 'T', chip: 'T', label: 'tonika — domov' },
      'IV':  { i: 3, q: 'dur', fn: 'S', chip: 'S', label: 'subdominanta — odchod z domu' },
      'V7':  { i: 4, q: '7',   fn: 'D', chip: 'D', label: 'dominanta — napätie, vedie domov na {I}' },
      'I7':  { i: 0, q: '7',   fn: 'D→S', chip: '→ {IV}', label: '{I} so septimou — pripraví {IV}' },
      'II7': { i: 1, q: '7',   fn: 'D→D', chip: '→ {V7}', label: 'pripraví dominantu {V7}' },
      'VI7': { i: 5, q: '7',   fn: 'D→ii', chip: '→ {ii}', label: 'pripraví {ii}' },
      'ii':  { i: 1, q: 'mol', fn: 'S', chip: 'S', label: 'príbuzný subdominanty — môže stáť namiesto {IV}' },
      'vi':  { i: 5, q: 'mol', fn: 'T', chip: 'T', label: 'príbuzný toniky' }
    },
    mol: {
      'i':    { i: 0, q: 'mol', fn: 'T', chip: 'T', label: 'tonika (mol) — domov' },
      'iv':   { i: 3, q: 'mol', fn: 'S', chip: 'S', label: 'subdominanta (mol) — odchod z domu' },
      'V7':   { i: 4, q: '7',   fn: 'D', chip: 'D', label: 'dominanta — napätie, vedie domov na {i}' },
      'I7':   { i: 0, q: '7',   fn: 'D→S', chip: '→ {iv}', label: '{i} zmenená na dur so septimou — pripraví {iv}' },
      'III':  { i: 2, q: 'dur', fn: 'P', chip: 'paralela', label: 'paralelná dur — „svetlejší domov"' },
      'VII7': { i: 6, q: '7',   fn: 'D→P', chip: '→ {III}', label: 'pripraví paralelnú dur {III}' },
      'VII':  { i: 6, q: 'dur', fn: 'VII', chip: 'VII.', label: 'VII. stupeň — farba starších piesní' },
      'VI':   { i: 5, q: 'dur', fn: 'VI', chip: 'VI.', label: 'VI. stupeň — farba starších piesní' }
    }
  };

  // Šablóny (postupy z praxe). lv = úroveň, d = stupne po taktoch, tip = vysvetlenie.
  const P = [
    // ---- dur ----
    { id: 'd1a', mode: 'dur', lv: 1, name: 'Domov – napätie – domov', d: ['I', 'V7', 'I', 'I'], tip: 'Začína sa doma na {I}. Potom príde dominanta {V7} — znie napäto, akoby sa pýtala, a chce sa vrátiť. Preto po nej zase {I}.' },
    { id: 'd1b', mode: 'dur', lv: 1, name: 'Koniec frázy: {V7} → {I}', d: ['I', 'I', 'V7', 'I'], tip: 'Na konci frázy kapely takmer vždy zahrajú dominantu a hneď po nej toniku — tu {V7} → {I} (Árendás s. 33–34). Keď počuješ, že fráza končí, priprav si {V7}.' },
    { id: 'd1c', mode: 'dur', lv: 1, name: 'Dominanta na dva takty', d: ['I', 'V7', 'V7', 'I'], tip: 'Keď melódia dlhšie stojí na tónoch dominanty, {V7} trvá dva takty a až potom sa vráti domov na {I}.' },
    { id: 'd1d', mode: 'dur', lv: 1, name: 'Fráza sa zastaví na dominante', d: ['I', 'I', 'V7', 'V7'], tip: 'Prvá fráza piesne často skončí na {V7} — znie to ako otázka. Odpoveďou je ďalšia fráza, ktorá skončí doma na {I}.' },
    { id: 'd1e', mode: 'dur', lv: 1, name: 'Pieseň na dva akordy', d: ['I', 'I', 'V7', 'V7', 'V7', 'V7', 'I', 'I'], tip: 'Veľa jednoduchých piesní si vystačí s dvoma akordmi: {I} (domov) a {V7} (napätie).' },
    { id: 'd2a', mode: 'dur', lv: 2, name: 'Domov – odchod – napätie – domov', d: ['I', 'IV', 'V7', 'I'], tip: 'Najčastejší postup v ľudovkách: {I} → {IV} → {V7} → {I}. Subdominanta {IV} odíde z domu, dominanta {V7} ťa vráti.' },
    { id: 'd2b', mode: 'dur', lv: 2, name: 'Odbočka na {IV}, zastavenie na {V7}', d: ['I', 'IV', 'I', 'V7'], tip: 'Fráza odbočí na {IV}, vráti sa na {I} a zastaví sa na {V7} — pieseň pokračuje ďalšou frázou.' },
    { id: 'd2c', mode: 'dur', lv: 2, name: 'Domov – odchod – domov', d: ['I', 'IV', 'IV', 'I'], tip: 'Zo subdominanty {IV} sa dá vrátiť aj priamo domov na {I}, bez dominanty.' },
    { id: 'd2d', mode: 'dur', lv: 2, name: 'Každý akord dva takty', d: ['I', 'I', 'IV', 'IV', 'V7', 'V7', 'I', 'I'], tip: '{I}, {IV}, {V7}, {I} — každý dva takty. Tak to býva v pomalších piesňach.' },
    { id: 'd2e', mode: 'dur', lv: 2, name: 'Dvakrát {I} – {IV} – {V7} – {I}', d: ['I', 'IV', 'V7', 'I', 'I', 'IV', 'V7', 'I'], tip: 'Rýchlejšie striedanie — akord sa mení v každom takte.' },
    { id: 'd3a', mode: 'dur', lv: 3, name: 'Cez {I7} do {IV}', d: ['I7', 'IV', 'V7', 'I'], tip: '{I7} je {I} s pridaným tónom (7). Ten tón ťahá ďalej — do {IV}. Muzikanti takto „pripravia" akord, do ktorého idú (Pávai s. 343–344).' },
    { id: 'd3b', mode: 'dur', lv: 3, name: '{I} → {I7} → {IV}', d: ['I', 'I7', 'IV', 'I'], tip: 'Keď sa ide z domova na {IV}, často sa najprv zahrá {I7} — je to dominanta pre {IV}.' },
    { id: 'd3c', mode: 'dur', lv: 3, name: 'Dlhší postup cez {I7}', d: ['I', 'I7', 'IV', 'IV', 'I', 'V7', 'I', 'I'], tip: '{I7} pripraví {IV}; na konci sa ide domov ako vždy cez {V7}.' },
    { id: 'd4a', mode: 'dur', lv: 4, name: 'Stredná časť v tónine {IV}', d: ['IV', 'I7', 'IV', 'IV', 'V7', 'V7', 'I', 'I'], tip: 'Veľa slovenských piesní má tri časti: doma – inde – doma. Stredná časť sa presunie do tóniny {IV} (jej dominanta je {I7}) a domov sa vráti cez {V7} (Garaj s. 405–406).' },
    { id: 'd4b', mode: 'dur', lv: 4, name: 'Striedanie {I7} a {IV}', d: ['I7', 'IV', 'I7', 'IV'], tip: 'V strednej časti sa {IV} správa ako nový domov a {I7} ako jeho dominanta.' },
    { id: 'd5a', mode: 'dur', lv: 5, name: 'Dominanta pred dominantou', d: ['I', 'II7', 'V7', 'I'], tip: 'Aj pred {V7} sa dá zahrať jej vlastná dominanta — {II7}. Napätie je ešte silnejšie.' },
    { id: 'd5b', mode: 'dur', lv: 5, name: 'Reťaz dominánt', d: ['I', 'VI7', 'ii', 'V7', 'I'], tip: 'Mestský rómsky štýl: pred každý akord jeho dominanta — {VI7} vedie do {ii}, ten do {V7} a domov (Pávai s. 343–345). Na dedinách sa to hrá striedmejšie.' },
    { id: 'd5c', mode: 'dur', lv: 5, name: '{ii} namiesto {IV}', d: ['I', 'ii', 'V7', 'I'], tip: '{ii} je príbuzný akord subdominanty — môže stáť na jej mieste pred {V7}.' },
    // ---- mol ----
    { id: 'm1a', mode: 'mol', lv: 1, name: 'Domov – napätie – domov', d: ['i', 'V7', 'i', 'i'], tip: 'Domov je tu molový akord {i}. Dominanta {V7} je aj v mole durová — jej tón {V7:3} je o poltón pod {i:1} a ťahá domov.' },
    { id: 'm1b', mode: 'mol', lv: 1, name: 'Koniec frázy: {V7} → {i}', d: ['i', 'i', 'V7', 'i'], tip: 'Na konci frázy takmer vždy dominanta a po nej tonika — tu {V7} → {i} (Árendás s. 33–34).' },
    { id: 'm1c', mode: 'mol', lv: 1, name: 'Dominanta na dva takty', d: ['i', 'V7', 'V7', 'i'], tip: '{V7} môže trvať dva takty, kým sa vráti domov na {i}.' },
    { id: 'm1d', mode: 'mol', lv: 1, name: 'Fráza sa zastaví na dominante', d: ['i', 'i', 'V7', 'V7'], tip: 'Prvá fráza skončí na {V7} — ako otázka. Odpoveď skončí doma na {i}.' },
    { id: 'm1e', mode: 'mol', lv: 1, name: 'Pieseň na dva akordy', d: ['i', 'i', 'V7', 'V7', 'V7', 'V7', 'i', 'i'], tip: '{i} (domov) a {V7} (napätie) stačia na veľa piesní.' },
    { id: 'm2a', mode: 'mol', lv: 2, name: 'Domov – odchod – napätie – domov', d: ['i', 'iv', 'V7', 'i'], tip: '{i} → {iv} → {V7} → {i}. Subdominanta je v mole tiež molová ({iv}), dominanta durová ({V7}).' },
    { id: 'm2b', mode: 'mol', lv: 2, name: 'Odbočka na {iv}, zastavenie na {V7}', d: ['i', 'iv', 'i', 'V7'], tip: 'Fráza odbočí na {iv}, vráti sa na {i} a zastaví sa na {V7}.' },
    { id: 'm2c', mode: 'mol', lv: 2, name: 'Domov – odchod – domov', d: ['i', 'iv', 'iv', 'i'], tip: 'Z {iv} sa dá vrátiť priamo domov na {i}.' },
    { id: 'm2d', mode: 'mol', lv: 2, name: 'Každý akord dva takty', d: ['i', 'i', 'iv', 'iv', 'V7', 'V7', 'i', 'i'], tip: '{i}, {iv}, {V7}, {i} — každý dva takty.' },
    { id: 'm3a', mode: 'mol', lv: 3, name: 'Cez {I7} do {iv}', d: ['I7', 'iv', 'V7', 'i'], tip: '{I7} je {i}, ktorá sa zmenila na dur s pridaným tónom (7) — a tým ťahá do {iv} (Pávai s. 343–344).' },
    { id: 'm3b', mode: 'mol', lv: 3, name: '{i} → {I7} → {iv}', d: ['i', 'I7', 'iv', 'i'], tip: 'Keď sa ide z domova na {iv}, často sa najprv zahrá {I7}.' },
    { id: 'm3c', mode: 'mol', lv: 3, name: 'Dlhší postup cez {I7}', d: ['i', 'I7', 'iv', 'iv', 'i', 'V7', 'i', 'i'], tip: '{I7} pripraví {iv}, na konci ostáva {V7} → {i}.' },
    { id: 'm4a', mode: 'mol', lv: 4, name: 'Skok do paralelnej dur {III}', d: ['i', 'VII7', 'III', 'III'], tip: 'Staršie piesne sa radi „rozsvietia": presunú sa do durovej tóniny {III}, ktorá má rovnaké tóny ako {key} (Garaj s. 407). Do {III} sa ide cez jej dominantu {VII7}.' },
    { id: 'm4b', mode: 'mol', lv: 4, name: 'Z {III} späť domov', d: ['III', 'VII7', 'III', 'V7', 'i'], tip: 'Z paralelnej dur {III} sa vráti cez dominantu {V7} domov na {i}.' },
    { id: 'm4c', mode: 'mol', lv: 4, name: '{i} – {III} – {V7} – {i}', d: ['i', 'III', 'V7', 'i'], tip: 'Paralelná dur {III} sa strieda s dominantou molu {V7}.' },
    { id: 'm5a', mode: 'mol', lv: 5, name: 'Farba {VI}', d: ['i', 'VI', 'V7', 'i'], tip: '{VI} pred dominantou — farba starších piesní (Avasi podľa Árendása s. 32).' },
    { id: 'm5b', mode: 'mol', lv: 5, name: '{VII} a paralela {III}', d: ['i', 'VII', 'III', 'V7', 'i'], tip: '{VII} → {III} → {V7} → {i}: starší, „prirodzený" mol.' },
    { id: 'm5c', mode: 'mol', lv: 5, name: 'Reťaz do paralely {III}', d: ['i', 'iv', 'VII7', 'III'], tip: '{i} – {iv} – {VII7} – {III}: každý akord pripravuje ďalší, až prídeš do paralelnej dur.' }
  ];

  const LEVELS = {
    1: { name: 'Domov a napätie (tonika, dominanta)' },
    2: { name: 'Odchod z domu (subdominanta)' },
    3: { name: 'Akord, ktorý pripraví ďalší' },
    4: { name: 'Stredná časť a paralela' },
    5: { name: 'Ďalšie farby' }
  };

  // Lekcie pre začiatočníka (zobrazia sa pri odomknutí a v prehľade).
  const LESSONS = {
    dur: {
      1: ['Každá pieseň má svoj „domov" — akord, na ktorom začína a končí. Volá sa tonika (T). V {key} je to {I}.',
          'Druhý najdôležitejší akord je dominanta (D) — v {key} je to {V7}. Znie napäto, akoby sa pýtal, a chce sa vrátiť domov.',
          'Číslo 7 pri akorde ({V7}) znamená pridaný tón (septimu), ktorý napätie ešte zosilní. Kontra ho hrá, preto sa dominanta hrá takmer vždy so 7.',
          'Na konci frázy kapela takmer vždy zahrá {V7} → {I}. Keď počuješ, že fráza končí, čakaj dominantu.',
          'Basa pri {V7} nehrá {V7:1}, ale {V7:3} — tón o poltón pod {I:1}, ktorý ťahá domov.'],
      2: ['Tretí akord je subdominanta (S) — v {key} je to {IV}. Odchádza z domu, pieseň sa ňou „otvorí".',
          'Najčastejší postup v ľudovkách: {I} → {IV} → {V7} → {I} (domov – odchod – napätie – domov).',
          'Po {IV} príde takmer vždy {V7} alebo návrat na {I}. Naopak (z {V7} na {IV}) sa ide zriedka.',
          'V rýchlej piesni sa akordy menia menej často, v pomalej častejšie (Árendás s. 33).'],
      3: ['Pred akord, do ktorého ideš, sa dá zahrať jeho vlastná dominanta. Do {IV} vedie {I7}.',
          '{I7} je {I} s pridaným tónom (7) — ten tón ťahá do {IV}. Muzikanti to robia veľmi často.',
          'Basa pri {I7} hrá {I7:3} — tón o poltón pod {IV:1}.',
          'Muzikanti harmóniu nevymýšľajú zakaždým nanovo — majú v hlave naučené postupy (šablóny) a vyberú ten správny (Árendás s. 31). Presne to tu trénuješ.'],
      4: ['Veľa slovenských piesní má tri časti: doma – inde – doma (Garaj s. 405–406).',
          'Stredná časť sa presunie do tóniny {IV}. Jej domovom je {IV} a jej dominantou {I7}.',
          'Domov do {key} sa vráti cez {V7}.'],
      5: ['Aj pred dominantu {V7} sa dá zahrať jej dominanta — {II7}.',
          'Mestskí rómski muzikanti dávajú dominantu pred každý akord (Pávai s. 343–345). V dedinských kapelách sa to hrá menej.',
          '{ii} môže zastúpiť subdominantu {IV}.']
    },
    mol: {
      1: ['Molová pieseň má domov v molovom akorde — v {key} je to {i} (malé písmeno = mol).',
          'Dominanta je aj v mole durová so 7: {V7}. Jej tón {V7:3} je o poltón pod {i:1} a ťahá domov — basa hrá práve ten.',
          'Na konci frázy takmer vždy {V7} → {i}.'],
      2: ['Subdominanta je v mole tiež molová: {iv}. Odchádza z domu.',
          'Základný postup: {i} → {iv} → {V7} → {i}.'],
      3: ['Do {iv} vedie {I7} — domov sa na chvíľu zmení na dur so 7, aby ťahal do {iv}.',
          'Basa pri {I7} hrá {I7:3} — tón o poltón pod {iv:1}.'],
      4: ['Staršie piesne sa radi presunú do paralelnej dur — {III}. Má rovnaké tóny ako {key}, ale znie svetlejšie (Garaj s. 407).',
          'Do {III} sa ide cez {VII7}, späť domov cez {V7}.'],
      5: ['{VI} a {VII} sú farby starších piesní.',
          'Reťaz {i} – {iv} – {VII7} – {III}: každý akord pripravuje ďalší.']
    }
  };

  function keyOf(keyId) { return global.Theory.getKey(keyId); }
  function modeOf(keyId) { return keyOf(keyId).mode === 'mol' ? 'mol' : 'dur'; }

  // Stupeň → token akordu v tónine (napr. 'V7' v D dur → 'A7').
  function token(keyId, deg) {
    const key = keyOf(keyId);
    const info = DEGREES[key.mode === 'mol' ? 'mol' : 'dur'][deg];
    if (!info) return null;
    const name = key.scale[info.i].name;
    if (info.q === 'mol') return name.toLowerCase();
    if (info.q === '7') return name + '7';
    return name;
  }
  function realize(keyId, degs) { return degs.map(function (d) { return token(keyId, d); }); }
  function degreeInfo(keyId, deg) { return DEGREES[modeOf(keyId)][deg] || null; }

  // Nahradí značky {V7}, {V7:3}, {I:1}, {key} skutočnými akordmi / tónmi tóniny.
  function text(keyId, str) {
    return String(str || '').replace(/\{([A-Za-z0-9]+)(?::([13]))?\}/g, function (m, deg, part) {
      if (deg === 'key') return keyOf(keyId).display;
      const tok = token(keyId, deg);
      if (!tok) return m;
      if (!part) return tok;
      const ch = global.Theory.parseChord(tok);
      return part === '1' ? ch.notes[0].name : ch.notes[1].name;
    });
  }
  // Štítok pod akordom (T, S, D, „→ G"…) a popis pre začiatočníka.
  function chipLabel(keyId, deg) { const i = degreeInfo(keyId, deg); return i ? text(keyId, i.chip) : ''; }
  function describe(keyId, deg) { const i = degreeInfo(keyId, deg); return i ? text(keyId, i.label) : ''; }
  function lesson(keyId, lv) { return LESSONS[modeOf(keyId)][lv].map(function (t) { return text(keyId, t); }); }

  function patterns(keyId, maxLevel, minLevel) {
    const mode = modeOf(keyId);
    return P.filter(function (p) { return p.mode === mode && p.lv <= maxLevel && p.lv >= (minLevel || 1); });
  }
  function byId(id) { return P.find(function (p) { return p.id === id; }) || null; }

  // Stupne, ktoré sa na danej úrovni používajú (možnosti odpovedí).
  function vocab(keyId, level) {
    const seen = [];
    patterns(keyId, level).forEach(function (p) { p.d.forEach(function (d) { if (seen.indexOf(d) === -1) seen.push(d); }); });
    return seen;
  }
  // Šablóny zhodné so sekvenciou stupňov (pre uznanie viacerých správnych odpovedí).
  function matching(keyId, level, degs) {
    return patterns(keyId, level).filter(function (p) { return p.d.length === degs.length && p.d.every(function (d, i) { return d === degs[i]; }); });
  }
  // Pokračovania danej začiatočnej postupnosti podľa knižnice.
  function continuations(keyId, level, prefix) {
    const out = {};
    patterns(keyId, level).forEach(function (p) {
      if (p.d.length <= prefix.length) return;
      for (let i = 0; i < prefix.length; i++) if (p.d[i] !== prefix[i]) return;
      const nx = p.d[prefix.length];
      (out[nx] = out[nx] || []).push(p);
    });
    return out;
  }

  // ---- basa ----
  // Basový tón akordu podľa praxe: základný tón, pri X7 tercia (citlivý tón).
  function bassPc(chord) {
    if (chord.has7) return chord.notes[1].pc;
    if (chord.quality === 'dim') return chord.notes[2].pc;
    return chord.notes[0].pc;
  }
  // Tóny stupnice tóniny (pre stupnicové prechody; v mole aj citlivý tón).
  function scalePcs(keyId) {
    const key = keyOf(keyId);
    const s = key.scale.map(function (n) { return n.pc; });
    if (key.mode === 'mol') s.push((key.tonicPc + 11) % 12);
    return s;
  }
  // Názov tónu v kontexte: prirodzený tón → písmeno; inak podľa akordov/stupnice;
  // inak zvýšený (príchod zdola, dir 'up') alebo znížený (zhora, dir 'down').
  const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
  const LPC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11 };
  const LOWER = { C: 'Ces', D: 'Des', E: 'Es', F: 'Fes', G: 'Ges', A: 'As', H: 'B' };
  function spellPc(pc, ctxNotes, dir) {
    for (let i = 0; i < LET.length; i++) if (LPC[LET[i]] === pc) return LET[i];
    const hit = (ctxNotes || []).find(function (n) { return n && n.pc === pc; });
    if (hit) return hit.name;
    for (let i = 0; i < LET.length; i++) {
      if (dir === 'down' && (LPC[LET[i]] + 11) % 12 === pc) return LOWER[LET[i]];
      if (dir !== 'down' && (LPC[LET[i]] + 1) % 12 === pc) return LET[i] + 'is';
    }
    return global.Theory.pcName(pc);
  }

  // Možnosti tónu basy na 2. dobu taktu akordu X pred akordom Y (prechody).
  //   none = bez prechodu (opakuje základný tón), fifth = kvinta, scale = stupnicový krok
  //   k ďalšiemu basu, chrom = chromatický príchod o poltón, lead = tercia dominanty.
  function passingOptions(keyId, X, Y) {
    const rootX = X.notes[0].pc, target = Y.notes[0].pc; // ďalší takt začína základným tónom
    const up = ((target - rootX) % 12 + 12) % 12 <= 6; // smer kratšej cesty
    const sc = scalePcs(keyId);
    let scale = null;
    for (let k = 1; k <= 2 && scale == null; k++) {
      const pc = ((target + (up ? -k : k)) % 12 + 12) % 12;
      if (sc.indexOf(pc) !== -1 && pc !== target) scale = pc;
    }
    if (scale === rootX) scale = null; // akordy idú po stupnici hneď vedľa — niet medzi nimi kroku
    const chrom = ((target + (up ? -1 : 1)) % 12 + 12) % 12;
    const key = keyOf(keyId);
    const ctx = X.notes.concat(Y.notes, key.scale);
    if (key.mode === 'mol') ctx.push({ pc: (key.tonicPc + 11) % 12, name: key.scale[6].letter + 'is' });
    const dir = up ? 'up' : 'down';
    const out = [
      { id: 'none', label: 'zostane na mieste', pc: rootX, name: X.notes[0].name },
      { id: 'fifth', label: 'skok na kvintu akordu', pc: X.notes[2].pc, name: X.notes[2].name }
    ];
    if (scale != null) out.push({ id: 'scale', label: 'krok po stupnici', pc: scale, name: spellPc(scale, ctx, dir) });
    out.push({ id: 'chrom', label: 'poltón pred cieľom', pc: chrom, name: spellPc(chrom, X.notes.concat(Y.notes), dir) });
    if (X.has7) out.push({ id: 'lead', label: 'vedúci tón dominanty', pc: X.notes[1].pc, name: X.notes[1].name });
    return out;
  }

  global.Harmony = {
    KEY_ORDER: KEY_ORDER,
    MAX_LEVEL: MAX_LEVEL,
    LEVELS: LEVELS,
    LESSONS: LESSONS,
    DEGREES: DEGREES,
    modeOf: modeOf,
    token: token,
    realize: realize,
    degreeInfo: degreeInfo,
    text: text,
    chipLabel: chipLabel,
    describe: describe,
    lesson: lesson,
    patterns: patterns,
    byId: byId,
    vocab: vocab,
    matching: matching,
    continuations: continuations,
    bassPc: bassPc,
    spellPc: spellPc,
    passingOptions: passingOptions
  };
})(window);
