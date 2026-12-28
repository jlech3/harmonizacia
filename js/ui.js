// ui.js — spoločné drobnosti stránok: hlavné menu, prepínač svetlého a tmavého vzhľadu
// a prekresľovanie. Stránka vždy poskladá celé HTML zo stavu a `UI.draw` zmení len to,
// čo je iné — kurzor v políčku ostane na mieste a prsty na hmatníku sa môžu plynulo hýbať.
(function (global) {
  'use strict';

  function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function same(a, b) {
    return a.nodeType === b.nodeType && a.nodeName === b.nodeName &&
      (a.nodeType !== 1 || a.getAttribute('data-key') === b.getAttribute('data-key'));
  }
  function patch(old, now) {
    if (old.nodeType !== 1) {
      if (old.nodeValue !== now.nodeValue) old.nodeValue = now.nodeValue;
      return;
    }
    Array.from(old.attributes).forEach(function (a) { if (!now.hasAttribute(a.name)) old.removeAttribute(a.name); });
    Array.from(now.attributes).forEach(function (a) { if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value); });
    if (old.nodeName === 'INPUT') {
      const v = now.getAttribute('value') || '';
      if (old.value !== v) old.value = v;
      return;
    }
    children(old, now);
    if (old.nodeName === 'SELECT') {
      const sel = now.querySelector('option[selected]');
      if (sel && old.value !== sel.value) old.value = sel.value;
    }
  }
  function children(old, now) {
    const a = Array.from(old.childNodes), b = Array.from(now.childNodes);
    b.forEach(function (n, i) {
      if (!a[i]) old.appendChild(n);
      else if (same(a[i], n)) patch(a[i], n);
      else old.replaceChild(n, a[i]);
    });
    a.slice(b.length).forEach(function (x) { x.remove(); });
  }
  function draw(host, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    children(host, t.content);
  }

  // Kliknutia: prvok s data-do="meno" zavolá actions.meno(hodnota z data-v, prvok).
  function actions(host, map) {
    host.addEventListener('click', function (e) {
      const b = e.target.closest('[data-do]');
      if (b && host.contains(b) && map[b.dataset.do]) map[b.dataset.do](b.dataset.v, b);
    });
  }

  // Skupina prepínačov (žltá = vybraté). items: [{ id, label }]
  function pills(action, items, value, label) {
    return '<div class="pills" role="group" aria-label="' + esc(label) + '">' + items.map(function (x) {
      return '<button type="button" class="pill" data-do="' + action + '" data-v="' + esc(x.id) + '" aria-pressed="' + (x.id === value) + '">' + esc(x.label) + '</button>';
    }).join('') + '</div>';
  }
  function keyOptions(value) {
    return Theory.KEYS.map(function (k) {
      return '<option value="' + k.id + '"' + (k.id === value ? ' selected' : '') + '>' + k.display + '</option>';
    }).join('');
  }

  // ---- hlavné menu ----
  const PAGES = [
    { href: 'index.html', label: 'Domov', files: ['', 'index.html'] },
    { href: 'kniznica.html', label: 'Piesne', files: ['kniznica.html', 'piesen.html', 'editor.html'] },
    { href: 'hmaty.html', label: 'Hmaty', files: ['hmaty.html'] }
  ];
  const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2z"/></svg>';

  function menu() {
    const host = document.getElementById('menu');
    if (!host) return;
    const page = decodeURIComponent(location.pathname.split('/').pop() || '');
    host.className = 'top';
    host.innerHTML = '<a class="brand" href="index.html"><img src="img/znak.svg" alt="" width="33" height="36">undertone</a><nav aria-label="Hlavné menu">' +
      PAGES.map(function (p) {
        const here = p.files.indexOf(page) !== -1;
        return '<a href="' + p.href + '"' + (here ? ' aria-current="page"' : '') + '>' + p.label + '</a>';
      }).join('') + '<button type="button" class="theme"></button></nav>';
    const b = host.querySelector('.theme');
    const show = function () {
      const dark = Theme.current() === 'dark';
      b.innerHTML = dark ? SUN : MOON;
      b.title = dark ? 'Svetlý vzhľad' : 'Tmavý vzhľad';
      b.setAttribute('aria-label', b.title);
    };
    b.addEventListener('click', function () { Theme.toggle(); show(); });
    show();
  }

  global.UI = { esc: esc, draw: draw, actions: actions, pills: pills, keyOptions: keyOptions };
  menu();
})(window);
