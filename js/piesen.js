// piesen.js — zobrazenie piesne: metadáta, prehrávanie, prepínač roly
// (Basista / Kontráš / Oboje) a nástroja kontry (viola / husle), hmaty ku každému akordu.
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  const DIFF = {
    zaciatocnik: { label: 'Začiatočník', cls: 'teal' },
    mierne: { label: 'Mierne pokročilý', cls: 'amber' },
    pokrocily: { label: 'Pokročilý', cls: 'coral' }
  };

  const id = new URLSearchParams(location.search).get('id');
  const song = id ? Store.get(id) : null;
  if (!song) { $('notfound').hidden = false; return; }

  // Rola a nástroj sú spoločné nastavenia celej aplikácie (pamätajú sa).
  const pref = Store.prefs();
  const state = { role: pref.role, inst: pref.inst === 'husle' ? 'husle' : 'viola' };
  // Po dobách: slotParsed[i] = akord, ktorý znie v i-tej dobe (null = ticho na začiatku).
  const slotParsed = Store.slotChords(song).map(function (t) { return t ? Theory.parseChord(t) : null; });
  const parsed = [];   // karty / linky — len doby s akordom
  const cardSlot = []; // index doby pre každú kartu (na zvýraznenie počas hrania)
  slotParsed.forEach(function (c, i) { if (c) { parsed.push(c); cardSlot.push(i); } });

  function keyDisplay(k) { const o = Theory.getKey(k); return o ? o.display : k; }

  // ---- hlavička ----
  function renderHead() {
    document.title = (song.title || 'Pieseň') + ' — Harmonizácia';
    $('title').textContent = song.title || 'Bez názvu';
    $('edit').href = 'editor.html?id=' + encodeURIComponent(song.id);
    const meta = $('meta');
    meta.innerHTML = '';
    const add = function (text, cls) { if (text) meta.appendChild(el('span', 'pill' + (cls ? ' ' + cls : ''), text)); };
    add(keyDisplay(song.key), 'mono');
    add(song.timeSig, 'mono');
    const acc = Store.ACCOMP.find(function (a) { return a.id === Store.accompOf(song); });
    if (acc) add('Spodky: ' + acc.label, 'peri');
    add(song.style);
    add(song.region);
    const d = DIFF[song.difficulty];
    if (d) add(d.label, d.cls);
  }

  // ---- vlastné hmaty ----
  // song.grips[nástroj][doba] = { chord, grip }. Výber platí pre celý úsek, kým znie
  // ten istý akord (kľúč = prvá doba úseku). Keď sa akord na tom mieste v editore
  // zmení, výber sa ignoruje.
  const perBar = Store.slotsFor(song.timeSig);
  const runStart = parsed.map(function (ch, i) {
    let j = i;
    while (j > 0 && cardSlot[j - 1] === cardSlot[j] - 1 && parsed[j - 1].token === ch.token) j--;
    return j;
  });
  function hmatyUrl(ch) {
    return 'hmaty.html?chord=' + encodeURIComponent(ch.token) + '&key=' + encodeURIComponent(song.key || '');
  }
  // fixed[i] = vybraný hmat pre i-ty akord (alebo null); úsek skipRun sa vynechá.
  function fixedLine(skipRun) {
    const g = (song.grips && song.grips[state.inst]) || {};
    return parsed.map(function (ch, i) {
      const r = runStart[i];
      if (r === skipRun) return null;
      const v = g[cardSlot[r]];
      return v && v.chord === ch.token ? v.grip : null;
    });
  }
  function setGrip(r, grip) {
    song.grips = song.grips || {};
    const g = song.grips[state.inst] = song.grips[state.inst] || {};
    if (grip) g[cardSlot[r]] = { chord: parsed[r].token, grip: grip };
    else delete g[cardSlot[r]];
    Store.save(song);
    renderGrid();
    if (playing) play(); // nech hneď počuť nový hmat
  }
  function runBars(r) {
    let e = r;
    while (e + 1 < parsed.length && runStart[e + 1] === r) e++;
    const a = Math.floor(cardSlot[r] / perBar) + 1, b = Math.floor(cardSlot[e] / perBar) + 1;
    return a === b ? 'takt ' + a : 'takty ' + a + '–' + b;
  }
  function gripText(notes) {
    return notes.map(function (n) {
      return n.stringName + ': ' + n.note + ' (' + (n.isOpen ? 'prázdna' : n.finger + '. prst') + ')';
    }).join(' · ');
  }

  // Okno s výberom hmatu pre akord na i-tej pozícii.
  function openPicker(i) {
    const r = runStart[i];
    const ch = parsed[i];
    const recKey = Kontra.gripKey(Kontra.computeLine(parsed, state.inst, fixedLine(r))[i].dvojhmat);
    const curKey = Kontra.gripKey(Kontra.computeLine(parsed, state.inst, fixedLine(-1))[i].dvojhmat);
    const dlg = $('gripDlg');
    $('gripTitle').textContent = ch.token + ' — vyber hmat';
    $('gripSub').textContent = 'Platí, kým znie tento akord (' + runBars(r) + '). Ostatné akordy sa mu prispôsobia.';
    const list = $('gripList');
    list.innerHTML = '';
    // najprv spodné struny (C–G), v rámci nich odporúčaný hmat prvý
    const lowest = function (c) { return Math.min(c.notes[0].stringIndex, c.notes[1].stringIndex); };
    Kontra.allCandidates(ch, state.inst).sort(function (a, b) {
      return lowest(a) - lowest(b) || (Kontra.gripKey(b) === recKey) - (Kontra.gripKey(a) === recKey);
    }).forEach(function (c) {
      const notes = c.notes.slice().sort(function (a, b) { return a.stringIndex - b.stringIndex; });
      const key = Kontra.gripKey(c);
      const on = key === curKey;
      const opt = el('button', 'grip-opt' + (on ? ' on' : ''));
      opt.type = 'button';
      opt.setAttribute('aria-pressed', on ? 'true' : 'false');
      const head = el('div', 'grip-head');
      head.appendChild(el('span', null, 'struny ' + notes[0].stringName + '–' + notes[1].stringName));
      if (key === recKey) head.appendChild(el('span', 'pill amber', 'odporúčaný'));
      opt.appendChild(head);
      opt.appendChild(Fingerboard.render(state.inst, notes));
      opt.appendChild(el('div', 'grip-txt', gripText(notes)));
      opt.addEventListener('click', function () {
        // odporúčaný = automatický výber (pri zmene okolia sa prispôsobí)
        setGrip(r, key === recKey ? null : key);
        dlg.close();
        toast(key === recKey ? 'Odporúčaný hmat' : 'Hmat zmenený');
      });
      list.appendChild(opt);
    });
    $('gripAll').href = hmatyUrl(ch);
    $('gripAll').textContent = 'Všetko o akorde ' + ch.token + ' →';
    dlg.showModal();
  }
  $('gripClose').addEventListener('click', function () { $('gripDlg').close(); });
  // klik mimo okna (na stmavené pozadie) ho zavrie
  $('gripDlg').addEventListener('click', function (e) { if (e.target === $('gripDlg')) $('gripDlg').close(); });

  // ---- hmaty ----
  function renderGrid() {
    const grid = $('grid');
    grid.innerHTML = '';
    $('instWrap').style.visibility = state.role === 'basista' ? 'hidden' : 'visible';
    const instName = state.inst === 'husle' ? 'husle' : 'viola';
    $('secLabel').textContent = state.role === 'basista'
      ? 'Basová linka · kontrabas, 1. poloha'
      : (state.role === 'kontras'
        ? 'Kontra linka · dvojhmaty v 1. polohe (' + instName + ')'
        : 'Bas aj kontra · kontrabas + ' + instName);

    if (!parsed.length) {
      grid.appendChild(el('p', 'hint', 'Pieseň zatiaľ nemá žiadne akordy. Pridaj ich v editore.'));
      return;
    }
    const bassLine = Bass.computeLine(parsed);
    const fixed = fixedLine(-1);
    const kontraLine = Kontra.computeLine(parsed, state.inst, fixed);
    const kontraOn = state.role !== 'basista';

    parsed.forEach(function (ch, i) {
      const card = el('article', 'm-card');
      card.dataset.slot = cardSlot[i];
      if (kontraOn) {
        // Klik na akord (kartu) otvorí výber iného hmatu.
        const btn = el('button', 'ch', ch.token);
        btn.type = 'button';
        btn.title = 'Vybrať iný hmat pre ' + ch.token;
        card.appendChild(btn);
        card.classList.add('pickable');
        card.addEventListener('click', function () { openPicker(i); });
      } else {
        // Basista: klik na akord otvorí jeho podrobné hmaty v príručke.
        const link = el('a', 'ch', ch.token);
        link.href = hmatyUrl(ch);
        link.title = 'Všetky hmaty akordu ' + ch.token;
        card.appendChild(link);
      }
      const b = bassLine[i];
      const k = kontraLine[i];
      const basName = b && b.bass[0] ? b.bass[0].note || b.bass[0].name : '–';

      if (kontraOn && k) {
        card.appendChild(Fingerboard.render(state.inst, k.dvojhmat));
        card.appendChild(el('div', 'lab kon', 'kontra ' + k.dvojhmat.map(function (n) { return n.note; }).join('–')));
        if (fixed[i]) card.appendChild(el('span', 'pill amber m-mine', 'tvoj hmat'));
      }
      if (state.role !== 'kontras' && b) {
        card.appendChild(Fingerboard.render('kontrabas', b.bass));
      }
      card.appendChild(el('div', 'lab bas', 'bas ' + basName));
      grid.appendChild(card);
    });
  }

  // ---- prepínače ----
  function wireSeg(segId, key) {
    $(segId).addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-v]');
      if (!btn) return;
      state[key] = btn.getAttribute('data-v');
      Store.setPref(key, state[key]);
      $(segId).querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === btn ? 'true' : 'false'); });
      renderGrid();
    });
  }

  // ---- prehrávanie ----
  // Hrajúci akord drží na obrazovke: keď jeho karta vyjde z okna, stránka sa
  // posunie tak, aby bola hore a pod ňou boli vidieť ďalšie akordy.
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function keepInView(card) {
    const r = card.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.top >= 0 && r.bottom <= vh) return;
    card.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  function markPlaying(i) {
    document.querySelectorAll('.m-card.playing').forEach(function (x) { x.classList.remove('playing'); });
    if (i < 0) return;
    const card = document.querySelector('.m-card[data-slot="' + i + '"]');
    if (card) { card.classList.add('playing'); keepInView(card); }
  }
  let playing = false;
  function play() {
    if (!parsed.length) return;
    playing = true;
    Sound.playSlots(slotParsed, {
      bpm: song.tempo || 104,
      meter: song.timeSig || '2/4',
      style: Store.accompOf(song),
      artic: song.artic || 'auto',
      accent: Store.accentOf(song),
      lengths: Store.lengthsOf(song),
      mode: state.role === 'basista' ? 'bass' : 'band',
      inst: state.inst,
      kontraFixed: fixedLine(-1),
      onStep: function (i) { if (i < 0) playing = false; markPlaying(i); }
    });
  }
  function stop() { playing = false; Sound.stop(); markPlaying(-1); }
  $('play').addEventListener('click', play);
  $('stop').addEventListener('click', stop);

  // Medzerník = prehrať / zastaviť (stránka sa pri hraní posúva a tlačidlá ujdú hore).
  // Neplatí, keď je otvorené okno s hmatmi alebo kurzor stojí v poli na písanie.
  function isSpace(e) { return e.code === 'Space' || e.key === ' '; }
  function spaceIgnored(e) {
    if ($('gripDlg').open) return true;
    const t = e.target;
    return !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range'));
  }
  document.addEventListener('keydown', function (e) {
    if (!isSpace(e) || spaceIgnored(e)) return;
    e.preventDefault(); // nescrolluj a nestláčaj tlačidlo, na ktorom je kurzor
    if (e.repeat) return;
    if (playing) stop(); else play();
  });
  document.addEventListener('keyup', function (e) {
    if (isSpace(e) && !spaceIgnored(e)) e.preventDefault();
  });

  // ---- tempo ----
  // Posuvník a −/+ menia tempo piesne a uložia ho (pri ďalšom otvorení ostane).
  // Ak práve hrá, prehrávanie sa spustí odznova v novom tempe.
  const TEMPO_MIN = 40, TEMPO_MAX = 200;
  function showTempo(v) {
    v = Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, Math.round(v) || 104));
    song.tempo = v;
    $('tempo').value = v;
    $('tempoOut').textContent = v + ' BPM';
  }
  function commitTempo() {
    Store.save(song);
    if (playing) play();
  }
  $('tempo').addEventListener('input', function () { showTempo(+$('tempo').value); });
  $('tempo').addEventListener('change', commitTempo);
  $('tempoDown').addEventListener('click', function () { showTempo(song.tempo - 5); commitTempo(); });
  $('tempoUp').addEventListener('click', function () { showTempo(song.tempo + 5); commitTempo(); });
  showTempo(song.tempo || 104);

  // ---- zdieľanie / stiahnutie ----
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  $('share').addEventListener('click', function () {
    const url = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('Odkaz skopírovaný'); }, function () { toast('Odkaz: ' + url); });
    } else { toast('Odkaz: ' + url); }
  });
  $('download').addEventListener('click', function () {
    const blob = new Blob([JSON.stringify(song, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const slug = (song.title || 'piesen').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    a.href = URL.createObjectURL(blob);
    a.download = (slug || 'piesen') + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    toast('Pieseň stiahnutá ako .json');
  });

  // Prepínače nastav podľa uložených nastavení.
  [['role', state.role], ['inst', state.inst]].forEach(function (p) {
    $(p[0]).querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-v') === p[1] ? 'true' : 'false'); });
  });
  wireSeg('role', 'role');
  wireSeg('inst', 'inst');
  renderHead();
  renderGrid();
  $('song').hidden = false;
})();
