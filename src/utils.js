// 辅助函数
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function randRange(a, b) { return a + Math.random() * (b - a); }
function round2(n) { return Math.round(n * 100) / 100; }
function lerp(a, b, t) { return a + (b - a) * t; }

function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// Platform 类
const { EDGE_PADDING, SUPPORT_MIN_OVERLAP } = require('./constants');

class Platform {
  constructor(x, y, w, vy) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = 20;
    this.vy = vy;
    this.scored = false;
  }

  containsX(cx) {
    return cx > this.x + EDGE_PADDING && cx < this.x + this.w - EDGE_PADDING;
  }

  supportsPlayer(player, minOverlap = SUPPORT_MIN_OVERLAP) {
    const left = Math.max(player.x, this.x + EDGE_PADDING);
    const right = Math.min(player.x + player.w, this.x + this.w - EDGE_PADDING);
    return (right - left) >= minOverlap;
  }

  draw(ctx) {
    const r = 8;
    const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
    grad.addColorStop(0, 'rgba(255,110,110,0.95)');
    grad.addColorStop(1, 'rgba(255,90,90,0.9)');
    ctx.fillStyle = grad;
    roundRect(ctx, this.x, this.y, this.w, this.h, r, true, false);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    roundRect(ctx, this.x + 0.5, this.y + 0.5, this.w - 1, this.h - 1, r, false, true);
  }
}

module.exports = { clamp, randRange, round2, lerp, roundRect, Platform };