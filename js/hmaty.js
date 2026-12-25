// hmaty.js — príručka hmatov: jeden akord = zloženie, dvojhmaty kontry (viola/husle)
// a basový tón na kontrabase. Jediné miesto v aplikácii, kde sa hmaty akordu ukazujú
// podrobne; pieseň aj tréning sem odkazujú (hmaty.html?chord=E7&key=a-mol).
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  const params = new URLSearchParams(location.search);
  const prefs = Store.prefs();
  const state = {
    key: Theory.getKey(params.get('key') || 'D-dur').id,
    token: params.get('chord') || '',
    inst: prefs.inst === 'husle' ? 'husle' : 'viola',
    role: prefs.role
  };

  // Akord tóniny (z Theory.functionsFor / extraChords) → token, ktorému rozumie parseChord.
  function tokenOf(ch) {
    const root = ch.notes[0].name;
    switch (ch.quality) {
      case 'mol': return root.toLowerCase();
      case 'dur7': return root + '7';
      case 'dim': return root + '0';
      case 'dur': return root;
      default: return null; // zväčšený a pod. — parseChord ich nepozná
    }
  }
  // Akordy tóniny s funkciou: T, S, D7 a ďalšie stupne.
  function keyChords(key) {
    const f = Theory.functionsFor(key);
    const list = [
      { ch: f.T, label: 'T', main: true }, { ch: f.S, label: 'S', main: true }, { ch: f.D, label: 'D', main: true }
    ];
    Theory.extraChords(key).forEach(function (ch) { list.push({ ch: ch, label: ch.degree + '.', main: false }); });
    const seen = {};
    return list.map(function (it) { return { token: tokenOf(it.ch), label: it.label, main: it.main, fnName: it.ch.fnName }; })
      .filter(function (it) { if (!it.token || seen[it.token]) return false; seen[it.token] = true; return true; });
  }
  function pcsKey(chord) { return chord.notes.map(function (n) { return n.pc; }).sort().join(','); }
  // Funkcia akordu v zvolenej tónine (ak tam patrí).
  function functionInKey(chord) {
    const key = Theory.getKey(state.key);
    const want = pcsKey(chord);
    const hit = keyChords(key).find(function (it) { const c = Theory.parseChord(it.token); return c && pcsKey(c) === want; });
    return hit ? hit.fnName + ' v tónine ' + key.display : null;
  }

  function fullName(chord) {
    const r = chord.notes[0].name;
    if (chord.has7) return r + '7 — dominantný septakord';
    if (chord.quality === 'dim') return r + ' zmenšený';
    return r + (chord.quality === 'mol' ? ' mol' : ' dur');
  }

  // ---- výber ----
  function fillKeys() {
    const sel = $('key');
    Theory.KEYS.forEach(function (k) {
      const o = document.createElement('option');
      o.value = k.id; o.textContent = k.display;
      sel.appendChild(o);
    });
    sel.value = state.key;
    sel.addEventListener('change', function () {
      state.key = sel.value;
      state.token = keyChords(Theory.getKey(state.key))[0].token;
      $('own').value = '';
      update();
    });
  }
  function renderChips() {
    const host = $('chords');
    host.innerHTML = '';
    keyChords(Theory.getKey(state.key)).forEach(function (it) {
      const b = el('button', 'chip-chord' + (it.main ? ' tsd' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', it.token === state.token ? 'true' : 'false');
      b.appendChild(el('span', 'cc-fn', it.label));
      b.appendChild(document.createTextNode(it.token));
      b.title = it.fnName;
      b.addEventListener('click', function () { state.token = it.token; $('own').value = ''; update(); });
      host.appendChild(b);
    });
  }
  $('own').addEventListener('input', function () {
    const v = $('own').value.trim();
    const ok = !v || !!Theory.parseChord(v);
    $('own').classList.toggle('bad', !ok);
    if (v && ok) { state.token = v; update(); }
  });

  // ---- detail ----
  function notesRow(chord) {
    const row = el('div', 'hm-notes');
    chord.notes.forEach(function (n) {
      const p = el('span', 'hm-note');
      const dot = el('span', 'dot');
      dot.style.background = Fingerboard.ROLE_COLORS[n.role] || '#888';
      p.appendChild(dot);
      p.appendChild(el('b', null, n.name));
      p.appendChild(el('span', 'muted', n.role.toLowerCase()));
      row.appendChild(p);
    });
    return row;
  }
  function pcsOf(notes) { return notes.map(function (n) { return n.pc; }); }

  function kontraCard(chord) {
    const card = el('section', 'card hm-card kon');
    const head = el('div', 'hm-card-head');
    head.appendChild(el('h2', null, 'Kontra · dvojhmaty'));
    const seg = el('div', 'seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Nástroj kontry');
    [['viola', 'Viola'], ['husle', 'Husle']].forEach(function (o) {
      const b = el('button', null, o[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.inst === o[0] ? 'true' : 'false');
      b.addEventListener('click', function () { state.inst = o[0]; Store.setPref('inst', o[0]); update(); });
      seg.appendChild(b);
    });
    head.appendChild(seg);
    card.appendChild(head);
    card.appendChild(el('p', 'hint', chord.has7
      ? 'Pri septakorde kontra hrá terciu a septimu (tritón) — dva tóny na dvoch susedných strunách, prednostne na spodných dvoch.'
      : 'Kontra hrá dva tóny akordu na dvoch susedných strunách, prednostne na spodných dvoch. Tercia nesmie chýbať — určuje dur alebo mol.'));

    const rec = Kontra.computeLine([chord], state.inst)[0];
    const recKey = rec ? rec.dvojhmat.map(function (n) { return n.stringIndex + ':' + n.semis; }).join('|') : '';
    const list = el('div', 'dv-list');
    Kontra.candidates(chord, state.inst).forEach(function (c) {
      const notes = c.notes.slice().sort(function (a, b) { return a.stringIndex - b.stringIndex; });
      const isRec = notes.map(function (n) { return n.stringIndex + ':' + n.semis; }).join('|') === recKey;
      const item = el('div', 'dv-item' + (isRec ? ' rec' : ''));
      const top = el('div', 'dv-top');
      top.appendChild(el('b', null, notes.map(function (n) { return n.note; }).join(' – ')));
      if (isRec) top.appendChild(el('span', 'pill amber', 'odporúčaný'));
      item.appendChild(top);
      item.appendChild(Fingerboard.render(state.inst, notes));
      item.appendChild(el('div', 'dv-sub', notes.map(function (n) {
        return n.stringName + ' struna: ' + (n.isOpen ? 'prázdna' : n.finger + '. prst') + ' (' + n.role.toLowerCase() + ')';
      }).join(' · ')));
      const pb = el('button', 'btn btn-soft btn-sm', 'Prehrať dvojhmat');
      pb.type = 'button';
      pb.addEventListener('click', function () { Sound.playChord(pcsOf(notes), { octave: 3, voice: 'kontra', duration: 1.2 }); });
      item.appendChild(pb);
      list.appendChild(item);
    });
    card.appendChild(list);

    const all = el('details', 'hm-all');
    all.appendChild(el('summary', null, 'Všetky tóny akordu v 1. polohe'));
    all.appendChild(el('p', 'hint', 'Z týchto tónov si môžeš poskladať aj iný dvojhmat — vždy dve susedné struny.'));
    all.appendChild(Fingerboard.render(state.inst, Instruments.placementsForChord(state.inst, chord.notes)));
    card.appendChild(all);
    return card;
  }

  function bassCard(chord) {
    const card = el('section', 'card hm-card bas');
    card.appendChild(el('div', 'hm-card-head')).appendChild(el('h2', null, 'Basa · kontrabas'));
    const cands = Bass.candidates(chord);
    const tone = cands[0];
    if (!tone) { card.appendChild(el('p', 'hint', 'Basový tón sa v nízkych polohách nedá chytiť.')); return card; }
    let why;
    if (chord.has7) why = 'Pri septakorde bas hrá terciu (' + tone.note + ') — citlivý tón, ktorý vedie o poltón nahor do základného tónu nasledujúceho akordu.';
    else if (chord.quality === 'dim') why = 'Pri zmenšenom akorde bas hrá zmenšenú kvintu (' + tone.note + ') — vedie o poltón nahor.';
    else why = 'Bas hrá základný tón akordu (' + tone.note + ').';
    const big = el('div', 'hm-bass-tone');
    big.appendChild(el('span', 'bt', tone.note));
    big.appendChild(el('span', 'muted', tone.role.toLowerCase()));
    card.appendChild(big);
    card.appendChild(el('p', 'hint', why + ' V nízkych polohách hráš prstami 1 – 2 – 4.'));

    // Každé miesto, kde sa tón dá chytiť, raz — s prstom pre polohu najbližšie k domácej.
    const byPlace = {};
    cands.forEach(function (p) {
      const k = p.stringIndex + ':' + p.semis;
      const d = p.handLoc == null ? -1 : Math.abs(p.handLoc - 2);
      if (!byPlace[k] || d < byPlace[k].d) byPlace[k] = { p: p, d: d };
    });
    const places = Object.keys(byPlace).map(function (k) { return byPlace[k].p; });
    card.appendChild(Fingerboard.render('kontrabas', places));
    card.appendChild(el('div', 'dv-sub', places.map(function (p) {
      return p.stringName + ' struna: ' + (p.isOpen ? 'prázdna' : p.finger + '. prst (poloha ' + p.handLoc + ')');
    }).join(' · ')));
    const pb = el('button', 'btn btn-soft btn-sm', 'Prehrať basový tón');
    pb.type = 'button';
    pb.addEventListener('click', function () { Sound.playNote(tone.pc, { octave: 2, voice: 'bass', duration: 1.4 }); });
    card.appendChild(pb);
    return card;
  }

  function renderDetail() {
    const host = $('detail');
    host.innerHTML = '';
    const chord = Theory.parseChord(state.token);
    if (!chord) { host.appendChild(el('p', 'hint', 'Vyber akord.')); return; }

    const head = el('div', 'hm-head');
    const t = el('div');
    t.appendChild(el('h2', 'hm-title', chord.token));
    t.appendChild(el('p', 'hm-sub', fullName(chord)));
    const fn = functionInKey(chord);
    if (fn) t.appendChild(el('span', 'pill teal', fn));
    head.appendChild(t);
    const pb = el('button', 'btn btn-grad', 'Prehrať akord');
    pb.type = 'button';
    pb.addEventListener('click', function () { Sound.playChord(pcsOf(chord.notes), { octave: 3, voice: 'kontra', duration: 1.4 }); });
    head.appendChild(pb);
    host.appendChild(head);
    host.appendChild(notesRow(chord));

    const grid = el('div', 'hm-grid');
    const k = kontraCard(chord), b = bassCard(chord);
    if (state.role === 'basista') { grid.appendChild(b); grid.appendChild(k); }
    else { grid.appendChild(k); grid.appendChild(b); }
    host.appendChild(grid);
  }

  function update() {
    renderChips();
    renderDetail();
    const q = new URLSearchParams({ chord: state.token, key: state.key });
    history.replaceState(null, '', 'hmaty.html?' + q.toString());
    document.title = state.token + ' — Hmaty — Harmonizácia';
  }

  fillKeys();
  if (!state.token || !Theory.parseChord(state.token)) state.token = keyChords(Theory.getKey(state.key))[0].token;
  else if (!keyChords(Theory.getKey(state.key)).some(function (it) { return it.token === state.token; })) $('own').value = state.token;
  update();
})();
