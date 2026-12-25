// trening.js — denný tréning harmonizácie. Cvičenia stoja na šablónach z praxe
// (js/harmony.js, docs/vyskum.md) a ukladajú pokrok (js/progress.js).
//  • Doplň akord, Čo príde ďalej, Počuj funkciu — „na čo zmeniť" (ucho + slovník)
//  • Nájdi dvojhmat — ruka kontráša (klik na hmatník)
//  • Basový tón, Počuj prechod — basa (vedúci tón, prechody)
//  • Hraj so mnou, Postav basovú linku — hranie so spodkami (bez hodnotenia)
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, onClick) { const b = el('button', cls, text); b.type = 'button'; if (onClick) b.addEventListener('click', onClick); return b; }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ---- nastavenia ----
  const pref = Store.prefs();
  const state = {
    key: Harmony.KEY_ORDER.indexOf(pref.trKey) !== -1 ? pref.trKey : Harmony.KEY_ORDER[0],
    sound: pref.trSound === 'band' ? 'band' : 'piano',
    role: ['kontras', 'basista', 'oboje'].indexOf(pref.role) !== -1 ? pref.role : 'kontras',
    tempo: [70, 90, 120].indexOf(+pref.trTempo) !== -1 ? +pref.trTempo : 90,
    inst: pref.inst === 'husle' ? 'husle' : 'viola'
  };
  function keyDisplay(id) { return Theory.getKey(id).display; }
  function level() { return Progress.level(state.key); }

  function chordsOf(degs) { return Harmony.realize(state.key, degs).map(function (t) { return Theory.parseChord(t); }); }
  function degLabel(deg) { const i = Harmony.degreeInfo(state.key, deg); return i ? i.fn : ''; }   // funkcia (pre logiku)
  function chipOf(deg) { return Harmony.chipLabel(state.key, deg); }                              // štítok pre oči
  function T(str) { return Harmony.text(state.key, str); }                                          // {V7} → A7 …

  function play(chords, extra) {
    return Sound.playChords(chords, Object.assign({ bpm: state.tempo, sound: state.sound, style: 'estam' }, extra || {}));
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  // Šablóna pre otázku: aktuálna úroveň má dvojnásobnú váhu, slabé šablóny sa opakujú častejšie.
  function pickPattern(filter, prefix) {
    const lv = level();
    let list = Harmony.patterns(state.key, lv).filter(filter || function () { return true; });
    if (!list.length) list = Harmony.patterns(state.key, lv);
    const weighted = [];
    list.forEach(function (p) { weighted.push(p); if (p.lv === lv) weighted.push(p); });
    return Progress.pickWeighted(state.key, weighted, function (p) { return (prefix || 'p') + ':' + p.id; });
  }

  // Čip akordu (token + funkcia).
  function chordChip(deg, cls) {
    const c = el('span', 'tr-chip' + (cls ? ' ' + cls : ''));
    c.appendChild(el('b', null, Harmony.token(state.key, deg)));
    c.appendChild(el('small', null, chipOf(deg)));
    return c;
  }
  // Postup ako riadok v spevníku: takty s číslom a taktovými čiarami (len na čítanie).
  // hideIdx = takt s otáznikom; extraQ = pridať otáznik na koniec (čo príde ďalej).
  function seqRow(degs, hideIdx, extraQ) {
    const wrap = el('div', 'tr-sheet');
    wrap.appendChild(el('span', 'tr-sheet-lbl', 'Postup (takty)'));
    const row = el('div', 'tr-seq');
    function cell(n, node) {
      const m = el('div', 'tr-bar-cell');
      m.appendChild(el('span', 'tr-bar-n', n + '.'));
      m.appendChild(node);
      row.appendChild(m);
    }
    function qmark() { const q = el('span', 'tr-chip q'); q.appendChild(el('b', null, '?')); q.appendChild(el('small', null, '')); return q; }
    degs.forEach(function (d, i) { cell(i + 1, i === hideIdx ? qmark() : chordChip(d)); });
    if (extraQ) cell(degs.length + 1, qmark());
    wrap.appendChild(row);
    return wrap;
  }
  function answerButtons(options, onAnswer, label) {
    const outer = el('div', 'tr-answer-area');
    outer.appendChild(el('span', 'tr-answer-lbl', label || 'Tvoja odpoveď — klikni na akord:'));
    const box = el('div', 'tr-answers');
    outer.appendChild(box);
    options.forEach(function (o) {
      const b = btn('tr-ans', null, function () {
        box.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
        onAnswer(o, b);
      });
      b.appendChild(el('b', null, o.text));
      if (o.sub) b.appendChild(el('small', null, o.sub));
      box.appendChild(b);
    });
    return outer;
  }
  function degOptions(lv) {
    return Harmony.vocab(state.key, lv).map(function (d) { return { v: d, text: Harmony.token(state.key, d), sub: chipOf(d) }; });
  }

  // ---- otázky len s jednoznačnou odpoveďou ----
  // Bez melódie sa dá spoľahlivo pýtať len tam, kde všetky šablóny danej úrovne zhodne
  // hovoria to isté. Kde „záleží od piesne", otázka sa nepoloží (o tom rozhodne melódia).
  function is7(deg) { return /7$/.test(deg); }
  function isTonic(deg) { return deg === 'I' || deg === 'i'; }
  function fillQuestions(lv) {
    const pats = Harmony.patterns(state.key, lv);
    const out = [];
    pats.forEach(function (p) {
      for (let k = 1; k < p.d.length; k++) {
        const vals = {};
        pats.forEach(function (q) {
          if (q.d.length !== p.d.length) return;
          if (q.d.every(function (d, i) { return i === k || d === p.d[i]; })) vals[q.d[k]] = 1;
        });
        if (Object.keys(vals).length === 1) out.push({ p: p, k: k });
      }
    });
    return out;
  }
  function nextQuestions(lv) {
    const pats = Harmony.patterns(state.key, lv);
    const out = [];
    pats.forEach(function (p) {
      // A) kam sa vyrieši akord so 7 (prvý iný akord po jeho trvaní)
      for (let k = 0; k < p.d.length; k++) {
        if (!is7(p.d[k]) || (k > 0 && p.d[k - 1] === p.d[k])) continue;
        let n = k + 1;
        while (n < p.d.length && p.d[n] === p.d[k]) n++;
        if (n >= p.d.length) continue;
        const pre = p.d.slice(0, n);
        const vals = {};
        pats.forEach(function (q) {
          if (q.d.length <= n || !pre.every(function (d, i) { return q.d[i] === d; })) return;
          let m = n; while (m < q.d.length && q.d[m] === p.d[k]) m++;
          if (m < q.d.length) vals[q.d[m]] = 1;
        });
        if (Object.keys(vals).length === 1) out.push({ p: p, type: 'res', cut: n, ans: n });
      }
      // B) predposledný takt pred koncom frázy na tonike
      const L = p.d.length;
      if (L >= 3 && isTonic(p.d[L - 1]) && p.d[L - 2] !== p.d[L - 1]) {
        const cut = L - 2;
        const vals = {};
        pats.forEach(function (q) {
          if (q.d.length !== L || q.d[L - 1] !== p.d[L - 1]) return;
          if (p.d.slice(0, cut).every(function (d, i) { return q.d[i] === d; })) vals[q.d[cut]] = 1;
        });
        if (Object.keys(vals).length === 1) out.push({ p: p, type: 'cad', cut: cut, ans: cut });
      }
    });
    return out;
  }

  // ======================================================================
  // CVIČENIA — každé vráti { title, kicker, scored, render(body, finish), replay() }
  // finish(ok, feedbackNode)
  // ======================================================================
  const DRILLS = {
    fill: {
      title: 'Doplň akord', icon: '?', tint: 'amber',
      desc: 'Vypočuj si postup a doplň chýbajúci akord.',
      make: function () {
        const lv = level();
        // pýta sa len na takty, kde je podľa šablón odpoveď jediná (nie „záleží od piesne")
        const qs = fillQuestions(lv);
        const q = Progress.pickWeighted(state.key, qs, function (x) { return 'fill:' + x.p.id; });
        const p = q.p, k = q.k;
        const chords = chordsOf(p.d);
        return {
          itemKey: 'fill:' + p.id, scored: true,
          replay: function () { play(chords); },
          render: function (body, finish) {
            body.appendChild(el('p', 'tr-ask', 'Vypočuj si postup — zahrá sa celý, aj takt s otáznikom. Ktorý akord v ňom počuješ?'));
            body.appendChild(seqRow(p.d, k));
            body.appendChild(answerButtons(degOptions(lv), function (o, b) {
              const ok = o.v === p.d[k];
              b.classList.add(ok ? 'ok' : 'bad');
              const fb = el('div');
              const right = Harmony.token(state.key, p.d[k]);
              fb.appendChild(el('p', 'tr-fb-title ' + (ok ? 'ok' : 'bad'), ok ? 'Správne — ' + right + '.' : 'Nie — patrí tam ' + right + '.'));
              fb.appendChild(seqRow(p.d));
              fb.appendChild(el('p', 'tr-fb-name', T(p.name)));
              fb.appendChild(el('p', 'hint', T(p.tip)));
              finish(ok, fb);
            }));
          }
        };
      }
    },

    next: {
      title: 'Čo príde ďalej', icon: '→', tint: 'peri',
      desc: 'Kam ťahá akord so 7? Čo zahráš pred koncom frázy? Ako v kapele.',
      make: function () {
        const lv = level();
        const qs = nextQuestions(lv);
        const q = Progress.pickWeighted(state.key, qs, function (x) { return 'next:' + x.p.id + ':' + x.type; });
        const p = q.p;
        const chords = chordsOf(p.d);
        const answer = p.d[q.ans];
        const ansTok = Harmony.token(state.key, answer);
        const cutTok = Harmony.token(state.key, p.d[q.cut - 1]);
        return {
          itemKey: 'next:' + p.id + ':' + q.type, scored: true,
          replay: function () { play(chords.slice(0, q.cut)); },
          render: function (body, finish) {
            if (q.type === 'res') {
              body.appendChild(el('p', 'tr-ask', 'Postup sa zastavil na ' + cutTok + ' — akorde so 7, ktorý vytvára napätie. Na aký akord sa ' + cutTok + ' zmení?'));
              body.appendChild(seqRow(p.d.slice(0, q.cut), -1, true));
            } else {
              body.appendChild(el('p', 'tr-ask', 'Fráza skončí doma na ' + Harmony.token(state.key, p.d[p.d.length - 1]) + ' (posledný takt). Čo tam kapela takmer vždy zahrá v predposlednom takte?'));
              body.appendChild(seqRow(p.d, q.ans));
            }
            body.appendChild(answerButtons(degOptions(lv), function (o, b) {
              // pred koncom frázy je subdominanta tiež možná (S → T), len menej častá
              const plagal = q.type === 'cad' && Harmony.degreeInfo(state.key, o.v).fn === 'S';
              const ok = o.v === answer || plagal;
              b.classList.add(ok ? 'ok' : 'bad');
              const fb = el('div');
              if (plagal) fb.appendChild(el('p', 'tr-fb-title ok', 'Aj to sa dá (' + o.text + ' → domov), ale kapely tu oveľa častejšie zahrajú ' + ansTok + '.'));
              else fb.appendChild(el('p', 'tr-fb-title ' + (ok ? 'ok' : 'bad'), (ok ? 'Správne — ' : 'Nie — ') + ansTok + '.'));
              if (q.type === 'res') {
                fb.appendChild(el('p', 'hint', cutTok + ': ' + Harmony.describe(state.key, p.d[q.cut - 1]) + '. Akord so 7 má jasný smer — preto po ' + cutTok + ' príde ' + ansTok + '.'));
              } else {
                fb.appendChild(el('p', 'hint', 'Pred koncom frázy hrajú kapely takmer vždy dominantu — tu ' + ansTok + ' — a až potom domov (Árendás s. 33–34).'));
              }
              fb.appendChild(seqRow(p.d));
              fb.appendChild(el('p', 'tr-fb-name', T(p.name)));
              fb.appendChild(el('p', 'hint', T(p.tip)));
              finish(ok, fb);
              play(chords);
            }));
          }
        };
      }
    },

    func: {
      title: 'Počuj funkciu', icon: 'T', tint: 'teal',
      desc: 'Pri každom akorde urči: tonika, subdominanta, alebo dominanta?',
      make: function () {
        const lv = level();
        const fns = ['T', 'S', 'D'];
        const p = pickPattern(function (q) { return q.d.every(function (d) { return fns.indexOf(degLabel(d)) !== -1; }); }, 'func');
        const chords = chordsOf(p.d);
        const useS = lv >= 2 || p.d.some(function (d) { return degLabel(d) === 'S'; });
        const opts = useS ? fns : ['T', 'D'];
        const answer = p.d.map(function () { return null; });
        let mark = function () {};
        return {
          itemKey: 'func:' + p.id, scored: true,
          replay: function () { play(chords, { onStep: function (i) { mark(i); } }); },
          render: function (body, finish) {
            body.appendChild(el('p', 'tr-ask', 'Počúvaj a pri každom takte urči, čo akord robí: T = domov, ' + (useS ? 'S = odchod z domu, ' : '') + 'D = napätie (chce sa vrátiť domov). Prvý takt je vždy domov.'));
            const grid = el('div', 'tr-func');
            p.d.forEach(function (d, i) {
              const col = el('div', 'tr-func-col');
              col.dataset.i = i;
              col.appendChild(el('span', 'tr-func-n', (i + 1) + '. takt'));
              opts.forEach(function (f) {
                const b = btn('tr-fn', f, function () {
                  answer[i] = f;
                  col.querySelectorAll('.tr-fn').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
                  check.disabled = answer.some(function (a) { return a === null; });
                });
                b.setAttribute('aria-pressed', 'false');
                col.appendChild(b);
              });
              grid.appendChild(col);
            });
            body.appendChild(grid);
            const check = btn('btn btn-grad', 'Skontrolovať', function () {
              check.disabled = true;
              const right = p.d.map(degLabel);
              let ok = true;
              grid.querySelectorAll('.tr-func-col').forEach(function (col, i) {
                const good = answer[i] === right[i];
                if (!good) ok = false;
                col.classList.add(good ? 'ok' : 'bad');
                col.querySelectorAll('.tr-fn').forEach(function (x) { x.disabled = true; });
                col.appendChild(chordChip(p.d[i]));
              });
              const fb = el('div');
              fb.appendChild(el('p', 'tr-fb-title ' + (ok ? 'ok' : 'bad'), ok ? 'Všetko správne.' : 'Niektoré takty nesedia — pod každým taktom vidíš, aký akord tam znel. Vypočuj si to znova.'));
              fb.appendChild(el('p', 'hint', 'Ako ich rozoznať: dominanta (D) znie napäto, akoby sa pýtala — chce sa vrátiť domov. Subdominanta (S) znie, akoby pieseň odišla z domu „na výlet". ' + T(p.tip)));
              finish(ok, fb);
            });
            check.disabled = true;
            body.appendChild(check);
            mark = function (i) {
              grid.querySelectorAll('.tr-func-col').forEach(function (c) { c.classList.toggle('now', +c.dataset.i === i); });
            };
          }
        };
      }
    },

    dvojhmat: {
      title: 'Nájdi dvojhmat', icon: '♪', tint: 'peri',
      desc: 'Akord → klikni dva tóny dvojhmatu na hmatníku violy.',
      make: function () {
        const lv = level();
        const degs = Harmony.vocab(state.key, lv);
        const deg = Progress.pickWeighted(state.key, degs, function (d) { return 'dv:' + Harmony.token(state.key, d); });
        const tok = Harmony.token(state.key, deg);
        const chord = Theory.parseChord(tok);
        const inst = state.inst;
        const picks = [];
        return {
          itemKey: 'dv:' + tok, scored: true,
          replay: function () { Sound.playChord(chord.notes.map(function (n) { return n.pc; }), { octave: 3, voice: 'kontra', duration: 1.2 }); },
          render: function (body, finish) {
            const head = el('div', 'tr-dv-head');
            head.appendChild(chordChip(deg, 'big'));
            head.appendChild(el('p', 'tr-ask', 'Ako zahráš ' + tok + ' na viole? Klikni na hmatníku dva tóny, ktoré pri tom držíš — na dvoch susedných strunách, najlepšie C a G.'));
            body.appendChild(head);
            const tones = el('p', 'hint');
            tones.textContent = 'Tóny akordu ' + tok + ': ' + chord.notes.map(function (n) { return n.name + ' (' + n.role.toLowerCase() + ')'; }).join(', ') + '. ' +
              (chord.has7 ? 'Pri akorde so 7 kontra hrá terciu a septimu.' : 'Tercia nesmie chýbať — podľa nej počuť, či je akord dur alebo mol.');
            body.appendChild(tones);
            const boardWrap = el('div', 'tr-board');
            body.appendChild(boardWrap);
            const check = btn('btn btn-grad', 'Skontrolovať', evaluate);
            check.disabled = true;
            body.appendChild(check);
            drawBoard();

            function placement(si, s) {
              const str = Instruments.INSTRUMENTS[inst].strings[si];
              const pc = (str.pc + s) % 12;
              const p = Instruments.placeOn(inst, si, pc);
              const n = chord.notes.find(function (x) { return x.pc === pc; });
              return Object.assign(p, { note: n ? n.name : Theory.pcName(pc), role: n ? n.role : 'Mimo', pc: pc });
            }
            function drawBoard(mark) {
              boardWrap.innerHTML = '';
              boardWrap.appendChild(Fingerboard.render(inst, picks.map(function (x) { return placement(x[0], x[1]); }), {
                onPick: mark ? null : function (si, s) {
                  const i = picks.findIndex(function (x) { return x[0] === si && x[1] === s; });
                  if (i !== -1) picks.splice(i, 1);
                  else {
                    const same = picks.findIndex(function (x) { return x[0] === si; });
                    if (same !== -1) picks.splice(same, 1); // na jednej strune len jeden tón
                    picks.push([si, s]);
                    if (picks.length > 2) picks.shift();
                  }
                  check.disabled = picks.length !== 2;
                  drawBoard();
                },
                mark: mark
              }));
            }
            function evaluate() {
              check.disabled = true;
              const ps = picks.map(function (x) { return placement(x[0], x[1]); }).sort(function (a, b) { return a.stringIndex - b.stringIndex; });
              const roles = ps.map(function (p) { return p.role; });
              const adjacent = ps[1].stringIndex - ps[0].stringIndex === 1;
              const need = chord.has7 ? ['Tercia', 'Septima'] : null;
              let ok = false, why = '';
              if (roles.indexOf('Mimo') !== -1) why = 'Tón ' + ps.filter(function (p) { return p.role === 'Mimo'; }).map(function (p) { return p.note; }).join(', ') + ' nepatrí do akordu ' + tok + ' (' + chord.notes.map(function (n) { return n.name; }).join(' – ') + ').';
              else if (!adjacent) why = 'Dvojhmat sa hrá na dvoch susedných strunách.';
              else if (ps[0].pc === ps[1].pc) why = 'Dva rovnaké tóny — dvojhmat potrebuje dva rôzne tóny akordu.';
              else if (need && !(roles.indexOf('Tercia') !== -1 && roles.indexOf('Septima') !== -1)) why = 'Pri septakorde kontra hrá terciu a septimu (' + chord.notes[1].name + ' + ' + chord.notes[3].name + ').';
              else if (!need && roles.indexOf('Tercia') === -1) why = 'Chýba tercia (' + chord.notes[1].name + ') — bez nej nie je počuť, či je akord dur alebo mol.';
              else ok = true;
              const mark = {};
              ps.forEach(function (p) { mark[p.stringIndex + ':' + p.semis] = ok ? 'ok' : 'bad'; });
              drawBoard(mark);
              const fb = el('div');
              fb.appendChild(el('p', 'tr-fb-title ' + (ok ? 'ok' : 'bad'), ok ? 'Správne — ' + ps.map(function (p) { return p.note; }).join(' – ') + '.' : 'Nie celkom. ' + why));
              const rec = Kontra.computeLine([chord], inst)[0];
              if (rec) {
                const recNotes = rec.dvojhmat.slice().sort(function (a, b) { return a.stringIndex - b.stringIndex; });
                const same = recNotes.every(function (n, i) { return n.stringIndex === ps[i].stringIndex && n.semis === ps[i].semis; });
                if (!same) {
                  fb.appendChild(el('p', 'tr-fb-name', (ok ? 'Odporúčaný (najbližšie k 1. polohe na C–G): ' : 'Odporúčaný dvojhmat: ') + recNotes.map(function (n) { return n.note; }).join(' – ')));
                  const mini = el('div', 'tr-board mini');
                  mini.appendChild(Fingerboard.render(inst, recNotes));
                  fb.appendChild(mini);
                }
              }
              const link = el('a', 'tr-link', 'Všetky hmaty akordu ' + tok + ' →');
              link.href = 'hmaty.html?chord=' + encodeURIComponent(tok) + '&key=' + encodeURIComponent(state.key);
              fb.appendChild(link);
              finish(ok, fb);
              Sound.playChord(ps.map(function (p) { return p.pc; }), { octave: 3, voice: 'kontra', duration: 1.1 });
            }
          }
        };
      }
    },

    bastone: {
      title: 'Basový tón', icon: 'B', tint: 'coral',
      desc: 'Aký tón hrá basa k akordu? (pri X7 tercia — vedúci tón)',
      make: function () {
        const lv = level();
        const degs = Harmony.vocab(state.key, lv);
        const deg = Progress.pickWeighted(state.key, degs, function (d) { return 'bt:' + Harmony.token(state.key, d); });
        const tok = Harmony.token(state.key, deg);
        const chord = Theory.parseChord(tok);
        const right = Harmony.bassPc(chord);
        const opts = chord.notes.slice(0, 4).map(function (n) { return { v: n.pc, text: n.name, sub: n.role.toLowerCase() }; });
        return {
          itemKey: 'bt:' + tok, scored: true,
          replay: function () { play([chord]); },
          render: function (body, finish) {
            const head = el('div', 'tr-dv-head');
            head.appendChild(chordChip(deg, 'big'));
            head.appendChild(el('p', 'tr-ask', 'Ktorý tón zahrá basa k akordu ' + tok + '?'));
            body.appendChild(head);
            body.appendChild(answerButtons(shuffle(opts.slice()), function (o, b) {
              const ok = o.v === right;
              b.classList.add(ok ? 'ok' : 'bad');
              const n = chord.notes.find(function (x) { return x.pc === right; });
              const fb = el('div');
              fb.appendChild(el('p', 'tr-fb-title ' + (ok ? 'ok' : 'bad'), (ok ? 'Správne — ' : 'Nie — basa hrá ') + n.name + '.'));
              if (chord.has7) {
                const target = Theory.pcName((chord.notes[0].pc + 5) % 12);
                fb.appendChild(el('p', 'hint', 'Pri akorde so 7 basa nehrá ' + chord.notes[0].name + ', ale ' + n.name + ' — tón o poltón pod ' + target + '. Ten ťahá do ďalšieho akordu (' + target + '). Muzikanti si tým navzájom ukazujú, kam postup ide (Pávai s. 344).'));
              } else {
                fb.appendChild(el('p', 'hint', 'Pri obyčajnom akorde basa hrá základný tón — ten, podľa ktorého sa akord volá (' + n.name + ').'));
              }
              finish(ok, fb);
              play([chord]);
            }));
          }
        };
      }
    },

    pass: {
      title: 'Počuj prechod', icon: '↗', tint: 'coral',
      desc: 'Basa prejde do ďalšieho akordu — akým prechodom?',
      make: function () {
        const p = pickPattern(function (q) { return q.d.some(function (d, i) { return i > 0 && d !== q.d[i - 1]; }); }, 'pass');
        const chords = chordsOf(p.d);
        const js = [];
        for (let j = 0; j < p.d.length - 1; j++) if (p.d[j] !== p.d[j + 1]) js.push(j);
        const j = pick(js);
        const X = chords[j], Y = chords[j + 1];
        const all = Harmony.passingOptions(state.key, X, Y);
        // zoskup možnosti s rovnakým tónom (napr. stupnicový = chromatický)
        const groups = [];
        all.forEach(function (o) {
          const g = groups.find(function (x) { return x.pc === o.pc; });
          if (g) g.labels.push(o.label); else groups.push({ pc: o.pc, name: o.name, labels: [o.label], id: o.id });
        });
        const played = Progress.pickWeighted(state.key, groups, function (g) { return 'pass:' + g.id; });
        // basa ako v praxi: 1. doba základný tón, pri septakorde na 2. dobu tercia (Pávai s. 344)
        const bassPcs = [];
        chords.forEach(function (c, i) {
          if (i === j) bassPcs.push(c.notes[0].pc, played.pc);
          else bassPcs.push(c.notes[0].pc, c.has7 ? c.notes[1].pc : c.notes[0].pc);
        });
        return {
          itemKey: 'pass:' + played.id, scored: true,
          replay: function () { play(chords, { bassPcs: bassPcs }); },
          render: function (body, finish) {
            body.appendChild(el('p', 'tr-ask', 'Počúvaj basu medzi ' + (j + 1) + '. a ' + (j + 2) + '. taktom (' + X.token + ' → ' + Y.token + '). Na 1. dobu hrá ' + X.notes[0].name + '. Aký tón zahrala na 2. dobu, aby prešla do ' + Y.token + '?'));
            body.appendChild(seqRow(p.d));
            body.appendChild(answerButtons(groups.map(function (g) { return { v: g, text: g.name, sub: g.labels.join(' / ') }; }), function (o, b) {
              const ok = o.v.pc === played.pc;
              b.classList.add(ok ? 'ok' : 'bad');
              const fb = el('div');
              const name = played.name, rootX = X.notes[0].name, nextB = Y.notes[0].name;
              fb.appendChild(el('p', 'tr-fb-title ' + (ok ? 'ok' : 'bad'), (ok ? 'Správne — ' : 'Nie — ') + played.labels.join(' / ') + ': ' + rootX + ' – ' + name + ' | ' + nextB + '.'));
              fb.appendChild(el('p', 'hint', 'Prechod = tón na 2. dobu, ktorým basa „dôjde" k ďalšiemu akordu. Basisti volia čo najmenší pohyb (Pávai s. 347–348). Pri dominante je to jej tercia — vedúci tón.'));
              finish(ok, fb);
            }));
          }
        };
      }
    }
  };

  // ======================================================================
  // RUNNER — séria položiek (denný tréning alebo voľné cvičenie)
  // ======================================================================
  const run = { items: [], i: 0, ok: 0, cur: null, levelBefore: 1, title: '' };

  function sessionPlan() {
    const plan = {
      kontras: ['fill', 'next', 'func', 'dvojhmat', 'fill', 'next', 'dvojhmat', 'func', 'fill', 'dvojhmat', 'next', 'func'],
      basista: ['fill', 'next', 'bastone', 'func', 'pass', 'fill', 'next', 'pass', 'func', 'bastone', 'fill', 'next'],
      oboje: ['fill', 'next', 'func', 'dvojhmat', 'bastone', 'pass', 'fill', 'next', 'dvojhmat', 'func', 'pass', 'fill']
    };
    return plan[state.role] || plan.kontras;
  }
  function startRun(types, title, kicker) {
    Sound.unlock(); // v kliknutí — prehliadač inak zvuk zablokuje
    run.items = types; run.i = 0; run.ok = 0; run.title = title; run.levelBefore = level();
    $('runTitle').textContent = title;
    $('runKicker').textContent = kicker;
    $('dash').hidden = true; $('play').hidden = true; $('run').hidden = false;
    window.scrollTo(0, 0);
    showItem();
  }
  function showItem() {
    Sound.stop();
    const type = run.items[run.i];
    const d = DRILLS[type];
    const item = d.make();
    run.cur = item;
    $('runCount').textContent = (run.i + 1) + ' / ' + run.items.length;
    $('runBar').style.width = (run.i / run.items.length * 100) + '%';
    const body = $('runBody');
    body.innerHTML = '';
    body.appendChild(el('p', 'eyebrow', d.title + ' · ' + keyDisplay(state.key)));
    $('runFb').hidden = true; $('runFb').innerHTML = '';
    $('runNext').hidden = true;
    item.render(body, function (ok, fbNode) {
      if (item.scored) {
        if (ok) run.ok += 1;
        const r = Progress.record(state.key, item.itemKey, ok);
        if (r.levelUp) toast('Nová úroveň ' + r.levelUp + ': ' + Harmony.LEVELS[r.levelUp].name + '!');
      }
      const fb = $('runFb');
      fb.innerHTML = '';
      fb.appendChild(fbNode);
      fb.hidden = false;
      $('runNext').hidden = false;
      $('runNext').textContent = run.i + 1 < run.items.length ? 'Ďalej' : 'Hotovo';
      $('runNext').focus({ preventScroll: true });
      renderStats();
    });
    setTimeout(function () {
      item.replay();
      if (!Sound.isRunning()) toast('Prehliadač zatiaľ nepustil zvuk — klikni na „Prehrať znova".');
    }, 150);
  }
  $('runReplay').addEventListener('click', function () { Sound.unlock(); if (run.cur) run.cur.replay(); });
  $('runNext').addEventListener('click', function () {
    Sound.unlock();
    run.i += 1;
    if (run.i < run.items.length) showItem(); else summary();
  });
  $('runClose').addEventListener('click', backToDash);

  function summary() {
    Sound.stop();
    $('runBar').style.width = '100%';
    $('runCount').textContent = run.items.length + ' / ' + run.items.length;
    const body = $('runBody');
    body.innerHTML = '';
    body.appendChild(el('p', 'eyebrow', 'Hotovo · ' + keyDisplay(state.key)));
    body.appendChild(el('h2', 'tr-sum', run.ok + ' z ' + run.items.length + ' správne'));
    const lp = Progress.levelProgress(state.key);
    if (lp.level > run.levelBefore) {
      body.appendChild(el('p', 'tr-fb-title ok', 'Postúpil si na úroveň ' + lp.level + ': ' + Harmony.LEVELS[lp.level].name + '.'));
      body.appendChild(lessonNode(Harmony.modeOf(state.key), lp.level, true));
    } else {
      body.appendChild(el('p', 'hint', 'Úroveň ' + lp.level + ' (' + Harmony.LEVELS[lp.level].name + '): ' + lp.ok + ' z ' + lp.n + ' správne z posledných odpovedí. Na postup treba 80 % z ' + lp.need + '.'));
    }
    const p = pickPattern();
    const act = el('div', 'tr-sum-act');
    act.appendChild(btn('btn btn-grad', 'Zahraj si šablónu so spodkami', function () { openPlayAlong(p.id); }));
    act.appendChild(btn('btn btn-soft', 'Späť na prehľad', backToDash));
    body.appendChild(act);
    $('runFb').hidden = true;
    $('runNext').hidden = true;
  }
  function backToDash() {
    Sound.stop();
    $('run').hidden = true; $('play').hidden = true; $('dash').hidden = false;
    renderDash();
    window.scrollTo(0, 0);
  }

  // ======================================================================
  // HRAJ SO MNOU — šablóna v slučke so spodkami, ukazuje akord, dvojhmat aj bas
  // POSTAV BASOVÚ LINKU — vyber prechody na 2. dobu, vypočuj si výsledok
  // ======================================================================
  function patternSelect(selId) {
    const sel = el('select', 'control');
    Harmony.patterns(state.key, level()).forEach(function (p) {
      const o = document.createElement('option');
      o.value = p.id;
      o.textContent = 'Úr. ' + p.lv + ' · ' + T(p.name) + ' (' + Harmony.realize(state.key, p.d).join(' ') + ')';
      sel.appendChild(o);
    });
    if (selId) sel.value = selId;
    return sel;
  }
  function field(label, control) {
    const f = el('label', 'field');
    f.appendChild(el('span', null, label));
    f.appendChild(control);
    return f;
  }
  function openTool(title, kicker) {
    Sound.unlock();
    Sound.stop();
    $('dash').hidden = true; $('run').hidden = true; $('play').hidden = false;
    $('playTitle').textContent = title;
    $('playKicker').textContent = kicker;
    const body = $('playBody');
    body.innerHTML = '';
    window.scrollTo(0, 0);
    return body;
  }
  $('playClose').addEventListener('click', backToDash);

  function openPlayAlong(patternId) {
    const body = openTool('Hraj so mnou', keyDisplay(state.key) + ' · so spodkami');
    const ctrl = el('div', 'card tr-ctrl');
    const sel = patternSelect(patternId);
    const style = el('select', 'control');
    [['estam', 'Es-tam (esta)'], ['duvaj8', 'Duvaj osminový'], ['duvaj4', 'Duvaj štvrťový (čardáš)']].forEach(function (s) {
      const o = document.createElement('option'); o.value = s[0]; o.textContent = s[1]; style.appendChild(o);
    });
    const tempo = el('input', 'control'); tempo.type = 'number'; tempo.min = 50; tempo.max = 200; tempo.value = state.tempo + 10;
    ctrl.appendChild(field('Šablóna', sel));
    ctrl.appendChild(field('Spodky', style));
    ctrl.appendChild(field('Tempo (BPM)', tempo));
    const row = el('div', 'pb-row');
    const pb = btn('btn btn-grad', 'Hrať dookola', start);
    const sb = btn('btn btn-soft', 'Stop', function () { Sound.stop(); now(-1); });
    row.appendChild(pb); row.appendChild(sb);
    ctrl.appendChild(row);
    body.appendChild(ctrl);
    body.appendChild(el('p', 'hint tr-tip', 'Hraj s aplikáciou na svojom nástroji. Hore vidíš, čo znie teraz a čo príde — skús meniť akord bez pozerania na hmatník.'));
    const stage = el('div', 'tr-stage');
    body.appendChild(stage);
    let chords = [], degs = [], kl = [], bl = [];

    function load() {
      const p = Harmony.byId(sel.value);
      degs = p.d; chords = chordsOf(p.d);
      kl = Kontra.computeLine(chords, state.inst);
      bl = Bass.computeLine(chords);
      now(-1);
    }
    function now(i) {
      stage.innerHTML = '';
      const cur = i < 0 ? 0 : i, nxt = (cur + 1) % chords.length;
      const main = el('div', 'card tr-now');
      main.appendChild(el('span', 'eyebrow', i < 0 ? 'Začína sa' : (cur + 1) + '. takt'));
      main.appendChild(el('div', 'tr-now-ch', chords[cur].token));
      main.appendChild(el('span', 'hint', Harmony.describe(state.key, degs[cur])));
      const bas = bl[cur] && bl[cur].bass[0];
      if (bas) main.appendChild(el('span', 'pill coral', 'basa: ' + bas.note));
      const fbw = el('div', 'tr-board');
      if (kl[cur]) fbw.appendChild(Fingerboard.render(state.inst, kl[cur].dvojhmat));
      main.appendChild(fbw);
      stage.appendChild(main);
      const side = el('div', 'card tr-next');
      side.appendChild(el('span', 'eyebrow', 'Potom'));
      side.appendChild(el('div', 'tr-next-ch', chords[nxt].token));
      side.appendChild(el('div', 'tr-seq small', null));
      const seq = side.lastChild;
      degs.forEach(function (d, k) { seq.appendChild(chordChip(d, k === cur && i >= 0 ? 'sel' : '')); });
      stage.appendChild(side);
    }
    function start() {
      load();
      Sound.playChords(chords, { bpm: +tempo.value || 100, sound: 'band', style: style.value, loop: true, onStep: function (i) { if (i >= 0) now(i); } });
    }
    sel.addEventListener('change', function () { Sound.stop(); load(); });
    load();
  }

  function openBassBuilder() {
    const body = openTool('Postav basovú linku', keyDisplay(state.key) + ' · prechody na 2. dobu');
    const ctrl = el('div', 'card tr-ctrl');
    const sel = patternSelect();
    ctrl.appendChild(field('Šablóna', sel));
    const row = el('div', 'pb-row');
    row.appendChild(btn('btn btn-grad', 'Prehrať dookola', function () { playLine(true); }));
    row.appendChild(btn('btn btn-soft', 'Stop', function () { Sound.stop(); }));
    ctrl.appendChild(row);
    body.appendChild(ctrl);
    body.appendChild(el('p', 'hint tr-tip', 'Na 1. dobu každého taktu hrá basa základný tón. Na 2. dobu vyber tón, ktorým prejdeš do ďalšieho akordu. Aplikácia povie, čo si vytvoril.'));
    const grid = el('div', 'tr-bl');
    body.appendChild(grid);
    const report = el('div', 'card tr-bl-report');
    body.appendChild(report);
    let chords = [], choice = [];

    function load() {
      Sound.stop();
      const p = Harmony.byId(sel.value);
      chords = chordsOf(p.d);
      // pri septakorde je predvolený vedúci tón (tercia) — tak to hrajú basisti v praxi
      choice = chords.map(function (c, i) { return i < chords.length - 1 && c.has7 ? 'lead' : 'none'; });
      draw();
    }
    function draw() {
      grid.innerHTML = '';
      chords.forEach(function (c, i) {
        const col = el('div', 'tr-bl-col');
        col.appendChild(el('div', 'tr-bl-ch', c.token));
        col.appendChild(el('div', 'tr-bl-b1', '1. doba: ' + c.notes[0].name));
        if (i < chords.length - 1) {
          const opts = Harmony.passingOptions(state.key, c, chords[i + 1]);
          const s = el('select', 'control');
          opts.forEach(function (o) {
            const op = document.createElement('option'); op.value = o.id; op.textContent = o.name + ' — ' + o.label; s.appendChild(op);
          });
          s.value = choice[i];
          s.addEventListener('change', function () { choice[i] = s.value; analyse(); });
          col.appendChild(s);
        } else col.appendChild(el('div', 'tr-bl-b1', '2. doba: ' + c.notes[0].name + ' (záver)'));
        grid.appendChild(col);
      });
      analyse();
    }
    // Basová linka po dobách: [{ pc, name }] (1. doba základný tón, 2. doba zvolený prechod).
    function lineNotes() {
      const out = [];
      chords.forEach(function (c, i) {
        let second = { pc: c.notes[0].pc, name: c.notes[0].name };
        if (i < chords.length - 1) {
          const o = Harmony.passingOptions(state.key, c, chords[i + 1]).find(function (x) { return x.id === choice[i]; });
          if (o) second = { pc: o.pc, name: o.name };
        }
        out.push({ pc: c.notes[0].pc, name: c.notes[0].name }, second);
      });
      return out;
    }
    function line() { return lineNotes().map(function (n) { return n.pc; }); }
    function analyse() {
      report.innerHTML = '';
      report.appendChild(el('p', 'tr-fb-name', 'Tvoja linka: ' + lineNotes().map(function (n, k) { return n.name + (k % 2 ? ' |' : ''); }).join(' ')));
      chords.forEach(function (c, i) {
        if (i >= chords.length - 1) return;
        const pcs = line();
        const from = pcs[i * 2 + 1], to = pcs[i * 2 + 2];
        let d = Math.abs(to - from) % 12; if (d > 6) d = 12 - d;
        const id = choice[i];
        let msg;
        if (id === 'lead') msg = 'vedúci tón dominanty — presne ako v praxi (Pávai s. 344).';
        else if (id === 'chrom') msg = 'chromatický príchod o poltón — plynulé.';
        else if (id === 'scale') msg = 'stupnicový prechod — plynulé.';
        else if (id === 'fifth') msg = 'striedanie s kvintou' + (d > 4 ? ' — do ďalšieho akordu skok o ' + d + ' poltónov.' : '.');
        else msg = c.token === chords[i + 1].token ? 'akord trvá ďalej.' : 'bez prechodu' + (d > 4 ? ' — skok o ' + d + ' poltónov; basisti sa veľkým skokom vyhýbajú (Pávai s. 347).' : '.');
        report.appendChild(el('p', 'hint', (i + 1) + '. → ' + (i + 2) + '. takt (' + c.token + ' → ' + chords[i + 1].token + '): ' + msg));
      });
    }
    function playLine(loop) {
      Sound.playChords(chords, { bpm: state.tempo + 10, sound: state.sound, style: 'estam', bassPcs: line(), loop: loop });
    }
    sel.addEventListener('change', load);
    load();
  }

  // ======================================================================
  // PREHĽAD
  // ======================================================================
  function renderStats() {
    const s = $('stats');
    s.innerHTML = '';
    const st = Progress.streak();
    s.appendChild(el('span', 'pill amber', st + (st === 1 ? ' deň' : (st >= 2 && st <= 4 ? ' dni' : ' dní')) + ' v rade'));
    s.appendChild(el('span', 'pill mono', 'dnes ' + Progress.todayCount() + ' odpovedí'));
  }
  function segWire(id, value, onPick) {
    const box = $(id);
    box.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-v') === String(value) ? 'true' : 'false');
      b.onclick = function () {
        box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        onPick(b.getAttribute('data-v'));
      };
    });
  }
  function lessonNode(mode, lv, open) {
    const d = el('details', 'card tr-lesson' + (lv > level() ? ' locked' : ''));
    if (open) d.open = true;
    const sm = el('summary');
    sm.appendChild(el('span', 'pill ' + (lv <= level() ? 'teal' : ''), 'Úroveň ' + lv));
    sm.appendChild(el('b', null, Harmony.LEVELS[lv].name));
    if (lv > level()) sm.appendChild(el('span', 'hint', 'zamknuté'));
    d.appendChild(sm);
    const ul = el('ul');
    Harmony.lesson(state.key, lv).forEach(function (t) { ul.appendChild(el('li', null, t)); });
    d.appendChild(ul);
    const pats = el('div', 'tr-lesson-pats');
    Harmony.patterns(state.key, lv, lv).forEach(function (p) {
      const r = el('div', 'tr-lesson-pat');
      r.appendChild(btn('icon-btn', '▶', function () { play(chordsOf(p.d)); }));
      r.appendChild(el('b', null, T(p.name)));
      r.appendChild(el('span', 'mono muted', Harmony.realize(state.key, p.d).join(' – ')));
      pats.appendChild(r);
    });
    d.appendChild(pats);
    return d;
  }
  function renderDash() {
    renderStats();
    // tóniny
    const keys = $('keys');
    keys.innerHTML = '';
    Harmony.KEY_ORDER.forEach(function (k) {
      const b = el('button', null);
      b.type = 'button';
      b.setAttribute('aria-pressed', k === state.key ? 'true' : 'false');
      b.appendChild(document.createTextNode(keyDisplay(k) + ' '));
      b.appendChild(el('small', 'tr-lv', 'úr. ' + Progress.level(k)));
      b.addEventListener('click', function () { state.key = k; Store.setPref('trKey', k); renderDash(); });
      keys.appendChild(b);
    });
    // úroveň
    const lsel = $('level');
    lsel.innerHTML = '';
    for (let lv = 1; lv <= Harmony.MAX_LEVEL; lv++) {
      const o = document.createElement('option'); o.value = lv; o.textContent = lv + ' · ' + Harmony.LEVELS[lv].name; lsel.appendChild(o);
    }
    lsel.value = level();
    lsel.onchange = function () { Progress.setLevel(state.key, +lsel.value); renderDash(); };
    const lp = Progress.levelProgress(state.key);
    $('levelName').textContent = 'Úroveň ' + lp.level + ' · ' + Harmony.LEVELS[lp.level].name;
    $('levelHint').textContent = lp.level >= Harmony.MAX_LEVEL
      ? 'Najvyššia úroveň — opakuj a hraj so spodkami.'
      : 'Postup: ' + lp.ok + ' správne z posledných ' + lp.n + ' (treba 80 % z ' + lp.need + '). Ak niečo už vieš, úroveň si môžeš zmeniť.';
    $('levelBar').style.width = Math.min(100, lp.n / lp.need * 100 * Math.min(1, lp.acc / 0.8)) + '%';
    const names = { fill: 'doplň akord', next: 'čo príde ďalej', func: 'počuj funkciu', dvojhmat: 'nájdi dvojhmat', bastone: 'basový tón', pass: 'počuj prechod' };
    const plan = sessionPlan();
    const kinds = []; plan.forEach(function (t) { if (kinds.indexOf(names[t]) === -1) kinds.push(names[t]); });
    $('dailyHint').textContent = plan.length + ' úloh (≈ 7 min): ' + kinds.join(', ') + '.';

    // cvičenia
    const dr = $('drills');
    dr.innerHTML = '';
    Object.keys(DRILLS).forEach(function (id) {
      const d = DRILLS[id];
      const c = el('button', 'tile small tr-tile ' + d.tint + '-tint');
      c.type = 'button';
      c.appendChild(el('span', 'chip ' + d.tint, d.icon));
      c.appendChild(el('h3', null, d.title));
      c.appendChild(el('p', 'tile-desc', d.desc));
      c.addEventListener('click', function () { startRun(new Array(8).fill(id), d.title, 'Voľné cvičenie · 8 úloh'); });
      dr.appendChild(c);
    });
    // nástroje
    const tl = $('tools');
    tl.innerHTML = '';
    [
      { t: 'Hraj so mnou', d: 'Šablóna dookola so spodkami — vidíš akord, ďalší akord, dvojhmat aj bas. Hraj na svojom nástroji.', tint: 'amber', f: function () { openPlayAlong(); } },
      { t: 'Postav basovú linku', d: 'Vyber prechody na 2. dobu (stupnicové, chromatické, vedúci tón) a vypočuj si ich.', tint: 'coral', f: openBassBuilder }
    ].forEach(function (x) {
      const c = el('button', 'tile small tr-tile ' + x.tint + '-tint');
      c.type = 'button';
      c.appendChild(el('h3', null, x.t));
      c.appendChild(el('p', 'tile-desc', x.d));
      c.addEventListener('click', x.f);
      tl.appendChild(c);
    });
    // lekcie
    const ls = $('lessons');
    ls.innerHTML = '';
    for (let lv = 1; lv <= Harmony.MAX_LEVEL; lv++) ls.appendChild(lessonNode(Harmony.modeOf(state.key), lv, lv === level()));
    // čaká na melódie
    const lk = $('locked');
    lk.innerHTML = '';
    [
      ['Kostrové tóny', 'Z taktu melódie vyber hlavný tón a k nemu akord — v duvaji raz za ťah.'],
      ['Harmonizuj úsek piesne', 'Štyri takty melódie z tvojho notovníka — vyber akordy, aplikácia vysvetlí chyby.'],
      ['Prímáš naznačuje', 'Prímáš krátkym behom ukáže ďalšiu časť — trafíš sa do správneho akordu?']
    ].forEach(function (x) {
      const c = el('div', 'tile small tr-tile locked');
      c.appendChild(el('span', 'pill', 'čaká na melódie'));
      c.appendChild(el('h3', null, x[0]));
      c.appendChild(el('p', 'tile-desc', x[1]));
      lk.appendChild(c);
    });
  }

  $('startDaily').addEventListener('click', function () {
    startRun(sessionPlan(), 'Dnešný tréning', keyDisplay(state.key) + ' · úroveň ' + level());
  });
  segWire('sound', state.sound, function (v) { state.sound = v; Store.setPref('trSound', v); });
  segWire('role', state.role, function (v) { state.role = v; Store.setPref('role', v); renderDash(); });
  segWire('tempo', state.tempo, function (v) { state.tempo = +v; Store.setPref('trTempo', +v); });
  renderDash();
})();
