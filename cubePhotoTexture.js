let photoImg = null;
let photoReady = false;

export function initCubePhotoTexture(src = './fotky/myfoto-square.jpg') {
  const img = new Image();
  img.onload = () => {
    photoReady = img.naturalWidth > 0;
  };
  img.onerror = () => {
    photoReady = false;
    console.warn('[cubePhoto] Nelze načíst:', src);
  };
  img.src = src;
  photoImg = img;
  return img;
}

export function isCubePhotoReady() {
  return Boolean(photoReady && photoImg && photoImg.complete && photoImg.naturalWidth > 0);
}

function drawTri(ctx, img, p0, uv0, p1, uv1, p2, uv2) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const sx0 = uv0[0] * w, sy0 = uv0[1] * h;
  const sx1 = uv1[0] * w, sy1 = uv1[1] * h;
  const sx2 = uv2[0] * w, sy2 = uv2[1] * h;

  const denom = sx0 * (sy1 - sy2) - sy0 * (sx1 - sx2) + sx1 * sy2 - sy1 * sx2;
  if (Math.abs(denom) < 1e-5) return;

  const m11 = (p0.x * (sy1 - sy2) - p0.y * (sx1 - sx2) + p1.x * sy2 - p1.y * sx2) / denom;
  const m12 = (p0.y * (sx1 - sx2) - p0.x * (sy1 - sy2) + p1.y * sx2 - p1.x * sy2) / denom;
  const m21 = (p0.x * (sy2 - sy0) - p0.y * (sx2 - sx0) + p2.x * sy0 - p2.y * sx0) / denom;
  const m22 = (p0.y * (sx2 - sx0) - p0.x * (sy2 - sx0) + p2.y * sx0 - p2.x * sy0) / denom;
  const dx = (p0.x * (sx1 * sy2 - sx2 * sy1) - p1.x * (sx0 * sy2 - sx2 * sy0) + p2.x * (sx0 * sy1 - sx1 * sy0)) / denom;
  const dy = (p0.y * (sx1 * sy2 - sx2 * sy1) - p1.y * (sx0 * sy2 - sx2 * sy0) + p2.y * (sx0 * sy1 - sx1 * sy0)) / denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, dx, dy);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

// Kreslí fotku na 4 promítnuté rohy stěny BEZ backface culling (ať nic nezmizí)
export function drawPhotoOnQuad(ctx, p0, p1, p2, p3, alpha = 0.85) {
  if (!isCubePhotoReady()) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  drawTri(ctx, photoImg, p0, [0, 0], p1, [1, 0], p2, [1, 1]);
  drawTri(ctx, photoImg, p0, [0, 0], p2, [1, 1], p3, [0, 1]);
  ctx.restore();
}

export function rectsOverlap(a, b, pad = 0) {
  if (!a || !b) return false;
  return (
    a.right + pad >= b.left &&
    a.left - pad <= b.right &&
    a.bottom + pad >= b.top &&
    a.top - pad <= b.bottom
  );
}