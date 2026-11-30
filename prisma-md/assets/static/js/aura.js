// Aura picker: "Qual è la tua aura oggi?". A ring of 24 hues (pointer,
// touch and keyboard), an intensity slider down to Quiete, the presets as
// chips and a way back to wisteria. While a control moves only the sample in
// the centre of the ring changes; the page takes the new palette (served by
// /palette.css, computed by neurotest/palette.py) when the control is let go.
// The sample uses the HSL formula of palette.hsl_of.
(function () {
  "use strict";
  var wheel = document.querySelector(".aura-wheel");
  if (!wheel || !window.NTPrefs) return;
  var P = window.NTPrefs;
  var ring = wheel.querySelector(".aura-ring");
  var thumb = wheel.querySelector(".aura-thumb");
  var sample = wheel.querySelector(".aura-sample");
  var nameEl = wheel.querySelector(".aura-hue-name");
  var range = document.getElementById("aura-chroma");
  var names = JSON.parse(wheel.getAttribute("data-names") || "[]");
  var STEP = 15, CDEF = 60;

  function hsl(h, c) {                       // palette.hsl_of
    var s = 0.06 + 0.52 * c / 100;
    var bright = Math.max(0, 1 - Math.abs(h - 75) / 60);
    var l = 0.58 - 0.12 * bright;
    return "hsl(" + h + " " + (s * 100).toFixed(1) + "% " + (l * 100).toFixed(1) + "%)";
  }
  function presetOf(id) { return wheel.parentNode.querySelector('[data-aura="' + id + '"]'); }

  // the current position: a ring choice, else the preset's nearest hue
  var cur = (function () {
    var p = P.get();
    if (p.hue !== undefined && p.hue !== null) return {h: +p.hue, c: p.chroma === undefined ? CDEF : +p.chroma, preset: null};
    var b = presetOf(p.aura || "glicine");
    return {h: b ? +b.getAttribute("data-h") : 270, c: b ? +b.getAttribute("data-c") : 70, preset: p.aura || "glicine"};
  })();

  function paintRing(c) {
    var k = Math.max(c, 25), stops = [hsl(0, k) + " 0deg 7.5deg"];
    for (var i = 1; i < 24; i++) stops.push(hsl(i * STEP, k) + " " + (i * STEP - 7.5) + "deg " + (i * STEP + 7.5) + "deg");
    stops.push(hsl(0, k) + " 352.5deg 360deg");
    ring.style.background = "conic-gradient(" + stops.join(", ") + ")";
  }
  function show() {
    var label = cur.preset ? (presetOf(cur.preset) || {}).textContent : null;
    var nm = names[cur.h / STEP] || "";
    thumb.style.transform = "rotate(" + cur.h + "deg)";
    thumb.style.setProperty("--thumb", hsl(cur.h, cur.c));
    sample.style.background = "radial-gradient(circle at 35% 30%, " + hsl(cur.h, Math.min(100, cur.c + 10)) + ", " + hsl(cur.h, cur.c) + ")";
    nameEl.textContent = (label || nm).trim();
    thumb.setAttribute("aria-valuenow", String(cur.h));
    thumb.setAttribute("aria-valuetext", nm + (cur.c === 0 ? ", " + (range.getAttribute("data-quiet") || "") : ""));
    range.value = String(cur.c);
    range.setAttribute("aria-valuetext", cur.c === 0 ? (range.getAttribute("data-quiet") || "0") : cur.c + "%");
    paintRing(cur.c);
    wheel.parentNode.querySelectorAll("[data-aura]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-aura") === cur.preset ? "true" : "false");
    });
  }
  var commitTimer = null;
  function commit(delay) {
    clearTimeout(commitTimer);
    commitTimer = setTimeout(function () {
      if (cur.preset) P.set({aura: cur.preset, hue: null, chroma: null});
      else P.set({aura: null, hue: cur.h, chroma: cur.c});
    }, delay || 0);
  }

  // pointer and touch on the ring
  function angleOf(e) {
    var r = wheel.getBoundingClientRect();
    var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    var a = Math.atan2(x, -y) * 180 / Math.PI;
    return (Math.round(((a + 360) % 360) / STEP) * STEP) % 360;
  }
  var dragging = false;
  wheel.addEventListener("pointerdown", function (e) {
    if (e.target.closest(".aura-center")) return;
    dragging = true;
    wheel.setPointerCapture(e.pointerId);
    cur = {h: angleOf(e), c: cur.c, preset: null};
    show();
    thumb.focus({preventScroll: true});
    e.preventDefault();
  });
  wheel.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var h = angleOf(e);
    if (h !== cur.h) { cur.h = h; show(); }
  });
  function end() { if (dragging) { dragging = false; commit(); } }
  wheel.addEventListener("pointerup", end);
  wheel.addEventListener("pointercancel", end);

  // keyboard: arrows left/right the hue, up/down the intensity
  thumb.addEventListener("keydown", function (e) {
    var h = cur.h, c = cur.c;
    if (e.key === "ArrowRight") h = (h + STEP) % 360;
    else if (e.key === "ArrowLeft") h = (h + 360 - STEP) % 360;
    else if (e.key === "ArrowUp") c = Math.min(100, c + 10);
    else if (e.key === "ArrowDown") c = Math.max(0, c - 10);
    else if (e.key === "Home") h = 0;
    else if (e.key === "End") h = 360 - STEP;
    else return;
    e.preventDefault();
    cur = {h: h, c: c, preset: null};
    show();
    commit(450);
  });

  range.addEventListener("input", function () { cur = {h: cur.h, c: +range.value, preset: null}; show(); });
  range.addEventListener("change", function () { commit(); });

  // presets: exact primaries; Quiete also brings the quiet movement level
  wheel.parentNode.querySelectorAll("[data-aura]").forEach(function (b) {
    b.addEventListener("click", function () {
      var id = b.getAttribute("data-aura");
      cur = {h: +b.getAttribute("data-h"), c: +b.getAttribute("data-c"), preset: id};
      show();
      commit();
      if (id === "quiete") P.set({motion: "quiet"});
    });
  });
  var back = wheel.parentNode.querySelector("[data-aura-reset]");
  if (back) back.addEventListener("click", function () {
    var b = presetOf("glicine");
    cur = {h: b ? +b.getAttribute("data-h") : 270, c: b ? +b.getAttribute("data-c") : 70, preset: "glicine"};
    show();
    P.set({aura: null, hue: null, chroma: null});
  });

  show();
})();

// "Perché un'aura?": the disclosure under the hint, closed again with the menu
