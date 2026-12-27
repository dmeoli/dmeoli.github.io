// The theme and the language of dmeoli.github.io hold in the scenes too: same
// origin, same localStorage keys ('theme': light or dark, else the system;
// 'lang': en or it, else the browser). A change made on the site, also while a
// scene is open inside it, arrives here as a storage event and is applied at
// once: data-theme and data-lang on the root, and the events 'themechange' and
// 'langchange' on window for what the scenes draw themselves. When a scene is
// opened on its own, a small bar gives the same two choices and the way back.
(function () {
  var root = document.documentElement;
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} }
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    window.dispatchEvent(new Event('themechange'));
  }
  // the title of the tab follows the language: the English one is the
  // <title> of the page, the Italian one the Italian heading of the scene
  var titleEn = document.title || null;
  function retitle() {
    var l = root.getAttribute('data-lang'), h = document.querySelector('h1 [data-l="it"]');
    if (titleEn === null) titleEn = document.title;
    if (h) document.title = l === 'it' ? h.textContent.trim() : titleEn;
  }
  function applyLang(l) {
    if (l !== 'it' && l !== 'en') l = (navigator.language || '').slice(0, 2).toLowerCase() === 'it' ? 'it' : 'en';
    root.setAttribute('data-lang', l); root.lang = l;
    if (document.readyState !== 'loading') retitle();
    window.dispatchEvent(new Event('langchange'));
  }
  // inside the site, the language is the one of the page around, which a
  // path in the other language (/publications, /pubblicazioni) may have set
  // for the visit only
  function outer() { try { return window.parent !== window && window.parent.document.documentElement.getAttribute('data-lang'); } catch (e) { return null; } }
  applyTheme(read('theme')); applyLang(outer() || read('lang'));
  window.addEventListener('storage', function (e) {
    if (e.key === 'theme' || e.key === null) applyTheme(read('theme'));
    if (e.key === 'lang' || e.key === null) applyLang(read('lang'));
  });
  document.addEventListener('DOMContentLoaded', retitle);

  // on a narrow screen a formula wider than its box is drawn smaller until it
  // fits, instead of scrolling sideways inside the box
  var fitting = false;
  function fit() {
    if (fitting) return; fitting = true;
    var done = document.querySelectorAll('mjx-container[data-fit]');
    for (var i = 0; i < done.length; i++) { done[i].style.fontSize = done[i].getAttribute('data-fit'); done[i].removeAttribute('data-fit'); }
    if (innerWidth <= 640) {
      var ms = document.querySelectorAll('mjx-container');
      for (var j = 0; j < ms.length; j++) {
        var m = ms[j], box = m.parentElement;
        if (!m.offsetParent) continue;
        // the nearest box that clips or scrolls the formula, else the page
        while (box && box !== document.body && getComputedStyle(box).overflowX === 'visible') box = box.parentElement;
        var right = box && box !== document.body ? box.getBoundingClientRect().left + box.clientWidth - 2
          : document.documentElement.clientWidth - 8;
        var own = m.style.fontSize, base = parseFloat(own) || 100;
        for (var pass = 0; pass < 4; pass++) {
          // the extent of what is drawn, which an aligned formula may push
          // past the box of its container
          var mb = m.getBoundingClientRect(), l = mb.left, rr = mb.right, ds = m.querySelectorAll('mjx-math *');
          for (var d = 0; d < ds.length; d++) { var db = ds[d].getBoundingClientRect(); if (db.width) { l = Math.min(l, db.left); rr = Math.max(rr, db.right); } }
          if (rr <= right + 1 || rr - l < 1) break;
          var cur = parseFloat(m.style.fontSize) || base,
              next = Math.max(base / 2, Math.floor(cur * (right - l) / (rr - l)));
          if (next >= cur) break;
          if (!m.hasAttribute('data-fit')) m.setAttribute('data-fit', own);
          m.style.fontSize = next + '%';
        }
      }
    }
    setTimeout(function () { fitting = false; }, 0);
  }
  var fitT = null;
  function later() { clearTimeout(fitT); fitT = setTimeout(fit, 150); }
  window.addEventListener('resize', later);
  window.addEventListener('load', later);
  // the fonts of the formulas arrive after they are typeset, and widen them
  if (document.fonts) document.fonts.addEventListener('loadingdone', later);
  document.addEventListener('DOMContentLoaded', function () {
    later();
    new MutationObserver(function (rs) {
      if (fitting) return;
      for (var i = 0; i < rs.length; i++) for (var k = 0; k < rs[i].addedNodes.length; k++) {
        var n = rs[i].addedNodes[k];
        if (n.nodeType === 1 && (n.tagName === 'MJX-CONTAINER' || n.querySelector && n.querySelector('mjx-container'))) { later(); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { window.dispatchEvent(new Event('themechange')); });

  // the bar, only when the scene is not shown inside the site
  // a scene of Optimization that is also a form (<meta name="forms-mode"
  // content="print">) is the form, with its print panel (.print-only) and the
  // way back to Forms, only when its address asks for it with ?print
  var printOnly = document.querySelector('meta[name="forms-mode"][content="print"]'),
      printing = /[?&]print(&|=|$)/.test(location.search);
  if (printOnly && printing) root.classList.add('print-mode');
  var inside = false;
  try { inside = window.top !== window; } catch (e) { inside = true; }
  if (inside) { root.classList.add('embedded'); return; }
  function dark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }
  // the way back goes to the section of the site that lists the scene, named
  // by the first segment of its path (/games/csp/sudoku/ -> Games); in this
  // repository, where the scenes are files at the top, by the prefix of the
  // file; a form says its group in <meta name="forms-group" content="nature">
  var BACK = {
        games: ['/games', 'Games', 'Giochi'],
        optimization: ['/optimization', 'Optimization', 'Ottimizzazione'],
        ml: ['/ml', 'Machine Learning', 'Machine learning'],
        sky: ['/sky', 'Sky', 'Cielo'],
        forms: ['/forms', 'Forms', 'Forme'],
        talk: ['/optimization', 'Optimization', 'Ottimizzazione']
      },
      parts = location.pathname.split('/'),
      seg = parts[1] || '',
      // the tab of the section that lists the scene (/games/search/hanoi/ ->
      // /games#search), which the home picks from the hash
      sub = BACK[seg] && seg !== 'talk' && parts.length > 3 ? parts[2] : '',
      file = location.pathname.replace(/\/$/, '/index.html').split('/').pop(),
      key = BACK[seg] ? seg
        : /^(games|arena)(-[a-z0-9]+)?\.html$/.test(file) ? 'games'
        : /^(astro|sky)(-[a-z]+)?\.html$/.test(file) ? 'sky'
        : /^(index|components|benders|lp|lp3d|integer|polarity|packing-mip|simplex-path|lagrangian-dual)\.html$/.test(file) ? 'optimization'
        : 'ml',
      back = '<a class="home" href="' + BACK[key][0] + (sub ? '#' + sub : '') + '"><span data-l="en">&larr; ' + BACK[key][1] +
             '</span><span data-l="it" lang="it">&larr; ' + BACK[key][2] + '</span></a>';
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.createElement('div');
    bar.className = 'scenebar';
    var form = document.querySelector('meta[name="forms-group"]');
    if (form && (!printOnly || printing)) back = '<a class="home" href="/forms#' + form.content + '"><span data-l="en">&larr; Forms</span><span data-l="it" lang="it">&larr; Forme</span></a>';
    bar.innerHTML = back +
      '<button type="button" data-set="en">EN</button><span aria-hidden="true">&middot;</span>' +
      '<button type="button" data-set="it">IT</button>' +
      '<button type="button" class="theme">&#9680;</button>';
    document.body.prepend(bar);
    function mark() {
      var l = root.getAttribute('data-lang'), th = bar.querySelector('.theme'),
          say = l === 'it' ? 'Tema chiaro o scuro' : 'Light or dark theme';
      th.setAttribute('aria-label', say); th.title = say;
      bar.querySelectorAll('[data-set]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set') === l); });
    }
    bar.querySelectorAll('[data-set]').forEach(function (b) {
      b.addEventListener('click', function () { var l = b.getAttribute('data-set'); write('lang', l); applyLang(l); mark(); });
    });
    bar.querySelector('.theme').addEventListener('click', function () {
      var t = dark() ? 'light' : 'dark'; write('theme', t); applyTheme(t);
    });
    window.addEventListener('langchange', mark); mark();
    // on a phone the index of the scenes shows the row of this one, and the
    // others on request
    var pages = document.querySelector('nav.pages'), all = pages && pages.querySelector('.all');
    if (all) all.addEventListener('click', function () {
      all.setAttribute('aria-expanded', pages.classList.toggle('open'));
    });
  });
})();
