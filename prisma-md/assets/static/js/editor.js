// Visual report editor. The page is edited in place; on save it is turned
// back into the plain text format of the report (headings with #, "- "
// list items, **bold**, [[marker]] lines), so no HTML is ever stored.
(function () {
  "use strict";
  var ed = document.getElementById("ed"), form = document.getElementById("repform");
  var body = document.getElementById("ed-body"), src = document.getElementById("ed-source");
  var state = document.getElementById("ed-state"), dirty = false, sourceMode = false;
  if (!ed) return;
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}

  function inline(node) {
    var out = "";
    node.childNodes.forEach(function (c) {
      if (c.nodeType === 3) out += c.nodeValue;
      else if (c.nodeType === 1) {
        var tag = c.tagName;
        if (tag === "BR") out += " ";
        else if (tag === "STRONG" || tag === "B") { var t = inline(c).trim(); if (t) out += "**" + t + "**"; }
        else out += inline(c);
      }
    });
    return out.replace(/\s+/g, " ");
  }
  function serialize() {
    var out = [];
    ed.childNodes.forEach(function (n) {
      if (n.nodeType === 3) { var t = n.nodeValue.trim(); if (t) out.push(t); return; }
      if (n.nodeType !== 1) return;
      if (n.dataset && n.dataset.marker) { out.push("[[" + n.dataset.marker + "]]"); return; }
      var tag = n.tagName, txt;
      if (tag === "H1" || tag === "H2" || tag === "H3") {
        txt = inline(n).trim(); if (txt) out.push({H1: "# ", H2: "## ", H3: "### "}[tag] + txt); return;
      }
      if (tag === "UL" || tag === "OL") {
        var items = [];
        n.querySelectorAll("li").forEach(function (li) { var x = inline(li).trim(); if (x) items.push("- " + x); });
        if (items.length) out.push(items.join("\n"));
        return;
      }
      txt = inline(n).trim();
      if (txt) out.push(txt);
    });
    return out.join("\n\n") + "\n";
  }
  function topBlock(node) {
    while (node && node.parentNode !== ed) node = node.parentNode;
    return node;
  }
  function mark(d) { dirty = d; if (state) state.textContent = d ? state.dataset.unsaved || "" : ""; }
  state && (state.dataset.unsaved = document.documentElement.lang === "it" ? "Modifiche non salvate" : "Unsaved changes");

  ed.addEventListener("input", function () { mark(true); });
  ed.addEventListener("paste", function (e) {
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, text);
  });
  ed.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".blk-tools button");
    if (!b) return;
    var blk = b.closest(".rep-block");
    if (b.dataset.act === "del") blk.remove();
    else if (b.dataset.act === "up" && blk.previousElementSibling) ed.insertBefore(blk, blk.previousElementSibling);
    else if (b.dataset.act === "down" && blk.nextElementSibling) ed.insertBefore(blk.nextElementSibling, blk);
    mark(true);
  });
  document.querySelectorAll(".ed-toolbar [data-cmd]").forEach(function (b) {
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
    b.addEventListener("click", function () {
      var c = b.dataset.cmd;
      if (c === "bold") document.execCommand("bold");
      else if (c === "ul") document.execCommand("insertUnorderedList");
      else document.execCommand("formatBlock", false, c);
      ed.focus(); mark(true);
    });
  });
  var ins = document.getElementById("ed-insert");
  ins && ins.addEventListener("change", function () {
    if (!ins.value) return;
    var opt = ins.options[ins.selectedIndex];
    var blk = document.createElement("div");
    blk.className = "rep-block"; blk.contentEditable = "false"; blk.dataset.marker = ins.value;
    blk.innerHTML = '<div class="blk-bar"><span></span><span class="blk-tools"><button type="button" data-act="up">&#8593;</button>' +
      '<button type="button" data-act="down">&#8595;</button><button type="button" data-act="del">&#215;</button></span></div>' +
      '<p class="meta"></p>';
    blk.querySelector(".blk-bar span").textContent = opt.text;
    blk.querySelector("p").textContent = document.documentElement.lang === "it" ? "Il contenuto compare dopo il salvataggio." : "The content appears after saving.";
    var sel = window.getSelection(), at = sel.rangeCount ? topBlock(sel.getRangeAt(0).startContainer) : null;
    if (at && at.parentNode === ed) ed.insertBefore(blk, at.nextSibling); else ed.appendChild(blk);
    ins.value = ""; mark(true);
  });
  var toggle = document.getElementById("ed-source-toggle");
  toggle && toggle.addEventListener("click", function () {
    if (!sourceMode) { body.value = serialize(); src.hidden = false; ed.hidden = true; }
    else { form.requestSubmit ? form.requestSubmit() : form.submit(); return; }
    sourceMode = !sourceMode;
  });
  form.addEventListener("submit", function () { if (!sourceMode) body.value = serialize(); dirty = false; });
  // autosave every minute while there are unsaved changes; each one is a
  // version of the draft that can be restored (report_edit.html)
  var autosaveUrl = form.dataset.autosave, csrfMeta = document.querySelector('meta[name="csrf"]'), saving = false;
  function autosave() {
    if (!dirty || saving || !autosaveUrl || !window.fetch) return;
    saving = true;
    var text = sourceMode ? body.value : serialize();
    fetch(autosaveUrl, {method: "POST", credentials: "same-origin",
                        headers: {"Content-Type": "application/json", "X-CSRF-Token": csrfMeta ? csrfMeta.content : ""},
                        body: JSON.stringify({body: text})})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && j.ok) {
          dirty = false;
          if (state) state.textContent = (document.documentElement.lang === "it" ? "Salvato automaticamente alle " : "Autosaved at ") + j.at.slice(-5);
        }
      })
      .catch(function () {})
      .then(function () { saving = false; });
  }
  setInterval(autosave, 60000);
  if (sourceMode === false && body) body.addEventListener("input", function () { mark(true); });
  window.PrismaEditor = {serialize: serialize};
  window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.submit(); }
  });
})();
