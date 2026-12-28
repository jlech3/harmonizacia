// bass.js — čo a kde hrá kontrabas. Basa hrá JEDEN tón na akord; ktorý, to určuje druh
// akordu a postup (tones), miesto na hmatníku volíme tak, aby ruka zbytočne nebehala.
// V nízkych polohách používa kontrabas prsty 1 – 2 – 4 (Simandl); ruka pokrýva
// celý tón: 1. prst → +0, 2. prst → +1, 4. prst → +2 poltóna.
(function (global) {
  'use strict';

  const BASS = 'kontrabas';
  const MAX_SEMI = 7; // držíme sa nízkych polôh (ľudová hra)
  const HOME = 2;     // domáca poloha ruky (1. prst zhruba na 2. poltóne)

  // Prst podľa vzdialenosti tónu od polohy ruky (rel = poltón − handLoc).
  function fingerFor(rel) {
    if (rel === 0) return 1;
    if (rel === 1) return 2;
    if (rel === 2) return 4;
    return null;
  }

  // ---- Ktorý tón akordu basa hrá ----
  // Obyčajný akord → základný tón, dur 7 → tercia (citlivý tón, D7 → Fis).
  // Pri týchto druhoch rozhoduje postup: ak niektorý tón akordu leží ako krok (tón alebo
  // poltón) medzi predošlým a nasledujúcim basovým tónom, hrá sa ten; inak základný tón.
  // Napr. g – A0 – g6 – H0 – c → G A B H C, ale E – A0 – D → E Es D.
  const STEPPING = { dim: 1, dim7: 1, mol6: 1, mol7: 1, dur6: 1, maj7: 1 };

  function defaultTone(chord) { return chord.kind === 'dur7' ? chord.third : chord.root; }

  // Najkratšia cesta medzi dvoma tónmi v poltónoch (−5 … 6).
  function dist(a, b) {
    const d = (((b - a) % 12) + 12) % 12;
    return d > 6 ? d - 12 : d;
  }
  function isStep(d) { return Math.abs(d) === 1 || Math.abs(d) === 2; }

  // Ako dobre sa tón n hodí do akordu ch medzi basové tóny prev a next (null = okraj piesne).
  function toneScore(ch, prevCh, prev, n, next) {
    const isRoot = n.pc === ch.root.pc;
    const base = isRoot ? 0.1 : 0;
    const a = prev ? dist(prev.pc, n.pc) : 0, b = next ? dist(n.pc, next.pc) : 0;
    if (isStep(a) && isStep(b) && (a > 0) === (b > 0)) return 2 + base;
    // ten istý akord s pridaným tónom (g → g7, c7 → c6): basa zíde na pridaný tón
    if (ch.seventh && n.pc === ch.seventh.pc && prevCh && prevCh.root.pc === ch.root.pc && isStep(a)) return 1;
    return isRoot ? base : -10;
  }

  // Vlastný výber: „struna:poltón" (tón aj miesto), v starších piesňach len pitch class.
  function readPick(p) {
    if (p == null) return null;
    const m = /^(\d):(\d+)$/.exec(p);
    if (!m) return { pc: +p, key: null };
    const s = global.Instruments.INSTRUMENTS[BASS].strings[+m[1]];
    return s ? { pc: (s.pc + +m[2]) % 12, key: p } : null;
  }
  function pickPc(p) { const r = readPick(p); return r ? r.pc : null; }
  function placeKey(p) { return p.stringIndex + ':' + p.semis; }

  // Basový tón pre každý akord. picks[i] = pitch class, ktorý si používateľ vybral sám.
  function tones(chords, picks) {
    const N = chords.length;
    if (!N) return [];
    const opts = chords.map(function (c, i) {
      const pick = picks && picks[i] != null ? c.notes.find(function (n) { return n.pc === picks[i]; }) : null;
      return pick ? [pick] : (STEPPING[c.kind] ? c.notes : [defaultTone(c)]);
    });
    const score = function (i, prev, n, next) {
      return opts[i].length === 1 ? 0 : toneScore(chords[i], chords[i - 1], prev, n, next);
    };
    // Stav = dvojica (predošlý tón, terajší tón); skóre akordu sa pripočíta, keď je známy ďalší.
    let states = opts[0].map(function (n) { return { prev: null, cur: n, sum: 0, from: null }; });
    for (let i = 1; i < N; i++) {
      const next = [];
      opts[i].forEach(function (n) {
        const best = {};
        states.forEach(function (s) {
          const sum = s.sum + score(i - 1, s.prev, s.cur, n), k = s.cur.pc;
          if (!best[k] || sum > best[k].sum) best[k] = { prev: s.cur, cur: n, sum: sum, from: s };
        });
        Object.keys(best).forEach(function (k) { next.push(best[k]); });
      });
      states = next;
    }
    let end = null, top = -Infinity;
    states.forEach(function (s) {
      const total = s.sum + score(N - 1, s.prev, s.cur, null);
      if (total > top) { top = total; end = s; }
    });
    const out = new Array(N);
    for (let i = N - 1; i >= 0; i--) { out[i] = end.cur; end = end.from; }
    return out;
  }

  // Tón na hmatníku. Zmenšenú kvintu voláme jednoducho (Cis, H), nie Des či Ces.
  function toneNote(chord, n) {
    const simple = n === chord.fifth && (chord.kind === 'dim' || chord.kind === 'dim7');
    return { name: simple ? global.Theory.ROOTS[n.pc] : n.name, pc: n.pc, role: n.role };
  }

  function make(si, sName, semis, finger, isOpen, handLoc, note) {
    return {
      stringIndex: si, stringName: sName, semis: semis,
      finger: finger, isOpen: isOpen, handLoc: handLoc,
      note: note.name, pc: note.pc, role: note.role,
      midi: global.Instruments.INSTRUMENTS[BASS].strings[si].midi + semis
    };
  }

  // Všetky hrateľné polohy basového tónu na kontrabase (v nízkych polohách).
  function positions(note) {
    const strings = global.Instruments.INSTRUMENTS[BASS].strings;
    const out = [];

    strings.forEach(function (str, si) {
      const d = ((note.pc - str.pc) % 12 + 12) % 12;
      if (d > MAX_SEMI) return;

      if (d === 0) {
        out.push(make(si, str.name, 0, 0, true, null, note)); // prázdna struna
        return;
      }
      // Fretovaný tón: ruka môže sedieť tak, že ho vezme 1., 2. alebo 4. prst.
      for (let h = d; h >= d - 2 && h >= 1; h--) {
        const f = fingerFor(d - h);
        if (f !== null) out.push(make(si, str.name, d, f, false, h, note));
      }
    });
    return out;
  }

  function staticCost(p) {
    if (p.isOpen) return 0;                          // prázdna struna je „zadarmo“
    return 0.5 + Math.abs(p.handLoc - HOME) * 0.5;   // inak uprednostni domácu polohu
  }

  // Cena prechodu medzi dvoma tónmi = posun ruky po krku + preskok strún.
  function transitionCost(a, b) {
    const stringDist = Math.abs(a.stringIndex - b.stringIndex) * 0.4;
    const handShift = (a.handLoc != null && b.handLoc != null)
      ? Math.abs(a.handLoc - b.handLoc)
      : 0; // prázdna struna nechá ruku voľne presunúť sa
    return stringDist + handShift;
  }

  // Pre postupnosť akordov vyberie basovú linku: najprv tóny podľa postupu, potom miesta
  // na hmatníku s minimálnym pohybom ruky (DP). Opakovaný akord drží ten istý tón.
  // Vráti jeden hmat (miesto) pre každý akord.
  function computeLine(chords, picks) {
    const group = [], heads = [], headPicks = [];
    const own = chords.map(function (c, i) { return readPick(picks && picks[i]); });
    chords.forEach(function (c, i) {
      const p = own[i] ? own[i].pc : null;
      const g = heads.length - 1;
      if (g < 0 || heads[g].token !== c.token || headPicks[g] !== p) { heads.push(c); headPicks.push(p); }
      group.push(heads.length - 1);
    });
    const toneOf = tones(heads, headPicks);
    const cands = chords.map(function (c, i) {
      const all = positions(toneNote(c, toneOf[group[i]]));
      const mine = own[i] && own[i].key ? all.filter(function (p) { return placeKey(p) === own[i].key; }) : [];
      return mine.length ? mine : all;
    });
    const n = cands.length;
    if (!n) return [];

    const dp = [], back = [];
    for (let i = 0; i < n; i++) { dp.push([]); back.push([]); }

    cands[0].forEach(function (c, j) { dp[0][j] = staticCost(c); back[0][j] = -1; });

    for (let i = 1; i < n; i++) {
      cands[i].forEach(function (c, j) {
        let best = Infinity, bi = -1;
        cands[i - 1].forEach(function (pc, k) {
          const cost = dp[i - 1][k] + transitionCost(pc, c) + staticCost(c);
          if (cost < best) { best = cost; bi = k; }
        });
        dp[i][j] = best;
        back[i][j] = bi;
      });
    }

    let best = Infinity, bj = 0;
    dp[n - 1].forEach(function (v, j) { if (v < best) { best = v; bj = j; } });

    const idx = new Array(n);
    let j = bj;
    for (let i = n - 1; i >= 0; i--) { idx[i] = j; j = back[i][j]; }
    const chosen = idx.map(function (id, i) { return cands[i][id]; });

    return chosen;
  }

  // Jeden tón na každej strune, kde sa dá zahrať, najpohodlnejšie miesto prvé.
  function onStrings(note) {
    const byString = {};
    positions(note).forEach(function (p) {
      const old = byString[p.stringIndex];
      if (!old || staticCost(p) < staticCost(old)) byString[p.stringIndex] = p;
    });
    return Object.keys(byString).map(function (k) { return byString[k]; })
      .sort(function (a, b) { return staticCost(a) - staticCost(b); });
  }

  // Miesta basového tónu pre príručku Hmaty: na každej strune jedno, najpohodlnejšie prvé.
  // Pri zmenšenom akorde striedavo základný tón a zmenšená kvinta.
  function places(chord) {
    const dim = chord.kind === 'dim' || chord.kind === 'dim7';
    const lists = (dim ? [chord.root, chord.fifth] : [defaultTone(chord)]).map(function (n) {
      return onStrings(toneNote(chord, n));
    });
    const out = [];
    for (let i = 0; i < 4; i++) lists.forEach(function (l) { if (l[i]) out.push(l[i]); });
    return out;
  }

  // Miesta, medzi ktorými sa v piesni prepína kliknutím: najprv bežný tón na všetkých strunách
  // (najpohodlnejšie miesto prvé), potom ostatné tóny akordu.
  function choices(chord) {
    const first = defaultTone(chord);
    const out = [];
    [first].concat(chord.notes.filter(function (n) { return n !== first; })).forEach(function (n) {
      onStrings(toneNote(chord, n)).forEach(function (p) { out.push(placeKey(p)); });
    });
    return out;
  }

  global.Bass = {
    computeLine: computeLine,
    places: places,
    placeKey: placeKey,
    pickPc: pickPc,
    choices: choices
  };
})(window);
