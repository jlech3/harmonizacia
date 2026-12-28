// piesen.js — stránka piesne: jeden hmatník s akordom, ktorý práve znie, a čiarkovane
// naznačeným ďalším; vľavo takty. Klik na takt = skok, klik na hmat = iný hmat (uloží sa k piesni).
// Slučka: vyberie sa prvý a posledný takt a tie idú dookola (bez značiek opakovania).
(function () {
  'use strict';

  const app = document.getElementById('app');
  const song = Store.get(new URLSearchParams(location.search).get('id'));
  if (!song) {
    app.innerHTML = '<div class="head"><h1>Pieseň sa nenašla</h1><div class="row"><a class="btn" href="kniznica.html">Všetky piesne</a></div></div>';
    return;
  }
  Store.normalizeSlots(song);
  document.title = (song.title || 'Bez názvu') + ' — Undertone';

  const INST = [{ id: 'viola', label: 'Viola' }, { id: 'husle', label: 'Husle' }, { id: 'kontrabas', label: 'Basa' }];
  const per = Store.slotsFor(song.timeSig);
  let steps = Lines.steps(Lines.inKey(song)); // v tónine, v ktorej sa práve hrá
  const first = steps.findIndex(function (x) { return x.chord; });
  const pref = Store.prefs();
  const state = {
    inst: pref.role === 'basista' ? 'kontrabas' : (pref.inst === 'husle' ? 'husle' : 'viola'),
    at: Math.max(first, 0), playing: false, prev: null, change: 0, picked: false
  };
  let line = [];
  // Slučka: loop = { a, b, on } uložená pri piesni; pick = práve sa vyberá ({ a: null } alebo { a: takt }).
  let loop = Store.loopOf(song), pick = null, ring = null;
  // Doby v slučke. Berie prvý výskyt taktu v piesni, aby hmaty ostali také ako pri celej piesni.
  function setRing() {
    ring = null;
    if (!loop || !loop.on || pick) return;
    ring = [];
    for (let t = loop.a; t <= loop.b; t++) {
      const i = steps.findIndex(function (x) { return x.bar === t; });
      for (let s = 0; s < per; s++) ring.push(i + s);
    }
  }
  function saveLoop() { song.loop = loop; Store.save(song); }
  function isBass() { return state.inst === 'kontrabas'; }
  function computeLine(skipKey) {
    const s = Lines.inKey(song);
    return isBass() ? Lines.bass(s, steps, skipKey) : Lines.kontra(s, steps, state.inst, skipKey);
  }

  // Na tichej dobe (pred prvým akordom) ukáž akord, ktorý príde.
  function shown(i) {
    while (i < steps.length - 1 && !steps[i].chord) i++;
    return i;
  }
  function nextChange(i) {
    const p = ring ? ring.indexOf(i) : -1;
    if (p >= 0) { // po poslednom takte slučky príde znova prvý
      for (let k = 1; k < ring.length; k++) {
        const j = ring[(p + k) % ring.length];
        if (steps[j].chord && steps[j].token !== steps[i].token) return j;
      }
      return -1;
    }
    for (let j = i + 1; j < steps.length; j++) if (steps[j].chord && steps[j].token !== steps[i].token) return j;
    return -1;
  }

  // ---- iný hmat ----
  // Možnosti pre akord: dvojhmaty kontry, pri base tóny akordu na jednotlivých strunách. Každá má kľúč na uloženie.
  function keyOf(notes) { return isBass() ? Bass.placeKey(notes[0]) : Kontra.gripKey(notes); }
  function optionsAt(i) {
    const chord = steps[i].chord;
    if (isBass()) return Bass.choices(chord);
    return Kontra.allCandidates(chord, state.inst).map(function (c) {
      const g = c.notes, low = Math.min(g[0].stringIndex, g[1].stringIndex);
      return { key: Kontra.gripKey(c), rank: low * 100 + g[0].semis + g[1].semis };
    }).sort(function (a, b) { return a.rank - b.rank; }).map(function (x) { return x.key; });
  }
  function otherGrip() {
    const i = shown(state.at), step = steps[i];
    const list = optionsAt(i);
    const next = list[(list.indexOf(keyOf(line[i])) + 1) % list.length];
    const auto = keyOf(computeLine(step.key)[i]); // čo by vybrala aplikácia sama
    song.grips = Object.assign({}, song.grips);
    const slot = Lines.gripSlot(song, state.inst);
    const mine = song.grips[slot] = Object.assign({}, song.grips[slot]);
    delete mine[step.key];
    line = computeLine();
    if (next !== auto || keyOf(line[i]) !== next) { // v inej tónine môže platiť aj tón z pôvodnej
      mine[step.key] = { chord: step.token, grip: next };
      line = computeLine();
    }
    Store.save(song);
    state.picked = true;
    draw();
    if (state.playing) play(); // nový hmat hneď počuť
  }

  // ---- kreslenie ----
  function zoom(token) { const n = token.length; return n > 5 ? 0.45 : n > 4 ? 0.55 : n > 3 ? 0.72 : 1; }
  // Názov akordu: starý zmizne nahor, nový príde na jeho miesto.
  function word(token, old) {
    const one = function (cls, key, t) { return '<strong class="' + cls + '" data-key="' + key + '" style="--z: ' + zoom(t) + '">' + UI.esc(t) + '</strong>'; };
    return '<span class="word">' + (old && old !== token ? one('old', 'o' + state.change, old).replace('<strong', '<strong aria-hidden="true"') : '<i data-key="none"></i>') +
      one('name', 'n' + state.change, token) + '</span>';
  }
  function stageHtml() {
    const i = shown(state.at), n = nextChange(i);
    const p = state.prev, pn = p == null ? -1 : nextChange(p);
    const opts = optionsAt(i), cur = keyOf(line[i]);
    // posun musí byť hotový dávno pred ďalšou dobou; pri ručnej zmene hmatu môže byť pomalší
    const time = state.picked ? 420 : Math.round(Math.min(260, 60000 / song.tempo * 0.45));
    return '<div class="stage-col"><section class="card stage" aria-label="Hmat akordu" style="--d: ' + time + 'ms">' +
      '<div class="line1">' + word(steps[i].token, p == null ? '' : steps[p].token) +
      (n < 0 ? '' : '<div class="soon"><span>Potom</span>' + word(steps[n].token, pn < 0 ? '' : steps[pn].token) + '</div>') + '</div>' +
      Fingerboard.svg(state.inst, line[i], { notes: n < 0 ? [] : line[n], key: state.change }) +
      (opts.length > 1 ? '<div class="count" aria-hidden="true">' + opts.map(function (k) { return '<i' + (k === cur ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
      '<button type="button" class="hit" data-do="other" title="' + (isBass() ? 'Iná struna alebo tón' : 'Iný hmat') + '" aria-label="Prepnúť na iný hmat"></button>' : '') +
      '</section></div>';
  }

  // Takt = úseky, kým znie ten istý akord. Všetky akordy sú rovnako veľké; keď sú názvy
  // dlhé (Cis0, Fismaj7), dá sa do riadka menej taktov.
  let written, longest, barsStyle;
  function layout() {
    written = song.bars.map(function (b, t) {
      const segs = [];
      steps.filter(function (x) { return x.bar === t; }).slice(0, per).forEach(function (x) {
        const last = segs[segs.length - 1];
        if (last && last.token === x.token) last.to = x.beat;
        else segs.push({ from: x.beat, to: x.beat, token: x.token || '' });
      });
      return segs;
    });
    longest = Math.max.apply(null, written.map(function (s) { return s.length * 1.2 + s.reduce(function (n, x) { return n + x.token.length; }, 0); }));
    barsStyle = '--cols: ' + (longest > 18 ? 2 : longest > 14 ? 3 : longest > 6.5 ? 4 : 8) + '; --cols-s: ' + (longest > 18 ? 1 : longest > 12 ? 2 : longest > 9.5 ? 3 : 4) + '; --seg-s: ' + (longest > 7 ? 17 : 20) + 'px';
  }
  layout();

  const LOOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>';
  function loopOn() { return !!(pick || ring); }
  function loopText() {
    if (pick) return pick.a === null ? 'Klikni na prvý takt' : 'A teraz na posledný';
    return loop.a === loop.b ? 'Dookola takt ' + (loop.a + 1) : 'Dookola takty ' + (loop.a + 1) + ' – ' + (loop.b + 1);
  }
  function loopClass(t) {
    const r = pick ? (pick.a === null ? null : { a: pick.a, b: null }) : ring ? loop : null;
    if (!r) return '';
    if (t < r.a || t > (r.b === null ? r.a : r.b)) return pick ? '' : ' off';
    return ' in' + (t === r.a ? ' from' : '') + (t === r.b ? ' to' : '');
  }
  function barsHtml() {
    const now = steps[state.at];
    return '<section class="bars" aria-label="Akordy piesne" style="' + barsStyle + '">' +
      '<p class="loop-line" aria-live="polite">' + (loopOn() ? '<span>' + loopText() + '</span>' + (ring ? '<button type="button" class="text-btn" data-do="reloop">Zmeniť</button>' : '') : '') + '</p>' + written.map(function (segs, t) {
      const m = Lines.marks(song, t);
      return '<div class="bar' + m.cls + loopClass(t) + '" data-bar="' + t + '">' + m.html + segs.map(function (s) {
        const on = now.bar === t && now.beat >= s.from && now.beat <= s.to;
        return '<button type="button" class="seg' + (on ? ' on' : '') + '"' + (longest > 6.5 ? ' style="flex-basis: auto"' : '') + ' data-do="jump" data-v="' + t + '.' + s.from + '">' + (UI.esc(s.token) || '–') + '</button>';
      }).join('') + '</div>';
    }).join('') + '</section>';
  }

  // Tónina pri názve sa dá prepnúť; pieseň ostáva zapísaná v pôvodnej.
  function keyHtml() {
    const now = Lines.keyOf(song);
    return '<select class="key-pick" id="key" aria-label="Tónina" title="Zmeniť tóninu">' + Theory.keysLike(song.key).map(function (k) {
      return '<option value="' + k.id + '"' + (k.id === now ? ' selected' : '') + '>' + k.display + '</option>';
    }).join('') + '</select>' +
      (now === song.key ? '' : '<button type="button" class="text-btn" data-key="orig" data-do="original">Späť na ' + Theory.getKey(song.key).display + '</button>');
  }
  function setKey(id) {
    if (id === song.key) delete song.playKey; else song.playKey = id;
    Store.save(song);
    steps = Lines.steps(Lines.inKey(song));
    layout();
    line = first >= 0 ? computeLine() : [];
    state.prev = null; state.change++; state.picked = false;
    draw();
    if (state.playing) play();
  }

  function draw() {
    const styles = Store.stylesFor(song);
    const edit = 'editor.html?id=' + encodeURIComponent(song.id);
    UI.draw(app,
      '<div class="head"><div class="title"><h1>' + UI.esc(song.title || 'Bez názvu') + '</h1>' + keyHtml() + '<a href="' + edit + '">Upraviť</a></div>' +
      (first < 0 ? '' : '<div class="row"><button type="button" class="btn" data-do="play" title="Medzerník">' + (state.playing ? 'Zastaviť' : 'Prehrať') + '</button>' +
      '<button type="button" class="loop" data-do="loop" aria-pressed="' + loopOn() + '" aria-label="Slučka" title="Hrať časť dookola">' + LOOP + '</button>' +
      UI.pills('inst', INST, state.inst, 'Čo hráš') +
      '<div class="tempo" role="group" aria-label="Tempo"><button type="button" data-do="tempo" data-v="-5" aria-label="Pomalšie">−</button><span>Tempo ' + song.tempo + '</span><button type="button" data-do="tempo" data-v="5" aria-label="Rýchlejšie">+</button></div>' +
      (styles.length > 1 ? '<div class="styles">' + UI.pills('style', styles, Store.accompOf(song), 'Štýl spodkov') + '</div>' : '') + '</div>') + '</div>' +
      (first < 0 ? '<p class="empty">Pieseň zatiaľ nemá akordy. <a href="' + edit + '">Pridaj ich</a></p>' : stageHtml() + barsHtml()));
  }

  // Prejde na dobu i. Karta stojí, posunú sa len prsty a prelne sa názov.
  function go(i) {
    const from = shown(state.at);
    if (steps[from].token !== steps[shown(i)].token) { state.prev = from; state.change++; }
    state.at = i;
    state.picked = false;
    draw();
    keepInView();
  }

  // Hrajúci takt drží na obrazovke (na mobile pod prilepeným hmatom). Keď človek pri hraní
  // posunie stránku sám, už ju neťahá; znova sleduje po Prehrať alebo po kliknutí na takt.
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastBar = -1, follow = true, touchY = 0;
  function letGo() { if (state.playing) follow = false; }
  window.addEventListener('wheel', function (e) { if (!e.ctrlKey && e.deltaY) letGo(); }, { passive: true });
  window.addEventListener('touchstart', function (e) { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', function (e) { if (Math.abs(e.touches[0].clientY - touchY) > 8) letGo(); }, { passive: true });
  window.addEventListener('mousedown', function (e) { if (e.clientX >= document.documentElement.clientWidth) letGo(); }); // posuvník
  window.addEventListener('keydown', function (e) { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key)) letGo(); });
  function keepInView() {
    if (!state.playing || !follow || steps[state.at].bar === lastBar) return;
    lastBar = steps[state.at].bar;
    const el = app.querySelector('[data-bar="' + lastBar + '"]');
    const col = app.querySelector('.stage-col').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const oneColumn = col.width > window.innerWidth * 0.7;
    const top = oneColumn ? col.height + 28 : 28, bottom = window.innerHeight - 24;
    if (r.top >= top && r.bottom <= bottom) return;
    window.scrollBy({ top: r.top - top - (oneColumn ? 0 : (bottom - top) / 3), behavior: calm ? 'auto' : 'smooth' });
  }

  // ---- prehrávanie ----
  function play() {
    if (ring && ring.indexOf(state.at) < 0) {
      const x = steps[state.at];
      const same = ring.find(function (i) { return steps[i].bar === x.bar && steps[i].beat === x.beat; });
      go(same === undefined ? ring[0] : same);
    }
    state.playing = true;
    lastBar = -1;
    Lines.play(Lines.inKey(song), steps, state.at, {
      inst: isBass() ? (pref.inst === 'husle' ? 'husle' : 'viola') : state.inst,
      mode: isBass() ? 'bass' : 'band',
      ring: ring,
      onStep: function (i) {
        if (i < 0) { state.playing = false; draw(); } else go(i);
      }
    });
    draw();
  }
  function stop() { state.playing = false; Sound.stop(); draw(); }
  function toggle() {
    if (first < 0) return;
    if (state.playing) { stop(); return; }
    follow = true;
    // po dohraní začni odznova, inak pokračuj od vybraného miesta
    if (!ring && nextChange(state.at) < 0 && steps[state.at].bar === steps[steps.length - 1].bar) go(Math.max(first, 0));
    play();
  }

  // ---- slučka ----
  function startPick(a) {
    if (state.playing) { state.playing = false; Sound.stop(); }
    pick = { a: a };
    setRing();
    draw();
    showBars();
  }
  function pickBar(t) {
    if (pick.a === null) { startPick(t); return; }
    loop = { a: Math.min(pick.a, t), b: Math.max(pick.a, t), on: true };
    pick = null;
    setRing();
    saveLoop();
    follow = true;
    go(ring[0]);
    play();
  }
  function toggleLoop() {
    if (pick) pick = null; // výber sa zruší
    else if (!loop) { startPick(null); return; }
    else loop.on = !loop.on;
    setRing();
    if (loop) saveLoop();
    if (state.playing) play();
    else if (ring && ring.indexOf(state.at) < 0) go(ring[0]);
    else draw();
  }
  // Na mobile sú takty pod hmatníkom — pri výbere ich ukáž.
  function showBars() {
    const r = app.querySelector('.bars').getBoundingClientRect(), col = app.querySelector('.stage-col').getBoundingClientRect();
    const top = col.width > window.innerWidth * 0.7 ? col.height + 12 : 28;
    if (r.top < top || r.top > window.innerHeight * 0.75) window.scrollBy({ top: r.top - top, behavior: calm ? 'auto' : 'smooth' });
  }

  app.addEventListener('change', function (e) {
    if (e.target.id !== 'key') return;
    e.target.blur();
    setKey(e.target.value);
  });
  UI.actions(app, {
    original: function () { setKey(song.key); },
    loop: toggleLoop,
    reloop: function () { startPick(null); },
    play: toggle,
    other: otherGrip,
    jump: function (v) {
      const p = v.split('.');
      if (pick) { pickBar(+p[0]); return; }
      if (ring && (+p[0] < loop.a || +p[0] > loop.b)) { startPick(+p[0]); return; } // klik mimo = nová slučka
      follow = true;
      go(steps.findIndex(function (x) { return x.bar === +p[0] && x.beat === +p[1]; }));
      if (state.playing) play();
    },
    inst: function (v) {
      state.inst = v;
      Store.setPref('role', v === 'kontrabas' ? 'basista' : 'kontras');
      if (v !== 'kontrabas') Store.setPref('inst', v);
      pref.inst = Store.prefs().inst;
      line = computeLine();
      state.picked = false;
      draw();
      if (state.playing) play();
    },
    tempo: function (v) {
      song.tempo = Math.max(40, Math.min(200, (song.tempo || 100) + +v));
      Store.save(song);
      draw();
      if (state.playing) play();
    },
    style: function (v) {
      Store.setAccomp(song, v);
      Store.save(song);
      draw();
      if (state.playing) play();
    }
  });

  // Medzerník = prehrať / zastaviť.
  function isSpace(e) { return e.code === 'Space' || e.key === ' '; }
  document.addEventListener('keydown', function (e) {
    if (!isSpace(e)) return;
    e.preventDefault(); // nescrolluj a nestláčaj tlačidlo, na ktorom je kurzor
    if (document.activeElement.classList.contains('hit')) document.activeElement.blur(); // bez rámika okolo karty
    if (!e.repeat) toggle();
  });
  document.addEventListener('keyup', function (e) { if (isSpace(e)) e.preventDefault(); });
  window.addEventListener('pagehide', function () { Sound.stop(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  song.tempo = song.tempo || 100;
  if (first >= 0) line = computeLine();
  setRing();
  if (ring) state.at = ring[0];
  draw();
})();
