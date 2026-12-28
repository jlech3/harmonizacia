// editor.js — Upraviť: takty s políčkami (políčko = doba), paleta akordov, opakovania,
// spodky. Všetko sa ukladá samo; Ctrl+Z vráti krok späť.
(function () {
  'use strict';

  const app = document.getElementById('app');
  const saved = Store.get(new URLSearchParams(location.search).get('id'));
  const song = Object.assign(Store.blank(), saved || {});
  if (saved) song.accomp = Store.accompOf(saved); // staršia pieseň nemusí mať štýl uložený
  if (!song.bars || !song.bars.length) song.bars = [{ chords: [] }];
  song.tempo = song.tempo || 100;

  // E = to, čo sa dá vrátiť krokom späť. Takt: c = políčka, k2 = patrí do 2. konca,
  // g = ručne vybrané hmaty (idú s taktom), auto = pridal sa sám a nikto doň nepísal.
  let E = fromSong();
  const view = { sel: null, other: false, kind: 'dur', play: null };
  let undo = [];
  let typing = null; // políčko, do ktorého sa práve píše — celý akord je jeden krok späť
  const fine = window.matchMedia ? matchMedia('(pointer: fine)').matches : true;

  function per() { return Store.slotsFor(E.timeSig); }
  function emptyBar(k2) { return { c: new Array(per()).fill(''), k2: !!k2, g: {} }; }

  // ---- pieseň ↔ editor ----
  function fromSong() {
    Store.normalizeSlots(song);
    const n = Store.slotsFor(song.timeSig);
    const bars = song.bars.map(function (b) { return { c: b.chords.map(Theory.clean), k2: !!b.k2, g: {} }; });
    Object.keys(song.grips || {}).forEach(function (inst) {
      Object.keys(song.grips[inst]).forEach(function (w) {
        const b = bars[Math.floor(w / n)];
        if (b) (b.g[inst] = b.g[inst] || {})[w % n] = song.grips[inst][w];
      });
    });
    return { bars: bars, reps: (song.reps || []).map(function (r) { return Object.assign({}, r); }), timeSig: song.timeSig, loop: Store.loopOf(song), t: 0, s: 0 };
  }
  function toSong() {
    const n = per();
    const bars = E.bars.slice();
    while (bars.length > 1 && bars[bars.length - 1].auto) bars.pop();
    song.timeSig = E.timeSig;
    song.bars = bars.map(function (b) {
      const o = { chords: b.c.map(Theory.clean) };
      if (b.k2) o.k2 = true;
      return o;
    });
    song.reps = E.reps.filter(function (r) { return r.b < bars.length; }).map(function (r) { return Object.assign({}, r); });
    if (E.loop && E.loop.b < bars.length) song.loop = Object.assign({}, E.loop);
    else delete song.loop;
    const grips = {};
    bars.forEach(function (b, t) {
      Object.keys(b.g).forEach(function (inst) {
        Object.keys(b.g[inst]).forEach(function (s) { if (+s < n) (grips[inst] = grips[inst] || {})[t * n + +s] = b.g[inst][s]; });
      });
    });
    song.grips = grips;
    return song;
  }

  let saveTimer = null, dirty = false;
  function changed() { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); }
  function flush() {
    clearTimeout(saveTimer);
    if (!dirty) return;
    toSong();
    // novú pieseň nezakladaj, kým v nej nič nie je
    if (!song.id && !song.title.trim() && !song.bars.some(function (b) { return b.chords.some(Boolean); })) return;
    dirty = false;
    const isNew = !song.id;
    Object.assign(song, Store.save(song));
    if (isNew) history.replaceState(null, '', 'editor.html?id=' + encodeURIComponent(song.id));
  }

  // ---- zmeny ----
  function remember(at) { undo.push(JSON.stringify(Object.assign({}, E, at))); if (undo.length > 100) undo.shift(); }
  function change(fn) {
    typing = null;
    remember();
    tidy();
    fn();
    view.sel = null;
    changed();
    draw();
  }
  function back() {
    if (!undo.length) return;
    typing = null;
    E = JSON.parse(undo.pop());
    if (E.key) { song.key = E.key; delete E.key; }
    view.sel = null;
    fitStyle();
    changed();
    draw();
    focusSlot();
  }
  // Zápis z nôt sa po odchode z políčka prepíše na náš: Gm6 → g6, Adim → A0.
  function tidy() { E.bars.forEach(function (b) { b.c = b.c.map(Theory.clean); }); }

  // Pieseň, ktorá prišla s aplikáciou a už sa od pôvodnej líši, sa dá vrátiť (aj s taktmi a opakovaním).
  function lostOriginal() {
    const o = Store.original(song);
    if (!o) return null;
    const text = function (key, meter, bars, reps) {
      return JSON.stringify([key, meter, bars, reps.map(function (r) { return [r.a, r.b, r.v]; })]);
    };
    const mine = E.bars.filter(function (b) { return !b.auto; }).map(function (b) { return [b.c.map(Theory.clean), !!b.k2]; });
    const orig = o.bars.map(function (b) { return [b.chords.map(Theory.clean), !!b.k2]; });
    return text(song.key, E.timeSig, mine, E.reps) === text(o.key, o.timeSig, orig, o.reps) ? null : o;
  }

  function insertBar(i, k2) {
    E.bars.splice(i, 0, emptyBar(k2));
    E.reps.forEach(function (r) {
      if (r.a >= i) r.a++;
      if (r.b >= i) r.b++;
      if (r.v !== null && r.v >= i) r.v++;
    });
    if (E.loop) { // slučka na učenie ostane na tých istých taktoch
      if (E.loop.a >= i) E.loop.a++;
      if (E.loop.b >= i) E.loop.b++;
    }
  }
  function removeBars(a, b) {
    const n = b - a + 1;
    E.bars.splice(a, n);
    if (!E.bars.length) E.bars.push(emptyBar());
    const inside = function (x) { return x >= a && x <= b; };
    const shift = function (x) { return x === null ? null : (x > b ? x - n : x); };
    E.reps = E.reps.filter(function (r) { return !inside(r.a) && !inside(r.b); }).map(function (r) {
      return { a: shift(r.a), b: shift(r.b), v: r.v !== null && inside(r.v) ? null : shift(r.v) };
    });
    if (E.loop) {
      const l = E.loop;
      l.a = l.a > b ? l.a - n : Math.min(l.a, a);
      l.b = l.b > b ? l.b - n : Math.min(l.b, a - 1);
      if (l.b < l.a) E.loop = null;
    }
    E.t = Math.min(a, E.bars.length - 1);
    E.s = 0;
  }
  // Ďalšie políčko; na konci piesne pridá takt.
  function step() {
    if (E.s < per() - 1) { E.s++; return; }
    if (E.t === E.bars.length - 1) E.bars.push(Object.assign(emptyBar(E.bars[E.t].k2), { auto: true }));
    E.t++;
    E.s = 0;
  }
  // „Iný koniec": od taktu v po koniec opakovania je 1. koniec, za ním sa začne 2.
  function addEnding(rep, v) {
    rep.v = v;
    if (!(E.bars[rep.b + 1] && E.bars[rep.b + 1].k2)) insertBar(rep.b + 1, true);
    E.t = rep.b + 1;
    E.s = 0;
  }

  // ---- kurzor ----
  function slotEl(t, s) { return app.querySelector('[data-t="' + t + '"] [data-s="' + s + '"]'); }
  // Na počítači ostane kurzor v políčku, na mobile sa nevysúva klávesnica.
  function focusSlot() {
    const p = slotEl(E.t, E.s);
    if (p && fine) { p.focus(); p.select(); }
  }
  function goTo(t, s) { typing = null; tidy(); E.t = t; E.s = s; draw(); focusSlot(); }
  function forward(mayAdd) {
    if (E.s < per() - 1) goTo(E.t, E.s + 1);
    else if (E.t < E.bars.length - 1) goTo(E.t + 1, 0);
    else if (mayAdd) { change(step); focusSlot(); }
  }
  function backward() {
    if (E.s > 0) goTo(E.t, E.s - 1);
    else if (E.t > 0) goTo(E.t - 1, per() - 1);
  }

  // ---- prehrávanie ----
  function play() {
    const s = toSong();
    // označené takty, inak od taktu s kurzorom do konca piesne
    let order = Store.playOrder(s, Math.min(E.t, s.bars.length - 1));
    if (view.sel) order = s.bars.map(function (b, i) { return i; }).slice(view.sel[0], view.sel[1] + 1);
    const list = Lines.steps(s, order);
    if (!list.some(function (x) { return x.chord; })) return;
    view.play = { bar: -1, beat: 0 };
    Lines.play(s, list, 0, {
      inst: Store.prefs().inst === 'husle' ? 'husle' : 'viola',
      onStep: function (i) { view.play = i < 0 ? null : list[i]; draw(); }
    });
    draw();
  }
  function stop() { Sound.stop(); view.play = null; draw(); }
  function replay() { if (view.play) play(); }

  // ---- spodky a takt ----
  // K taktu 3/4 patrí valčík, k párnym duvaj, dupľa, čardáš, estam a hupavý. Pri návrate z 3/4 sa vráti
  // štýl, ktorý tam bol predtým.
  let evenStyle = 'estam';
  function fitStyle() {
    const now = Store.accompOf(song);
    song.timeSig = E.timeSig;
    if (E.timeSig === '3/4' && now !== 'valcik') { evenStyle = now; Store.setAccomp(song, 'valcik'); }
    else if (E.timeSig !== '3/4' && now === 'valcik') Store.setAccomp(song, evenStyle);
  }

  // ---- kreslenie ----
  function barHtml(b, i) {
    const m = Lines.marks(E, i), pl = view.play;
    const marked = view.sel && i >= view.sel[0] && i <= view.sel[1];
    return '<div class="bar' + m.cls + (marked ? ' marked' : '') + '" data-t="' + i + '">' + m.html + b.c.map(function (tok, j) {
      let on = !view.sel && !pl && i === E.t && j === E.s;
      if (pl && pl.bar === i) { // pri hraní svieti políčko, z ktorého akord znie
        let from = pl.beat;
        while (from > 0 && !b.c[from]) from--;
        on = j === from;
      }
      const n = tok.length, bad = tok && !Theory.parseChord(tok);
      return '<input class="slot' + (on ? ' on' : '') + (bad && !on ? ' bad' : '') + '" data-s="' + j + '" value="' + UI.esc(tok) + '" placeholder="+" maxlength="9" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="' + (fine ? 'text' : 'none') + '" aria-label="Takt ' + (i + 1) + ', ' + (j + 1) + '. doba" style="--z: ' + (n > 6 ? 0.58 : n > 5 ? 0.7 : n > 4 ? 0.74 : 1) + '">';
    }).join('') + '</div>';
  }

  function paletteHtml() {
    const sel = view.sel, cur = E.bars[E.t].c[E.s];
    const link = function (id, label) { return '<button type="button" class="text-btn" data-do="' + id + '">' + label + '</button>'; };
    if (sel) {
      const one = sel[0] === sel[1];
      const free = !E.reps.some(function (r) { return r.a <= sel[1] && r.b >= sel[0]; });
      return '<div class="head"><strong>' + (one ? 'Takt ' + (sel[0] + 1) : 'Takty ' + (sel[0] + 1) + '–' + (sel[1] + 1)) + '</strong><div>' + link('unselect', 'Zrušiť označenie') + '</div></div><div class="wide">' +
        (free ? '<button type="button" class="main" data-do="repeat">Opakovať</button>' : '') +
        (endingRep() ? '<button type="button" class="main" data-do="ending">Iný koniec</button>' : '') +
        '<button type="button" data-do="removeSel">' + (one ? 'Zmazať takt' : 'Zmazať takty') + '</button></div>';
    }
    const rep = E.reps.find(function (r) { return E.t >= r.a && E.t <= r.b; });
    let links = '';
    if (rep && rep.v === null && E.t === rep.b && rep.b > rep.a) links += link('endingHere', 'Iný koniec');
    links += rep ? link('unrepeat', 'Zrušiť opakovanie') : link('insert', 'Vložiť takt');
    links += link('erase', cur ? 'Zmazať' : 'Zmazať takt');

    // akordy tóniny a potom tie, čo sú v piesni navyše
    const keyChords = Theory.getKey(song.key).chords, extra = [];
    E.bars.forEach(function (b, i) {
      b.c.forEach(function (tok, j) {
        const c = typing === i + '.' + j ? null : Theory.parseChord(tok);
        if (c && keyChords.indexOf(c.token) === -1 && extra.indexOf(c.token) === -1) extra.push(c.token);
      });
    });
    extra.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    const list = view.other ? Theory.ROOTS.map(function (r) { return Theory.tokenFor(r, view.kind); }) : keyChords.concat(extra).slice(0, 19);
    const kinds = ['dur', 'mol', 'dur7', 'mol7', 'mol6', 'dim'].map(function (k) { return { id: k, label: Theory.KINDS[k].label }; });
    return '<div class="head"><strong class="here">Takt ' + (E.t + 1) + '</strong><div>' + links + '</div></div>' +
      (view.other ? UI.pills('kind', kinds.concat([{ id: '', label: 'Späť' }]), view.kind, 'Druh akordu') : '') +
      '<div class="chords" style="--n: ' + (view.other ? 6 : 5) + '">' + list.map(function (t) {
        return '<button type="button" data-do="put" data-v="' + UI.esc(t) + '" aria-pressed="' + (t === cur) + '">' + UI.esc(t) + '</button>';
      }).join('') + (view.other ? '' : '<button type="button" data-do="other">Iný</button>') + '</div>';
  }
  // Opakovanie, ktorého koniec je práve označený (dá sa z neho spraviť 1. koniec).
  function endingRep() {
    return view.sel && E.reps.find(function (r) { return r.v === null && view.sel[0] > r.a && view.sel[1] === r.b; });
  }

  function draw() {
    const n = per();
    const meters = ['2/4', '3/4'];
    if (meters.indexOf(E.timeSig) === -1) meters.push(E.timeSig);
    UI.draw(app,
      '<div class="head"><input class="title-in" id="title" aria-label="Názov piesne" placeholder="Názov piesne" autocomplete="off" value="' + UI.esc(song.title) + '">' +
      '<div class="row"><button type="button" class="btn" data-do="done">Hotovo</button><button type="button" class="btn line" data-do="play">' + (view.play ? 'Zastaviť' : 'Prehrať') + '</button>' +
      '<button type="button" class="text-btn" data-do="back" title="Ctrl + Z"' + (undo.length ? '' : ' disabled') + '>O krok späť</button>' +
      (lostOriginal() ? '<button type="button" class="text-btn" data-do="original">Vrátiť pôvodné akordy</button>' : '') + '</div>' +
      '<div class="row"><select class="select" id="key" aria-label="Tónina">' + UI.keyOptions(song.key) + '</select>' +
      '<select class="select" id="meter" aria-label="Takt">' + meters.map(function (m) { return '<option' + (m === E.timeSig ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' +
      '<div class="tempo" role="group" aria-label="Tempo"><button type="button" data-do="tempo" data-v="-5" aria-label="Pomalšie">−</button><span>Tempo ' + song.tempo + '</span><button type="button" data-do="tempo" data-v="5" aria-label="Rýchlejšie">+</button></div></div>' +
      (Lines.keyOf(song) === song.key ? '' : '<p class="orig-note">Tu je pieseň v pôvodnej tónine. Hrá sa v ' + Theory.getKey(Lines.keyOf(song)).display + '.</p>') + '</div>' +

      '<section class="bars" aria-label="Takty piesne" style="--cols: ' + (n === 2 ? 4 : n === 3 ? 3 : 2) + '; --cols-s: ' + (n === 2 ? 4 : 2) + '">' + E.bars.map(barHtml).join('') +
      '<button type="button" class="add-bar" data-key="add" data-do="add">+ takt</button>' +
      '<p class="tip"><span class="mouse">Potiahni cez takty a môžeš ich opakovať.</span><span class="touch">Podrž takt, potiahni a môžeš ich opakovať.</span></p></section>' +

      '<div class="side"><section class="card palette" aria-label="Akordy">' + paletteHtml() + '</section>' +
      '<section class="card how" aria-label="Ako sa hrá">' + UI.pills('style', Store.stylesFor(song), Store.accompOf(song), 'Štýl spodkov') +
      Store.styleRows(song).map(function (r) {
        return '<div class="opt"><span>' + r.label + '</span>' + UI.pills('opt', r.items.map(function (x) { return { id: r.field + '.' + x.id, label: x.label }; }), r.field + '.' + r.value, r.label) + '</div>';
      }).join('') + '</section></div>');
  }

  UI.actions(app, {
    done: function () {
      tidy();
      changed();
      flush();
      location.href = song.id ? 'piesen.html?id=' + encodeURIComponent(song.id) : 'kniznica.html';
    },
    play: function () { if (view.play) stop(); else play(); },
    back: back,
    original: function () {
      const o = lostOriginal();
      if (!o) return;
      if (view.play) stop();
      typing = null;
      remember({ key: song.key });
      Object.assign(song, { key: o.key, timeSig: o.timeSig, bars: o.bars, reps: o.reps, grips: o.grips || {} });
      delete song.loop;
      E = fromSong();
      view.sel = null; view.other = false;
      fitStyle();
      changed();
      draw();
    },
    add: function () { change(function () { E.bars.push(emptyBar(E.bars[E.bars.length - 1].k2)); E.t = E.bars.length - 1; E.s = 0; }); focusSlot(); },
    put: function (tok) {
      change(function () { E.bars[E.t].c[E.s] = tok; delete E.bars[E.t].auto; step(); view.other = false; });
      focusSlot();
    },
    other: function () { view.other = true; draw(); },
    kind: function (k) { if (k) view.kind = k; else view.other = false; draw(); },
    insert: function () { change(function () { insertBar(E.t + 1, E.bars[E.t].k2); E.t++; E.s = 0; }); focusSlot(); },
    erase: function () {
      change(function () { if (E.bars[E.t].c[E.s]) E.bars[E.t].c[E.s] = ''; else removeBars(E.t, E.t); });
      focusSlot();
    },
    unrepeat: function () { change(function () { E.reps = E.reps.filter(function (r) { return !(E.t >= r.a && E.t <= r.b); }); }); },
    endingHere: function () { change(function () { addEnding(E.reps.find(function (r) { return r.b === E.t; }), E.t); }); focusSlot(); },
    unselect: function () { view.sel = null; draw(); },
    repeat: function () { const x = view.sel; change(function () { E.reps.push({ a: x[0], b: x[1], v: null }); E.t = x[1]; E.s = 0; }); },
    ending: function () { const v = view.sel[0], b = view.sel[1]; change(function () { addEnding(E.reps.find(function (r) { return r.b === b; }), v); }); focusSlot(); },
    removeSel: function () { const x = view.sel; change(function () { removeBars(x[0], x[1]); }); },
    tempo: function (v) { song.tempo = Math.max(40, Math.min(200, song.tempo + +v)); changed(); draw(); replay(); },
    style: function (v) { Store.setAccomp(song, v); changed(); draw(); replay(); },
    opt: function (v) { const p = v.split('.'); Store.setStyleField(song, p[0], p[1]); changed(); draw(); replay(); }
  });

  app.addEventListener('input', function (e) {
    if (e.target.id === 'title') { song.title = e.target.value; changed(); return; }
    if (!e.target.classList.contains('slot')) return;
    const t = +e.target.closest('[data-t]').dataset.t, s = +e.target.dataset.s;
    if (typing !== t + '.' + s) { remember({ t: t, s: s }); typing = t + '.' + s; }
    E.bars[t].c[s] = e.target.value.trim();
    delete E.bars[t].auto;
    E.t = t; E.s = s; view.sel = null;
    changed();
    draw();
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'key') { song.key = e.target.value; delete song.playKey; view.other = false; changed(); draw(); }
    if (e.target.id === 'meter') {
      const m = e.target.value;
      change(function () {
        E.timeSig = m;
        const n = per();
        E.bars.forEach(function (b) { b.c = b.c.slice(0, n); while (b.c.length < n) b.c.push(''); });
        E.s = 0;
        fitStyle();
      });
      replay();
    }
  });
  app.addEventListener('focusin', function (e) {
    if (!e.target.classList.contains('slot')) return;
    const t = +e.target.closest('[data-t]').dataset.t, s = +e.target.dataset.s;
    if (E.t === t && E.s === s && !view.sel) return;
    typing = null;
    tidy();
    E.t = t; E.s = s; view.sel = null;
    draw();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
      if (e.target.id === 'title') return; // v názve platí obyčajné Ctrl+Z
      e.preventDefault();
      back();
      return;
    }
    const p = e.target;
    if (!p.classList || !p.classList.contains('slot')) return;
    const end = p.selectionStart === p.value.length, start = p.selectionStart === 0 && p.selectionEnd === 0;
    if (e.key === 'Enter' || e.key === ' ' || (e.key === 'ArrowRight' && end)) { e.preventDefault(); forward(e.key !== 'ArrowRight'); }
    else if ((e.key === 'Backspace' && !p.value) || (e.key === 'ArrowLeft' && start)) { e.preventDefault(); backward(); }
  });

  // ---- označovanie taktov ťahaním (na mobile po podržaní) ----
  let drag = null, hold = null;
  function select(a, b) {
    if (document.activeElement && document.activeElement.classList.contains('slot')) document.activeElement.blur();
    getSelection().removeAllRanges();
    const x = [Math.min(a, b), Math.max(a, b)];
    if (view.sel && view.sel[0] === x[0] && view.sel[1] === x[1]) return;
    view.sel = x;
    draw();
  }
  document.addEventListener('pointerdown', function (e) {
    const k = e.target.closest && e.target.closest('[data-t]');
    if (!k) return;
    const a = +k.dataset.t;
    drag = { a: a, on: e.pointerType === 'mouse' };
    if (!drag.on) hold = setTimeout(function () { if (drag) { drag.on = true; select(a, a); } }, 350);
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag) return;
    if (!drag.on) { clearTimeout(hold); return; }
    const x = document.elementFromPoint(e.clientX, e.clientY), k = x && x.closest('[data-t]');
    if (k && (+k.dataset.t !== drag.a || view.sel)) select(drag.a, +k.dataset.t);
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) {
    document.addEventListener(ev, function () { clearTimeout(hold); drag = null; });
  });
  document.addEventListener('touchmove', function (e) { if (drag && drag.on) e.preventDefault(); }, { passive: false });

  window.addEventListener('pagehide', function () { flush(); Sound.stop(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  document.title = (song.title || 'Nová pieseň') + ' — Undertone';
  draw();
  if (!song.id && fine) document.getElementById('title').focus();
})();
