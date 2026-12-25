// nav.js — spoločné hlavné menu všetkých stránok: Domov · Tréning · Piesne · Hmaty.
// Vloží odkazy do <nav class="nav"> a zvýrazní časť, v ktorej sa používateľ nachádza.
(function () {
  'use strict';

  const nav = document.querySelector('nav.nav');
  if (!nav) return;

  const SECTIONS = [
    { href: 'index.html',    label: 'Domov',   pages: ['', 'index.html'] },
    { href: 'trening.html',  label: 'Tréning', pages: ['trening.html'] },
    { href: 'kniznica.html', label: 'Piesne',  pages: ['kniznica.html', 'piesen.html', 'editor.html'] },
    { href: 'hmaty.html',    label: 'Hmaty',   pages: ['hmaty.html'] }
  ];
  const page = decodeURIComponent(location.pathname.split('/').pop() || '');

  const box = document.createElement('div');
  box.className = 'nav-links';
  box.setAttribute('role', 'navigation');
  box.setAttribute('aria-label', 'Hlavné menu');
  SECTIONS.forEach(function (s) {
    const a = document.createElement('a');
    a.href = s.href;
    a.textContent = s.label;
    if (s.pages.indexOf(page) !== -1) a.setAttribute('aria-current', 'page');
    box.appendChild(a);
  });
  const avatar = nav.querySelector('.avatar');
  nav.insertBefore(box, avatar || null);
})();
