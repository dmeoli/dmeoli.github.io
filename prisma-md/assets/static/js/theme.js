// Theme, display preferences and aura. Loaded in <head>: the stored choices
// are applied before the first paint. Preferences (neurotest/prefs.py) are
// kept on the account for clinicians (POST /prefs), in this browser per link
// for patients and informants, in a cookie for the anonymous pages; they
// never reach the task scene or the questionnaire items (app.css).
(function () {
  "use strict";
  var de = document.documentElement;

  // ---- light or dark theme ------------------------------------------------
  var TKEY = "nt-theme";
  function tget() { try { return localStorage.getItem(TKEY); } catch (e) { return null; } }
  function tset(v) { try { v ? localStorage.setItem(TKEY, v) : localStorage.removeItem(TKEY); } catch (e) {} }
  var saved = tget();
  if (saved) de.setAttribute("data-theme", saved);

  // ---- preferences --------------------------------------------------------
  var KEYS = ["motion", "glass", "text", "spacing", "font", "density", "sound"];
  var scope = de.getAttribute("data-prefs-scope") || "anon";
  var linkScope = scope.indexOf("link:") === 0;
  var LKEY = linkScope ? "nt-prefs:" + scope.slice(5) : "nt-prefs";
  var prefs = {};
  try { prefs = JSON.parse(de.getAttribute("data-prefs") || "{}") || {}; } catch (e) { prefs = {}; }
  if (linkScope) {
    try { prefs = JSON.parse(localStorage.getItem(LKEY) || "{}") || {}; } catch (e) { prefs = {}; }
  }
  function mq(q) { return window.matchMedia && window.matchMedia(q).matches; }
  var systemQuiet = mq("(prefers-reduced-motion: reduce)");
  var systemSolid = mq("(prefers-reduced-transparency: reduce)");

  // the value in force: the explicit choice, else the system, else the default
  function effective(k) {
    if (prefs[k]) return prefs[k];
    if (k === "motion") return systemQuiet ? "quiet" : "balanced";
    if (k === "glass") return systemSolid || systemQuiet ? "off" : "on";
    return {text: "m", spacing: "normal", font: "public", density: "normal", sound: "off"}[k];
  }
  function paletteHref(p) {
    if (p.hue !== undefined && p.hue !== null) return "/palette.css?h=" + p.hue + "&c=" + (p.chroma === undefined ? 60 : p.chroma);
    if (p.aura && p.aura !== "glicine") return "/palette.css?aura=" + encodeURIComponent(p.aura);
    return "/palette.css";
  }
  function apply(p) {
    KEYS.forEach(function (k) { p[k] ? de.setAttribute("data-" + k, p[k]) : de.removeAttribute("data-" + k); });
    var link = document.getElementById("palette");
    if (link) {
      var href = paletteHref(p);
      if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    }
  }
  if (linkScope) apply(prefs);

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (linkScope) {
        try { localStorage.setItem(LKEY, JSON.stringify(prefs)); } catch (e) {}
        saidSaved();
        return;
      }
      var m = document.querySelector('meta[name="csrf"]');
      fetch("/prefs", {method: "POST", credentials: "same-origin",
                       headers: {"Content-Type": "application/json", "X-CSRF-Token": m ? m.content : ""},
                       body: JSON.stringify(prefs)}).then(function (r) { if (r.ok) saidSaved(); }).catch(function () {});
    }, 250);
  }
  function saidSaved() {
    document.querySelectorAll(".pref-saved").forEach(function (s) {
      s.textContent = s.getAttribute("data-saved-text") || "";
      setTimeout(function () { s.textContent = ""; }, 1800);
    });
  }
  function set(patch, keep) {
    Object.keys(patch).forEach(function (k) {
      if (patch[k] === null || patch[k] === undefined) delete prefs[k]; else prefs[k] = patch[k];
    });
    apply(prefs);
    syncControls();
    if (!keep) save();
  }
  function syncControls() {
    document.querySelectorAll("[data-pref]").forEach(function (c) {
      var v = effective(c.getAttribute("data-pref"));
      if (c.type === "radio") c.checked = c.value === v; else c.value = v;
    });
  }

  // a soft confirmation sound, only when chosen and never in a task
  function chime() {
    if (effective("sound") !== "on" || de.getAttribute("data-scene") === "task") return;
    try {
      var A = window.AudioContext || window.webkitAudioContext, ctx = new A(), t = ctx.currentTime;
      [659.25, 987.77].forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * 0.09);
        g.gain.linearRampToValueAtTime(0.05, t + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.6);
        o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.65);
      });
    } catch (e) {}
  }

  window.NTPrefs = {get: function () { return prefs; }, set: set, effective: effective, apply: apply,
                    paletteHref: paletteHref, chime: chime};

  document.addEventListener("DOMContentLoaded", function () {
    var b = document.getElementById("theme-toggle");
    if (b) b.addEventListener("click", function () {
      var cur = de.getAttribute("data-theme");
      var dark = cur ? cur === "dark" : mq("(prefers-color-scheme: dark)");
      var next = dark ? "light" : "dark";
      de.setAttribute("data-theme", next);
      tset(next);
    });

    // comfort panel: every control applies at once and is saved
    syncControls();
    document.querySelectorAll("[data-pref]").forEach(function (c) {
      c.addEventListener("change", function () {
        var k = c.getAttribute("data-pref"), patch = {};
        patch[k] = c.value;
        set(patch);
        if (k === "sound" && c.value === "on") chime();
      });
    });
    document.querySelectorAll("[data-pref-reset]").forEach(function (r) {
      r.addEventListener("click", function () {
        var keep = {chosen: prefs.chosen};
        Object.keys(prefs).forEach(function (k) { delete prefs[k]; });
        set(keep);
      });
    });

    // first access: three profiles with a live preview
    var dlg = document.getElementById("firstrun");
    if (dlg && !prefs.chosen && typeof dlg.showModal === "function" && de.getAttribute("data-scene") !== "task") {
      var start = systemQuiet || systemSolid ? "quiet" : "balanced";
      if (start === "quiet") { var n = dlg.querySelector(".firstrun-system"); if (n) n.hidden = false; }
      function pick(name) {
        var pr = {quiet: {motion: "quiet", glass: "off"}, balanced: {motion: "balanced", glass: "on"},
                  vivid: {motion: "vivid", glass: "on"}}[name];
        set(pr, true);
        dlg.setAttribute("data-profile", name);
        dlg.querySelectorAll("[data-profile]").forEach(function (r) { r.checked = r.value === name; });
      }
      dlg.querySelectorAll("[data-profile]").forEach(function (r) {
        r.addEventListener("change", function () { pick(r.value); });
      });
      var pv = dlg.querySelector("[data-preview-btn]");
      if (pv) pv.addEventListener("click", function () { dlg.classList.toggle("pv-pressed"); chime(); });
      pick(start);
      dlg.addEventListener("close", function () {
        prefs.chosen = true;   // also when closed with Esc: the profile shown stays
        save();
      });
      dlg.showModal();
      // the focus on the profile chosen, with its ring visible, not on the first radio
      var sel = dlg.querySelector("[data-profile]:checked");
      if (sel) sel.focus();
    }
  });

})();
