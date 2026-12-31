/**
 * Generates the Praana app icon: deep cosmos background with a teal
 * breath-ring, concentric aurora halos, and a central radiant orb.
 * Output: assets/images/icon.png (1024×1024) + splash-icon.png (512×512)
 */
const Jimp = require('jimp');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'assets', 'images');

// ── Draw helpers ─────────────────────────────────────────────────────────────

function hexToRgba(hex, a = 255) {
  const n = parseInt(hex.replace('#', ''), 16);
  return Jimp.rgbaToInt((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff, a);
}

function drawCircleOutline(img, cx, cy, r, color, thickness = 1) {
  for (let t = 0; t < thickness; t++) {
    const rr = r - t;
    for (let angle = 0; angle < 360; angle += 0.3) {
      const rad = (angle * Math.PI) / 180;
      const x = Math.round(cx + rr * Math.cos(rad));
      const y = Math.round(cy + rr * Math.sin(rad));
      if (x >= 0 && x < img.bitmap.width && y >= 0 && y < img.bitmap.height)
        img.setPixelColor(color, x, y);
    }
  }
}

function drawFilledCircle(img, cx, cy, r, color) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r * r) {
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && x < img.bitmap.width && y >= 0 && y < img.bitmap.height)
          img.setPixelColor(color, x, y);
      }
    }
  }
}

function blendPixel(img, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= img.bitmap.width || y >= img.bitmap.height) return;
  const existing = Jimp.intToRGBA(img.getPixelColor(x, y));
  const af = a / 255;
  const nr = Math.round(existing.r * (1 - af) + r * af);
  const ng = Math.round(existing.g * (1 - af) + g * af);
  const nb = Math.round(existing.b * (1 - af) + b * af);
  img.setPixelColor(Jimp.rgbaToInt(nr, ng, nb, 255), x, y);
}

function drawGlowCircle(img, cx, cy, r, hexColor, alpha = 180, glowRadius = 40) {
  const n = parseInt(hexColor.replace('#', ''), 16);
  const cr = (n >> 16) & 0xff, cg = (n >> 8) & 0xff, cb = n & 0xff;
  for (let dy = -r - glowRadius; dy <= r + glowRadius; dy++) {
    for (let dx = -r - glowRadius; dx <= r + glowRadius; dx++) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= r) {
        blendPixel(img, cx + dx, cy + dy, cr, cg, cb, alpha);
      } else if (dist <= r + glowRadius) {
        const falloff = 1 - (dist - r) / glowRadius;
        blendPixel(img, cx + dx, cy + dy, cr, cg, cb, Math.round(alpha * falloff * 0.5));
      }
    }
  }
}

function drawLine(img, x1, y1, x2, y2, color, thickness = 2) {
  const dx = x2 - x1, dy = y2 - y1;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x1 + dx * t);
    const y = Math.round(y1 + dy * t);
    for (let tx = -Math.floor(thickness/2); tx <= Math.floor(thickness/2); tx++)
      for (let ty = -Math.floor(thickness/2); ty <= Math.floor(thickness/2); ty++)
        if (x+tx >= 0 && y+ty >= 0 && x+tx < img.bitmap.width && y+ty < img.bitmap.height)
          img.setPixelColor(color, x+tx, y+ty);
  }
}

// ── Radial gradient background ───────────────────────────────────────────────
function fillRadialGradient(img, size) {
  const cx = size / 2, cy = size / 2;
  const maxR = size * 0.72;
  img.scan(0, 0, size, size, function(x, y, idx) {
    const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
    const t = Math.min(d / maxR, 1);
    // Center: deep violet #12103a → Edge: near-black #07071a
    const r = Math.round(0x12 * (1 - t) + 0x07 * t);
    const g = Math.round(0x10 * (1 - t) + 0x07 * t);
    const b = Math.round(0x3a * (1 - t) + 0x1a * t);
    this.bitmap.data[idx]     = r;
    this.bitmap.data[idx + 1] = g;
    this.bitmap.data[idx + 2] = b;
    this.bitmap.data[idx + 3] = 255;
  });
}

// ── Mandala petal petals ──────────────────────────────────────────────────────
function drawMandala(img, cx, cy, size) {
  const teal   = '#4dd0e1', violet = '#ce93d8', sage = '#81c784';
  const tealC  = hexToRgba(teal,   220);
  const violetC= hexToRgba(violet, 180);
  const sageC  = hexToRgba(sage,   160);
  const white  = Jimp.rgbaToInt(255, 255, 255, 60);

  const R = size * 0.38;

  // Outer ring — teal
  drawCircleOutline(img, cx, cy, R, tealC, 3);
  // Middle ring — violet
  drawCircleOutline(img, cx, cy, R * 0.72, violetC, 2);
  // Inner ring — sage
  drawCircleOutline(img, cx, cy, R * 0.44, sageC, 2);

  // 8 spokes
  for (let i = 0; i < 8; i++) {
    const angle = (i * 45 * Math.PI) / 180;
    const x1 = cx + Math.cos(angle) * R * 0.44;
    const y1 = cy + Math.sin(angle) * R * 0.44;
    const x2 = cx + Math.cos(angle) * R;
    const y2 = cy + Math.sin(angle) * R;
    drawLine(img, x1, y1, x2, y2, i % 2 === 0 ? tealC : violetC, 2);
  }

  // 8 petal dots on outer ring
  for (let i = 0; i < 8; i++) {
    const angle = (i * 45 * Math.PI) / 180;
    const x = Math.round(cx + Math.cos(angle) * R);
    const y = Math.round(cy + Math.sin(angle) * R);
    drawGlowCircle(img, x, y, size * 0.028, teal, 200, 16);
  }

  // 8 smaller dots on middle ring
  for (let i = 0; i < 8; i++) {
    const angle = ((i * 45 + 22.5) * Math.PI) / 180;
    const x = Math.round(cx + Math.cos(angle) * R * 0.72);
    const y = Math.round(cy + Math.sin(angle) * R * 0.72);
    drawFilledCircle(img, x, y, size * 0.016, violetC);
  }

  // Central glow orb
  drawGlowCircle(img, cx, cy, size * 0.10, teal, 160, size * 0.08);
  drawGlowCircle(img, cx, cy, size * 0.05, '#ffffff', 200, size * 0.04);

  // Very subtle outer decorative ring
  drawCircleOutline(img, cx, cy, R * 1.08, white, 1);
}

