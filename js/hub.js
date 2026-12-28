// hub.js — Domov: nadpis, odkaz na piesne a ukážka hmatu, ktorá sa dá prepínať.
(function () {
  'use strict';

  const CHORDS = ['a', 'd', 'E7'];
  const app = document.getElementById('app');
  let now = 'a';

  function draw() {
    const chord = Theory.parseChord(now);
    const grip = Kontra.computeLine([chord], 'viola')[0].dvojhmat;
    UI.draw(app,
      '<div><h1>Nauč sa doprevádzať ľudové melódie.</h1><a class="btn" href="kniznica.html">Otvoriť piesne</a></div>' +
      '<section class="card glide" aria-label="Ukážka hmatu"><div class="head"><strong class="big">' + now + '</strong>' +
      UI.pills('chord', CHORDS.map(function (c) { return { id: c, label: c }; }), now, 'Akord') + '</div>' +
      Fingerboard.svg('viola', grip) + '</section>');
  }
  UI.actions(app, { chord: function (v) { now = v; draw(); } });
  draw();
})();
