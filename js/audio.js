// audio.js — zvukový engine postavený na Tone.js (vzorkované nástroje).
// Nahrávky kontrabasu a violy: jeden hmat hrá Tone.Sampler, spodky piesne hrá „sláčik" (bow),
// ktorý viaže tóny do ťahov a mení v nich hlasitosť ako skutočný hráč.
// Verejné API (global.Sound): playGrip (jeden hmat), playSlots (spodky piesne po dobách
// cez Tone.Transport), stop, isReady.
// Pozn.: globál NEpomenovať „Audio" — koliduje so vstavaným objektom prehliadača.
(function (global) {
  'use strict';

  const Tone = global.Tone;

  let out = null;          // limiter na výstupe (ochrana proti clippingu)
  let viola = null;        // Tone.Sampler — kontra (viola), len pre jeden hmat
  let bass = null;         // Tone.Sampler — kontrabas, len pre jeden hmat
  let run = 0;             // poradie prehrávania — oneskorené kreslenie starého sa zahodí

  const FILES = {
    viola: { C3: 48, E3: 52, G3: 55, A3: 57, C4: 60, E4: 64, G4: 67, A4: 69, C5: 72 },
    contrabass: { G1: 31, As1: 34, C2: 36, D2: 38, E2: 40, Fs2: 42, Gs2: 44, A2: 45, Cs3: 49 }
  };
  let buffers = null;      // nahrávky; používajú ich aj samplery, aj sláčik v spodkoch
  const ready = { viola: null, contrabass: null }; // zmerané nahrávky pre spodky

  // Vytvorí vzorkové nástroje (raz). Vzorky sa načítavajú hneď pri štarte stránky,
  // aby boli pripravené, kým používateľ klikne; Tone kontext sa rozbehne až gestom.
  function makeInstruments() {
    if (buffers || !Tone) return;
    out = new Tone.Limiter(-2).toDestination();

    const urls = {};
    Object.keys(FILES).forEach(function (d) {
      Object.keys(FILES[d]).forEach(function (n) { urls[d + '/' + n] = n + '.mp3'; });
    });
    Object.keys(urls).forEach(function (k) { urls[k] = k.split('/')[0] + '/' + urls[k]; });
    buffers = new Tone.ToneAudioBuffers({ urls: urls, baseUrl: 'samples/', onload: function () {
      viola = sampler('viola', 0.6, -8);
      bass = sampler('contrabass', 0.8, -3);
    } });
  }
  function sampler(d, release, volume) {
    const map = {};
    ready[d] = Object.keys(FILES[d]).map(function (n) {
      const b = buffers.get(d + '/' + n);
      map[FILES[d][n]] = b;
      return measure(b.get(), FILES[d][n]);
    });
    const s = new Tone.Sampler({ urls: map, release: release }).connect(out);
    s.volume.value = volume;
    return s;
  }
  // Nahrávky sú rôzne hlasné a nabiehajú rôzne pomaly (90 až 1480 ms). Preto si pri každej
  // zmeriame hlasitosť ustáleného tónu (full) a odkedy znie naplno (from).
  function measure(b, midi) {
    const x = b.getChannelData(0), sr = b.sampleRate;
    const rms = function (t, l) {
      const a = Math.floor(t * sr), e = Math.min(x.length, a + Math.floor(l * sr));
      let s = 0;
      for (let i = a; i < e; i++) s += x[i] * x[i];
      return Math.sqrt(s / (e - a));
    };
    const full = rms(0.4, 1);
    let t = 0;
    while (t < 0.6 && rms(t, 0.04) < full * 0.8) t += 0.01;
    return { buffer: b, midi: midi, full: full, from: t };
  }

  // Rozbehne zvuk po geste používateľa (klik). Tone.start() musí byť v geste.
  // Volá sa pri každom prehratí: ak prehliadač zvuk predtým zablokoval (prvý pokus
  // nebol priamo v kliknutí), ďalšie kliknutie ho znova odomkne.
  function ensureStarted() {
    makeInstruments();
    if (Tone && Tone.context.state !== 'running') {
      try { Tone.start(); } catch (e) { /* bez gesta prehliadač odmietne — skúsi sa pri ďalšom kliknutí */ }
    }
  }

  function instFor(voice) { return voice === 'bass' ? bass : viola; }

  function midiToNote(m) { return Tone.Frequency(m, 'midi').toNote(); }

  // Zastaví všetko: zastaví a vyčistí Transport a utlmí znejúce tóny.
  function stopAll() {
    if (!Tone) return;
    run++;
    try {
      Tone.Transport.stop();
      Tone.Transport.cancel();
      Tone.Transport.loop = false;
      Tone.Transport.position = 0;
    } catch (e) { /* nič */ }
    if (viola) viola.releaseAll();
    if (bass) bass.releaseAll();
    hush();
  }

  // ---- Verejné API ----

  // Zahrá jeden hmat: midis = skutočné výšky tónov, voice = 'bass' | 'kontra'.
  function playGrip(midis, voice) {
    if (!midis || !midis.length || !Tone) return;
    ensureStarted(); stopAll();
    const inst = instFor(voice);
    if (!inst || !inst.loaded) return;
    inst.triggerAttackRelease(midis.map(midiToNote), 1.3);
  }

  // ---- Sláčik: spodky piesne ----
  // Štýly podľa J. Ambrózovej (Musicologica Slovaca 2011: príklady 1 a 2, prílohy A až C;
  // Musicologica 1/2021: Telgárt). Každý nástroj hrá ťahy sláčika; ťah má jeden alebo viac
  // tónov a hlasitosť sa v ňom mení tak, ako na oscilogramoch hráčov v prílohe A.
  // TUNE = vyladené hodnoty. Duvaj, dupľu, čardáš a estam vybral používateľ sluchom, nemeniť bez neho.
  //   kontra  hlasitosť kontry oproti base (dB)     tlak    pritlačenie na začiatku tónu (dB)
  //   druha   o koľko je 2. doba silnejšia (dB)     skor    o koľko príde 2. doba skôr (ms)
  //   rozdiel prízvučná : neprízvučná osmina (dB)   pauza   pozastavenie sláčika (ms)
  //   dlzka   dĺžka tónov (%)                       zivost  drobné odchýlky, ako pri živej hre (%)
  const TUNE = {
    duvaj4: { kontra: -2, tlak: 4, druha: 1.5, skor: 15, zivost: 100 },
    duvaj8: { kontra: -2, tlak: 3, zivost: 100 },
    dupla: { kontra: -2, tlak: 3, rozdiel: 7, pauza: 45, zivost: 100 },
    estam: { kontra: 2, tlak: 3, dlzka: 100, zivost: 100 },
    hupavy: { kontra: -2, tlak: 4, rozdiel: 10, kedy: 45, uder: 100, zivost: 100 },
    valcik: { kontra: -2, tlak: 3, dlzka: 100, zivost: 100 },
    stvrte: { kontra: -2, tlak: 3, zivost: 100 },
    osminy: { kontra: -2, tlak: 3, zivost: 100 }
  };
  const TONE_DB = { viola: -22, contrabass: -17 }; // hlasitosť jedného tónu
  function amp(d) { return Math.pow(10, d / 20); }

  // Štýl vráti pre dobu b v takte tóny { v, f: začiatok, to: koniec (v dobách), db, tlak,
  //   shape: 'dlhy' | 'vlna' | 'sek', low: kam zvuk klesne na konci (0..1), join: patrí do ťahu
  //   predošlého tónu }.
  // dlhy = pritlačenie, zoslabnutie, zvuk znova narastie; vlna = narastie a klesne; sek = krátky úder.
  function both(ev) { return [Object.assign({ v: 'contrabass' }, ev), Object.assign({ v: 'viola' }, ev)]; }
  // Dĺžky podľa artikulácie (príloha B): staccato = sekom, tenuto = plná osmina,
  // presah = tón znie aj do nasledujúcej pauzy.
  const ESTAM = {
    staccato: { k: 0.2, b: 0.34, shape: 'sek' },
    tenuto: { k: 0.44, b: 0.46, shape: 'vlna' },
    presah: { k: 0.6, b: 0.8, shape: 'vlna' }
  };
  const VALCIK = {
    staccato: { k: 0.26, b: 0.6, shape: 'sek' },
    tenuto: { k: 0.65, b: 0.9, shape: 'vlna' },
    presah: { k: 0.9, b: 1.1, shape: 'vlna' }
  };
  // Mierne tempo = 0, rýchle (≥160 BPM) = 1 — pri rýchlom tempe sa dĺžky vyrovnávajú.
  function fastness(bpm) { return Math.min(1, Math.max(0, (bpm - 100) / 60)); }
  // Hupavý (Horehronie) podľa nahrávky používateľa (28. 12. 2026, medián z 28 dôb, tempo 86): krátky úder na dobu,
  // ticho a tichšie „a“, ktoré sa v tom istom ťahu vleje do ďalšieho úderu.
  // Body krivky: [časť doby od začiatku tónu, dB oproti vrcholu úderu].
  function hupCurves(T) {
    const u = T.uder / 100, r = -T.rozdiel, m = 1 - T.kedy / 100;
    return {
      uder: [[0, -5], [0.03, -1.3], [0.07, 0]].concat([[0.11, -1.4], [0.15, -5.3], [0.19, -11], [0.23, -15.5], [0.27, -21.5], [0.31, -27]]
        .map(function (p) { return [0.07 + (p[0] - 0.07) * u, p[1]]; })),
      a: [[0, r - 9], [0.03, r - 5], [0.1, r - 1.2], [0.18, r], [m - 0.09, r], [m - 0.05, r * 0.8], [m, Math.max(r, -5)]]
    };
  }
  const STYLES = {
    hupavy: function (b, c) {
      const T = c.tune, k = hupCurves(T);
      return [{ v: 'contrabass', f: 0, to: 0.6, shape: 'vlna', low: 0.4, tlak: 3 },
        { v: 'viola', f: 0, to: k.uder[k.uder.length - 1][0], curve: k.uder, tlak: T.tlak, join: true },
        { v: 'viola', f: T.kedy / 100, to: 1, curve: k.a, tlak: T.tlak }];
    },
    // Basa na dobu, kontra na ľahkú osminu medzi dobami; dĺžka podľa artikulácie.
    estam: function (b, c) {
      const a = ESTAM[c.artic] || ESTAM.staccato, k = c.tune.dlzka / 100;
      // pri rýchlom tempe nech krátky tón ostane tónom (basa aspoň 150 ms, kontra 90 ms)
      const lb = Math.max(a.b * k, 0.15 / c.beat), lk = Math.max(a.k * k, 0.09 / c.beat);
      return [{ v: 'contrabass', f: 0, to: Math.min(0.95, lb), shape: a.shape, low: 0.4, tlak: c.tune.tlak },
              { v: 'viola', f: 0.5, to: 0.5 + Math.min(0.95, lk), shape: a.shape, low: 0.4, tlak: c.tune.tlak }];
    },
    // Duvaj (osminový, dvojitý): dve osminy na jeden ťah (12)(34) bez zastavenia, všetky
    // rovnako dlhé a rovnako silné (V8-B-2222-xxxx; Hrochoť, Šumiac, Telgárt).
    duvaj8: function (b, c) {
      return both({ f: 0, to: 0.5, shape: 'vlna', low: 0.45, tlak: c.tune.tlak })
        .concat(both({ f: 0.5, to: 1, shape: 'vlna', low: 0.35, tlak: c.tune.tlak, join: true }));
    },
    // Dupľa (podpoliansky duvaj, V8-A-1212-kdxx): (1'2)(3'4), sláčik sa za nepárnou osminou
    // zastaví a párna je prízvučná. V miernom tempe je prvá osmina kratšia (~37:63), druhé
    // poltaktie súmerné a poltaktia 12:13 (D. Holý); s tempom sa všetko vyrovnáva.
    dupla: function (b, c) {
      const T = c.tune, t = fastness(c.bpm), first = b % 2 === 0;
      const shift = 0.04 * (1 - t), start = first ? 0 : -shift, pol = first ? 1 - shift : 1 + shift;
      const mid = start + (first ? 0.37 + 0.13 * t : 0.5) * pol;
      const pause = Math.min(T.pauza / 1000 / c.beat, 0.35 * (mid - start));
      return both({ f: start, to: mid - pause, shape: 'vlna', low: 0.3, db: -T.rozdiel })
        .concat(both({ f: mid, to: start + pol, shape: 'vlna', low: 0.35, tlak: T.tlak, join: true }));
    },
    // Čardáš (štvrťový duvaj): dve doby na jeden ťah (12)(34), každá pritlačená, bez ticha medzi
    // nimi; 2. a 4. doba o trochu silnejšia a skôr.
    duvaj4: function (b, c) {
      const T = c.tune, second = b % 2 === 1, early = T.skor / 1000 / c.beat;
      return both({ f: second ? -early : 0, to: second ? 1 : 1 - early, shape: 'dlhy', join: second,
        db: second ? T.druha : 0, tlak: T.tlak });
    },
    // Štvrte: obaja na každú dobu, každá na samostatný ťah.
    stvrte: function (b, c) {
      return both({ f: 0, to: 0.94, shape: 'dlhy', tlak: c.tune.tlak });
    },
    // Kontra dve samostatné osminy v dobe, basa štvrť.
    osminy: function (b, c) {
      return [{ v: 'contrabass', f: 0, to: 0.9, shape: 'dlhy', tlak: c.tune.tlak },
              { v: 'viola', f: 0, to: 0.47, shape: 'vlna', low: 0.35, tlak: c.tune.tlak },
              { v: 'viola', f: 0.5, to: 0.97, shape: 'vlna', low: 0.35, tlak: c.tune.tlak }];
    },
    // Valčík 3/4: basa na 1. dobu, kontra na 2. a 3.
    valcik: function (b, c) {
      const a = VALCIK[c.artic] || VALCIK.staccato, k = c.tune.dlzka / 100;
      return [b === 0
        ? { v: 'contrabass', f: 0, to: Math.min(1.9, a.b * k), shape: a.shape === 'sek' ? 'vlna' : a.shape, low: 0.3, tlak: c.tune.tlak }
        : { v: 'viola', f: 0, to: Math.min(0.95, a.k * k), shape: a.shape, low: 0.4, tlak: c.tune.tlak }];
    }
  };

  // Z dôb spraví ťahy: { v, notes: [{ a, e: začiatok a koniec (s), midi: [], db, tlak, shape, low }] }.
  function plan(slots, opts) {
    const bpm = opts.bpm || 104, beat = 60 / bpm;
    const id = STYLES[opts.style] ? opts.style : 'estam';
    const c = { bpm: bpm, beat: beat,
      artic: global.Store && global.Store.resolveArtic ? global.Store.resolveArtic(opts.artic, bpm) : 'staccato',
      tune: Object.assign({}, TUNE[id], opts.tune) };
    const strokes = [], last = {};
    slots.forEach(function (s, i) {
      if (!s) { last.viola = last.contrabass = null; return; }
      STYLES[id](s.beat || 0, c).forEach(function (n) {
        const midi = n.v === 'viola' ? (opts.mode === 'bass' ? [] : s.kontra || []) : s.bass != null ? [s.bass] : [];
        if (!midi.length) return;
        const note = { a: (i + n.f) * beat, e: (i + n.to) * beat, midi: midi, db: n.db || 0, tlak: n.tlak || 0, shape: n.shape, low: n.low };
        if (n.curve) note.curve = n.curve.map(function (p) { return [p[0] * beat, p[1]]; });
        if (n.join && last[n.v]) last[n.v].notes.push(note);
        else strokes.push(last[n.v] = { v: n.v, notes: [note], tune: c.tune });
      });
    });
    return strokes;
  }

  let live = [];           // znejúce tóny: { s: zdroj, fade: hlasitosť ťahu }
  let busNode = null;
  function nativeContext() { const r = Tone.context.rawContext; return r._nativeAudioContext || r; }
  function makeBus(cx) {
    const c = cx.createDynamicsCompressor();
    c.threshold.value = -10; c.knee.value = 6; c.ratio.value = 6; c.attack.value = 0.003; c.release.value = 0.12;
    c.connect(cx.destination);
    return c;
  }
  // Utlmí znejúce ťahy (krátko, aby neluplo).
  function hush() {
    if (!live.length) return;
    const now = nativeContext().currentTime;
    live.forEach(function (o) {
      try { o.fade.gain.setValueAtTime(1, now); o.fade.gain.linearRampToValueAtTime(0, now + 0.03); o.s.stop(now + 0.04); } catch (e) { /* už dohral */ }
    });
    live = [];
  }

  // Zahrá jeden ťah; zero = čas, ku ktorému sa počítajú a, e jeho tónov.
  function bow(cx, to, stroke, zero) {
    const set = ready[stroke.v], T = stroke.tune;
    if (!set) return;
    const z = T.zivost / 100, viola = stroke.v === 'viola';
    const rnd = function (n) { return (Math.random() * 2 - 1) * n * z; };
    const N = stroke.notes.map(function (n) {
      const j = rnd(0.006);
      return Object.assign({}, n, { a: zero + n.a + j, e: zero + n.e + j });
    });
    // V jednom ťahu bez zastavenia tón končí presne tam, kde začne ďalší.
    N.forEach(function (n, i) {
      const next = N[i + 1];
      n.stop = !next || stroke.notes[i + 1].a - stroke.notes[i].e > 0.005;
      if (next && !n.stop) n.e = next.a;
    });
    const fade = cx.createGain(), G = cx.createGain(), g = G.gain, base = viola ? amp(T.kontra) : 1;
    G.connect(fade); fade.connect(to);
    const ramp = function (val, t) { g.linearRampToValueAtTime(val, t); };
    const tail = viola ? 0.06 : 0.1;
    let end = 0;
    N.forEach(function (n, i) {
      const L = n.e - n.a, k = base * amp(n.db + rnd(1)), pk = k * amp(n.tlak);
      const low = n.low || (viola ? 0.4 : 0.5), fresh = i === 0 || N[i - 1].stop;
      if (i === 0) g.setValueAtTime(0, n.a - 0.012);
      else if (fresh) ramp(k * 0.04, n.a - 0.012); // sláčik stojí
      if (n.curve) { // hlasitosť presne podľa nahrávky
        n.curve.forEach(function (p) { ramp(pk * amp(p[1]), n.a + Math.max(0.004, p[0])); });
        if (n.stop) { end = n.e + 0.05; ramp(0, end); }
        return;
      }
      if (n.shape === 'dlhy') { // príloha A, čardáš M. Zachara
        if (i === 0) ramp(k * low, n.a);
        ramp(pk, n.a + Math.min(0.045, L * 0.12)); ramp(pk, n.a + L * 0.16);
        ramp(k * (0.75 + rnd(0.08)), n.a + L * 0.32); ramp(k, n.a + L * 0.8);
      } else if (n.shape === 'vlna') { // príloha A, duvaj a dlhší estam
        ramp(pk * 0.8, n.a + Math.min(0.025, L * 0.2)); ramp(pk, n.a + L * 0.3); ramp(k * 0.8, n.a + L * 0.7);
      } else { // sek
        ramp(pk, n.a + 0.01); ramp(pk * 0.85, n.a + L * 0.5);
      }
      ramp(k * low, n.e - 0.008);
      if (!n.stop) return;
      end = n.e + (n.shape === 'dlhy' ? 0.03 : tail);
      if (i < N.length - 1) ramp(k * 0.04, Math.min(n.e + 0.025, N[i + 1].a - 0.013));
      else { if (n.shape !== 'dlhy') ramp(k * low * 0.25, n.e + tail * 0.4); ramp(0, end); }
    });
    const play = function (m, i, j) { // tón m znie od i-teho po j-ty tón ťahu
      let q = set[0];
      set.forEach(function (x) { if (Math.abs(x.midi - m) < Math.abs(q.midi - m)) q = x; });
      const rate = Math.pow(2, (m - q.midi) / 12), a = N[i].a - 0.012;
      const e = j === N.length - 1 ? end + 0.01 : N[j].e + 0.02;
      if (j > i && (e - a) * rate > q.buffer.duration - q.from - 0.05) { // nahrávka nestačí na celý ťah
        for (let x = i; x <= j; x++) play(m, x, x);
        return;
      }
      const s = cx.createBufferSource(), h = cx.createGain(), K = amp(TONE_DB[stroke.v]) / q.full;
      s.buffer = q.buffer; s.playbackRate.value = rate;
      h.gain.setValueAtTime(i ? 0 : K, a);
      if (i) h.gain.linearRampToValueAtTime(K, a + 0.03);
      if (j < N.length - 1) { h.gain.setValueAtTime(K, e - 0.03); h.gain.linearRampToValueAtTime(0, e); }
      s.connect(h); h.connect(G);
      s.start(a, q.from); s.stop(e + 0.01);
      const o = { s: s, fade: fade };
      live.push(o);
      s.onended = function () { live = live.filter(function (y) { return y !== o; }); };
    };
    N.forEach(function (n, i) {
      n.midi.forEach(function (m) {
        if (i && N[i - 1].midi.indexOf(m) !== -1) return; // znie ďalej z predošlého tónu
        let j = i;
        while (N[j + 1] && N[j + 1].midi.indexOf(m) !== -1) j++;
        play(m, i, j);
      });
    });
  }

  // Vizuálna zmena presne vtedy, keď zaznie úder (time = čas zvukového kontextu).
  // Obyčajný časovač namiesto Tone.Draw — funguje aj keď prehliadač nekreslí animácie.
  function drawAt(time, fn) {
    const mine = run;
    setTimeout(function () { if (mine === run) fn(); }, Math.max(0, (time - Tone.now()) * 1000));
  }

  // slots: jedna položka = jedna doba; null = ticho, inak { beat, bass, kontra }:
  //   beat = poradie doby v takte, bass = výška basového tónu (midi, tá istá ako na hmatníku), kontra = výšky dvojhmatu (midi).
  // opts: { bpm, style: 'estam'|'duvaj8'|…, artic,
  //         mode: 'band'|'bass', loop: bool, start: od ktorej doby začať, onStep: fn(i) }
  // mode 'bass' = len basová časť štýlu (bez kontry); tune = iné hodnoty než v TUNE (na ladenie).
  // onStep(i) sa volá na začiatku každej doby; onStep(-1) po dohraní (bez slučky).
  function playSlots(slots, opts) {
    opts = opts || {};
    if (!slots || !slots.length || !Tone) return 0;
    ensureStarted(); stopAll();

    const beat = 60 / (opts.bpm || 104), from = (opts.start || 0) * beat;
    const cx = nativeContext();
    busNode = busNode || makeBus(cx);
    if (opts.onStep) slots.forEach(function (c, i) { drawAtLater(i * beat, i); });
    plan(slots, opts).forEach(function (stroke) {
      const at = Math.max(0, stroke.notes[0].a);
      Tone.Transport.schedule(function (time) { bow(cx, busNode, stroke, time - at); }, at);
      // Začína sa uprostred ťahu: prvýkrát zahraj len jeho zvyšok.
      const rest = stroke.notes.filter(function (n) { return n.a > from - 0.1 * beat; });
      if (at < from - 0.0001 && rest.length) {
        Tone.Transport.scheduleOnce(function (time) { bow(cx, busNode, { v: stroke.v, tune: stroke.tune, notes: rest }, time - from); }, from);
      }
    });

    function drawAtLater(t, i) {
      Tone.Transport.schedule(function (time) { drawAt(time, function () { opts.onStep(i); }); }, t);
    }

    const total = slots.length * beat;
    if (opts.loop) {
      Tone.Transport.loop = true;
      Tone.Transport.loopStart = 0;
      Tone.Transport.loopEnd = total;
    } else {
      Tone.Transport.schedule(function () {
        stopAll();
        if (opts.onStep) opts.onStep(-1);
      }, total + 0.06);
    }
    Tone.Transport.start('+0.1', from);
    return total;
  }

  global.Sound = {
    playGrip: playGrip,
    playSlots: playSlots,
    stop: stopAll,
    isReady: function () { return !!(viola && bass); },
    TUNE: TUNE,
    plan: plan, bow: bow, makeBus: makeBus // na ladenie a meranie zvuku
  };

  // Prednačítaj vzorky hneď (kontext sa rozbehne až gestom).
  makeInstruments();
})(window);
