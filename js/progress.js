// progress.js — pokrok v tréningu (localStorage 'harmonizacia.progress.v1').
// Každá tónina má úroveň 1–5. Úroveň sa zvýši, keď z posledných 20 odpovedí na aktuálnej
// úrovni je aspoň 80 % správnych. Jednotlivé položky (šablóny, akordy) si pamätajú
// úspešnosť — slabé sa vyberajú častejšie. Ráta sa aj séria dní s tréningom.
(function (global) {
  'use strict';

  const KEY = 'harmonizacia.progress.v1';
  const WINDOW = 20, NEED = 0.8;

  function load() {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || '{}');
      return Object.assign({ keys: {}, items: {}, days: {} }, p && typeof p === 'object' ? p : {});
    } catch (e) { return { keys: {}, items: {}, days: {} }; }
  }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* súkromný režim */ } }

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function keyState(p, keyId) {
    if (!p.keys[keyId]) p.keys[keyId] = { level: 1, hist: [] };
    return p.keys[keyId];
  }

  function level(keyId) { return keyState(load(), keyId).level; }
  function setLevel(keyId, lv) {
    const p = load();
    const k = keyState(p, keyId);
    k.level = Math.max(1, Math.min(global.Harmony.MAX_LEVEL, lv));
    k.hist = [];
    save(p);
  }

  // Zaznamená odpoveď. Vráti { levelUp: nová úroveň alebo null }.
  function record(keyId, itemKey, ok) {
    const p = load();
    const k = keyState(p, keyId);
    k.hist.push(ok ? 1 : 0);
    if (k.hist.length > WINDOW) k.hist = k.hist.slice(-WINDOW);
    const it = p.items[keyId + '|' + itemKey] || { n: 0, ok: 0 };
    it.n += 1; if (ok) it.ok += 1; it.last = Date.now();
    p.items[keyId + '|' + itemKey] = it;
    const d = today();
    p.days[d] = (p.days[d] || 0) + 1;
    let levelUp = null;
    if (k.hist.length >= WINDOW && k.level < global.Harmony.MAX_LEVEL) {
      const acc = k.hist.reduce(function (a, b) { return a + b; }, 0) / k.hist.length;
      if (acc >= NEED) { k.level += 1; k.hist = []; levelUp = k.level; }
    }
    save(p);
    return { levelUp: levelUp };
  }

  // Úspešnosť na aktuálnej úrovni (pre ukazovateľ).
  function levelProgress(keyId) {
    const k = keyState(load(), keyId);
    const n = k.hist.length;
    const ok = k.hist.reduce(function (a, b) { return a + b; }, 0);
    return { level: k.level, n: n, ok: ok, acc: n ? ok / n : 0, need: WINDOW };
  }

  // Váha položky: nová alebo často chybná sa vyberá častejšie.
  function weight(keyId, itemKey) {
    const it = load().items[keyId + '|' + itemKey];
    if (!it) return 3;
    const miss = it.n - it.ok;
    return 1 + miss * 2 / Math.max(1, it.n) * 3;
  }
  function pickWeighted(keyId, list, keyFn) {
    const ws = list.map(function (x) { return weight(keyId, keyFn(x)); });
    let r = Math.random() * ws.reduce(function (a, b) { return a + b; }, 0);
    for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }

  function streak() {
    const days = load().days;
    let s = 0;
    const d = new Date();
    // dnešok sa počíta, ak už bol tréning; inak séria končí včera
    if (!days[today()]) d.setDate(d.getDate() - 1);
    for (;;) {
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!days[k]) break;
      s += 1; d.setDate(d.getDate() - 1);
    }
    return s;
  }
  function todayCount() { return load().days[today()] || 0; }

  global.Progress = {
    level: level,
    setLevel: setLevel,
    record: record,
    levelProgress: levelProgress,
    pickWeighted: pickWeighted,
    streak: streak,
    todayCount: todayCount
  };
})(window);
