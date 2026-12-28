// kniznica.js — zoznam piesní: hľadanie, otvorenie, nová pieseň, mazanie s možnosťou vrátiť.
(function () {
  'use strict';

  const app = document.getElementById('app');
  const state = { text: '', gone: null };
  let timer = null;

  // Hľadá bez ohľadu na dĺžne, mäkčene a veľké písmená.
  function plain(x) { return String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function titleOf(s) { return s.title || 'Bez názvu'; }

  function draw() {
    const all = Store.list();
    const q = plain(state.text);
    const shown = all.filter(function (s) {
      return plain([titleOf(s), Theory.getKey(Lines.keyOf(s)).display, s.region, s.style].join(' ')).indexOf(q) !== -1;
    });
    UI.draw(app,
      '<div class="list-head"><h1>Piesne</h1><div class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>' +
      '<input id="find" type="text" value="' + UI.esc(state.text) + '" placeholder="Hľadať" aria-label="Hľadať pieseň" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="x" data-do="clear" aria-label="Vymazať hľadanie"' + (state.text ? '' : ' hidden') + '>×</button></div>' +
      '<a class="btn" href="editor.html">Nová pieseň</a></div>' +
      (shown.length ? '<section class="songs" aria-label="Zoznam piesní">' + shown.map(function (s) {
        return '<div class="song-card" data-key="' + UI.esc(s.id) + '"><a href="piesen.html?id=' + encodeURIComponent(s.id) + '"><strong>' + UI.esc(titleOf(s)) + '</strong><span>' + Theory.getKey(Lines.keyOf(s)).display + '</span></a>' +
          '<button type="button" class="x" data-do="remove" data-v="' + UI.esc(s.id) + '" title="Zmazať pieseň" aria-label="Zmazať pieseň ' + UI.esc(titleOf(s)) + '">×</button></div>';
      }).join('') + '</section>' : '<p class="songs-none">' + (all.length ? 'Takú pieseň tu nemáš.' : 'Zatiaľ tu nemáš žiadnu pieseň.') + '</p>') +
      (state.gone ? '<div class="undo" role="status"><span>Zmazané: ' + UI.esc(titleOf(state.gone)) + '</span><button type="button" data-do="undo">Vrátiť</button></div>' : ''));
  }

  UI.actions(app, {
    clear: function () { state.text = ''; draw(); document.getElementById('find').focus(); },
    remove: function (id) {
      state.gone = Store.get(id);
      Store.remove(id);
      clearTimeout(timer);
      timer = setTimeout(function () { state.gone = null; draw(); }, 10000);
      draw();
    },
    undo: function () {
      clearTimeout(timer);
      if (state.gone) Store.restore(state.gone);
      state.gone = null;
      draw();
    }
  });
  app.addEventListener('input', function (e) { if (e.target.id === 'find') { state.text = e.target.value; draw(); } });
  app.addEventListener('keydown', function (e) { if (e.target.id === 'find' && e.key === 'Escape') { state.text = ''; draw(); } });
  // návrat tlačidlom Späť: prehliadač môže ukázať starú podobu stránky
  window.addEventListener('pageshow', function (e) { if (e.persisted) draw(); });
  draw();
})();
