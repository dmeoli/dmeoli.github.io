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
  // the options of a select are written <option data-it="...">English</option>
  // and follow the language
  function relangOptions() {
    var it = root.getAttribute('data-lang') === 'it', os = document.querySelectorAll('option[data-it]');
    for (var i = 0; i < os.length; i++) {
      var o = os[i];
      if (!o.hasAttribute('data-en')) o.setAttribute('data-en', o.textContent);
      o.textContent = it ? o.getAttribute('data-it') : o.getAttribute('data-en');
    }
  }
  window.addEventListener('langchange', relangOptions);
  document.addEventListener('DOMContentLoaded', relangOptions);
  // and the names read aloud and the tooltips written in the page:
  // aria-label="lanes" data-label-it="corsie", title="..." data-title-it="..."
  // (the English is kept in data-label-en and data-title-en)
  function relangAttrs() {
    var it = root.getAttribute('data-lang') === 'it',
        es = document.querySelectorAll('[data-label-it], [data-title-it]');
    for (var i = 0; i < es.length; i++)
      [['label', 'aria-label'], ['title', 'title']].forEach(function (p) {
        var e = es[i], v = e.getAttribute('data-' + p[0] + '-it');
        if (v === null) return;
        if (!e.hasAttribute('data-' + p[0] + '-en')) e.setAttribute('data-' + p[0] + '-en', e.getAttribute(p[1]) || '');
        e.setAttribute(p[1], it ? v : e.getAttribute('data-' + p[0] + '-en'));
      });
  }
  window.addEventListener('langchange', relangAttrs);
  document.addEventListener('DOMContentLoaded', relangAttrs);
  applyTheme(read('theme')); applyLang(outer() || read('lang'));
  window.addEventListener('storage', function (e) {
    if (e.key === 'theme' || e.key === null) applyTheme(read('theme'));
    if (e.key === 'lang' || e.key === null) applyLang(read('lang'));
  });
  document.addEventListener('DOMContentLoaded', retitle);

  // on a narrow screen a formula wider than its box is drawn smaller until it
  // fits, instead of scrolling sideways inside the box, but never below three
  // quarters of its size (about 10px): a longer formula is written on more
  // lines in its scene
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
              next = Math.max(base * 0.75, Math.floor(cur * (right - l) / (rr - l)));
          if (next >= cur) break;
          if (!m.hasAttribute('data-fit')) m.setAttribute('data-fit', own);
          m.style.fontSize = next + '%';
        }
      }
    }
    setTimeout(function () { fitting = false; }, 0);
  }
  // a select narrower than the name of its option (an instance on a phone)
  // shows the whole name on a line under it, which follows the choice
  var measure = null;
  function fullNames() {
    var ss = document.querySelectorAll('select');
    for (var i = 0; i < ss.length; i++) {
      var s = ss[i], o = s.selectedOptions && s.selectedOptions[0],
          n = s.nextElementSibling, note = n && n.classList.contains('sel-full') ? n : null, cut = false;
      if (o && s.getClientRects().length) {
        var cs = getComputedStyle(s);
        measure = measure || document.createElement('canvas').getContext('2d');
        measure.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        // (the arrow of the select takes about 20 px)
        cut = measure.measureText(o.textContent).width >
              s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 20;
      }
      if (cut) {
        if (!note) {
          note = document.createElement('span'); note.className = 'sel-full'; note.setAttribute('aria-hidden', 'true');
          s.after(note);
        }
        if (note.textContent !== o.textContent) note.textContent = o.textContent;
      } else if (note) note.remove();
    }
  }
  var fullT = null;
  function fullLater() { clearTimeout(fullT); fullT = setTimeout(fullNames, 60); }
  ['change', 'input'].forEach(function (k) { document.addEventListener(k, function (e) { if (e.target.tagName === 'SELECT') fullLater(); }, true); });
  window.addEventListener('langchange', fullLater);
  window.addEventListener('resize', fullLater);
  window.addEventListener('load', fullLater);
  document.addEventListener('DOMContentLoaded', function () {
    fullLater();
    // the options written later by the scripts (the instances of a trace)
    new MutationObserver(function (rs) {
      for (var i = 0; i < rs.length; i++) {
        var t = rs[i].target; if (t.nodeType === 3) t = t.parentNode;
        if (t && /^(SELECT|OPTION|OPTGROUP)$/.test(t.tagName)) return fullLater();
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });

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

  // a scene drawn in 3D stops at its start when the browser has no WebGL
  // (a blocklisted GPU, an old phone): instead of a blank page, one line says
  // why, under the title
  var gl;
  function noGL() {
    if (gl === undefined) {
      try { var c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { gl = false; }
    }
    var map = document.querySelector('script[type="importmap"]');
    if (gl || !map || !/"three"/.test(map.textContent) || document.querySelector('.nogl')) return;
    var p = document.createElement('p'), h = document.querySelector('h1');
    p.className = 'nogl'; p.setAttribute('role', 'alert');
    p.innerHTML = '<span data-l="en">This scene needs WebGL, which this browser does not offer.</span>' +
                  '<span data-l="it" lang="it">Questa scena richiede WebGL, che questo browser non offre.</span>';
    if (h && h.parentNode) h.parentNode.insertBefore(p, h.nextSibling); else if (document.body) document.body.prepend(p);
  }
  window.addEventListener('error', noGL);
  window.addEventListener('unhandledrejection', noGL);

  // an intro that would push the first control of the scene below the first
  // screen (on a phone, and on a laptop or a tablet held sideways too) shows
  // its first lines and a button More that opens the rest in place (the page
  // grows, nothing scrolls inside a box); a short intro is whole. The
  // paragraphs of each language are cut by themselves, so the button of the
  // language not shown is hidden with its text
  function cutIntro() {
    var head = document.querySelector('header'), h1 = head && head.querySelector('h1');
    if (!h1) return;
    var ps = [].filter.call(head.querySelectorAll('p'), function (p) { return !p.classList.contains('nogl'); });
    if (!ps.length) return;
    if (!head.hasAttribute('data-intro')) {
      head.setAttribute('data-intro', '');
      // a group for each language in each box of the header (the zebra scene
      // has an intro for each of its two views)
      var groups = [];
      ps.forEach(function (p) {
        var k = p.getAttribute('data-l') || '*', pi = groups.length;
        for (var i = 0; i < groups.length; i++) if (groups[i].k === k && groups[i].box === p.parentNode) pi = i;
        if (pi === groups.length) groups.push({ k: k, box: p.parentNode, ps: [] });
        groups[pi].ps.push(p);
      });
      // a paragraph of no language (a line of formulas) is part of the rest of
      // each language of its box, so that it is cut with them and has no
      // button of its own
      groups = groups.filter(function (gr) {
        if (gr.k !== '*') return true;
        var langs = groups.filter(function (o) { return o.k !== '*' && o.box === gr.box; });
        langs.forEach(function (o) {
          o.ps = o.ps.concat(gr.ps).sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
          o.rest = (o.rest || []).concat(gr.ps);
        });
        return !langs.length;
      });
      groups.forEach(function (gr, gi) {
        var k = gr.k, g = gr.ps, ids = [], rest = gr.rest || [], firstDone = false;
        g.forEach(function (p, i) {
          if (!p.id) p.id = 'intro-' + gi + '-' + i;
          ids.push(p.id);
          // the first paragraph of the language is the one shown
          var first = !firstDone && rest.indexOf(p) < 0;
          if (first) firstDone = true;
          p.classList.add(first ? 'intro-first' : 'intro-rest');
        });
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'intro-more';
        b.setAttribute('aria-controls', ids.join(' ')); b.setAttribute('aria-expanded', 'false');
        if (k !== '*') { b.setAttribute('data-l', k); if (k === 'it') b.lang = 'it'; }
        b.innerHTML = (k === '*' || k === 'en' ? '<span data-l="en" class="more">More</span><span data-l="en" class="less">Less</span>' : '') +
                      (k === '*' || k === 'it' ? '<span data-l="it" lang="it" class="more">Altro</span><span data-l="it" lang="it" class="less">Meno</span>' : '');
        b.addEventListener('click', function () { setOpen(!head.classList.contains('intro-open')); });
        var last = g[g.length - 1];
        last.parentNode.insertBefore(b, last.nextSibling);
      });
      // a link of the cut text reached by the keyboard opens the intro
      head.addEventListener('focusin', function (e) {
        if (head.classList.contains('intro-cut') && !head.classList.contains('intro-open') && e.target.closest('p')) setOpen(true);
      });
    }
    function setOpen(o) {
      head.classList.toggle('intro-open', o);
      head.querySelectorAll('.intro-more').forEach(function (b) { b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    }
    head.classList.remove('intro-cut');
    // cut when the first control after the intro (or, if none is drawn yet,
    // a line of 40 px right after it) would end past the first screen
    var end = head.getBoundingClientRect().bottom + 40,
        cs = document.querySelectorAll('button, select, input, textarea, canvas, svg, [tabindex]');
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (!(head.compareDocumentPosition(c) & 4) || head.contains(c) || c.closest('nav, .scenebar, footer, dialog') || !c.getClientRects().length) continue;
      end = Math.max(end, c.getBoundingClientRect().top + Math.min(c.getBoundingClientRect().height, 32));
      break;
    }
    if (end + scrollY > innerHeight) head.classList.add('intro-cut');
  }
  var cutT = null;
  function cutLater() { clearTimeout(cutT); cutT = setTimeout(cutIntro, 100); }
  document.addEventListener('DOMContentLoaded', cutIntro);
  window.addEventListener('load', cutLater);     // (controls drawn by the modules)
  window.addEventListener('resize', cutLater);
  window.addEventListener('langchange', cutLater);

  // the text of a figure drawn in SVG shrinks with its viewBox: on a phone a
  // figure 680 units wide is drawn at about 360 px, and its labels at half
  // their size. Each figure carries its scale (--k, pixels per unit) and each
  // label its own size (--fs0); style.css keeps the label, on the screen, at
  // least 9 px tall, and leaves the printed page as it is
  function svgFit() {
    var figs = [], pend = false;
    function scale(svg) {
      var vb = svg.viewBox && svg.viewBox.baseVal, r = svg.getBoundingClientRect();
      if (!vb || !vb.width || !vb.height || !r.width) return;
      var k = Math.min(r.width / vb.width, r.height / vb.height);
      svg.style.setProperty('--k', String(Math.round(k * 1000) / 1000));
    }
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function (es) { es.forEach(function (e) { scale(e.target); }); }) : null;
    function scan() {
      pend = false;
      document.querySelectorAll('svg[viewBox]').forEach(function (svg) {
        var ts = svg.querySelectorAll('text:not([data-fs0])');
        if (!ts.length) return;
        if (figs.indexOf(svg) < 0) { figs.push(svg); svg.setAttribute('data-kfit', ''); if (ro) ro.observe(svg); }
        ts.forEach(function (t) {
          var fs = parseFloat(getComputedStyle(t).fontSize);
          t.setAttribute('data-fs0', '');
          if (fs > 0) t.style.setProperty('--fs0', fs + 'px');
        });
        scale(svg);
      });
    }
    function later() { if (!pend) { pend = true; requestAnimationFrame(scan); } }
    scan();
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', function () { figs.forEach(scale); });
  }
  document.addEventListener('DOMContentLoaded', svgFit);

  // the bar, only when the scene is not shown inside the site
  // a scene of Optimization that is also a form (<meta name="forms-mode"
  // content="print">) is the form, with its print panel (.print-only) and the
  // way back to Forms, only when its address asks for it with ?print
  var printOnly = document.querySelector('meta[name="forms-mode"][content="print"]'),
      printing = /[?&]print(&|=|$)/.test(location.search);
  if (printOnly && printing) root.classList.add('print-mode');
  var inside = false;
  try { inside = window.top !== window; } catch (e) { inside = true; }
  // inside the site Esc closes the scene: the key reaches this document, not
  // the dialog around it, so an Esc that the scene does not use itself (it
  // calls preventDefault when it does) is passed to the page
  if (inside) {
    root.classList.add('embedded');
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !e.defaultPrevented) try { window.parent.postMessage('scene:escape', '*'); } catch (x) {}
    });
    // a link to another page of the site (another scene, the ?print form of
    // this one) replaces the page in the frame instead of adding an entry to
    // the history of the site, so that closing the scene and Back act at once
    // a link to another site (a paper, a DOI) opens in a new tab: many
    // publishers refuse to be framed, and in the frame it would also add
    // entries to the history of the site
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey ||
          (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      if (/^https?:$/.test(a.protocol) && a.origin !== location.origin) {
        e.preventDefault();
        window.open(a.href, '_blank', 'noopener');
        return;
      }
      if (a.origin !== location.origin ||
          (a.pathname === location.pathname && a.search === location.search)) return;
      e.preventDefault();
      location.replace(a.href);
    });
    return;
  }
  // a scene reloaded while it was open in the dialog of the home is that
  // home's entry of the history: Back leads to the section, whose page is
  // the home, so another path loads its own page
  var own = location.pathname;
  window.addEventListener('popstate', function () { if (location.pathname !== own) location.reload(); });
  function dark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }
  // the way back goes to the section of the site that lists the scene, named
  // by the first segment of its path (/games/csp/sudoku/ -> Games); in this
  // repository, where the scenes are files at the top, by the prefix of the
  // file; a form says its group in <meta name="forms-group" content="nature">
  // the path of the section is in the language of the link, since the home
  // reads a path whose name differs between the languages as the language of
  // the visit
  var BACK = {
        games: ['/games', '/giochi', 'Games', 'Giochi'],
        optimization: ['/optimization', '/ottimizzazione', 'Optimization', 'Ottimizzazione'],
        ml: ['/ml', '/ml', 'Machine Learning', 'Machine learning'],
        sky: ['/sky', '/cielo', 'Sky', 'Cielo'],
        forms: ['/forms', '/forme', 'Forms', 'Forme'],
        talk: ['/optimization', '/ottimizzazione', 'Optimization', 'Ottimizzazione']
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
      back = link(BACK[key]);
  // the talk belongs to two sections, Optimization and Machine Learning: the
  // way back goes to the one the reader came from, Optimization otherwise
  if (seg === 'talk') {
    var from = '';
    try { var r = new URL(document.referrer); if (r.origin === location.origin) from = '/' + r.pathname.split('/')[1]; } catch (e) {}
    for (var k in BACK)
      if (k !== 'talk' && (BACK[k][0] === from || BACK[k][1] === from)) { back = link(BACK[k]); break; }
  }
  function link(b) {
    return '<a class="home" data-l="en" href="' + b[0] + '">&larr; ' + b[2] + '</a>' +
           '<a class="home" data-l="it" lang="it" href="' + b[1] + '">&larr; ' + b[3] + '</a>';
  }
  // the bar goes in as soon as the body opens, before the first paint, so that
  // the page does not move down when the modules of the scene have loaded
  // (DOMContentLoaded waits for them)
  function onBody(fn) {
    if (document.body) return fn();
    var mo = new MutationObserver(function () { if (document.body) { mo.disconnect(); fn(); } });
    mo.observe(document.documentElement, { childList: true });
  }
  onBody(function () {
    var bar = document.createElement('div');
    bar.className = 'scenebar';
    var form = document.querySelector('meta[name="forms-group"]');
    if (form && (!printOnly || printing)) { back = link(BACK.forms); sub = form.content; }
    // (the name of the site first, so that a scene reached by a shared link
    // says whose it is and leads to the home)
    bar.innerHTML = '<span class="way"><a class="site" href="/">Donato, Maria Meoli</a>' +
      '<span aria-hidden="true"> &middot; </span>' + back + '</span>' +
      '<button type="button" data-set="en">EN</button><span aria-hidden="true">&middot;</span>' +
      '<button type="button" data-set="it">IT</button>' +
      '<button type="button" class="theme">' +
      '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>' +
      '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>' +
      '</button>';
    document.body.prepend(bar);
    // for the keyboard: past the bar and the index of the scenes to the scene
    // itself (its <main>, else what follows its heading), seen when focused;
    // the hash is left alone, since it holds the state of the scene
    var skip = document.createElement('a');
    skip.className = 'skip'; skip.href = '#';
    skip.innerHTML = '<span data-l="en">Skip to the scene</span><span data-l="it" lang="it">Vai alla scena</span>';
    skip.addEventListener('click', function (e) {
      var h = document.querySelector('body > header'),
          t = document.querySelector('main') || (h && h.nextElementSibling);
      e.preventDefault();
      if (!t) return;
      if (!t.hasAttribute('tabindex')) { t.setAttribute('tabindex', '-1'); t.classList.add('skip-to'); }
      t.focus({ preventScroll: true });
      t.scrollIntoView({ block: 'start' });
    });
    document.body.prepend(skip);
    function mark() {
      var l = root.getAttribute('data-lang'), th = bar.querySelector('.theme'),
          say = l === 'it' ? 'Tema scuro' : 'Dark theme';
      th.setAttribute('aria-label', say); th.title = say;
      th.setAttribute('aria-pressed', dark());
      bar.querySelectorAll('[data-set]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set') === l); });
    }
    bar.querySelectorAll('[data-set]').forEach(function (b) {
      b.addEventListener('click', function () { var l = b.getAttribute('data-set'); write('lang', l); applyLang(l); mark(); });
    });
    bar.querySelector('.theme').addEventListener('click', function () {
      var t = dark() ? 'light' : 'dark'; write('theme', t); applyTheme(t);
    });
    // the button says whether the dark theme is on, whoever changed it
    window.addEventListener('themechange', mark);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', mark);
    window.addEventListener('langchange', mark); mark();
    // the index of the scenes shows the row of this one, and the
    // others on request
    document.addEventListener('DOMContentLoaded', function () {
      var pages = document.querySelector('nav.pages'), all = pages && pages.querySelector('.all');
      // the way back names the tab as the home does, by the slug of its label
      // in each language, which the index of the scenes carries
      // (tools/pages_nav.py); without the index it leads to the section
      if (pages && sub) bar.querySelectorAll('a.home').forEach(function (a) {
        var t = pages.querySelector('a.tab[data-tab="' + sub + '"][data-l="' + a.getAttribute('data-l') + '"]') ||
                pages.querySelector('a.tab[data-tab="' + sub + '"]:not([data-l])');
        if (t) a.href = a.getAttribute('href') + '#' + t.getAttribute('href').split('#')[1];
      });
      if (all) all.addEventListener('click', function () {
        all.setAttribute('aria-expanded', pages.classList.toggle('open'));
      });
    });
  });
})();
