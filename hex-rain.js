const HEX_RAIN_LAYER_ID = 'hex-rain-layer';
const CUBE_SCORE_ID = 'cube-score-val';
const AUTO_CLOSE_MS = 8000;
const WEATHER_CACHE_KEY = 'navara_weather_cb_v1';
const WEATHER_TTL_MS = 15 * 60 * 1000;
const HOVER_SPEED_FACTOR = 0.15;

const SPAWN_MIN_MS = 320;
const SPAWN_MAX_MS = 600;

const PALETTE = [
  '#58a6ff',
  '#3fb950',
  '#bc8cff',
  '#d29922',
  '#ff7b72',
];

const HEX_CHARS = '0123456789ABCDEF';

function injectStyles() {
  if (document.getElementById('hex-rain-styles')) return;

  const style = document.createElement('style');
  style.id = 'hex-rain-styles';
  style.textContent = `
    #${HEX_RAIN_LAYER_ID} {
      position: fixed;
      inset: 0;
      z-index: 5;
      pointer-events: none;
      overflow: hidden;
    }

    .hex-drop {
      position: fixed;
      top: 0;
      left: 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
      font-weight: 600;
      line-height: 1;
      letter-spacing: 0.04em;
      user-select: none;
      pointer-events: auto;
      cursor: pointer;
      white-space: nowrap;
      will-change: transform, opacity, filter;
      text-shadow: 0 0 10px rgba(88, 166, 255, 0.22);
      transition: filter 0.65s ease, opacity 0.45s ease;
    }

    .hex-drop.is-hovered {
      opacity: 1 !important;
      filter: brightness(1.45) drop-shadow(0 0 8px currentColor);
      text-shadow: 0 0 14px currentColor;
      transition: filter 0.35s ease-in-out, opacity 0.25s ease-in-out;
      z-index: 6;
    }

    .hero-weather {
      width: 100%;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      padding: 0.34rem 0.45rem;
      border-radius: 8px;
      background: linear-gradient(180deg, rgba(88, 166, 255, 0.08), rgba(18, 23, 33, 0.92));
      border: 1px solid rgba(88, 166, 255, 0.26);
    }

    .hero-weather-icon {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .hero-weather-icon svg {
      width: 20px;
      height: 20px;
      display: block;
    }

    .hero-weather-data {
      display: inline-flex;
      align-items: center;
      line-height: 1;
    }

    .hero-weather-temp {
      font-size: 0.95rem;
      font-weight: 700;
      color: var(--text, #e6edf3);
      font-variant-numeric: tabular-nums;
    }

    .hex-score-box {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      padding: 0.28rem 0.36rem;
      border-radius: 8px;
      background: var(--surface-2, #121721);
      border: 1px solid var(--line, #1e2636);
    }

    .hex-score-row {
      display: grid;
      grid-template-columns: 14px 1fr auto;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.86rem;
      font-weight: 700;
      line-height: 1.12;
      padding: 0.06rem 0.2rem;
      border-radius: 5px;
      background: rgba(255, 255, 255, 0.015);
    }

    .hex-score-row--cube {
      margin-top: 0.1rem;
      padding-top: 0.14rem;
      border-top: 1px dashed rgba(63, 185, 80, 0.35);
    }

    .hex-score-dot {
      width: 8px;
      height: 8px;
      justify-self: center;
      border-radius: 50%;
      box-shadow: 0 0 6px currentColor;
    }

    .hex-score-square {
      width: 9px;
      height: 9px;
      justify-self: center;
      border-radius: 2px;
      background: #3fb950;
      border: 1px solid rgba(230, 237, 243, 0.35);
      box-shadow: 0 0 7px rgba(63, 185, 80, 0.75);
    }

    .hex-score-label {
      font-size: 0.6rem;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      opacity: 0.92;
    }

    .hex-score-val {
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
@keyframes hexScoreGlow {
  0% {
    transform: translateX(0) scale(1.06);
    background: rgba(255, 255, 255, 0.09);
    text-shadow:
      0 0 10px currentColor,
      0 0 22px currentColor,
      0 0 38px currentColor;
    filter: brightness(1.55) drop-shadow(0 0 10px currentColor);
  }
  10% {
    transform: translateX(0) scale(1.03);
    background: rgba(255, 255, 255, 0.05);
    text-shadow:
      0 0 14px currentColor,
      0 0 26px currentColor;
    filter: brightness(1.32) drop-shadow(0 0 6px currentColor);
  }
  100% {
    transform: translateX(0) scale(1);
    background: rgba(255, 255, 255, 0.015);
    text-shadow: none;
    filter: brightness(1) drop-shadow(0 0 0 currentColor);
  }
}

.hex-score-row.is-bumped {
  animation: hexScoreGlow 1.9s cubic-bezier(0.05, 0.9, 0.25, 1);
  z-index: 2;
}

  `;
  document.head.appendChild(style);
}

