// theory.js — slovník akordov a tóniny.
// Berie náš zápis (g6, A0, Cis0) aj zápis z nôt (Gm6, Adim, C#dim); ukazuje vždy náš.
// Veľké písmeno = dur, malé = mol, 7 = malá septima, 0 = zmenšený, B = b♭, H = h.
(function (global) {
  'use strict';

  const ROOTS = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
  const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
  function mod(x) { return ((x % 12) + 12) % 12; }

  // Tóny akordu: [posun písmena, poltóny, rola, názov roly]. Rola určuje farbu na hmatníku
  // a výber dvojhmatu; „Septima" je štvrtý tón akordu (aj sexta), „Tercia" aj kvarta pri sus4.
  const ROOT = [0, 0, 'Základný tón', 'základný tón'];
  const MAJ3 = [2, 4, 'Tercia', 'tercia'], MIN3 = [2, 3, 'Tercia', 'tercia'];
  const FIFTH = [4, 7, 'Kvinta', 'kvinta'], DIM5 = [4, 6, 'Kvinta', 'zmenšená kvinta'];
  const SEVENTH = [6, 10, 'Septima', 'septima'], SIXTH = [5, 9, 'Septima', 'sexta'];

  function low(r) { return r.toLowerCase(); }
  // Druhy akordov: zápis u nás, zápis v notách, celý názov, tóny a prípony, ktoré sa dajú napísať.
  const KINDS = {
    dur:  { label: 'Dur', token: function (r) { return r; }, sheet: '', name: function (r) { return r + ' dur'; },
            tones: [ROOT, MAJ3, FIFTH], typed: ['dur', 'maj'] },
    mol:  { label: 'Mol', token: low, sheet: 'm', name: function (r) { return low(r) + ' mol'; },
            tones: [ROOT, MIN3, FIFTH], typed: ['m', 'mi', 'mol', 'min', '-'] },
    dur7: { label: 'Dur 7', token: function (r) { return r + '7'; }, sheet: '7', name: function (r) { return r + ' dur so septimou'; },
            tones: [ROOT, MAJ3, FIFTH, SEVENTH], typed: ['7'] },
    mol7: { label: 'Mol 7', token: function (r) { return low(r) + '7'; }, sheet: 'm7', name: function (r) { return low(r) + ' mol so septimou'; },
            tones: [ROOT, MIN3, FIFTH, SEVENTH], typed: ['m7', 'mi7', 'mol7', 'min7', '-7'] },
    mol6: { label: 'Mol 6', token: function (r) { return low(r) + '6'; }, sheet: 'm6', name: function (r) { return low(r) + ' mol so sextou'; },
            tones: [ROOT, MIN3, FIFTH, SIXTH], typed: ['m6', 'mi6', 'mol6', 'min6', '-6'] },
    dim:  { label: 'Zmenšený', token: function (r) { return r + '0'; }, sheet: 'dim', name: function (r) { return r + ' zmenšený'; },
            tones: [ROOT, MIN3, DIM5], typed: ['0', '°', 'o', 'dim', 'zm', 'zmenšený'] },
    dur6: { label: 'Dur 6', token: function (r) { return r + '6'; }, sheet: '6', name: function (r) { return r + ' dur so sextou'; },
            tones: [ROOT, MAJ3, FIFTH, SIXTH], typed: ['6'] },
    dim7: { label: 'Zmenšený 7', token: function (r) { return r + 'dim7'; }, sheet: 'dim7', name: function (r) { return r + ' zmenšený so septimou'; },
            tones: [ROOT, MIN3, DIM5, [6, 9, 'Septima', 'zmenšená septima']], typed: ['dim7', '07', '°7', 'o7'] },
    maj7: { label: 'Maj 7', token: function (r) { return r + 'maj7'; }, sheet: 'maj7', name: function (r) { return r + ' dur s veľkou septimou'; },
            tones: [ROOT, MAJ3, FIFTH, [6, 11, 'Septima', 'veľká septima']], typed: ['maj7', 'major7', '7maj', 'j7', 'δ'] },
    aug:  { label: 'Zväčšený', token: function (r) { return r + '+'; }, sheet: 'aug', name: function (r) { return r + ' zväčšený'; },
            tones: [ROOT, MAJ3, [4, 8, 'Kvinta', 'zväčšená kvinta']], typed: ['+', 'aug', '5+', 'zv', 'zväčšený'] },
    sus4: { label: 'Sus 4', token: function (r) { return r + 'sus4'; }, sheet: 'sus4', name: function (r) { return r + ' s kvartou namiesto tercie'; },
            tones: [ROOT, [3, 5, 'Tercia', 'kvarta'], FIFTH], typed: ['sus4', 'sus', '4'] }
  };
  const KIND_IDS = Object.keys(KINDS);

  // Slovenský názov tónu podľa písmena. Dvojité posuvky by začiatočníka len zmiatli,
  // preto sa taký tón volá jednoducho (Es0 má A, nie Heses).
  function noteName(letter, pc) {
    let d = mod(pc - LETTER_PC[letter]);
    if (d > 6) d -= 12;
    if (d > 1 || d < -1) return ROOTS[mod(pc)];
    const L = LETTERS[letter];
    if (d === 1) return L + 'is';
    if (d === 0) return L;
    if (L === 'H') return 'B';
    return L === 'E' || L === 'A' ? L + 's' : L + 'es';
  }

  // Rozloží napísaný akord na základný tón a zvyšok (príponu).
  function readRoot(text) {
    const m = /^([A-Ha-h])(is|#|♯|es|b|♭|s(?!us))?\s*(.*)$/.exec(String(text || '').trim());
    if (!m) return null;
    let L = m[1].toUpperCase();
    let d = !m[2] ? 0 : (/is|#|♯/.test(m[2]) ? 1 : -1);
    if (L === 'B') { // B = znížené H
      if (d === 1) return null;
      L = 'H'; d = -1;
    }
    if (m[2] === 's' && L !== 'E' && L !== 'A') return null; // len Es a As
    return { letter: LETTERS.indexOf(L), alt: d, lower: m[1] !== m[1].toUpperCase(), rest: m[3].replace(/\s+/g, '') };
  }

  function build(root, kind) {
    const K = KINDS[kind];
    const pc0 = mod(LETTER_PC[root.letter] + root.alt);
    const name = noteName(root.letter, pc0);
    const sheetRoot = root.letter === 6 && root.alt === -1 ? 'B♭'
      : LETTERS[root.letter] + (root.alt === 1 ? '#' : root.alt === -1 ? '♭' : '');
    const notes = K.tones.map(function (t) {
      const pc = mod(pc0 + t[1]);
      return { name: noteName((root.letter + t[0]) % 7, pc), pc: pc, role: t[2], roleName: t[3] };
    });
    return {
      token: K.token(name), sheet: sheetRoot + K.sheet, name: K.name(name), kind: kind,
      notes: notes, root: notes[0], third: notes[1], fifth: notes[2], seventh: notes[3] || null
    };
  }

  // Z textu zostaví akord, alebo vráti null, keď ho nepozná.
  function parseChord(text) {
    const r = readRoot(text);
    if (!r) return null;
    const q = r.rest === 'M7' ? 'maj7' : r.rest.toLowerCase();
    if (!q) return build(r, r.lower ? 'mol' : 'dur');
    if (r.lower && (q === '7' || q === '6')) return build(r, 'mol' + q);
    const kind = KIND_IDS.find(function (k) { return KINDS[k].typed.indexOf(q) !== -1; });
    return kind ? build(r, kind) : null;
  }
  // Akord v našom zápise; čo nepozná, nechá tak.
  function clean(text) {
    const c = parseChord(text);
    return c ? c.token : String(text || '').trim();
  }
  function tokenFor(rootName, kind) { return KINDS[kind].token(rootName); }

  // Ponuka pri písaní: najprv napísaný akord, potom jeho príbuzní.
  function suggest(text) {
    const t = String(text || '').trim();
    const r = readRoot(t);
    if (!t || !r) return [];
    const hit = parseChord(t);
    const q = r.rest.toLowerCase();
    const starts = function (k) { return KINDS[k].typed.some(function (z) { return z.indexOf(q) === 0; }); };
    if (!hit && !KIND_IDS.some(starts)) return [];
    const name = build(r, 'dur').notes[0].name;
    const kinds = hit || !q ? KIND_IDS : KIND_IDS.slice().sort(function (a, b) { return starts(b) - starts(a); });
    const out = hit ? [hit.token] : [];
    const add = function (rootName, list) {
      list.forEach(function (k) {
        const tok = build(readRoot(rootName), k).token;
        if (out.indexOf(tok) === -1) out.push(tok);
      });
    };
    // samotné písmeno: ponúkni aj susedov (F → Fis)
    const near = t.length === 1 ? ROOTS.filter(function (y) { return y.length > 1 && y[0] === name[0]; }) : [];
    add(name, near.length ? kinds.slice(0, 6) : kinds);
    near.forEach(function (y) { add(y, ['dur', 'mol', 'dur7', 'dim']); });
    add(name, kinds);
    return out.slice(0, 12);
  }

  // Tóniny a ich akordy: najprv tri hlavné (T, S, D7), potom ostatné stupne.
  const KEYS = [
    ['C-dur', 'C dur', 'C F G7 d e a H0'], ['G-dur', 'G dur', 'G C D7 a h e Fis0'],
    ['D-dur', 'D dur', 'D G A7 e fis h Cis0'], ['A-dur', 'A dur', 'A D E7 h cis fis Gis0'],
    ['E-dur', 'E dur', 'E A H7 fis gis cis Dis0'], ['F-dur', 'F dur', 'F B C7 g a d E0'],
    ['B-dur', 'B dur', 'B Es F7 c d g A0'], ['a-mol', 'a mol', 'a d E7 H0 C F G'],
    ['e-mol', 'e mol', 'e a H7 Fis0 G C D'], ['d-mol', 'd mol', 'd g A7 E0 F B C'],
    ['g-mol', 'g mol', 'g c D7 A0 B Es F'], ['h-mol', 'h mol', 'h e Fis7 Cis0 D G A'],
    ['fis-mol', 'fis mol', 'fis h Cis7 Gis0 A D E'], ['c-mol', 'c mol', 'c f G7 D0 Es As B']
  ].map(function (k) { return { id: k[0], display: k[1], chords: k[2].split(' ') }; });
  // Tóniny navyše len na preladenie piesne, aby sa dalo ísť do všetkých dvanástich.
  const FAR = ['Des-dur', 'Es-dur', 'Fis-dur', 'As-dur', 'H-dur', 'cis-mol', 'es-mol', 'f-mol', 'gis-mol', 'b-mol']
    .map(function (id) { return { id: id, display: id.replace('-', ' '), chords: [] }; });
  function getKey(id) {
    return KEYS.concat(FAR).find(function (k) { return k.id === id; }) || KEYS[0];
  }

  // ---- preladenie do inej tóniny ----
  function tonic(id) {
    const r = readRoot(id.split('-')[0]);
    return { letter: r.letter, pc: mod(LETTER_PC[r.letter] + r.alt) };
  }
  // Tóniny, do ktorých sa dá pieseň preladiť: všetky durové alebo všetky molové, od C hore.
  function keysLike(id) {
    const mode = id.split('-')[1];
    return KEYS.concat(FAR).filter(function (k) { return k.id.split('-')[1] === mode; })
      .sort(function (a, b) { return tonic(a.id).pc - tonic(b.id).pc; });
  }
  function shift(from, to) { return mod(tonic(to).pc - tonic(from).pc); }
  // Akord preladený z tóniny do tóniny. Názov ide podľa písmen (z D do Es: Fis7 → G7),
  // len Ces, Fes, Eis a His píše jednoducho H, E, F, C.
  function transpose(token, from, to) {
    const c = parseChord(token);
    if (!c) return token;
    const a = tonic(from), b = tonic(to), pc = mod(c.root.pc + b.pc - a.pc);
    let name = noteName((readRoot(c.token).letter + b.letter - a.letter + 7) % 7, pc);
    if (/^(Ces|Fes|Eis|His)$/.test(name)) name = ROOTS[pc];
    return build(readRoot(name), c.kind).token;
  }

  global.Theory = {
    ROOTS: ROOTS, KINDS: KINDS, KEYS: KEYS,
    getKey: getKey, keysLike: keysLike, shift: shift, transpose: transpose, parseChord: parseChord, clean: clean, tokenFor: tokenFor, suggest: suggest
  };
})(window);
