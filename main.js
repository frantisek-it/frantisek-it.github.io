import { Cube } from './cube.js';
import { initCubePhotoTexture, rectsOverlap } from './cubePhotoTexture.js';

initCubePhotoTexture('./fotky/myfoto-square.jpg');

const photoEl = document.querySelector('#hero-split img, .hero-photo img, img[src*="myfoto"]');

const canvas = document.getElementById('cubeCanvas');
const ctx = canvas ? canvas.getContext('2d') : null;

let edgeLeft = 0;
let edgeRight = window.innerWidth;

function setEdges() {
  const { left, right } = getWrapEdges(window.innerWidth);
  edgeLeft = left;
  edgeRight = right;
}

setEdges();
window.addEventListener('resize', setEdges, { passive: true });





const INITIAL_LABEL = 'Click on me\nView OOP';
const RESPAWN_LABEL = 'Click on me\nTeach me OOP';
const SPLIT_COOLDOWN_MS = 140;

// Časové měřítko (1.0 = normální čas, menší = zpomalení po kliknutí)
let timeScale = 1.0;
const minTimeScale = 0.35;      // nejnižší zpomalení
const timeRecoverySpeed = 0.9;  // jak rychle se čas vrací zpět na 1.0 (za sekundu)
let lastSplitAt = 0;

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resizeCanvas() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;

  canvas.width = Math.round(viewWidth * dpr);
  canvas.height = Math.round(viewHeight * dpr);
  canvas.style.width = `${viewWidth}px`;
  canvas.style.height = `${viewHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Boční zóny pro hexa déšť – krychle držíme uprostřed
function getHexMarginX(width) {
  if (width < 780) return 0;
  const heroSplit = document.getElementById('hero-split');
  if (heroSplit) {
    const rect = heroSplit.getBoundingClientRect();
    const leftEdge = Math.max(0, rect.left);
    const rightEdge = Math.max(0, width - rect.right);
    const edge = Math.max(leftEdge, rightEdge);
    if (edge > 24) return Math.min(240, edge);
  }
  return Math.min(220, Math.max(90, width * 0.14));
}

function getSafeCenterX(width) {
  const marginX = getHexMarginX(width);
  const safeWidth = Math.max(200, width - marginX * 2);
  return marginX + safeWidth * 0.5;
}

function getWrapEdges(width) {
  const wrap = document.querySelector('.wrap');
  const wrapWidth = wrap ? wrap.clientWidth : Math.min(width, 1200);
  const side = Math.max(0, (width - wrapWidth) * 0.5);
  return {
    left: side+50,
    right: width - side -50
  };
}

function keepCubesInsideSafeZone(width, height) {
  const padding = 32;
  const { left, right } = getWrapEdges(width);

  // Na úzkých obrazovkách (pod 780 px) neomezuj okraje do sloupce
  const minX = width < 780 ? padding : left + padding;
  const maxX = width < 780 ? width - padding : right - padding;
  const minY = 84;
  const maxY = height - padding;

  for (const cube of cubes) {
    if (!Number.isFinite(cube.x) || !Number.isFinite(cube.y)) continue;

    if (maxX > minX) {
      if (cube.x < minX) {
        cube.x = minX;
        if (typeof cube.vx === 'number') cube.vx = Math.abs(cube.vx) * 0.92;
      } else if (cube.x > maxX) {
        cube.x = maxX;
        if (typeof cube.vx === 'number') cube.vx = -Math.abs(cube.vx) * 0.92;
      }
    }

    if (maxY > minY) {
      if (cube.y < minY) {
        cube.y = minY;
        if (typeof cube.vy === 'number') cube.vy = Math.abs(cube.vy) * 0.92;
      } else if (cube.y > maxY) {
        cube.y = maxY;
        if (typeof cube.vy === 'number') cube.vy = -Math.abs(cube.vy) * 0.92;
      }
    }
  }
}

resizeCanvas();

// Pole všech aktivních objektů Cube
let cubes = [
  new Cube(getSafeCenterX(viewWidth), viewHeight / 2, { label: INITIAL_LABEL })
];

window.addEventListener('resize', () => {
  resizeCanvas();
  keepCubesInsideSafeZone(viewWidth, viewHeight);
});

let lastTime = performance.now();

function getShrinkRate(cubeCount) {
  const baseRate = 0.030;
  return baseRate + cubeCount * 0.000;
}

function animate(now) {
  if (!canvas || !ctx) return;

  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (timeScale < 1.0) {
    timeScale = Math.min(1.0, timeScale + timeRecoverySpeed * dt);
  }

  ctx.clearRect(0, 0, viewWidth, viewHeight);

  if (cubes.length === 0) {
    cubes.push(new Cube(getSafeCenterX(viewWidth), viewHeight / 2, { label: RESPAWN_LABEL }));
  }

  const simDt = dt * timeScale;
  const shrinkRate = getShrinkRate(cubes.length);

  for (const cube of cubes) {
    cube.update(simDt, viewWidth, viewHeight, shrinkRate);
  }

  keepCubesInsideSafeZone(viewWidth, viewHeight);

const activePhotoEl = photoEl || document.querySelector('#hero-split img, .hero-photo img, img[src*="myfoto"]');
  const photoRect = activePhotoEl ? activePhotoEl.getBoundingClientRect() : null;
  const canvasRect = canvas.getBoundingClientRect();

  for (const cube of cubes) {
    if (photoRect && !cube.hasPhoto) {
      const r = Math.max(20, (cube.currentSize ?? cube.size ?? 60) * 0.55);
      const cubeRect = {
        left: canvasRect.left + cube.x - r,
        right: canvasRect.left + cube.x + r,
        top: canvasRect.top + cube.y - r,
        bottom: canvasRect.top + cube.y + r,
      };
      if (rectsOverlap(cubeRect, photoRect, 4)) {
        cube.hasPhoto = true;
        console.log('[cubePhoto] KOLIZE', { id: cube.id, cubeRect, photoRect }); // <-- SEM
      }
    }
    cube.draw(ctx);
  }

  cubes = cubes.filter(cube => !cube.isDead);

  requestAnimationFrame(animate);
}

function findHitCubeIndex(clientX, clientY) {
  if (!canvas || cubes.length === 0) return -1;
  const rect = canvas.getBoundingClientRect();
  const mouseX = clientX - rect.left;
  const mouseY = clientY - rect.top;

  for (let i = cubes.length - 1; i >= 0; i--) {
    const cube = cubes[i];
    if (typeof cube.containsPoint === 'function' && cube.containsPoint(mouseX, mouseY)) {
      return i;
    }
  }
  return -1;
}

function isIgnoredTarget(target) {
  return Boolean(
    target?.closest?.('.hex-drop, a, button, [role="button"], input, textarea, select, label, iframe')
  );
}

// Zachytí zásah krychle dřív než ostatní vrstvy a nepustí ho dál
window.addEventListener('pointerdown', (event) => {
  if (isIgnoredTarget(event.target)) return;
  if (findHitCubeIndex(event.clientX, event.clientY) !== -1) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }
}, true);

window.addEventListener('click', (event) => {
  if (isIgnoredTarget(event.target)) return;

  const hitIndex = findHitCubeIndex(event.clientX, event.clientY);
  if (hitIndex === -1) return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  const now = performance.now();
  if (now - lastSplitAt < SPLIT_COOLDOWN_MS) return;

  const cube = cubes[hitIndex];
  const splitChildren = typeof cube.split === 'function' ? cube.split() : null;
  if (Array.isArray(splitChildren) && splitChildren.length === 2) {
    cubes.splice(hitIndex, 1, splitChildren[0], splitChildren[1]);
    keepCubesInsideSafeZone(viewWidth, viewHeight);
  }

  lastSplitAt = now;
  timeScale = Math.min(timeScale, minTimeScale);
  window.dispatchEvent(new CustomEvent('cube:hit', { detail: { count: 1 } }));
}, true);

requestAnimationFrame(animate);