// ── ☯ symbol drawn geometrically ─────────────────────────────────────────────
function drawYinYang(img, cx, cy, size) {
  const teal   = '#4dd0e1';
  const violet = '#ce93d8';
  const r = size * 0.12;

  // Top half S-curve circle — teal
  drawGlowCircle(img, cx, Math.round(cy - r * 0.5), r * 0.5, teal, 190, 10);
  // Bottom half S-curve circle — violet
  drawGlowCircle(img, cx, Math.round(cy + r * 0.5), r * 0.5, violet, 190, 10);
  // Small dots
  drawFilledCircle(img, cx, Math.round(cy - r * 0.5), r * 0.14, hexToRgba(violet, 220));
  drawFilledCircle(img, cx, Math.round(cy + r * 0.5), r * 0.14, hexToRgba(teal, 220));
  // Outer circle
  drawCircleOutline(img, cx, cy, r, hexToRgba('#ffffff', 120), 2);
}

// ── Praana icon: breath rings + aurora halos ─────────────────────────────────
function drawPraanaIcon(img, cx, cy, size) {
  const teal   = '#4dd0e1';
  const violet = '#ce93d8';
  const blue   = '#7986cb';
  const tealC  = hexToRgba(teal,   230);
  const violetC= hexToRgba(violet, 160);
  const blueC  = hexToRgba(blue,   120);

  const R = size * 0.36;

  // Three concentric breath rings (teal → violet → blue)
  drawCircleOutline(img, cx, cy, R,        tealC,   4);
  drawCircleOutline(img, cx, cy, R * 0.74, violetC, 3);
  drawCircleOutline(img, cx, cy, R * 0.50, blueC,   2);

  // 6 equidistant dots on outer ring (breath points)
  for (let i = 0; i < 6; i++) {
    const angle = (i * 60 * Math.PI) / 180;
    const x = Math.round(cx + Math.cos(angle) * R);
    const y = Math.round(cy + Math.sin(angle) * R);
    drawGlowCircle(img, x, y, size * 0.022, teal, 210, 14);
  }

  // 6 smaller dots on middle ring (offset 30°)
  for (let i = 0; i < 6; i++) {
    const angle = ((i * 60 + 30) * Math.PI) / 180;
    const x = Math.round(cx + Math.cos(angle) * R * 0.74);
    const y = Math.round(cy + Math.sin(angle) * R * 0.74);
    drawFilledCircle(img, x, y, size * 0.012, violetC);
  }

  // Central radiant orb — large teal glow + bright white core
  drawGlowCircle(img, cx, cy, size * 0.13, teal, 170, size * 0.10);
  drawGlowCircle(img, cx, cy, size * 0.07, '#ffffff', 220, size * 0.05);
  drawGlowCircle(img, cx, cy, size * 0.03, '#ffffff', 255, size * 0.02);

  // Subtle outer decorative ring
  drawCircleOutline(img, cx, cy, R * 1.10, hexToRgba('#ffffff', 30), 1);

  // Four diagonal spokes connecting inner to outer ring (graceful, not busy)
  for (let i = 0; i < 4; i++) {
    const angle = ((i * 90 + 45) * Math.PI) / 180;
    const x1 = cx + Math.cos(angle) * R * 0.50;
    const y1 = cy + Math.sin(angle) * R * 0.50;
    const x2 = cx + Math.cos(angle) * R;
    const y2 = cy + Math.sin(angle) * R;
    drawLine(img, x1, y1, x2, y2, i % 2 === 0 ? tealC : violetC, 2);
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function generate(size, filename) {
  const img = new Jimp(size, size, 0x000000ff);
  const cx = size / 2, cy = size / 2;

  fillRadialGradient(img, size);
  drawPraanaIcon(img, cx, cy, size);

  const outPath = path.join(OUT_DIR, filename);
  await img.writeAsync(outPath);
  console.log(`✓ ${outPath} (${size}×${size})`);
}

(async () => {
  await generate(1024, 'icon.png');
  await generate(512,  'splash-icon.png');
  await generate(1024, 'android-icon-foreground.png');
  console.log('All icons generated.');
})();
