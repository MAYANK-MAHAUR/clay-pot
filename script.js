function estimateWetBulb(tempC, rh) {
  return (
    tempC * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(tempC + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035
  );
}

const tempEl = document.getElementById("scrub-temp");
const rhEl = document.getElementById("scrub-rh");
const potTempText = document.getElementById("pot-temp-text");
const potDropText = document.getElementById("pot-drop-text");
const vaporGroup = document.getElementById("vapor-group");
const wetSheen = document.getElementById("wet-sheen");

const state = {
  temp: 38,
  rh: 20,
};

function updatePot() {
  const wetBulb = estimateWetBulb(state.temp, state.rh);
  const drop = Math.max(0, (state.temp - wetBulb) * 0.65);
  const potTemp = state.temp - drop;

  potTempText.textContent = `${Math.round(potTemp)}°C`;

  if (drop < 1) {
    potDropText.textContent = "barely any cooling";
  } else {
    potDropText.textContent = `${Math.round(drop)}°C cooler inside`;
  }

  const strength = Math.min(1, drop / 13);
  vaporGroup.style.opacity = String(0.12 + strength * 0.88);
  wetSheen.setAttribute("opacity", String(0.06 + strength * 0.24));
}

function makeScrubbable(el, key) {
  const min = Number(el.dataset.min);
  const max = Number(el.dataset.max);
  const unit = el.dataset.unit || "";

  let startX = 0;
  let startVal = 0;
  let dragging = false;

  function setValue(next) {
    const clamped = Math.max(min, Math.min(max, Math.round(next)));
    state[key] = clamped;
    el.dataset.value = String(clamped);
    el.textContent = `${clamped}${unit}`;
    updatePot();
  }

  el.addEventListener("pointerdown", (e) => {
    dragging = true;
    startX = e.clientX;
    startVal = state[key];
    el.classList.add("is-dragging");
    el.setPointerCapture(e.pointerId);
  });

  el.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    setValue(startVal + dx / 4);
  });

  function stopDrag() {
    dragging = false;
    el.classList.remove("is-dragging");
  }

  el.addEventListener("pointerup", stopDrag);
  el.addEventListener("pointercancel", stopDrag);

  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setValue(state[key] + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setValue(state[key] - 1);
    }
  });
}

makeScrubbable(tempEl, "temp");
makeScrubbable(rhEl, "rh");
updatePot();
