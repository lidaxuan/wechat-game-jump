// extreme-jump/game.js
// 完整重构版：美术/动效/体验/按钮/难度/结算/代码结构/音效（可选）

// -------- Canvas 初始化 --------
const canvas = wx.createCanvas();
const ctx = canvas.getContext('2d');

const sys = wx.getSystemInfoSync();
canvas.width = sys.windowWidth;
canvas.height = sys.windowHeight;

const W = canvas.width;
const H = canvas.height;

// -------- 常量（物理基于 px/s） --------
const GRAVITY = 1200;         // px / s^2
const JUMP_V = -600;          // 初始跳跃速度 px/s (向上为负)
const HORIZONTAL_SPEED = 220; // px / s
const PLATFORM_SPEED_BASE = 60; // px / s 初始下落速度
const EDGE_PADDING = 10;      // 平台两侧边缘容忍区（触边视为未踩中）
const PLATFORM_MIN_W = 64;
const PLATFORM_MAX_W = 160;
const SUPPORT_MIN_OVERLAP = 4; // 认为有支撑的最小像素重叠（可调）
// -------- 难度曲线参数 --------
function platformSpeedForScore(score){
  // 平稳增长：每10分增加 10% 速度，最高 2x
  const factor = 1 + Math.min(1, Math.floor(score/10) * 0.10);
  return PLATFORM_SPEED_BASE * factor;
}

// -------- 计算玩家最大跳高（用于平台间距） --------
const playerMaxJumpHeight = (JUMP_V * JUMP_V) / (2 * GRAVITY); // positive px
const GAP_MIN = Math.floor(0.6 * playerMaxJumpHeight);
const GAP_MAX = Math.ceil(playerMaxJumpHeight);

// -------- 全局状态 --------
let running = false;
let lastTime = 0;
let score = 0;
let bestScore = wx.getStorageSync('bestScore') || 0;
let waitingRestart = false;
let initialPlatform = null;

// -------- 输入（支持多点触控） --------
const inputState = {
  left: false,
  right: false,
  jump: false,
  // mapping from touchId to which button it pressed, to allow multi-touch
  touchMap: {} // id -> 'left'|'right'|'jump'
};

// -------- 声音（可选资源，注释掉也安全） --------
let audioJump = null;
let audioLand = null;
let audioGameOver = null;
try {
  // 若有 assets/jump.mp3 等文件，解注释并放入 assets
  // audioJump = wx.createInnerAudioContext(); audioJump.src = 'assets/jump.mp3';
  // audioLand = wx.createInnerAudioContext(); audioLand.src = 'assets/land.mp3';
  // audioGameOver = wx.createInnerAudioContext(); audioGameOver.src = 'assets/gameover.mp3';
} catch (e) {
  // ignore
}

// -------- 辅助函数 --------
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
function randRange(a,b){ return a + Math.random()*(b-a); }
function round2(n){ return Math.round(n*100)/100; }

// -------- Classes: Player / Platform --------
class Platform {
  constructor(x,y,w,vy){
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = 20;
    this.vy = vy;       // px / s
    this.scored = false; // 是否已为此平台计分
  }
  // 判断 px-center落点是否在平台有效区域
  containsX(cx){
    return cx > this.x + EDGE_PADDING && cx < this.x + this.w - EDGE_PADDING;
  }
  // 判断玩家底部水平范围与平台有效区域的重叠，重叠 >= minOverlap 则认为有支撑
  supportsPlayer(player, minOverlap = SUPPORT_MIN_OVERLAP){
    const left = Math.max(player.x, this.x + EDGE_PADDING);
    const right = Math.min(player.x + player.w, this.x + this.w - EDGE_PADDING);
    return (right - left) >= minOverlap;
  }
  draw(){
    // 圆角 + 渐变 + 细边
    const r = 8;
    const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y+this.h);
    grad.addColorStop(0, 'rgba(255,110,110,0.95)');
    grad.addColorStop(1, 'rgba(255,90,90,0.9)');
    ctx.fillStyle = grad;

