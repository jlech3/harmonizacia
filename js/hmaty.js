// hmaty.js — príručka: napíš alebo vyber akord → zloženie, všetky hmaty a ich zvuk.
// Odkaz priamo na akord: hmaty.html?chord=E7&key=a-mol
(function () {
  'use strict';

  const app = document.getElementById('app');
  const INST = [{ id: 'viola', label: 'Viola' }, { id: 'husle', label: 'Husle' }, { id: 'kontrabas', label: 'Basa' }];
  const params = new URLSearchParams(location.search);
  const pref = Store.prefs();
  const key = Theory.getKey(params.get('key') || pref.hmatyKey || 'D-dur');
  const asked = Theory.parseChord(params.get('chord'));
  const state = {
    inst: INST.some(function (x) { return x.id === pref.hmatyInst; }) ? pref.hmatyInst : 'viola',
    key: key.id, chord: asked ? asked.token : key.chords[0], text: '', grip: 0
  };

  // Všetky hmaty akordu: najprv spodné dve struny, v rámci nich najpohodlnejšie.
  function gripsOf(chord) {
    if (state.inst === 'kontrabas') return Bass.places(chord).map(function (p) { return [p]; });
    const cost = function (g) { return g[0].semis + g[1].semis; };
    const low = function (g) { return Math.min(g[0].stringIndex, g[1].stringIndex); };
    return Kontra.allCandidates(chord, state.inst).map(function (c) {
      return c.notes.slice().sort(function (a, b) { return a.stringIndex - b.stringIndex; });
    }).sort(function (a, b) { return low(a) - low(b) || cost(a) - cost(b); });
  }

  function chordButtons(list) {
    return '<div class="chords" role="group" aria-label="Akordy na výber">' + list.map(function (t) {
      return '<button type="button" data-do="chord" data-v="' + UI.esc(t) + '" aria-pressed="' + (t === state.chord) + '">' + UI.esc(t) + '</button>';
    }).join('') + '</div>';
  }

  function draw() {
    const chord = Theory.parseChord(state.chord);
    const grips = gripsOf(chord);
    const at = Math.min(state.grip, grips.length - 1);
    const typing = state.text.trim() !== '';
    const found = typing ? Theory.suggest(state.text) : Theory.getKey(state.key).chords;
    const len = chord.token.length;
    UI.draw(app,
      '<div class="grips-left"><h1>Hmaty</h1>' + UI.pills('inst', INST, state.inst, 'Nástroj') +
      '<div class="pick"><select class="select" id="key" aria-label="Tónina">' + UI.keyOptions(state.key) + '</select>' +
      '<div class="search' + (found.length ? '' : ' bad') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>' +
      '<input id="find" type="text" value="' + UI.esc(state.text) + '" placeholder="Napíš akord, napr. Gm6" aria-label="Napíš akord" maxlength="12" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      '<button type="button" class="x" data-do="clear" aria-label="Vymazať"' + (state.text ? '' : ' hidden') + '>×</button></div></div>' +
      (found.length ? chordButtons(found) : '<p class="none">Taký akord nepoznám. Skús napríklad D7, Gm6 alebo Adim.</p>') + '</div>' +

      '<div><section class="card grip" aria-label="Hmat akordu"><div class="head"><strong class="big" style="--z: ' + (len > 5 ? 0.5 : len > 4 ? 0.6 : len > 3 ? 0.8 : 1) + '">' + UI.esc(chord.token) + '</strong>' +
      '<button type="button" class="btn" data-do="play">Prehrať</button></div>' +
      '<p class="full"><span>' + UI.esc(chord.name) + '</span>' + (chord.sheet === chord.token ? '' : '<span>v notách ' + UI.esc(chord.sheet) + '</span>') + '</p>' +
      '<div class="glide">' + Fingerboard.svg(state.inst, grips[at]) + '</div>' +
      '<div class="legend">' + chord.notes.map(function (n) {
        return '<span><i style="background: ' + Fingerboard.COLORS[n.role][0] + '"></i>' + n.name + ' <em>' + n.roleName + '</em></span>';
      }).join('') + '</div></section>' +
      (grips.length > 1 ? '<div class="others" role="group" aria-label="Všetky hmaty tohto akordu">' + grips.map(function (g, i) {
        return '<button type="button" data-do="grip" data-v="' + i + '" aria-pressed="' + (i === at) + '">' + Fingerboard.svg(state.inst, g) + '</button>';
      }).join('') + '</div>' : '') + '</div>');
  }

  function set(change) { Object.assign(state, change); draw(); }
  function play() {
    const grips = gripsOf(Theory.parseChord(state.chord));
    const g = grips[Math.min(state.grip, grips.length - 1)];
    Sound.playGrip(g.map(function (n) { return n.midi; }), state.inst === 'kontrabas' ? 'bass' : 'kontra');
  }

  UI.actions(app, {
    inst: function (v) { Store.setPref('hmatyInst', v); set({ inst: v, grip: 0 }); },
    chord: function (v) { set({ chord: v, grip: 0 }); },
    grip: function (v) { set({ grip: +v }); play(); }, // nový hmat hneď aj počuť
    clear: function () { set({ text: '' }); document.getElementById('find').focus(); },
    play: play
  });
  app.addEventListener('change', function (e) {
    if (e.target.id !== 'key') return;
    Store.setPref('hmatyKey', e.target.value);
    set({ key: e.target.value, chord: Theory.getKey(e.target.value).chords[0], text: '', grip: 0 });
  });
  app.addEventListener('input', function (e) {
    if (e.target.id !== 'find') return;
    const hit = Theory.parseChord(e.target.value);
    set(hit ? { text: e.target.value, chord: hit.token, grip: 0 } : { text: e.target.value });
  });
  app.addEventListener('keydown', function (e) {
    if (e.target.id !== 'find') return;
    if (e.key === 'Escape') set({ text: '' });
    if (e.key === 'Enter') {
      const first = Theory.suggest(state.text)[0];
      if (first) set({ chord: first, grip: 0 });
    }
  });
  draw();
})();
