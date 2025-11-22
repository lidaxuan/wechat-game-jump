// 入口：创建 canvas/ctx，require 其它模块，reset 与 gameLoop
const constants = require('./constants');
const { Player, Platform } = require('./entities');
const input = require('./input');
const renderModule = require('./render');

// init canvas & ctx（与原 reset 中逻辑一致）
const canvas = wx.createCanvas();
const ctx = canvas.getContext('2d');
const sys = wx.getSystemInfoSync();
canvas.width = sys.windowWidth;
canvas.height = sys.windowHeight;
renderModule.init(ctx, canvas.width, canvas.height);

// 全局状态：player/platforms/score...
// reset()、tryGeneratePlatform()、resolveCollisions()、gameLoop() 等都在这里实现，调用 entities/input/render 提供的接口

reset();