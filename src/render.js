// 渲染逻辑
const { roundRect } = require('./utils');

const btnSize = 72;
const btnMargin = 20;

function createButtonRects(W, H) {
  return {
    left: { x: btnMargin, y: H - btnSize - btnMargin - 80, w: btnSize, h: btnSize },
    right: { x: btnMargin + btnSize + 16, y: H - btnSize - btnMargin - 80, w: btnSize, h: btnSize },
    jump: { x: W - btnSize - btnMargin, y: H - btnSize - btnMargin - 80, w: btnSize, h: btnSize }
  };
}

function render(ctx, W, H, platforms, player, score, bestScore, inputState, btnRects) {
  ctx.clearRect(0, 0, W, H);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#041022');
  bg.addColorStop(1, '#071022');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 30; i++) {
    const sx = (i * 47) % W;
    const sy = ((i * 83) % H) * 0.6;
    ctx.fillRect(sx, sy, 1, 1);
  }
  ctx.globalAlpha = 1;

  platforms.sort((a, b) => a.y - b.y);
  for (let p of platforms) p.draw(ctx);

  player.draw(ctx);

  ctx.fillStyle = '#cfe7ff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`分数: ${score}`, 12, 28);
  ctx.fillText(`最高: ${bestScore}`, 12, 54);

  drawButtons(ctx, btnRects, inputState);
}

function drawButtons(ctx, btnRects, inputState) {
  drawButton(ctx, btnRects.left, '◀', inputState.left);
  drawButton(ctx, btnRects.right, '▶', inputState.right);
  drawButton(ctx, btnRects.jump, '跳', inputState.jump, '#00ff88');
}

function drawButton(ctx, btn, label, pressed, color) {
  ctx.save();
  ctx.globalAlpha = pressed ? 0.95 : 0.75;
  ctx.fillStyle = color || 'rgba(255,255,255,0.14)';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14, true, false);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  ctx.restore();
}

function renderGameOver(ctx, W, H, score, bestScore) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '28px sans-serif';
  ctx.fillText('游戏结束', W / 2, H / 2 - 60);

  ctx.font = '22px sans-serif';
  ctx.fillText(`本局: ${score}`, W / 2, H / 2 - 20);
  ctx.fillText(`最高: ${bestScore}`, W / 2, H / 2 + 14);

  ctx.font = '18px sans-serif';
  ctx.fillText('点击"再来一局"或触屏任意处重来', W / 2, H / 2 + 60);

  const btnW = 140, btnH = 42;
  const bx = (W - btnW) / 2;
  const by = H / 2 + 90;
  ctx.fillStyle = '#2b8cff';
  roundRect(ctx, bx, by, btnW, btnH, 8, true, false);
  ctx.fillStyle = '#fff';
  ctx.font = '18px sans-serif';
  ctx.fillText('再来一局', bx + btnW / 2, by + btnH / 2 + 6);

  const sx = bx, sy = by + 60;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, sx, sy, btnW, btnH, 8, true, false);
  ctx.fillStyle = '#fff';
  ctx.fillText('分享挑战', sx + btnW / 2, sy + btnH / 2);
}
function renderGameStrat(ctx, W, H) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);

  const btnW = 140, btnH = 42;
  const bx = (W - btnW) / 2;
  const by = H / 2 ;
  ctx.fillStyle = '#2b8cff';
  roundRect(ctx, bx, by, btnW, btnH, 8, true, false);
  ctx.fillStyle = '#fff';
  ctx.font = '18px sans-serif';
  ctx.fillText('开始游戏', bx + btnW / 4, by + btnH / 2 + 6);

}

module.exports = { createButtonRects, render, renderGameOver, renderGameStrat };