    roundRect(ctx, this.x, this.y, this.w, this.h, r, true, false);

    // 细边
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    roundRect(ctx, this.x+0.5, this.y+0.5, this.w-1, this.h-1, r, false, true);
  }
}

class Player {
  constructor(x,y){
    this.x = x;
    this.y = y;
    this.w = 40;
    this.h = 40;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.standPlatform = null;
    // animation
    this.jumpScale = 1; // simple scale for jump squash/stretch
    this.flash = 0; // landing flash timer
  }
  update(dt){
    // horizontal velocity from input
    if(inputState.left && !inputState.right) this.vx = -HORIZONTAL_SPEED;
    else if(inputState.right && !inputState.left) this.vx = HORIZONTAL_SPEED;
    else this.vx = 0;

    // move horizontally
    this.x += this.vx * dt;
    this.x = clamp(this.x, 0, W - this.w);

    // 如果在平台上且横向移动导致水平重叠不足，则立即掉下（更契合“脚踩不住就掉”）
    if (this.onGround && this.standPlatform) {
      if (!this.standPlatform.supportsPlayer(this)) {
        this.onGround = false;
        this.standPlatform = null;
        this.vy = Math.max(this.vy, 0);
      }
    }

    // vertical
    if(this.onGround && this.standPlatform){
      // follow platform down
      this.y += this.standPlatform.vy * dt;
    } else {
      // gravity
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
    }

    // small visual squash when on ground
    if(this.onGround) this.jumpScale = lerp(this.jumpScale, 0.9, 0.12);
    else this.jumpScale = lerp(this.jumpScale, 1.05, 0.12);

    // flash decay
    if(this.flash > 0) this.flash -= dt;
    if(this.flash < 0) this.flash = 0;
  }
  draw(){
    ctx.save();
    // shadow
    const shadowY = this.y + this.h + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, this.x+6, shadowY, this.w-12, 6, 3, true, false);

    // body with glow
    const cx = this.x + this.w/2;
    const cy = this.y + this.h/2;
    ctx.translate(cx, cy);
    ctx.scale(1, this.jumpScale);
    ctx.translate(-cx, -cy);

    // glow
    ctx.beginPath();
    ctx.fillStyle = 'rgba(43,230,167,0.08)';
    ctx.fillRect(this.x-6,this.y-6,this.w+12,this.h+12);
    ctx.closePath();

    // main rect rounded
    ctx.fillStyle = '#2be6a7';
    roundRect(ctx, this.x, this.y, this.w, this.h, 8, true, false);

    // eyes / face
    ctx.fillStyle = '#083';
    ctx.fillRect(this.x + 10, this.y + 12, 6, 6);
    ctx.fillRect(this.x + this.w - 16, this.y + 12, 6, 6);

