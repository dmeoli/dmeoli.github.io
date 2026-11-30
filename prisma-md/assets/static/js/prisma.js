// The prism of a profile (Prisma MD showcase): the outer prism has a face per
// dimension, filled from the base to its level in bands, one per condition by
// its share (pesad/comorbidity.pl); inside, the dual of the same prism has a
// vertex on the axis of each face at the distance 1 - level from the centre, so
// that it touches the face when the dimension is within the norm, and the dual
// is the regular inscribed one when every dimension is. Seen from above (the
// camera tilted to the top), the section of the dual is drawn as a spider chart.
// Colours: the lamalunga harmony of the primary violet (complement, analogous,
// triad, tetrad), stepped by golden tints and shades until every pair is told
// apart under protanopia, deuteranopia and tritanopia (OKLab Delta E >= 8).
// One file for the platform (static/js, under its content security policy:
// no inline style or script, three.js served locally) and for the public
// showcase, which copies it with three.js next to it; the CSS is prisma.css.
import * as THREE from "../vendor/three-0.160.0/three.module.min.js";

// A minimal orbit of the camera around the target: drag to turn, wheel to
// zoom, with damping; the polar angle runs from the top (0) to the bottom (pi).
class Orbit {
  constructor(camera, el, target) {
    this.camera = camera; this.target = target; this.min = 5; this.max = 14;
    const o = camera.position.clone().sub(target);
    this.r = o.length(); this.phi = Math.acos(o.y / this.r); this.theta = Math.atan2(o.x, o.z);
    this.dphi = 0; this.dtheta = 0; let last = null;
    el.addEventListener("pointerdown", e => { last = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", e => {
      if (!last) return;
      const k = 2 * Math.PI / Math.max(200, el.clientHeight);
      this.dtheta -= (e.clientX - last[0]) * k; this.dphi -= (e.clientY - last[1]) * k; last = [e.clientX, e.clientY];
    });
    const up = () => { last = null; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", e => { e.preventDefault(); this.r = Math.min(this.max, Math.max(this.min, this.r * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
  }
  sync() {   // after the camera was moved from outside
    const o = this.camera.position.clone().sub(this.target);
    this.r = o.length(); this.phi = Math.acos(Math.min(1, Math.max(-1, o.y / this.r))); this.theta = Math.atan2(o.x, o.z);
  }
  update() {
    this.theta += this.dtheta * 0.25; this.phi += this.dphi * 0.25; this.dtheta *= 0.75; this.dphi *= 0.75;
    this.phi = Math.min(Math.PI - 0.001, Math.max(0.001, this.phi));
    const s = Math.sin(this.phi);
    this.camera.position.set(this.r * s * Math.sin(this.theta), this.r * Math.cos(this.phi), this.r * s * Math.cos(this.theta)).add(this.target);
    this.camera.lookAt(this.target);
  }
  getPolarAngle() { return this.phi; }
  getAzimuthalAngle() { return this.theta; }
}

const T = {
  it: {
    faces: { attention: "Attenzione", hyperactivity_impulsivity: "Iperattività", social_communication: "Comunicazione sociale",
      restricted_repetitive: "Ripetitività", obsessiveness: "Ossessività", emotion_regulation: "Regolazione emotiva",
      anxiety: "Ansia", mood: "Umore", sleep: "Sonno", negative_affect: "Affettività negativa", detachment: "Distacco",
      antagonism: "Antagonismo", disinhibition: "Disinibizione", psychoticism: "Psicoticismo" },
    cond: { adhd: "ADHD", autism: "Autismo", tic: "Tic", ocd: "DOC", ocpd: "Personalità ossessiva", gad: "Ansia generalizzata",
      social_anxiety: "Ansia sociale", depression: "Depressione", bipolar: "Bipolare", ptsd: "PTSD", learning: "Apprendimento",
      intellectual: "Disabilità intellettiva", borderline: "Borderline", substance: "Sostanze", sleep: "Sonno",
      psychosis: "Psicosi", alexithymia: "Alessitimia" },
    kind: { confirmed: "confermato", probable: "probabile", hypothesis: "ipotesi da confermare (MCMI)", excluded: "escluso", low: "basso" },
    verdict: { comorbidity: "comorbidità", mimicry: "mimetismo", possible_mimicry: "possibile mimetismo", cooccurrence: "co-occorrenza", undetermined: "da determinare" },
    flags: { treat_anxiety_first: "ADHD con ansia generalizzata: trattare prima l'ansia, o le due insieme (Oliva, …, Bramante et al. 2018).",
      reassess_in_euthymia: "Sintomi ADHD registrati durante un episodio dell'umore: rivalutarli in eutimia.",
      rule_out_sleep_apnoea: "Sonnolenza o apnee: escludere le apnee notturne prima di attribuire la disattenzione.",
      autism_screen_not_specific: "Screening per l'autismo sopra soglia senza l'ancora: valutare esordio e comportamenti ripetitivi.",
      suicide_risk_adhd_personality: "ADHD con disturbo di personalità: valutare il rischio suicidario (Perotti et al. 2025).",
      suicide_risk_ocd_anxiety: "DOC con ansia elevata: valutare il rischio suicidario (Bramante et al. 2023).",
      bipolar_in_episodic_ocd: "DOC episodico: cercare lo spettro bipolare (Bramante et al. 2023).",
      tic_related_ocd: "Tic con sintomi ossessivi: DOC correlato ai tic.", validity: "Validità delle risposte in dubbio: autovalutazioni pesate a metà.",
      reassess_after_abstinence: "Sintomi solo con le sostanze: rivalutare dopo circa un mese di astinenza.",
      psychosis_before_autism: "Sintomi psicotici: le misure dell'autismo non separano autismo e psicosi." },
    level: "livello", unmeasured: "non misurato", unexplained: "non spiegato", explained: "spiegato",
    mean: "livello medio", even: "uniformità fra i lati", sides: "dimensioni misurate", of: "di",
    spectrum: "spettro", personality: "personalità", spin: "ruota", compare: "confronta con un profilo nella norma",
    compareNote: "profilo di riferimento nella norma, non un paziente", face: "dimensione", measured: "misurato con",
    top: "vista dall'alto", bottom: "vista dal basso", spider: "Sezione del duale: distanza dal centro = 1 − livello; il vertice tocca il lato quando la dimensione è nella norma.",
    why: "Come si legge",
    whyText: ["Ogni faccia del prisma è una dimensione del profilo, riempita dal basso fino al suo livello (0 nella norma, 1 al massimo osservato nelle scale); le bande colorate danno la parte del livello attribuita a ciascuna condizione, la banda chiara quella che resta non spiegata.",
      "Dentro c'è il duale dello stesso prisma: un vertice per faccia, alla distanza 1 − livello dal centro. Il vertice tocca la sua faccia quando la dimensione è nella norma, e il duale è quello regolare inscritto quando lo sono tutte; più il duale è irregolare, più il profilo è sbilanciato. Inclinando il prisma verso l'alto, la sua sezione diventa un grafico a ragno.",
      "È anche il senso del logo di Prisma MD: un prisma brilla solo se ogni sua faccia è limpida."],
  },
  en: {
    faces: { attention: "Attention", hyperactivity_impulsivity: "Hyperactivity", social_communication: "Social communication",
      restricted_repetitive: "Repetitiveness", obsessiveness: "Obsessiveness", emotion_regulation: "Emotion regulation",
      anxiety: "Anxiety", mood: "Mood", sleep: "Sleep", negative_affect: "Negative affect", detachment: "Detachment",
      antagonism: "Antagonism", disinhibition: "Disinhibition", psychoticism: "Psychoticism" },
    cond: { adhd: "ADHD", autism: "Autism", tic: "Tics", ocd: "OCD", ocpd: "Obsessive-compulsive personality", gad: "Generalized anxiety",
      social_anxiety: "Social anxiety", depression: "Depression", bipolar: "Bipolar", ptsd: "PTSD", learning: "Learning",
      intellectual: "Intellectual disability", borderline: "Borderline", substance: "Substances", sleep: "Sleep",
      psychosis: "Psychosis", alexithymia: "Alexithymia" },
    kind: { confirmed: "confirmed", probable: "probable", hypothesis: "hypothesis to confirm (MCMI)", excluded: "excluded", low: "low" },
    verdict: { comorbidity: "comorbidity", mimicry: "mimicry", possible_mimicry: "possible mimicry", cooccurrence: "co-occurrence", undetermined: "undetermined" },
    flags: { treat_anxiety_first: "ADHD with generalized anxiety: treat the anxiety first, or both together (Oliva, …, Bramante et al. 2018).",
      reassess_in_euthymia: "ADHD symptoms recorded during a mood episode: reassess them in euthymia.",
      rule_out_sleep_apnoea: "Sleepiness or apnoeas: rule out sleep apnoea before attributing the inattention.",
      autism_screen_not_specific: "Autism screens above cutoff without the anchor: assess the onset and the repetitive behaviour.",
      suicide_risk_adhd_personality: "ADHD with a personality disorder: assess suicide risk (Perotti et al. 2025).",
      suicide_risk_ocd_anxiety: "OCD with high anxiety: assess suicide risk (Bramante et al. 2023).",
      bipolar_in_episodic_ocd: "Episodic OCD: screen the bipolar spectrum (Bramante et al. 2023).",
      tic_related_ocd: "Tics with obsessive symptoms: tic-related OCD.", validity: "Validity of the responses in doubt: self-report weighed at half.",
      reassess_after_abstinence: "Symptoms only with substances: reassess after about one month of abstinence.",
      psychosis_before_autism: "Psychotic symptoms: the autism measures do not separate autism from psychosis." },
    level: "level", unmeasured: "not measured", unexplained: "unexplained", explained: "explained",
    mean: "mean level", even: "evenness across sides", sides: "dimensions measured", of: "of",
    spectrum: "spectrum", personality: "personality", spin: "rotate", compare: "compare with a profile within the norm",
    compareNote: "reference profile within the norm, not a patient", face: "dimension", measured: "measured with",
    top: "top view", bottom: "bottom view", spider: "Section of the dual: distance from the centre = 1 − level; a vertex touches its side when the dimension is within the norm.",
    why: "How to read it",
    whyText: ["Each face of the prism is a dimension of the profile, filled from the base up to its level (0 within the norm, 1 at the highest observed on the scales); the coloured bands give the part of the level attributed to each condition, the light band the part left unexplained.",
      "Inside sits the dual of the same prism: one vertex per face, at the distance 1 − level from the centre. A vertex touches its face when the dimension is within the norm, and the dual is the regular inscribed one when all of them are; the more irregular the dual, the more unbalanced the profile. Tilting the prism to the top turns its section into a spider chart.",
      "This is also the meaning of the Prisma MD logo: a prism shines only when every face is clear."],
  },
};
const SP = ["attention", "hyperactivity_impulsivity", "social_communication", "restricted_repetitive", "obsessiveness",
  "emotion_regulation", "anxiety", "mood", "sleep"];
const PE = ["negative_affect", "detachment", "antagonism", "disinhibition", "psychoticism"];
const FAMILY = { adhd: "adhd", autism: "autism", tic: "ocd", ocd: "ocd", ocpd: "ocd", gad: "anx", social_anxiety: "anx",
  depression: "mood", bipolar: "mood", borderline: "pers", ptsd: "pers" };
// primary 7A52C0, its complement C09D52, analogous 5270C0 (tint), tetrad 61C052
// (shade), analogous B152C0 (shade), triad C06652; dark: the same hues lighter
const PAL = {
  light: { adhd: "#7A52C0", autism: "#C09D52", ocd: "#778FCD", anx: "#2F5D28", mood: "#6D3377", pers: "#C06652", other: "#8A8F99", un: "#D9CCE8" },
  dark: { adhd: "#AD94D8", autism: "#E0CFAB", ocd: "#ABBAE0", anx: "#4C9740", mood: "#B152C0", pers: "#D8A094", other: "#8E93A0", un: "#4A4060" } };
const isDark = () => { const t = document.documentElement.getAttribute("data-theme");
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
const pal = k => PAL[isDark() ? "dark" : "light"][k];
const ORDER = ["adhd", "autism", "tic", "ocd", "ocpd", "gad", "social_anxiety", "depression", "bipolar", "borderline", "ptsd",
  "learning", "intellectual", "substance", "sleep", "psychosis", "alexithymia"];
// the names of the page's colour and font tokens (the site's by default)
let VARS = {};
const css = n => getComputedStyle(document.documentElement).getPropertyValue(VARS[n] || n).trim();
const col = c => pal(FAMILY[c] || "other");
const dec = (x, lang) => lang === "it" ? x.toFixed(2).replace(".", ",") : x.toFixed(2);
const pct = x => Math.round(x * 100) + "%";
// the instrument of a finding, by the prefix of its identifier
const INSTR = [["diva5", "DIVA-5"], ["asrs", "ASRS"], ["aq_", "AQ"], ["raads_r", "RAADS-R"], ["adir", "ADI-R"], ["ocir", "OCI-R"],
  ["gad7", "GAD-7"], ["phq9", "PHQ-9"], ["pcl5", "PCL-5"], ["isi", "ISI"], ["ess", "ESS"], ["msi_bpd", "MSI-BPD"], ["ders16", "DERS-16"],
  ["mcmi", "MCMI"], ["pid5", "PID-5-BF"], ["tas20", "TAS-20"]];
const instr = (m, lang) => (INSTR.find(([p]) => m.startsWith(p)) || [0, lang === "it" ? "osservazione clinica" : "clinical observation"])[1];

export function mount(box, data, lang, opts = {}) {
  const t = T[lang];
  VARS = opts.vars || {};
  for (const [k, v] of Object.entries(VARS)) box.style.setProperty("--pz" + k.slice(1), `var(${v})`);
  const CASE = Object.fromEntries((data.faces || []).map(f => [f.id, f]));
  const EVEN = Object.fromEntries([...SP, ...PE].map((id, i) => [id, { id, level: 0.03 + 0.01 * (i % 3), measures: [], shares: [], unexplained: 1 }]));
  let F = CASE, side = "spectrum", sel = SP.find(id => CASE[id]) || SP[0];
  const AX = () => side === "spectrum" ? SP : PE;
  const clear = f => f ? 1 - f.level : null;
  const top = f => f && f.shares.length ? [...f.shares].sort((a, b) => b.share - a.share)[0].condition : null;

  box.innerHTML = `
    <div class="pz-stage"><canvas aria-label="${t.face}"></canvas><div class="pz-tags"></div>
      <svg class="pz-spider" viewBox="-1.95 -1.95 3.9 3.9" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none"></svg></div>
    <div class="pz-cap">
      <span class="pz-seg" role="group"><button data-side="spectrum" aria-pressed="true">${t.spectrum}</button><button data-side="personality" aria-pressed="false">${t.personality}</button></span>
      <label><input type="checkbox" class="pz-spin" checked> ${t.spin}</label>
      <label><input type="checkbox" class="pz-top"> ${t.top}</label>
      <label><input type="checkbox" class="pz-even"> ${t.compare}</label>
    </div>
    <div class="pz-stats"></div>
    <div class="pz-face" aria-live="polite"></div>
    <details class="pz-why"><summary>${t.why}</summary>${t.whyText.map(x => `<p class="pz-note">${x}</p>`).join("")}</details>`;
  const canvas = box.querySelector("canvas"), tagBox = box.querySelector(".pz-tags");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f98, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(2.5, 6, 3.5); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100); camera.position.set(0, 4.6, 6.6);
  const controls = new Orbit(camera, canvas, new THREE.Vector3(0, 0.1, 0));
  const spin = box.querySelector(".pz-spin");
  let auto = !matchMedia("(prefers-reduced-motion: reduce)").matches; spin.checked = auto;
  spin.addEventListener("change", () => auto = spin.checked);
  canvas.addEventListener("pointerdown", () => { auto = false; spin.checked = false; camGoal = null; }, { capture: true });
  let camGoal = null;
  const SIDE = new THREE.Vector3(0, 4.6, 6.6), TOP = new THREE.Vector3(0, 8.1, 0.01);
  box.querySelector(".pz-top").addEventListener("change", e => { camGoal = (e.target.checked ? TOP : SIDE).clone(); auto = false; spin.checked = false; });

  const R = 1.3, H = 2.1, DEPTH = 0.035, Y = new THREE.Vector3(0, 1, 0);
  const ang = (n, i) => 2 * Math.PI * i / n, halfW = n => R * Math.sin(Math.PI / n), apo = n => R * Math.cos(Math.PI / n);
  let root = new THREE.Group(), pick = [], tags = [], turnTo = null;
  scene.add(root);
  const dispose = g => g.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); });

  function balance() {
    const ls = AX().map(id => clear(F[id])).filter(x => x !== null);
    if (!ls.length) return { mean: 0, even: 0, n: 0 };
    return { mean: ls.reduce((a, b) => a + b, 0) / ls.length, even: 1 - (Math.max(...ls) - Math.min(...ls)), n: ls.length };
  }
  function addTag(id, html, local) {
    const el = document.createElement("button");
    el.className = "pz-tag" + (id === sel ? " sel" : ""); el.innerHTML = html;
    el.addEventListener("click", () => select(id)); tagBox.append(el); tags.push({ el, local, id });
  }
  function build() {
    const keep = root.rotation.y, ids = AX(), n = ids.length;
    scene.remove(root); dispose(root); root = new THREE.Group(); pick = []; tagBox.replaceChildren(); tags = [];
    const ink = new THREE.Color(css("--ink")), rule = new THREE.Color(css("--rule")), acc = new THREE.Color(css("--accent"));
    const body = new THREE.CylinderGeometry(R, R, H, n, 1, false, Math.PI / n);
    root.add(new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color: new THREE.Color(pal("un")),
      roughness: 0.2, transparent: true, opacity: 0.16, depthWrite: false })));
    root.add(new THREE.LineSegments(new THREE.EdgesGeometry(body), new THREE.LineBasicMaterial({ color: acc, transparent: true, opacity: 0.9 })));
    ids.forEach((id, i) => {
      const f = F[id], a = ang(n, i), w = 2 * halfW(n) * 0.88, g = new THREE.Group();
      g.rotation.y = a; g.userData = { id, a, kind: "face" };
      if (f) {
        const layers = [...f.shares].sort((x, y) => ORDER.indexOf(x.condition) - ORDER.indexOf(y.condition)).map(s => [s.share, col(s.condition)]);
        layers.push([f.unexplained, pal("un")]);
        let y = -H / 2;
        for (const [share, color] of layers) {
          const h = share * f.level * H;
          if (h > 0.008) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.012, DEPTH), new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.45 }));
            m.position.set(0, y + h / 2, apo(n) + DEPTH / 2 + 0.004); m.userData.id = id; pick.push(m); g.add(m);
          }
          y += h;
        }
        const lv = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, DEPTH + 0.006), new THREE.MeshBasicMaterial({ color: acc }));
        lv.position.set(0, -H / 2 + f.level * H, apo(n) + DEPTH / 2 + 0.005); g.add(lv);
      } else {
        const d = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2, -H / 2 + 0.05, apo(n) + 0.01), new THREE.Vector3(w / 2, H / 2 - 0.05, apo(n) + 0.01)]),
          new THREE.LineDashedMaterial({ color: new THREE.Color(css("--ink-soft")), dashSize: 0.07, gapSize: 0.06 }));
        d.computeLineDistances(); g.add(d);
      }
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2 * halfW(n), H), new THREE.MeshBasicMaterial({ visible: false }));
      plate.position.z = apo(n) + 0.003; plate.userData.id = id; pick.push(plate); g.add(plate);
      root.add(g);
      addTag(id, `<b>${t.faces[id]}</b>${f ? `${t.level} ${dec(f.level, lang)}` : t.unmeasured}`,
        new THREE.Vector3(Math.sin(a) * (apo(n) + 0.05), H / 2 + 0.26, Math.cos(a) * (apo(n) + 0.05)));
    });
    const sec = ids.map((id, i) => { const r = Math.max(0.02, F[id] ? F[id].level : 0) * apo(n), a = ang(n, i); return new THREE.Vector3(r * Math.sin(a), H / 2 + 0.004, r * Math.cos(a)); });
    const topm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(sec.map(p => new THREE.Vector2(p.x, -p.z)))),
      new THREE.MeshBasicMaterial({ color: acc, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    topm.rotation.x = -Math.PI / 2; topm.position.y = H / 2 + 0.004; root.add(topm);
    root.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(sec), new THREE.LineBasicMaterial({ color: acc })));
    for (const q of [0.5, 1]) {
      const ring = ids.map((_, i) => { const a = ang(n, i); return new THREE.Vector3(q * apo(n) * Math.sin(a), H / 2 + 0.002, q * apo(n) * Math.cos(a)); });
      root.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring), new THREE.LineBasicMaterial({ color: rule })));
    }
    const pos = [], cols = [];
    const eq = ids.map((id, i) => { const l = clear(F[id]), r = apo(n) * (l === null ? 0.5 : Math.max(0.06, l)), a = ang(n, i); return new THREE.Vector3(r * Math.sin(a), 0, r * Math.cos(a)); });
    const vc = ids.map(id => { const f = F[id]; if (!f) return new THREE.Color(css("--ink-soft")); return new THREE.Color(top(f) ? col(top(f)) : pal("un")); });
    const apexC = acc.clone();
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      for (const [apex, flip] of [[new THREE.Vector3(0, H / 2 - 0.01, 0), false], [new THREE.Vector3(0, -H / 2 + 0.01, 0), true]]) {
        const tri = flip ? [apex, eq[k], eq[i]] : [apex, eq[i], eq[k]], tc = flip ? [apexC, vc[k], vc[i]] : [apexC, vc[i], vc[k]];
        tri.forEach((p, q) => { pos.push(p.x, p.y, p.z); cols.push(tc[q].r, tc[q].g, tc[q].b); });
      }
    }
    const dual = new THREE.BufferGeometry();
    dual.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); dual.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    dual.computeVertexNormals();
    root.add(new THREE.Mesh(dual, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05, flatShading: true, transparent: true, opacity: 0.92 })));
    root.add(new THREE.LineSegments(new THREE.EdgesGeometry(dual), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.35 })));
    ids.forEach((id, i) => {
      const f = F[id];
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), new THREE.MeshStandardMaterial({ color: vc[i], roughness: 0.3, wireframe: !f }));
      ball.position.copy(eq[i]); ball.userData = { id, kind: "vertex" }; pick.push(ball); root.add(ball);
    });
    root.rotation.y = keep; scene.add(root);
    lift(); stats(); spider();
  }
  function lift() {
    root.children.forEach(o => { if (o.userData.kind === "face") o.userData.goal = o.userData.id === sel ? 0.1 : 0; });
    tags.forEach(x => x.el.classList.toggle("sel", x.id === sel));
  }
  function turn(id) {
    const n = AX().length, i = AX().indexOf(id), cam = Math.atan2(camera.position.x, camera.position.z);
    let a = cam - ang(n, i); while (a - root.rotation.y > Math.PI) a -= 2 * Math.PI; while (root.rotation.y - a > Math.PI) a += 2 * Math.PI;
    turnTo = a; auto = false; spin.checked = false;
  }
  function stats() {
    const b = balance();
    box.querySelector(".pz-stats").innerHTML = `<div>${t.mean}<b>${dec(1 - b.mean, lang)}</b></div><div>${t.even}<b>${dec(b.even, lang)}</b></div>` +
      `<div>${t.sides}<b>${b.n} ${t.of} ${AX().length}</b></div>`;
  }
  // the section of the dual seen from above, as a spider chart: one axis per
  // dimension, the radius 1 - level (as the vertices of the dual), rings at
  // levels 0.25, 0.5, 0.75 and the outline of the prism (level 0)
  const SVG = box.querySelector(".pz-spider");
  function spider() {
    const ids = AX(), n = ids.length, ink = css("--ink"), soft = css("--ink-soft"), rule = css("--rule"), acc = css("--accent");
    const at = (i, r) => { const a = 2 * Math.PI * i / n; return [r * Math.sin(a), r * Math.cos(a)]; };
    const poly = r => ids.map((_, i) => at(i, typeof r === "function" ? r(i) : r).map(x => x.toFixed(4)).join(",")).join(" ");
    const rr = i => { const f = F[ids[i]]; return f ? Math.max(0.04, 1 - f.level) : 0.5; };
    let g = `<polygon points="${poly(1)}" fill="none" stroke="${acc}" stroke-width="0.012"/>`;
    for (const q of [0.25, 0.5, 0.75]) g += `<polygon points="${poly(1 - q)}" fill="none" stroke="${rule}" stroke-width="0.007"/>`;
    ids.forEach((_, i) => { const [x, y] = at(i, 1); g += `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="${rule}" stroke-width="0.007"/>`; });
    g += `<polygon points="${poly(rr)}" fill="${acc}" fill-opacity="0.16" stroke="${acc}" stroke-width="0.016" stroke-linejoin="round"/>`;
    ids.forEach((id, i) => { const f = F[id], [x, y] = at(i, rr(i));
      g += `<circle cx="${x}" cy="${y}" r="0.045" fill="${f ? (top(f) ? col(top(f)) : pal("un")) : "none"}" stroke="${f ? css("--ground") || "#fff" : soft}" stroke-width="0.014"/>`; });
    // the name of a dimension on two lines at most, so that the labels stay
    // inside the square of the chart
    const lines = name => { const w = name.split(" "); return w.length < 2 ? [name] : [w[0], w.slice(1).join(" ")]; };
    const labels = ids.map((id, i) => { const f = F[id], ls = lines(t.faces[id]);
      return `<text data-i="${i}" data-n="${ls.length}" font-size="0.085" dominant-baseline="middle" fill="${ink}">` +
        ls.map((l, j) => `<tspan x="0" dy="${j ? 0.1 : 0}">${l}</tspan>`).join("") +
        `<tspan x="0" dy="0.1" fill="${soft}">${f ? `${t.level} ${dec(f.level, lang)}` : t.unmeasured}</tspan></text>`; }).join("");
    SVG.innerHTML = `<g class="rot">${g}</g>${labels}<text class="cap" x="0" y="1.85" font-size="0.075" text-anchor="middle" fill="${soft}">${t.top}</text>`;
  }
  // seen from below the chart is the mirror image of the one seen from above
  function placeSpider(d, below) {
    const n = AX().length, sy = below ? -1 : 1;
    SVG.querySelector(".rot").setAttribute("transform", `scale(1,${sy}) rotate(${-d * 180 / Math.PI})`);
    SVG.querySelector(".cap").textContent = below ? t.bottom : t.top;
    SVG.querySelectorAll("text[data-i]").forEach(el => { const a = 2 * Math.PI * +el.dataset.i / n + d, x = 1.12 * Math.sin(a), y = sy * 1.12 * Math.cos(a);
      const h = 0.1 * +el.dataset.n, dy = y > 0.35 ? 0.02 : y < -0.35 ? -h - 0.02 : -h / 2;
      el.setAttribute("transform", `translate(${x.toFixed(3)},${(y + dy).toFixed(3)})`);
      el.setAttribute("text-anchor", x > 0.35 ? "start" : x < -0.35 ? "end" : "middle"); });
  }
  function panel() {
    const f = F[sel], el = box.querySelector(".pz-face");
    if (!f) { el.innerHTML = `<p class="pz-label">${t.face}</p><h3>${t.faces[sel]}</h3><p class="pz-note">${t.unmeasured}</p>`; return; }
    const shares = [...f.shares].sort((a, b) => b.share - a.share);
    el.innerHTML = `<p class="pz-label">${t.face} · ${PE.includes(sel) ? t.personality : t.spectrum}</p><h3>${t.faces[sel]}</h3>
      <div class="pz-stats"><div>${t.level}<b>${dec(f.level, lang)}</b></div><div>${t.explained}<b>${pct(1 - f.unexplained)}</b></div></div>
      <div class="pz-bar">${shares.map(s => `<span style="flex:${s.share};background:${col(s.condition)}" title="${t.cond[s.condition] || s.condition} ${pct(s.share)}"></span>`).join("")}<span style="flex:${f.unexplained};background:${pal("un")}"></span></div>
      <div class="pz-rows">${shares.map(s => `<div class="pz-row"><i style="background:${col(s.condition)}"></i><span>${t.cond[s.condition] || s.condition}</span><span class="pz-n">${pct(s.share)}</span></div>`).join("")}
      <div class="pz-row"><i style="background:${pal("un")}"></i><span>${t.unexplained}</span><span class="pz-n">${pct(f.unexplained)}</span></div></div>
      <p class="pz-note">${f.measures.length ? `${t.measured} ${[...new Set(f.measures.map(m => instr(m, lang)))].join(", ")}` : t.compareNote}</p>`;
  }
  function select(id) { sel = id; lift(); turn(id); panel(); }
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(pick)[0]; if (hit) select(hit.object.userData.id);
  });
  box.querySelectorAll(".pz-seg button").forEach(b => b.addEventListener("click", () => {
    side = b.dataset.side; sel = AX().find(id => F[id]) || AX()[0];
    box.querySelectorAll(".pz-seg button").forEach(x => x.setAttribute("aria-pressed", x === b));
    build(); panel();
  }));
  box.querySelector(".pz-even").addEventListener("change", e => { F = e.target.checked ? EVEN : CASE; sel = AX().find(id => F[id]) || sel; build(); panel(); });
  const resize = () => { const w = canvas.clientWidth; renderer.setSize(w, w, false); camera.aspect = 1; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(canvas);
  const v = new THREE.Vector3(), cd = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    if (camGoal) { camera.position.lerp(camGoal, 0.12); camera.lookAt(controls.target); controls.sync(); if (camera.position.distanceTo(camGoal) < 0.01) camGoal = null; }
    else controls.update();
    if (auto) root.rotation.y += 0.003;
    else if (turnTo !== null) { root.rotation.y += (turnTo - root.rotation.y) * 0.1; if (Math.abs(turnTo - root.rotation.y) < 1e-3) turnTo = null; }
    root.children.forEach(o => { if (o.userData.kind === "face") { const d = o.userData.goal; o.position.x += (Math.sin(o.userData.a) * d - o.position.x) * 0.15; o.position.z += (Math.cos(o.userData.a) * d - o.position.z) * 0.15; } });
    renderer.render(scene, camera);
    const polar = controls.getPolarAngle(); if (!camGoal) box.querySelector(".pz-top").checked = polar < 0.3; const below = polar > Math.PI / 2,
      k = Math.min(1, Math.max(0, ((below ? polar - Math.PI : -polar) + 0.5) / 0.35));
    SVG.style.opacity = k; canvas.style.opacity = 1 - k;
    if (k > 0) placeSpider(root.rotation.y - controls.getAzimuthalAngle(), below);
    const w = canvas.clientWidth; camera.getWorldDirection(cd); cd.y = 0; cd.normalize();
    for (const x of tags) {
      const p = x.local.clone().applyAxisAngle(Y, root.rotation.y);
      v.copy(p).project(camera);
      const hw = x.el.offsetWidth / 2;    // the tag stays inside the stage
      x.el.style.left = Math.min(w - hw, Math.max(hw, (v.x + 1) / 2 * w)) + "px"; x.el.style.top = ((1 - v.y) / 2 * w) + "px";
      const back = p.setY(0).normalize().dot(cd) > 0.05;
      x.el.style.opacity = back ? 0 : 1 - k; x.el.style.pointerEvents = back || k > 0.5 ? "none" : "auto";
    }
  });
  const redraw = () => { build(); panel(); };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
  new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  resize(); redraw();
  return { flags: (data.flags || []).map(f => t.flags[f.id] || f.text), pairs: (data.pairs || []).map(p => ({ ...p, a: t.cond[p.a] || p.a, b: t.cond[p.b] || p.b, kind: t.verdict[p.verdict.kind] || p.verdict.kind })),
    conditions: (data.conditions || []).filter(c => c.kind !== "low").map(c => ({ ...c, name: t.cond[c.id] || c.id, kindName: t.kind[c.kind] })) };
}
