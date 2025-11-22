// 常量定义
const GRAVITY = 1200;
const JUMP_V = -600;
const HORIZONTAL_SPEED = 220;
const PLATFORM_SPEED_BASE = 60;
const EDGE_PADDING = 10;
const PLATFORM_MIN_W = 64;
const PLATFORM_MAX_W = 160;
const SUPPORT_MIN_OVERLAP = 4;

function platformSpeedForScore(score) {
  const factor = 1 + Math.min(1, Math.floor(score / 10) * 0.10);
  return PLATFORM_SPEED_BASE * factor;
}

const playerMaxJumpHeight = (JUMP_V * JUMP_V) / (2 * GRAVITY);
const GAP_MIN = Math.floor(0.6 * playerMaxJumpHeight);
const GAP_MAX = Math.ceil(playerMaxJumpHeight);

module.exports = {
  GRAVITY, JUMP_V, HORIZONTAL_SPEED, PLATFORM_SPEED_BASE,
  EDGE_PADDING, PLATFORM_MIN_W, PLATFORM_MAX_W, SUPPORT_MIN_OVERLAP,
  platformSpeedForScore, playerMaxJumpHeight, GAP_MIN, GAP_MAX
};