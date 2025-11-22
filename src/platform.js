const { EDGE_PADDING, SUPPORT_MIN_OVERLAP } = require('./constants');
const { roundRect } = require('./utils');

class Platform {
  constructor(x,y,w,vy){
    this.x = x; this.y = y; this.w = w; this.h = 20;
    this.vy = vy; this.scored = false;
  }
  containsX(cx){ return cx > this.x + EDGE_PADDING && cx < this.x + this.w - EDGE_PADDING; }
  supportsPlayer(player, minOverlap = SUPPORT_MIN_OVERLAP){
    const left = Math.max(player.x, this.x + EDGE_PADDING);
    const right = Math.min(player.x + player.w, this.x + this.w - EDGE_PADDING);
    return (right - left) >= minOverlap;
  }
  draw(ctx){
    const r = 8;
    const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y+this.h);
    grad.addColorStop(0, 'rgba(255,110,110,0.95)');
    grad.addColorStop(1, 'rgba(255,90,90,0.9)');
    ctx.fillStyle = grad;
    roundRect(ctx, this.x, this.y, this.w, this.h, r, true, false);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    roundRect(ctx, this.x+0.5, this.y+0.5, this.w-1, this.h-1, r, false, true);
  }
}
module.exports = Platform;