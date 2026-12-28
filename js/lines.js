// lines.js — z piesne vyrobí to, čo sa hrá: doby v poradí (s opakovaniami) a ku každej
// hmat kontry a basy. To isté ukazuje stránka piesne aj počuť v prehrávaní.
(function (global) {
  'use strict';

  // Prvé políčko úseku, kým znie ten istý akord — podľa neho sa ukladá vlastný hmat.
  // Úsek sa prerušuje na začiatku opakovania a na začiatku 2. konca.
  function runKeys(song, tokens, n) {
    const keys = [];
    tokens.forEach(function (tok, w) {
      const t = Math.floor(w / n);
      const cut = w % n === 0 && ((song.reps || []).some(function (r) { return r.a === t || r.v === t; }) ||
        (song.bars[t].k2 && !(song.bars[t - 1] && song.bars[t - 1].k2)));
      keys.push(w && !cut && tokens[w - 1] === tok ? keys[w - 1] : w);
    });
    return keys;
  }

  // Doby piesne v poradí hrania: { bar, beat, w, key, token, chord } (chord = null = ticho).
  // order = poradie taktov (inak celá pieseň s opakovaniami).
  function steps(song, order) {
    const n = Store.slotsFor(song.timeSig);
    const tokens = Store.writtenChords(song);
    const keys = runKeys(song, tokens, n);
    const parsed = {};
    const out = [];
    (order || Store.playOrder(song, 0)).forEach(function (t) {
      for (let s = 0; s < n; s++) {
        const w = t * n + s, tok = tokens[w];
        if (tok && !parsed[tok]) parsed[tok] = Theory.parseChord(tok);
        out.push({ bar: t, beat: s, w: w, key: keys[w], token: tok, chord: tok ? parsed[tok] : null });
      }
    });
    return out;
  }

  // Ručne vybraný hmat (alebo basový tón) na danom mieste; keď sa tam akord zmenil, neplatí.
  function pickAt(song, inst, step) {
    const g = song.grips && song.grips[inst] && song.grips[inst][step.key];
    if (!g || !step.chord) return null;
    const c = Theory.parseChord(g.chord);
    return c && c.token === step.chord.token ? g.grip : null;
  }

  // Hmaty kontry pre každú dobu; skipKey = na tomto mieste ručný výber neber do úvahy.
  function kontra(song, list, inst, skipKey) {
    const real = list.filter(function (x) { return x.chord; });
    const line = Kontra.computeLine(real.map(function (x) { return x.chord; }), inst, real.map(function (x) {
      return x.key === skipKey ? null : pickAt(song, inst, x);
    }));
    let k = 0;
    return list.map(function (x) { return x.chord ? line[k++].dvojhmat : null; });
  }
  // Basové hmaty pre každú dobu (každý je zoznam s jedným tónom).
  function bass(song, list, skipKey) {
    const real = list.filter(function (x) { return x.chord; });
    const line = Bass.computeLine(real.map(function (x) { return x.chord; }), real.map(function (x) {
      return x.key === skipKey ? null : pickAt(song, 'kontrabas', x);
    }));
    let k = 0;
    return list.map(function (x) { return x.chord ? [line[k++]] : null; });
  }

  // Prehrá doby od indexu `from`. opts: { inst, mode, ring, onStep(index do list) }
  // ring = indexy dôb, ktoré idú dookola (slučka); hmaty ostávajú tie isté ako v celej piesni.
  function play(song, list, from, opts) {
    const k = kontra(song, list, opts.inst), b = bass(song, list);
    const slots = list.map(function (x, i) {
      return x.chord ? { beat: x.beat, bass: b[i][0].midi, kontra: k[i].map(function (n) { return n.midi; }) } : null;
    });
    const ring = opts.ring;
    Sound.playSlots(ring ? ring.map(function (i) { return slots[i]; }) : slots.slice(from), {
      bpm: song.tempo || 100, style: Store.accompOf(song), artic: song.artic || 'auto',
      mode: opts.mode || 'band',
      loop: !!ring, start: ring ? Math.max(0, ring.indexOf(from)) : 0,
      onStep: function (i) { opts.onStep(i < 0 ? -1 : ring ? ring[i] : i + from); }
    });
  }

  // Značky opakovania taktu i ako v notách: triedy taktu a čiary |: :| 1. 2. nad ním.
  function marks(song, i) {
    const reps = song.reps || [], B = song.bars;
    const k2 = function (j) { return !!(B[j] && B[j].k2); };
    const start = reps.some(function (r) { return r.a === i; });
    const end = reps.some(function (r) { return r.b === i; });
    const one = reps.find(function (r) { return r.v !== null && i >= r.v && i <= r.b; }); // 1. koniec
    const two = !one && k2(i) && reps.some(function (r) { // 2. koniec: súvisle za opakovaním
      if (r.v === null || r.b >= i) return false;
      for (let j = r.b + 1; j < i; j++) if (!k2(j)) return false;
      return true;
    });
    let html = '';
    if (one || two) {
      const first = one ? i === one.v : !k2(i - 1) || reps.some(function (r) { return r.b === i - 1; });
      const last = one ? i === one.b : !k2(i + 1);
      html += '<span class="ending' + (first ? ' first' : '') + (last ? ' last' : '') + '">' + (first ? (one ? '1.' : '2.') : '') + '</span>';
    }
    if (start) html += '<span class="rep" role="img" aria-label="Začiatok opakovania"><i></i></span>';
    if (end) html += '<span class="rep close" role="img" aria-label="Koniec opakovania"><i></i></span>';
    return { cls: (start ? ' start' : '') + (end ? ' end' : ''), html: html };
  }

  global.Lines = { marks: marks, steps: steps, pickAt: pickAt, kontra: kontra, bass: bass, play: play };
})(window);
