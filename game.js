// 入口：游戏主逻辑
const Platform = require('./src/platform');
const Player = require('./src/player');
const { clamp, randRange } = require('./src/utils');
const { GRAVITY, JUMP_V, platformSpeedForScore, GAP_MIN, GAP_MAX } = require('./src/constants');
const { inputState, initInput } = require('./src/input');
const { createButtonRects, render, renderGameOver, renderGameStrat } = require('./src/render');

const canvas = wx.createCanvas();
const ctx = canvas.getContext('2d');
const sys = wx.getSystemInfoSync();
canvas.width = sys.windowWidth;
canvas.height = sys.windowHeight;
const W = canvas.width;
const H = canvas.height;

const btnRects = createButtonRects(W, H);

// 开始 & 分享 按钮坐标（要与 render.js 中绘制的位置一致）
const btnStart = { x: (W - 140) / 2, y: H / 2, w: 140, h: 42 };
const btnShare = { x: (W - 140) / 2, y: H / 2 + 150, w: 140, h: 42 };

let running = false;
let lastTime = 0;
let score = 0;
let bestScore = wx.getStorageSync('bestScore') || 0;
let waitingRestart = false;
let gameStarted = false; // 游戏是否已开始
let player = null;
let platforms = [];
let initialPlatform = null;

// 安全的 RAF 封装：优先 wx.requestAnimationFrame，再用全局 requestAnimationFrame，最后 fallback setTimeout
function raf(fn){
  if (typeof wx !== 'undefined' && wx.requestAnimationFrame) return wx.requestAnimationFrame(fn);
  if (typeof requestAnimationFrame !== 'undefined') return requestAnimationFrame(fn);
  return setTimeout(() => fn((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()), 16);
}

function reset() {
  running = true;

  // lastTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  score = 0;
  waitingRestart = false;
  platforms = [];
  
  const w = Math.floor(randRange(64, 160));
  const x = Math.floor(randRange(20, W - w - 20));
  const y = Math.floor(H / 2);
  const vy = platformSpeedForScore(score);
 
  initialPlatform = new Platform(x, y, w, vy);
  platforms.push(initialPlatform);
 
  player = new Player(initialPlatform.x + initialPlatform.w / 2 - 20, initialPlatform.y - 40);
  player.onGround = true;
  player.standPlatform = initialPlatform;

  let last = initialPlatform;
  for (let i = 0; i < 3; i++) {
    const gap = Math.floor(randRange(GAP_MIN, GAP_MAX));
    const w2 = Math.floor(randRange(64, 160));
    const x2 = Math.floor(randRange(20, W - w2 - 20));
    const y2 = last.y - gap;
    platforms.push(new Platform(x2, y2, w2, platformSpeedForScore(score)));
    last = platforms[platforms.length - 1];
  }

  bestScore = wx.getStorageSync('bestScore') || 0;
  raf(gameLoop);
}

function tryGeneratePlatform() {
  if (!platforms.length) return;
  const top = platforms.reduce((p, c) => (p.y < c.y ? p : c), platforms[0]);
  const gap = Math.floor(randRange(GAP_MIN, GAP_MAX));
  const targetY = top.y - gap;
  if (targetY > -300) {
    const w = Math.floor(randRange(64, 160));
    const x = Math.floor(randRange(20, W - w - 20));
    platforms.push(new Platform(x, targetY, w, platformSpeedForScore(score)));
  }
}

function resolveCollisions(dt) {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    const currBottom = player.y + player.h;
    let verticalDelta = player.vy * dt;
    if (player.onGround && player.standPlatform) verticalDelta += player.standPlatform.vy * dt;
    if (verticalDelta <= 0) continue;
    const nextBottom = currBottom + verticalDelta;
    if (currBottom <= p.y + p.h && nextBottom >= p.y && player.x + player.w > p.x && player.x < p.x + p.w) {
      if (p.supportsPlayer(player)) {
        if (!player.onGround) {
          player.landOn(p);
          if (p !== initialPlatform && !p.scored) {
            score += 1;
            p.scored = true;
          }
        } else {
          player.standPlatform = p;
        }
        player.y = p.y - player.h;
        return;
      }
    }
  }
}

function gameLoop(now) {
  if (!running) return;
  if (!now) now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;

  player.update(dt, inputState);
  player.x = clamp(player.x, 0, W - player.w);
  resolveCollisions(dt);

  for (let p of platforms) {
    p.vy = platformSpeedForScore(score);
    p.y += p.vy * dt;
  }

  platforms = platforms.filter(p => p.y < H + p.h);

  while (platforms.length < 6) {
    tryGeneratePlatform();
  }

  if (player.y > H) {
    running = false;
    doGameOver();
    return;
  }

  render(ctx, W, H, platforms, player, score, bestScore, inputState, btnRects);
  raf(gameLoop);
}

function doGameOver() {
  if (score > bestScore) {
    bestScore = score;
    wx.setStorageSync('bestScore', bestScore);
  }
  waitingRestart = true;
  render(ctx, W, H, platforms, player, score, bestScore, inputState, btnRects);
  renderGameOver(ctx, W, H, score, bestScore);
}

function renderStartScreen() {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#041022');
  bg.addColorStop(1, '#071022');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  renderGameStrat(ctx, W, H);
}

initInput(W, H, btnRects.left, btnRects.right, btnRects.jump, {
  onWaitingRestart: () => {
    if (waitingRestart) {
      waitingRestart = false;
      reset();
      return true;
    }
    return false;
  },
  onJump: () => {
    if (player && player.onGround) {
      player.jump();
    }
  },
  onStartGame: () => {
    if (!gameStarted) {
      gameStarted = true;
      reset();
      return true;
    }
    return false;
  },
  onShare: () => {
    if (waitingRestart) {
      wx.shareAppMessage({ title: `我在跳跃游戏得了 ${score} 分！` });
    }
  }
}, btnStart, btnShare);

renderStartScreen();
// reset();
