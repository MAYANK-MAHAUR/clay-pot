const $ = (id) => document.getElementById(id);
const fmtC = (n) => `${Math.round(n)}°C`;

function estimateWetBulb(tempC, rh) {
  return (
    tempC * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(tempC + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035
  );
}

const applySun = (temp, drop, sun) => Math.min(temp + (sun ? 1.5 : 0), temp - drop + (sun ? 4 : 0));

let inSun = false;
let wetCloth = false;
let compareKind = "clay";
let activeStep = 0;

function getPotState(temp, rh) {
  const wetBulb = estimateWetBulb(temp, rh);
  const baseDrop = Math.max(0, (temp - wetBulb) * 0.65);
  const clothDrop = Math.max(0, (temp - wetBulb) * 0.6);
  return {
    temp,
    rh,
    wetBulb,
    shadePot: temp - baseDrop,
    sunPot: applySun(temp, baseDrop, true),
    potTemp: applySun(temp, baseDrop, inSun),
    steelTemp: temp + (inSun ? 2 : 0),
    paintedTemp: temp - Math.min(1, baseDrop * 0.08) + (inSun ? 2 : 0),
    clothTemp: applySun(temp, clothDrop, inSun),
  };
}

function getCompareTempAt(h, s, kind) {
  const target = kind === "steel" ? s.steelTemp : kind === "painted" ? s.paintedTemp : s.potTemp;
  return target + (s.temp - target) * Math.exp(-(kind === "clay" ? 0.55 : 0.35) * h);
}

function describeTempDiff(targetTemp, airTemp) {
  const d = Math.round(airTemp) - Math.round(targetTemp);
  if (d >= 1) return `${d}°C cooler inside`;
  if (d <= -1) return `${Math.abs(d)}°C warmer than outside air`;
  return "about the same as outside air";
}

function replayClass(el, name = "num-pop") {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function setActive(buttons, target) {
  buttons.forEach((btn) => {
    const active = btn === target;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function syncSlider(slider, out, unit) {
  const val = Number(slider.value);
  const pct = ((val - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100;
  out.textContent = `${val}${unit}`;
  slider.setAttribute("aria-valuetext", `${val}${unit}`);
  slider.style.setProperty("--fill", `${pct.toFixed(1)}%`);
  return val;
}

const tempSlider = $("temp-slider");
const rhSlider = $("rh-slider");
const potTempText = $("pot-temp-text");
const placeTempEl = $("place-temp");
const clothTempEl = $("cloth-temp");
const panelDetail = $("panel-detail");
const airCard = document.querySelector(".air-card");
const trickBox = document.querySelector(".trick-box");
const cityBtns = document.querySelectorAll(".city-btn[data-temp]");
const shadeBtn = $("shade-btn");
const sunBtn = $("sun-btn");
const clothToggleBtn = $("cloth-toggle");

const STEPS = [
  { tone: "clay", text: "Step 1: They are made of clays so they mostly have very tiny pores through which water comes out on Clay Pot outer Surface" },
  { tone: "water", text: "Step 2: All the thiny water molecules through hole covers full clay pot and it looks like its drenched in water from outside" },
  { tone: "heat", text: "Step 3: That outside water absorbs heat from the surface and evaporates making the water inside it cooler" },
  { tone: "water", text: "Step 4: It happens slowly-slowly and water gets cooled because of this phenomenon" },
];

const airDots = Array.from({ length: 20 }, () => {
  const d = document.createElement("span");
  d.className = "air-dot";
  $("air-dots").appendChild(d);
  return d;
});

const readState = () => getPotState(Number(tempSlider.value), Number(rhSlider.value));

function updatePanelDetail(animate = false, s = null) {
  const step = STEPS[activeStep];
  panelDetail.dataset.tone = step.tone;
  panelDetail.textContent = activeStep === 3
    ? `${step.text} At ${(s ||= readState()).temp}°C and ${s.rh}% humidity, water settles near ${fmtC(s.potTemp)}.`
    : step.text;
  if (animate) replayClass(panelDetail, "is-swap");
}

function updateCompareLegend() {
  const hide = compareKind === "clay";
  $("compare-legend-dot").hidden = hide;
  $("compare-legend-label").hidden = hide;
  if (!hide) $("compare-legend-label").textContent = compareKind === "steel" ? "metal bottle" : "painted matka";
}

function updatePot() {
  const temp = syncSlider(tempSlider, $("temp-val"), "°C");
  const rh = syncSlider(rhSlider, $("rh-val"), "%");
  const s = getPotState(temp, rh);

  potTempText.textContent = fmtC(s.potTemp);
  $("panel-cool-temp").textContent = fmtC(s.potTemp);
  $("cmp-steel-temp").textContent = fmtC(s.steelTemp);
  $("cmp-painted-temp").textContent = fmtC(s.paintedTemp);
  $("cmp-clay-temp").textContent = fmtC(s.potTemp);
  $("pot-drop-text").textContent = describeTempDiff(s.potTemp, temp);

  const fullCount = Math.round((rh / 100) * airDots.length);
  const freePct = 100 - rh;
  airDots.forEach((dot, i) => dot.classList.toggle("is-full", i < fullCount));
  airCard.classList.toggle("is-humid", rh > 65);

  const summary = rh <= 35
    ? `<strong>${freePct}% empty space.</strong> Water evaporates easily and pulls lots of heat out of the pot.`
    : rh <= 65
      ? `<strong>${freePct}% empty space.</strong> Moderate room, so water evaporates steadily and cools the pot some.`
      : `<strong>Only ${freePct}% empty space.</strong> Air is packed with moisture, so barely any water can evaporate.`;
  $("air-summary").innerHTML = inSun ? `${summary} In direct sun, extra sunlight warms every container.` : summary;

  $("place-shade-val").textContent = fmtC(s.shadePot);
  $("place-sun-val").textContent = fmtC(s.sunPot);
  $("place-stage").classList.toggle("is-sun", inSun);
  $("place-stage").classList.toggle("is-shade", !inSun);
  placeTempEl.textContent = fmtC(s.potTemp);
  $("place-diff").textContent = describeTempDiff(s.potTemp, temp);
  $("place-desc").textContent = inSun
    ? s.sunPot > temp + 0.4
      ? "Direct sunlight adds heat faster than evaporation can remove it, so the water ends up warmer than the air."
      : "Sunlight keeps warming the terracotta wall, so the pot loses about 4°C of its cooling drop."
    : "In the shade, evaporation only has to cool the water, so the pot reaches its full cooling drop.";

  clothTempEl.textContent = fmtC(wetCloth ? s.clothTemp : s.steelTemp);
  clothToggleBtn.textContent = wetCloth ? "Remove wet cloth" : "Wrap wet cloth";
  clothToggleBtn.setAttribute("aria-pressed", String(wetCloth));
  trickBox.classList.toggle("is-wet", wetCloth);
  $("cloth-status").textContent = wetCloth
    ? s.clothTemp > temp + 0.4
      ? "In direct sun and humid air, sunlight warms the bottle faster than evaporation cools it"
      : temp - s.clothTemp < 1
        ? "Humid air stops the wet cloth from cooling much"
        : "Wet cloth acts like clay pores and evaporates heat away"
    : inSun
      ? "Dry metal bottle, heats up past outside air in direct sun"
      : "Dry metal bottle, stays warm as outside air";
  $("cloth-compare").textContent = wetCloth
    ? `A plain clay matka reaches ${fmtC(s.potTemp)} here, slightly steadier because its walls stay damp on their own.`
    : `A plain clay matka reaches ${fmtC(s.potTemp)} here because its pores stay steadily damp.`;

  updatePanelDetail(false, s);
  updateCompareLegend();
  drawChart(revealed ? 1 : 0, s);
  updateDrawStatus(s);
}

const canvas = $("draw-canvas");
const ctx = canvas.getContext("2d");
const pad = { top: 24, right: 26, bottom: 36, left: 52 };
const LOGICAL_H = 270;
const plotH = LOGICAL_H - pad.top - pad.bottom;
const maxHours = 6;
let logicalW = 640;
let plotW = logicalW - pad.left - pad.right;

function sizeCanvas() {
  const w = Math.max(280, Math.round(canvas.getBoundingClientRect().width));
  const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
  logicalW = w;
  plotW = logicalW - pad.left - pad.right;
  canvas.width = Math.round(logicalW * dpr);
  canvas.height = Math.round(LOGICAL_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

sizeCanvas();

let guess = [];
let drawing = false;
let revealed = false;
let animFrame = 0;

function getYBounds(s) {
  const lowest = Math.min(s.potTemp, s.temp, s.steelTemp, s.paintedTemp);
  const highest = Math.max(s.potTemp, s.temp, s.steelTemp, s.paintedTemp);
  return {
    minT: Math.min(10, Math.floor((lowest - 4) / 10) * 10),
    maxT: Math.max(50, Math.ceil((highest + 3) / 10) * 10),
  };
}

function drawLine(points, color, width, dash = []) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineCap = "round";
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

function drawEndpoint(x, y, label, color, radius, font, below) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = font;
  ctx.textAlign = "right";
  ctx.textBaseline = below ? "top" : "bottom";
  ctx.fillText(label, x - 6, y + (below ? 8 : -8));
}

function sampleCurve(limitH, s, kind, xFor, yFor) {
  const steps = 60;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const h = (limitH * i) / steps;
    return { x: xFor(h), y: yFor(getCompareTempAt(h, s, kind)) };
  });
}

function updateDrawStatus(s = readState()) {
  const el = $("draw-status");
  if (!revealed) {
    el.textContent = guess.length > 1
      ? `Guess saved (ends around ${fmtC(guess[guess.length - 1].t)}). Keep dragging to adjust, or click Reveal real curve.`
      : "";
    return;
  }
  const shapeNote = s.potTemp >= s.temp
    ? "The curve flattens once incoming heat from the air and sun matches the little cooling from evaporation."
    : "The curve flattens out because the pot reaches a balance where incoming warmth from the air matches outgoing cooling from evaporation.";
  el.textContent = guess.length > 1
    ? `Your guess ended at ${fmtC(guess[guess.length - 1].t)} vs ${fmtC(s.potTemp)} for plain clay. ${shapeNote}`
    : `Plain clay ends at ${fmtC(s.potTemp)} after 6 hours. ${shapeNote}`;
}

function drawChart(revealProgress, s = readState()) {
  const { minT, maxT } = getYBounds(s);
  const xFor = (h) => pad.left + (h / maxHours) * plotW;
  const yFor = (t) => pad.top + ((maxT - t) / (maxT - minT)) * plotH;

  ctx.clearRect(0, 0, logicalW, LOGICAL_H);
  ctx.font = '12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (let t = minT; t <= maxT; t += 10) {
    const y = Math.round(yFor(t)) + 0.5;
    ctx.strokeStyle = "#ededed";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(logicalW - pad.right, y);
    ctx.stroke();
    ctx.fillStyle = "#595959";
    ctx.fillText(`${t}°C`, pad.left - 8, y);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let h = 0; h <= maxHours; h += 2) ctx.fillText(`${h}h`, xFor(h), LOGICAL_H - pad.bottom + 10);

  const axisX = Math.round(pad.left) + 0.5;
  const axisY = Math.round(LOGICAL_H - pad.bottom) + 0.5;
  ctx.strokeStyle = "#c8c8c8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(axisX, pad.top);
  ctx.lineTo(axisX, axisY);
  ctx.lineTo(logicalW - pad.right, axisY);
  ctx.stroke();

  if (guess.length <= 1 && revealProgress === 0) {
    ctx.fillStyle = "#8a8a8a";
    ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = "middle";
    ctx.fillText("Drag left to right to draw your guess", pad.left + plotW / 2, pad.top + plotH / 2 + 12);
  }

  const startY = yFor(s.temp);
  ctx.fillStyle = "#161616";
  ctx.beginPath();
  ctx.arc(xFor(0), startY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`Start ${s.temp}°C`, xFor(0) + 9, Math.max(pad.top + 12, startY - 4));

  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.left, pad.top, plotW, plotH);
  ctx.clip();

  if (guess.length > 1) drawLine(guess.map((p) => ({ x: xFor(p.h), y: yFor(p.t) })), "#b95a3d", 2.5, [6, 5]);
  if (revealProgress > 0) {
    const limitH = maxHours * revealProgress;
    if (compareKind !== "clay") drawLine(sampleCurve(limitH, s, compareKind, xFor, yFor), "#6b7278", 2.5, [4, 4]);
    drawLine(sampleCurve(limitH, s, "clay", xFor, yFor), "#256b8a", 3);
  }
  ctx.restore();

  if (revealProgress >= 1) {
    const clayEndY = yFor(getCompareTempAt(maxHours, s, "clay"));
    drawEndpoint(xFor(maxHours), clayEndY, `Clay ${fmtC(s.potTemp)}`, "#256b8a", 4.5, '700 12px "Plus Jakarta Sans", sans-serif', clayEndY <= pad.top + plotH - 22);
    if (compareKind !== "clay") {
      const cmpVal = compareKind === "steel" ? s.steelTemp : s.paintedTemp;
      const cmpEndY = yFor(getCompareTempAt(maxHours, s, compareKind));
      drawEndpoint(xFor(maxHours), cmpEndY, `${compareKind === "steel" ? "Metal" : "Painted"} ${fmtC(cmpVal)}`, "#595959", 4, '600 11px "Plus Jakarta Sans", sans-serif', cmpEndY < pad.top + 22);
    }
  }
}

function animateReveal() {
  cancelAnimationFrame(animFrame);
  revealed = true;
  const s = readState();
  updateDrawStatus(s);
  const start = performance.now();
  function step(now) {
    const p = Math.min(1, (now - start) / 650);
    drawChart(1 - Math.pow(1 - p, 3), s);
    if (p < 1) animFrame = requestAnimationFrame(step);
  }
  animFrame = requestAnimationFrame(step);
}

function getCanvasPoint(e) {
  const { minT, maxT } = getYBounds(readState());
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * logicalW;
  const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
  return {
    h: Math.max(0, Math.min(maxHours, ((x - pad.left) / plotW) * maxHours)),
    t: Math.max(minT, Math.min(maxT, maxT - ((y - pad.top) / plotH) * (maxT - minT))),
  };
}

function recordGuess(pt) {
  const idx = guess.findIndex((p) => p.h >= pt.h - 0.05);
  if (idx === -1) guess.push(pt);
  else {
    guess = guess.slice(0, idx);
    if (!guess.length) guess.push({ h: 0, t: Number(tempSlider.value) });
    guess.push(pt);
  }
}

canvas.addEventListener("pointerdown", (e) => {
  cancelAnimationFrame(animFrame);
  revealed = false;
  drawing = true;
  if (guess.length <= 1) guess = [{ h: 0, t: Number(tempSlider.value) }];
  recordGuess(getCanvasPoint(e));
  canvas.setPointerCapture(e.pointerId);
  drawChart(0);
  updateDrawStatus();
});

canvas.addEventListener("pointermove", (e) => {
  if (!drawing) return;
  recordGuess(getCanvasPoint(e));
  drawChart(0);
  updateDrawStatus();
});

canvas.addEventListener("pointerup", () => { drawing = false; });
canvas.addEventListener("pointercancel", () => { drawing = false; });

$("reveal-btn").addEventListener("click", animateReveal);
$("reset-draw-btn").addEventListener("click", () => {
  cancelAnimationFrame(animFrame);
  revealed = false;
  guess = [];
  drawChart(0);
  updateDrawStatus();
});

const onSliderInput = () => { setActive(cityBtns, null); updatePot(); };
tempSlider.addEventListener("input", onSliderInput);
rhSlider.addEventListener("input", onSliderInput);

const stepPanels = document.querySelectorAll("#cooling-panels .panel");
stepPanels.forEach((panel, idx) => {
  panel.addEventListener("click", () => {
    activeStep = idx;
    setActive(stepPanels, panel);
    updatePanelDetail(true);
  });
});

const comparePanels = document.querySelectorAll("#compare-grid .panel");
comparePanels.forEach((panel) => {
  panel.addEventListener("click", () => {
    compareKind = panel.dataset.kind;
    setActive(comparePanels, panel);
    updateCompareLegend();
    animateReveal();
  });
});

cityBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    tempSlider.value = btn.dataset.temp;
    rhSlider.value = btn.dataset.rh;
    setActive(cityBtns, btn);
    updatePot();
    replayClass(potTempText);
  });
});

[shadeBtn, sunBtn].forEach((btn) => {
  btn.addEventListener("click", () => {
    inSun = btn.dataset.sun === "true";
    setActive([shadeBtn, sunBtn], btn);
    updatePot();
    replayClass(placeTempEl);
  });
});

clothToggleBtn.addEventListener("click", () => {
  wetCloth = !wetCloth;
  updatePot();
  replayClass(clothTempEl);
});

updatePot();

const redrawSharp = () => { sizeCanvas(); drawChart(revealed ? 1 : 0); };
if (window.ResizeObserver) new ResizeObserver(redrawSharp).observe(canvas);
else window.addEventListener("resize", redrawSharp);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawSharp);

const thermalRail = $("thermal-rail");
if (thermalRail && !CSS.supports("animation-timeline: scroll()")) {
  const syncRail = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    thermalRail.style.transform = `scaleX(${(max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0).toFixed(4)})`;
  };
  window.addEventListener("scroll", syncRail, { passive: true });
  syncRail();
}
