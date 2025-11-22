// 输入处理
const inputState = {
  left: false,
  right: false,
  jump: false,
  touchMap: {}
};

function initInput(W, H, btnLeft, btnRight, btnJump, callbacks, btnStart, btnShare) {
  wx.onTouchStart((e) => {
    if (callbacks.onWaitingRestart && callbacks.onWaitingRestart()) return;

    for (const t of e.touches) {
      const id = t.identifier;
      const x = t.clientX;
      const y = t.clientY;

      // 开始按钮
      if (btnStart && x >= btnStart.x && x <= btnStart.x + btnStart.w && y >= btnStart.y && y <= btnStart.y + btnStart.h) {
        if (callbacks.onStartGame) callbacks.onStartGame();
        return;
      }

      // 分享按钮
      if (btnShare && x >= btnShare.x && x <= btnShare.x + btnShare.w && y >= btnShare.y && y <= btnShare.y + btnShare.h) {
        if (callbacks.onShare) callbacks.onShare();
        return;
      }

      if (x >= btnLeft.x && x <= btnLeft.x + btnLeft.w && y >= btnLeft.y && y <= btnLeft.y + btnLeft.h) {
        inputState.touchMap[id] = 'left';
        inputState.left = true;
        continue;
      }
      if (x >= btnRight.x && x <= btnRight.x + btnRight.w && y >= btnRight.y && y <= btnRight.y + btnRight.h) {
        inputState.touchMap[id] = 'right';
        inputState.right = true;
        continue;
      }
      if (x >= btnJump.x && x <= btnJump.x + btnJump.w && y >= btnJump.y && y <= btnJump.y + btnJump.h) {
        inputState.touchMap[id] = 'jump';
        inputState.jump = true;
        if (callbacks.onJump) callbacks.onJump();
        continue;
      }
    }
  });

  wx.onTouchEnd((e) => {
    for (const t of e.changedTouches) {
      const id = t.identifier;
      const which = inputState.touchMap[id];
      if (!which) continue;
      if (which === 'left') inputState.left = false;
      if (which === 'right') inputState.right = false;
      if (which === 'jump') inputState.jump = false;
      delete inputState.touchMap[id];
    }
    inputState.left = Object.values(inputState.touchMap).includes('left');
    inputState.right = Object.values(inputState.touchMap).includes('right');
  });

  if (wx.onKeyDown) {
    wx.onKeyDown((e) => {
      if (e.key === 'ArrowLeft') inputState.left = true;
      if (e.key === 'ArrowRight') inputState.right = true;
      if ((e.key === ' ' || e.key === 'ArrowUp') && callbacks.onJump) callbacks.onJump();
    });
  }

  if (wx.onKeyUp) {
    wx.onKeyUp((e) => {
      if (e.key === 'ArrowLeft') inputState.left = false;
      if (e.key === 'ArrowRight') inputState.right = false;
    });
  }
}

module.exports = { inputState, initInput };