function bumpScoreRow(el) {
  const row = el?.closest('.hex-score-row');
  if (!row) return;
  row.classList.remove('is-bumped');
  void row.offsetWidth;
  row.classList.add('is-bumped');
}

function weatherSvg(code) {
  if (code === 0 || code === 1) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#d29922" stroke-width="2"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></svg>`;
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#58a6ff" stroke-width="2"><path d="M6.5 16h10.5a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 6.8 3.5 3.5 0 0 0 6.5 16Z"/><path d="M8 19v2M12 19v2M16 19v2"/></svg>`;
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#e6edf3" stroke-width="2"><path d="M6.5 15h10.5a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 6.8 3.5 3.5 0 0 0 6.5 15Z"/><path d="M9 18.5h.01M12 20h.01M15 18.5h.01"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="#9aa4b0" stroke-width="2"><path d="M6.5 17h10.5a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 7.8 3.5 3.5 0 0 0 6.5 17Z"/></svg>`;
}

function renderWeather(temp, code, titleText) {
  const iconEl = document.getElementById('weather-icon');
  const tempEl = document.getElementById('weather-temp');
  const boxEl = document.getElementById('hero-weather');

  if (iconEl) iconEl.innerHTML = weatherSvg(code);
  if (tempEl) tempEl.textContent = Number.isFinite(temp) ? `${Math.round(temp)}°C` : '--°C';
  if (boxEl && titleText) boxEl.title = titleText;
}

async function initWeather() {
  renderWeather(NaN, 2, 'České Budějovice');

  try {
    const cachedRaw = sessionStorage.getItem(WEATHER_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (Date.now() - cached.savedAt < WEATHER_TTL_MS) {
        renderWeather(cached.temp, cached.code, `České Budějovice (${cached.desc})`);
        return;
      }
    }

    const url = 'https://api.open-meteo.com/v1/forecast?latitude=48.9745&longitude=14.4743&current=temperature_2m,weather_code&timezone=Europe%2FPrague';
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const temp = Number(data?.current?.temperature_2m);
    const code = Number(data?.current?.weather_code ?? 2);
    const desc = code === 0 ? 'jasno' : code <= 3 ? 'oblačno' : code >= 71 ? 'sníh' : 'srážky';

    sessionStorage.setItem(
      WEATHER_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), temp, code, desc })
    );
    renderWeather(temp, code, `České Budějovice (${desc})`);
  } catch {
    renderWeather(NaN, 2, 'České Budějovice – počasí nedostupné');
  }
}

function formatHex(value, digits = 2) {
  const mod = 1 << (digits * 4);
  const normalized = ((value % mod) + mod) % mod;
  return `0x${normalized.toString(16).toUpperCase().padStart(digits, '0')}`;
}

function getSideBounds(width) {
  const heroSplit = document.getElementById('hero-split');
  if (heroSplit && width >= 780) {
    const rect = heroSplit.getBoundingClientRect();
    const leftEdge = Math.max(24, rect.left - 12);
    const rightStart = Math.min(width - 48, rect.right + 12);
    return { leftEdge, rightStart, isNarrow: false };
  }
  return { leftEdge: width * 0.2, rightStart: width * 0.8, isNarrow: true };
}