    // landing flash overlay
    if(this.flash > 0){
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5,this.flash*2)})`;
      roundRect(ctx, this.x, this.y, this.w, this.h, 8, true, false);
    }

    ctx.restore();
  }
  jump(){
    this.vy = JUMP_V;
    this.onGround = false;
    this.standPlatform = null;
    if(audioJump) try{ audioJump.play(); } catch(e){}
  }
  landOn(platform){
    this.vy = 0;
    this.onGround = true;
    this.standPlatform = platform;
    this.flash = 0.25;
    if(audioLand) try{ audioLand.play(); } catch(e){}
  }
}

function lerp(a,b,t){ return a + (b-a)*t; }

// rounded rect helper
function roundRect(ctx, x, y, w, h, r, fill, stroke){
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y,   x+w, y+h, r);
  ctx.arcTo(x+w, y+h, x,   y+h, r);
  ctx.arcTo(x,   y+h, x,   y,   r);
  ctx.arcTo(x,   y,   x+w, y,   r);
  ctx.closePath();
  if(fill) ctx.fill();
  if(stroke) ctx.stroke();
}

// -------- 游戏对象 --------
let player = null;
let platforms = [];

// -------- 初始化/重置逻辑 --------
function reset(){
  running = true;
  lastTime = performance.now();
  score = 0;
  waitingRestart = false;
  platforms = [];

  // initial platform at mid-screen
  const w = Math.floor(randRange(PLATFORM_MIN_W, PLATFORM_MAX_W));
  const x = Math.floor(randRange(20, W - w - 20));
  const y = Math.floor(H/2);
  const vy = platformSpeedForScore(score);

  initialPlatform = new Platform(x,y,w,vy);
  platforms.push(initialPlatform);

  // player stands on initial platform (centered)
  player = new Player(initialPlatform.x + initialPlatform.w/2 - 20, initialPlatform.y - 40);
  player.onGround = true;
  player.standPlatform = initialPlatform;

  // pre-generate a few above to avoid empty screen
  let last = initialPlatform;
  for(let i=0;i<3;i++){
    const gap = Math.floor(randRange(GAP_MIN, GAP_MAX));
    const w2 = Math.floor(randRange(PLATFORM_MIN_W, PLATFORM_MAX_W));
    const x2 = Math.floor(randRange(20, W - w2 - 20));
    const y2 = last.y - gap;
    platforms.push(new Platform(x2, y2, w2, platformSpeedForScore(score)));
    last = platforms[platforms.length - 1];
  }

  // ensure best score loaded
  bestScore = wx.getStorageSync('bestScore') || 0;

  requestAnimationFrame(gameLoop);
}

// -------- 平台生成：基于 lastPlatform.y 和跳高间隔 --------
function tryGeneratePlatform(){
  // 找到当前最上方的平台（y 最小）
  if (!platforms.length) return;
  const top = platforms.reduce((p, c) => (p.y < c.y ? p : c), platforms[0]);
  // 生成上方平台，使得平台之间的垂直间距在 [GAP_MIN, GAP_MAX]
  const gap = Math.floor(randRange(GAP_MIN, GAP_MAX));
  const targetY = top.y - gap;
  // 仅当目标 y 未远远超出顶部时生成，避免一次生成太多（与原逻辑一致）
  if (targetY > -300) {
    const w = Math.floor(randRange(PLATFORM_MIN_W, PLATFORM_MAX_W));
    const x = Math.floor(randRange(20, W - w - 20));
    platforms.push(new Platform(x, targetY, w, platformSpeedForScore(score)));
  }
}

// -------- 碰撞逻辑（严格判定、边缘拒绝、每个平台只计一次分） --------
function resolveCollisions(dt){
  // 使用实际垂直位移（包含站台带动的位移）来判断是否向下并检测落地
  for (let i = 0; i < platforms.length; i++){
    const p = platforms[i];
    const currBottom = player.y + player.h;
    // 实际垂直位移：player.vy * dt 再加上若在站台上则站台的位移
    let verticalDelta = player.vy * dt;
    if (player.onGround && player.standPlatform) verticalDelta += player.standPlatform.vy * dt;
    // 只在实际向下移动时检测落地
    if (verticalDelta <= 0) continue;
    const nextBottom = currBottom + verticalDelta;
    if (currBottom <= p.y + p.h &&
        nextBottom >= p.y &&
        player.x + player.w > p.x &&
        player.x < p.x + p.w) {
      // 使用玩家与平台的水平重叠判定（比单个中心点更鲁棒）
      if (p.supportsPlayer(player)) {
        if (!player.onGround){
          player.landOn(p);
          if (p !== initialPlatform && !p.scored){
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
  // if no landing found, ensure player.onGround false (unless we are following platform which is handled in update)
  // but keep standPlatform reference if still overlapping slightly
}

// -------- 游戏循环 --------
function gameLoop(now){
  if (!running) return;
  if (!now) now = performance.now();
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  // cap dt
  if (dt > 0.05) dt = 0.05;

  // update player
  player.update(dt);

  // resolve collisions (uses player.vy and dt)
  resolveCollisions(dt);

  // update platforms (y += vy * dt)
  for (let p of platforms){
    p.vy = platformSpeedForScore(score); // adjust vy with difficulty
    p.y += p.vy * dt;
  }

  // if player is standing on a platform, ensure follow up already handled by player.update

  // remove off-screen platforms (completely below screen)
  platforms = platforms.filter(p => p.y < H + p.h);

  // generate more platforms if top-most not too far above
  // ensure we always have a few platforms above
  while (platforms.length < 6){
    tryGeneratePlatform();
  }

  // death check
  if (player.y > H){
    // game over
    running = false;
    doGameOver();
    return;
  }

  // render
  render();

  requestAnimationFrame(gameLoop);
}

// -------- 渲染函数（包含 UI、按钮高亮） --------
function render(){
  // clear
  ctx.clearRect(0,0,W,H);

  // background gradient + subtle stars
  const bg = ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0, '#041022');
  bg.addColorStop(1, '#071022');
  ctx.fillStyle = bg;
  ctx.fillRect(0,0,W,H);

  // subtle parallax stars (cheap)
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#fff';
  // some pseudo-random static dots
  for (let i=0;i<30;i++){
    const sx = (i*47) % W;
    const sy = ((i*83) % H) * 0.6;
    ctx.fillRect(sx, sy, 1,1);
  }
  ctx.globalAlpha = 1;

  // draw platforms sorted by y
  platforms.sort((a,b)=> a.y - b.y);
  for (let p of platforms) p.draw();

  // draw player
  player.draw();

  // HUD: score, best
  ctx.fillStyle = '#cfe7ff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`分数: ${score}`, 12, 28);
  ctx.fillText(`最高: ${bestScore}`, 12, 54);

  // draw virtual buttons with press feedback
  drawButtons();
}

const btnSize = 72;
const btnMargin = 20;

const btnLeft = {
  x: btnMargin,
  y: H - btnSize - btnMargin,
  w: btnSize,
  h: btnSize
};

const btnRight = {
  x: btnMargin + btnSize + 16,
  y: H - btnSize - btnMargin,
  w: btnSize,
  h: btnSize
};

const btnJump = {
  x: W - btnSize - btnMargin,
  y: H - btnSize - btnMargin,
  w: btnSize,
  h: btnSize
};

function drawButtons(){
  // left button
  drawButton(btnLeft, '◀', inputState.left);
  drawButton(btnRight, '▶', inputState.right);
  drawButton(btnJump, '跳', inputState.jump, '#00ff88');
}

function drawButton(btn, label, pressed, color){
  ctx.save();
  ctx.globalAlpha = pressed ? 0.95 : 0.75;
  ctx.fillStyle = color || 'rgba(255,255,255,0.14)';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14, true, false);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, btn.x + btn.w/2, btn.y + btn.h/2);
  ctx.restore();
}

// -------- 游戏结束处理 / 结算页 --------
function doGameOver(){
  try { if(audioGameOver) audioGameOver.play(); } catch(e){}

  // save best
  if (score > bestScore){
    bestScore = score;
    wx.setStorageSync('bestScore', bestScore);
  }

  // draw overlay
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0,0,W,H);

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '28px sans-serif';
  ctx.fillText('游戏结束', W/2, H/2 - 60);

  ctx.font = '22px sans-serif';
  ctx.fillText(`本局: ${score}`, W/2, H/2 - 20);
  ctx.fillText(`最高: ${bestScore}`, W/2, H/2 + 14);

  // restart hint
  ctx.font = '18px sans-serif';
  ctx.fillText('点击“再来一局”或触屏任意处重来', W/2, H/2 + 60);

  // draw buttons: retry / share
  const btnW = 140, btnH = 42;
  const bx = (W - btnW) / 2;
  const by = H/2 + 90;
  // retry
  ctx.fillStyle = '#2b8cff';
  roundRect(ctx, bx, by, btnW, btnH, 8, true, false);
  ctx.fillStyle = '#fff';
  ctx.font = '18px sans-serif';
  ctx.fillText('再来一局', bx + btnW/2, by + btnH/2 + 6);

  // share small button right below
  const sx = bx, sy = by + 60;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, sx, sy, btnW, btnH, 8, true, false);
  ctx.fillStyle = '#fff';
  ctx.fillText('分享挑战', sx + btnW/2, sy + btnH/2);

  waitingRestart = true;
}

// -------- 触摸事件：按键映射（支持多指） --------
wx.onTouchStart((e)=>{
  if (waitingRestart){
    waitingRestart = false;
    reset();
    return;
  }

  for (const t of e.touches){
    const id = t.identifier;
    const x = t.clientX;
    const y = t.clientY;
    // check left
    if (x >= btnLeft.x && x <= btnLeft.x + btnLeft.w && y >= btnLeft.y && y <= btnLeft.y + btnLeft.h){
      inputState.touchMap[id] = 'left';
      inputState.left = true;
      continue;
    }
    // check right
    if (x >= btnRight.x && x <= btnRight.x + btnRight.w && y >= btnRight.y && y <= btnRight.y + btnRight.h){
      inputState.touchMap[id] = 'right';
      inputState.right = true;
      continue;
    }
    // check jump
    if (x >= btnJump.x && x <= btnJump.x + btnJump.w && y >= btnJump.y && y <= btnJump.y + btnJump.h){
      inputState.touchMap[id] = 'jump';
      inputState.jump = true;
      // do jump action immediately (only if on ground)
      if (player.onGround){
        player.jump();
      }
      continue;
    }
    // elsewhere on screen: optional, treat as jump tap
    // (commented out to avoid accidental jumps)
    // if (y > H*0.3) { player.jump(); }
  }
});

wx.onTouchEnd((e)=>{
  // touches removed are in e.changedTouches
  for (const t of e.changedTouches){
    const id = t.identifier;
    const which = inputState.touchMap[id];
    if (!which) continue;
    // release mapping
    if (which === 'left') inputState.left = false;
    if (which === 'right') inputState.right = false;
    if (which === 'jump') inputState.jump = false;
    delete inputState.touchMap[id];
  }
  // If no active touches mapped to left/right, ensure false
  const stillLeft = Object.values(inputState.touchMap).includes('left');
  const stillRight = Object.values(inputState.touchMap).includes('right');
  inputState.left = stillLeft;
  inputState.right = stillRight;
});

// -------- 键盘支持（方便PC调试） --------
wx.onKeyDown && wx.onKeyDown((e) => {
  if (e.key === 'ArrowLeft') inputState.left = true;
  if (e.key === 'ArrowRight') inputState.right = true;
  if (e.key === ' ' || e.key === 'ArrowUp') { if (player.onGround) player.jump(); }
});
wx.onKeyUp && wx.onKeyUp((e) => {
  if (e.key === 'ArrowLeft') inputState.left = false;
  if (e.key === 'ArrowRight') inputState.right = false;
});

// -------- 分享/导出（小游戏环境） --------
function shareScore(){
  const text = `我在《极限跳跃》坚持了 ${score} 秒 / 得到 ${score} 分，来挑战我！`;
  try {
    if (wx.shareAppMessage) {
      wx.shareAppMessage({ title: text, imageUrl: '' });
    } else if (navigator && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      wx.showModal && wx.showModal({ title: '已复制', content: '挑战文案已复制到剪贴板' });
    }
  } catch(e){}
}

// -------- 启动游戏 --------
reset();
