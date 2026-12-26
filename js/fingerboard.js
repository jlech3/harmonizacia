// fingerboard.js — kreslenie hmatníka (SVG ako text) s vyznačenými prstami.
// Farby čiar určuje app.css (svetlý / tmavý vzhľad), farby tónov sú vždy rovnaké.
(function (global) {
  'use strict';

  // Farby podľa roly tónu v akorde: [výplň, písmo].
  const COLORS = {
    'Základný tón': ['#B81D24', '#FFFFFF'],
    'Tercia': ['#2F6D39', '#FFFFFF'],
    'Kvinta': ['#2B4B7E', '#FFFFFF'],
    'Septima': ['#D49A1F', '#121212']
  };
  const X0 = 40, STEP = 60, Y0 = 164, ROW = 46; // nula hmatníka, poltón, spodná struna, rozostup strún
  const MAJOR = [2, 4, 5, 7]; // durový hmat: 1.–4. prst (husle, viola)

  function finger(n, i) {
    const c = COLORS[n.role] || COLORS['Základný tón'];
    const fill = n.isOpen ? '#FFFFFF' : c[0], edge = n.isOpen ? c[0] : '#FFFFFF', ink = n.isOpen ? c[0] : c[1];
    return '<g class="dot" data-key="d' + i + '" style="transform: translate(' + (X0 + n.semis * STEP) + 'px, ' + (Y0 - n.stringIndex * ROW) + 'px)">' +
      '<circle r="25" stroke-width="3" style="fill: ' + fill + '; stroke: ' + edge + '"></circle>' +
      '<text y="8" text-anchor="middle" font-size="22" style="fill: ' + ink + '">' + n.note + '</text>' +
      '<circle class="badge" cx="22" cy="-22" r="14" fill="#2B2B33" stroke="#FFFFFF" stroke-width="2"></circle>' +
      '<text class="badge-t" x="22" y="-16" text-anchor="middle" font-size="17" fill="#FFFFFF">' + n.finger + '</text></g>';
  }

  // Naznačený prst ďalšieho akordu: čiarkovaný krúžok bez čísla prsta.
  function ghost(n) {
    const c = (COLORS[n.role] || COLORS['Základný tón'])[0];
    return '<g class="ghost" transform="translate(' + (X0 + n.semis * STEP) + ' ' + (Y0 - n.stringIndex * ROW) + ')">' +
      '<circle r="25" style="stroke: ' + c + '"></circle><text y="8" text-anchor="middle" font-size="22">' + n.note + '</text></g>';
  }

  function describe(notes) {
    return notes.map(function (n) {
      return n.note + ' na strune ' + n.stringName + (n.isOpen ? ', prázdna struna' : ', ' + n.finger + '. prst');
    }).join('; ');
  }

  // notes = hmaty z Kontra / Bass. Prvá je vždy tercia, aby pri zmene hmatu prst plynulo
  // prešiel na nové miesto toho istého tónu.
  // next = { notes, key }: pri hraní piesne naznačí hmat ďalšieho akordu; vtedy každý prst
  // ostáva na svojej strune a len sa po nej posunie (key = nová hodnota pri každej zmene).
  function svg(instId, notes, next) {
    const strings = global.Instruments.INSTRUMENTS[instId].strings;
    const major = instId !== 'kontrabas';
    let h = '<line class="nut" x1="40" y1="26" x2="40" y2="164"></line>';
    for (let s = 1; s <= 7; s++) {
      const x = X0 + s * STEP, on = major && MAJOR.indexOf(s) !== -1;
      h += '<line class="' + (on ? 'fret major' : 'fret') + '" x1="' + x + '" y1="' + (on ? 16 : 26) + '" x2="' + x + '" y2="' + (on ? 174 : 164) + '"></line>';
    }
    strings.forEach(function (st, i) {
      const y = Y0 - i * ROW;
      h += '<line class="string" x1="40" y1="' + y + '" x2="474" y2="' + y + '" stroke-width="' + (3.9 - i * 0.8).toFixed(1) + '"></line>' +
        '<text class="open" x="-17" y="' + (y + 7) + '" font-size="19">' + st.name + '</text>';
    });
    const sorted = notes.slice().sort(function (a, b) {
      return next ? a.stringIndex - b.stringIndex : (b.role === 'Tercia') - (a.role === 'Tercia');
    });
    if (next) {
      // kde prst ostáva na mieste, krúžok netreba
      const move = next.notes.filter(function (n) {
        return !notes.some(function (x) { return x.stringIndex === n.stringIndex && x.semis === n.semis; });
      });
      h += '<g data-key="next' + next.key + '">' + move.map(ghost).join('') + '</g>';
    }
    return '<svg class="board" viewBox="-18 -13 518 200" role="img" aria-label="' + describe(sorted) + '">' + h + sorted.map(finger).join('') + '</svg>';
  }

  global.Fingerboard = { COLORS: COLORS, svg: svg };
})(window);
