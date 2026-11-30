// Small interface helpers: the closed select shows its full value as a
// tooltip, and an open menu closes on outside click or Escape.
(function () {
  function syncTitle(s) { var o = s.options[s.selectedIndex]; s.title = o ? o.text : ""; }
  document.querySelectorAll("select").forEach(function (s) { syncTitle(s); s.addEventListener("change", function () { syncTitle(s); }); });
  document.addEventListener("click", function (e) {
    document.querySelectorAll("details.menu[open], details.info[open]").forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute("open"); });
  });
  document.querySelectorAll(".morebtn").forEach(function (b) {
    b.addEventListener("click", function () {
      var tr = b.closest("tr"), open = tr.classList.toggle("open");
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.textContent = open ? (b.dataset.less || b.textContent) : (b.dataset.more || b.textContent);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") document.querySelectorAll("details.menu[open], details.info[open]").forEach(function (d) { d.removeAttribute("open"); });
  });
})();
// "Why ...?" disclosures: every .why-btn opens and closes the panel it
// controls, and all the buttons of one panel (the logo and its link) show
// the same state; Escape closes it, a closing menu closes the one inside.
(function () {
  function buttons(id) { return document.querySelectorAll('.why-btn[aria-controls="' + id + '"], .logo-btn[aria-controls="' + id + '"]'); }
  function show(id, on) {
    var box = document.getElementById(id);
    if (!box) return;
    box.hidden = !on;
    buttons(id).forEach(function (b) { b.setAttribute("aria-expanded", on ? "true" : "false"); });
  }
  document.querySelectorAll(".why-btn[aria-controls], .logo-btn[aria-controls]").forEach(function (b) {
    var id = b.getAttribute("aria-controls"), box = document.getElementById(id);
    if (!box) return;
    b.addEventListener("click", function () { show(id, box.hidden); });
    var menu = b.closest("details");
    if (menu) menu.addEventListener("toggle", function () { if (!menu.open) show(id, false); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu) { show(id, false); var t = document.querySelector('.why-btn[aria-controls="' + id + '"]'); if (t) t.focus(); }
    });
  });
})();
// Declarative helpers that replace inline handlers (the pages' CSP forbids
// inline script): confirmation before submit, copy to clipboard, print,
// forms that must not submit.
(function () {
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.hasAttribute("data-noop")) { e.preventDefault(); return; }
    var msg = f.getAttribute("data-confirm");
    if (msg && !window.confirm(msg)) e.preventDefault();
  }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copy],[data-print]");
    if (!b) return;
    if (b.hasAttribute("data-print")) { window.print(); return; }
    var el = document.getElementById(b.getAttribute("data-copy"));
    if (el && navigator.clipboard) navigator.clipboard.writeText(el.value || el.textContent).then(function () {
      var done = b.getAttribute("data-copied");
      if (!done) return;
      var label = b.textContent; b.textContent = done;
      setTimeout(function () { b.textContent = label; }, 2500);
    });
  });
  // a link just created arrives in the fragment of the address (#t=...),
  // which never reaches the server: the page shows it once and removes it
  // from the address bar (link_created.html)
  var box = document.querySelector("[data-link-base]");
  if (box) {
    var m = /[#&]t=([A-Za-z0-9_-]+)/.exec(location.hash || "");
    if (m) {
      var url = box.getAttribute("data-link-base") + m[1];
      document.querySelectorAll("[data-link-url]").forEach(function (i) { i.value = url; });
      box.hidden = false;
      var gone = document.getElementById("link-gone"); if (gone) gone.hidden = true;
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
  }
})();
