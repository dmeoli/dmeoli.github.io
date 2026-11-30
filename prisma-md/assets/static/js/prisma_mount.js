// The prism of the profile in the criteria panel: the comorbidity module's
// output is in data-profile; the page's tokens are passed to the viewer.
import { mount } from "./prisma.js";

const VARS = { "--ink": "--ink", "--ink-soft": "--muted", "--rule": "--line", "--accent": "--primary",
  "--ground": "--surface", "--mono": "--font-ui" };
const LABELS = { it: { c: "Condizioni", p: "Coppie", f: "Avvisi" }, en: { c: "Conditions", p: "Pairs", f: "Notices" } };

for (const box of document.querySelectorAll(".pz-box")) {
  const lang = box.dataset.lang === "en" ? "en" : "it", L = LABELS[lang];
  const out = mount(box, JSON.parse(box.dataset.profile), lang, { vars: VARS });
  const reading = box.parentElement.querySelector(".pz-reading");
  if (!reading) continue;
  const list = (title, items) => items.length ? `<p class="pz-label">${title}</p><ul>${items.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
  reading.innerHTML = list(L.c, out.conditions.map(c => `${c.name}: ${c.kindName} (${c.certainty.toFixed(2)})`)) +
    list(L.p, out.pairs.filter(p => ["comorbidity", "mimicry", "possible_mimicry"].includes(p.verdict.kind)).map(p => `${p.a} + ${p.b}: ${p.kind}`)) +
    list(L.f, out.flags);
}
