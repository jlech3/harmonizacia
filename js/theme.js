// theme.js — svetlý / tmavý vzhľad. Načíta sa v <head>, aby stránka pri otvorení neblikla.
// Kým si používateľ nevyberie sám, platí nastavenie počítača alebo mobilu.
(function (global) {
  'use strict';

  const KEY = 'harmonizacia.theme.v1';
  const root = document.documentElement;
  const system = global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null;

  function saved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function current() {
    const s = saved();
    if (s === 'dark' || s === 'light') return s;
    return system && system.matches ? 'dark' : 'light';
  }
  function apply() { root.setAttribute('data-theme', current()); }
  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (e) { /* súkromný režim */ }
    root.setAttribute('data-theme', next);
    return next;
  }

  apply();
  if (system && system.addEventListener) system.addEventListener('change', apply);
  global.Theme = { current: current, toggle: toggle };
})(window);