function randomSideX(width) {
  const { leftEdge, rightStart, isNarrow } = getSideBounds(width);
  if (isNarrow) {
    return Math.random() < 0.5
      ? Math.random() * Math.max(24, leftEdge)
      : Math.min(width - 44, rightStart + Math.random() * Math.max(24, width - rightStart));
  }
  return Math.random() < 0.5
    ? Math.random() * Math.max(24, leftEdge - 28)
    : Math.min(width - 48, rightStart + Math.random() * Math.max(24, width - rightStart - 28));
}

function ensureCubeScoreRow(scoreBox) {
  if (!scoreBox) return null;
  let el = document.getElementById(CUBE_SCORE_ID);
  if (el) return el;

  const row = document.createElement('div');
  row.className = 'hex-score-row hex-score-row--cube';
  row.dataset.color = '#3fb950';
  row.style.color = '#3fb950';
  row.innerHTML = `
    <span class="hex-score-square" aria-hidden="true"></span>
    <span class="hex-score-label">CUBE</span>
    <span class="hex-score-val" id="${CUBE_SCORE_ID}">0x0</span>
  `;
  scoreBox.appendChild(row);
  return row.querySelector(`#${CUBE_SCORE_ID}`);
}

export function initHexRain() {
  if (window.__hexRainState) {
    return window.__hexRainState;
  }

  injectStyles();
  initWeather();

  document.getElementById('hex-panel-toggle')?.remove();
  document.querySelectorAll(`#${HEX_RAIN_LAYER_ID}`).forEach((el) => el.remove());

  const layer = document.createElement('div');
  layer.id = HEX_RAIN_LAYER_ID;
  document.body.appendChild(layer);

  const sidePanel = document.getElementById('hero-side-panel');
  const heroSplit = document.getElementById('hero-split');
  const scoreBox = document.getElementById('hex-score-box');

  const colorScores = new Array(PALETTE.length).fill(0);
  const colorEls = PALETTE.map((_, idx) => document.getElementById(`hex-score-${idx}`));
  let cubeHits = 0;
  let cubeScoreEl = ensureCubeScoreRow(scoreBox);

  let unlocked = false;
  let collapsed = false;
  let autoCloseTimer = 0;

  function applyPanelState() {
    const show = unlocked && !collapsed;
    sidePanel?.classList.toggle('is-unlocked', show);
    heroSplit?.classList.toggle('is-unlocked', show);
  }

  function scheduleAutoClose() {
    window.clearTimeout(autoCloseTimer);
    autoCloseTimer = window.setTimeout(() => {
      collapsed = true;
      applyPanelState();
    }, AUTO_CLOSE_MS);
  }

  function openPanel() {
    unlocked = true;
    collapsed = false;
    applyPanelState();
    scheduleAutoClose();
  }

  function renderScores() {
    colorScores.forEach((val, idx) => {
      const el = colorEls[idx];
      if (el) el.textContent = `0x${val.toString(16).toUpperCase()}`;
    });
    if (cubeScoreEl) {
      cubeScoreEl.textContent = `0x${cubeHits.toString(16).toUpperCase()}`;
    }
  }

  const maxDrops = window.innerWidth < 780 ? 30 : 60;
  const drops = [];
  let spawnTimerId = 0;
  let destroyed = false;

  function applyDropAppearance(el, drop) {
    const size = Math.round(11 + Math.random() * 13);
    el.style.fontSize = `${size}px`;
    el.style.opacity = (0.45 + Math.random() * 0.45).toFixed(2);
    drop.speed = 38 + (size - 11) * 4.5 + Math.random() * 26;
    drop.decrementRate = 2 + Math.random() * 2.3;
  }

  function removeDrop(drop) {
    const idx = drops.indexOf(drop);
    if (idx !== -1) drops.splice(idx, 1);
    drop.el.remove();
  }

  function spawnDrop() {
    if (destroyed) return;
    if (drops.length >= maxDrops) return;

    const w = window.innerWidth;
    const colorIndex = Math.floor(Math.random() * PALETTE.length);
    const color = PALETTE[colorIndex];
    const startValue = 0x40 + Math.floor(Math.random() * 0xC0);

    const el = document.createElement('span');
    el.className = 'hex-drop';
    el.style.color = color;
    layer.appendChild(el);

    const drop = {
      el,
      colorIndex,
      x: randomSideX(w),
      y: -24,
      speed: 55,
      speedFactor: 1,
      hovered: false,
      digits: 2,
      value: startValue,
      decrementRate: 2.5,
      decAccum: 0,
    };

    applyDropAppearance(el, drop);
    drop.el.textContent = formatHex(startValue, drop.digits);
    drop.el.style.transform = `translate3d(${drop.x.toFixed(1)}px, ${drop.y.toFixed(1)}px, 0)`;

    el.addEventListener('pointerenter', () => {
      drop.hovered = true;
      el.classList.add('is-hovered');
    });

    el.addEventListener('pointerleave', () => {
      drop.hovered = false;
      el.classList.remove('is-hovered');
    });

    el.addEventListener('click', (event) => {
      event.stopPropagation();
      colorScores[drop.colorIndex] += 1;
      openPanel();
      renderScores();
      bumpScoreRow(colorEls[drop.colorIndex]);
      removeDrop(drop);
    });

    drops.push(drop);
  }

  function scheduleNextSpawn() {
    if (destroyed) return;
    const delay = SPAWN_MIN_MS + Math.random() * (SPAWN_MAX_MS - SPAWN_MIN_MS);
    spawnTimerId = window.setTimeout(() => {
      spawnDrop();
      scheduleNextSpawn();
    }, delay);
  }

  window.addEventListener('cube:hit', (event) => {
    const count = Number(event.detail?.count ?? 1);
    cubeHits += Number.isFinite(count) ? count : 1;
    if (!cubeScoreEl) {
      cubeScoreEl = ensureCubeScoreRow(document.getElementById('hex-score-box'));
    }
    openPanel();
    renderScores();
    bumpScoreRow(cubeScoreEl);
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    for (const drop of drops) {
      drop.x = Math.min(drop.x, Math.max(0, w - 44));
    }
  });

  let rafId = 0;
  let lastTime = performance.now();

  function tick(now) {
    if (destroyed) return;

    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    const h = window.innerHeight;

    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i];

      const targetFactor = drop.hovered ? HOVER_SPEED_FACTOR : 1;
      const blend = Math.min(1, dt * (drop.hovered ? 12 : 4));
      drop.speedFactor += (targetFactor - drop.speedFactor) * blend;

      drop.y += drop.speed * drop.speedFactor * dt;

      drop.decAccum += drop.decrementRate * drop.speedFactor * dt;
      if (drop.decAccum >= 1) {
        const steps = Math.floor(drop.decAccum);
        drop.decAccum -= steps;
        drop.value -= steps;

        const maxVal = 1 << (drop.digits * 4);
        if (drop.value < 0) {
          drop.value = ((drop.value % maxVal) + maxVal) % maxVal;
        }
        drop.el.textContent = formatHex(drop.value, drop.digits);
      }

      if (drop.y > h + 24) {
        drop.el.remove();
        drops.splice(i, 1);
        continue;
      }

      drop.el.style.transform = `translate3d(${drop.x.toFixed(1)}px, ${drop.y.toFixed(1)}px, 0)`;
    }

    rafId = window.requestAnimationFrame(tick);
  }

  renderScores();
  spawnDrop();
  scheduleNextSpawn();
  rafId = window.requestAnimationFrame(tick);

  const state = {
    openPanel,
    destroy() {
      destroyed = true;
      window.clearTimeout(autoCloseTimer);
      window.clearTimeout(spawnTimerId);
      window.cancelAnimationFrame(rafId);
      layer.remove();
      delete window.__hexRainState;
    },
  };

  window.__hexRainState = state;
  return state;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => initHexRain(), { once: true });
} else {
  initHexRain();
}