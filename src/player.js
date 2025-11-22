// Player 类
const { GRAVITY, JUMP_V, HORIZONTAL_SPEED } = require('./constants');
const { lerp, roundRect } = require('./utils');

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 40;
    this.h = 40;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.standPlatform = null;
    this.jumpScale = 1;
    this.flash = 0;
  }

  update(dt, inputState) {
    if (inputState.left && !inputState.right) this.vx = -HORIZONTAL_SPEED;
    else if (inputState.right && !inputState.left) this.vx = HORIZONTAL_SPEED;
    else this.vx = 0;

    this.x += this.vx * dt;
    // caller will clamp x against W

    if (this.onGround && this.standPlatform) {
      if (!this.standPlatform.supportsPlayer(this)) {
        this.onGround = false;
        this.standPlatform = null;
        this.vy = Math.max(this.vy, 0);
      }
    }

    if (this.onGround && this.standPlatform) {
      this.y += this.standPlatform.vy * dt;
    } else {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
    }

    if (this.onGround) this.jumpScale = lerp(this.jumpScale, 0.9, 0.12);
    else this.jumpScale = lerp(this.jumpScale, 1.05, 0.12);

    if (this.flash > 0) this.flash -= dt;
    if (this.flash < 0) this.flash = 0;
  }

  draw(ctx) {
    ctx.save();
    const shadowY = this.y + this.h + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, this.x + 6, shadowY, this.w - 12, 6, 3, true, false);

    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    ctx.translate(cx, cy);
    ctx.scale(1, this.jumpScale);
    ctx.translate(-cx, -cy);

    ctx.beginPath();
    ctx.fillStyle = 'rgba(43,230,167,0.08)';
    ctx.fillRect(this.x - 6, this.y - 6, this.w + 12, this.h + 12);
    ctx.closePath();

    ctx.fillStyle = '#2be6a7';
    roundRect(ctx, this.x, this.y, this.w, this.h, 8, true, false);

    ctx.fillStyle = '#083';
    ctx.fillRect(this.x + 10, this.y + 12, 6, 6);
    ctx.fillRect(this.x + this.w - 16, this.y + 12, 6, 6);

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, this.flash * 2)})`;
      roundRect(ctx, this.x, this.y, this.w, this.h, 8, true, false);
    }

    ctx.restore();
  }

  jump() {
    this.vy = JUMP_V;
    this.onGround = false;
    this.standPlatform = null;
  }

  landOn(platform) {
    this.vy = 0;
    this.onGround = true;
    this.standPlatform = platform;
    this.flash = 0.25;
  }
}

module.exports = Player;