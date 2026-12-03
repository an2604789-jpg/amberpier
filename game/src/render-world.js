// 港口世界 2.5D 渲染器：晴朗海面、灯塔、蒸汽渡轮、栈桥、12 格地块与 6 种建筑剪影
import { BUILDINGS, PALETTE, WORLD } from './config.js';
import { hasInputsForBuilding } from './economy.js';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSeaAndHorizon(ctx, time) {
  const seaGrad = ctx.createLinearGradient(0, 0, 0, WORLD.HEIGHT);
  seaGrad.addColorStop(0, PALETTE.seaDeep);
  seaGrad.addColorStop(0.32, PALETTE.seaMid);
  seaGrad.addColorStop(0.75, PALETTE.seaBright);
  seaGrad.addColorStop(1, '#2095a8');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

  // 远景海岸岬角剪影
  ctx.fillStyle = 'rgba(18, 86, 102, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(180, 62, 390, 88);
  ctx.quadraticCurveTo(640, 108, 910, 74);
  ctx.quadraticCurveTo(1120, 56, 1280, 86);
  ctx.lineTo(1280, 120);
  ctx.lineTo(0, 120);
  ctx.closePath();
  ctx.fill();

  // 日光海浪高光条纹
  ctx.lineCap = 'round';
  for (let row = 0; row < 15; row += 1) {
    const baseY = 76 + row * 44;
    ctx.strokeStyle = row % 2 === 0 ? 'rgba(225, 252, 255, 0.22)' : 'rgba(255, 244, 198, 0.14)';
    ctx.lineWidth = 2.2;
    for (let col = 0; col < 6; col += 1) {
      const drift = ((time * (14 + (row % 3) * 4) + col * 240 + row * 77) % (WORLD.WIDTH + 160)) - 100;
      const waveLen = 36 + ((row + col) % 3) * 18;
      const bob = Math.sin(time * 1.8 + row + col) * 2.5;
      ctx.beginPath();
      ctx.moveTo(drift, baseY + bob);
      ctx.quadraticCurveTo(drift + waveLen * 0.5, baseY - 3 + bob, drift + waveLen, baseY + bob);
      ctx.stroke();
    }
  }

  // 航道浮标
  for (const [bx, by, phase] of [
    [92, 215, 0],
    [98, 520, 1.8],
  ]) {
    const bob = Math.sin(time * 2.2 + phase) * 3;
    ctx.strokeStyle = 'rgba(225, 252, 255, 0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(bx, by + 11, 14, 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.terracotta;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by + 10 + bob);
    ctx.lineTo(bx + 7, by + 10 + bob);
    ctx.lineTo(bx + 3, by - 8 + bob);
    ctx.lineTo(bx - 3, by - 8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe169';
    ctx.beginPath();
    ctx.arc(bx, by - 10 + bob, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLighthouse(ctx, time) {
  const lx = WORLD.LIGHTHOUSE_X;
  const ly = WORLD.LIGHTHOUSE_Y;

  // 礁石堤岸
  ctx.fillStyle = '#8b7760';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(lx, ly + 42, 64, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#a89378';
  ctx.beginPath();
  ctx.ellipse(lx - 8, ly + 35, 44, 15, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // 旋转灯塔光束
  const beamAngle = -2.4 + Math.sin(time * 0.8) * 0.45;
  ctx.save();
  ctx.translate(lx, ly - 58);
  ctx.rotate(beamAngle);
  const coneGrad = ctx.createLinearGradient(0, 0, 260, 0);
  coneGrad.addColorStop(0, 'rgba(255, 224, 120, 0.36)');
  coneGrad.addColorStop(1, 'rgba(255, 224, 120, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(260, -48);
  ctx.lineTo(260, 48);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 灯塔塔身（条纹）
  ctx.fillStyle = PALETTE.parchment;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lx - 20, ly + 32);
  ctx.lineTo(lx + 20, ly + 32);
  ctx.lineTo(lx + 12, ly - 48);
  ctx.lineTo(lx - 12, ly - 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 红色警示环带
  ctx.fillStyle = PALETTE.terracotta;
  ctx.beginPath();
  ctx.moveTo(lx - 17, ly + 8);
  ctx.lineTo(lx + 17, ly + 8);
  ctx.lineTo(lx + 15, ly - 12);
  ctx.lineTo(lx - 15, ly - 12);
  ctx.closePath();
  ctx.fill();

  // 灯室与穹顶
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(lx - 15, ly - 54, 30, 6);
  ctx.fillStyle = '#ffe57f';
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillRect(lx - 10, ly - 68, 20, 14);
  ctx.strokeRect(lx - 10, ly - 68, 20, 14);

  ctx.fillStyle = PALETTE.terracotta;
  ctx.beginPath();
  ctx.moveTo(lx - 14, ly - 68);
  ctx.quadraticCurveTo(lx, ly - 88, lx + 14, ly - 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawPierDeck(ctx, time) {
  const { PIER_X, PIER_Y, PIER_W, PIER_H } = WORLD;

  // 码头边缘浪花
  ctx.strokeStyle = 'rgba(235, 253, 255, 0.52)';
  ctx.lineWidth = 4;
  roundRectPath(ctx, PIER_X - 5, PIER_Y - 4, PIER_W + 10, PIER_H + 12, 18);
  ctx.stroke();

  // 栈桥水中立柱阴影与木桩厚度
  ctx.fillStyle = '#6c4d2f';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, PIER_X, PIER_Y + 12, PIER_W, PIER_H + 4, 14);
  ctx.fill();
  ctx.stroke();

  // 主甲板暖色木板底色
  const woodGrad = ctx.createLinearGradient(PIER_X, PIER_Y, PIER_X, PIER_Y + PIER_H);
  woodGrad.addColorStop(0, PALETTE.woodLight);
  woodGrad.addColorStop(0.5, '#e2c595');
  woodGrad.addColorStop(1, PALETTE.woodMid);
  ctx.fillStyle = woodGrad;
  roundRectPath(ctx, PIER_X, PIER_Y, PIER_W, PIER_H, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // 木板纵向纹理线
  ctx.strokeStyle = 'rgba(130, 92, 50, 0.22)';
  ctx.lineWidth = 1.2;
  for (let py = PIER_Y + 16; py < PIER_Y + PIER_H - 10; py += 16) {
    ctx.beginPath();
    ctx.moveTo(PIER_X + 10, py);
    ctx.lineTo(PIER_X + PIER_W - 10, py);
    ctx.stroke();
  }

  // 中央砂岩步行大道（连接渡轮登岸口与 12 个地块）
  ctx.fillStyle = PALETTE.stoneLight;
  ctx.strokeStyle = PALETTE.stoneEdge;
  ctx.lineWidth = 2;
  roundRectPath(ctx, PIER_X + 2, 286, PIER_W - 6, 128, 8);
  ctx.fill();
  ctx.stroke();

  // 中央大道石板拼接纹理
  ctx.strokeStyle = 'rgba(175, 149, 114, 0.35)';
  ctx.lineWidth = 1.2;
  for (let sx = PIER_X + 46; sx < PIER_X + PIER_W - 20; sx += 46) {
    ctx.beginPath();
    ctx.moveTo(sx, 288);
    ctx.lineTo(sx, 412);
    ctx.stroke();
  }

  // 码头系泊木桩与路灯
  const bollards = [
    [PIER_X + 12, PIER_Y + 14],
    [PIER_X + PIER_W - 14, PIER_Y + 14],
    [PIER_X + 12, PIER_Y + PIER_H - 14],
    [PIER_X + PIER_W - 14, PIER_Y + PIER_H - 14],
    [PIER_X + 12, 272],
    [PIER_X + 12, 428],
  ];
  for (const [bx, by] of bollards) {
    ctx.fillStyle = '#5c4028';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 四座海滨露天圆桌与双椅
  for (const table of WORLD.PROMENADE_TABLES) {
    ctx.fillStyle = 'rgba(36, 27, 21, 0.2)';
    ctx.beginPath();
    ctx.ellipse(table.x + 1, table.y + 4, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 左右藤椅
    ctx.fillStyle = '#e7d5b8';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    for (const dx of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(table.x + dx, table.y + 1, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 原木小圆桌与中心遮阳伞立柱
    ctx.fillStyle = '#f8eed9';
    ctx.beginPath();
    ctx.arc(table.x, table.y, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = table.color;
    ctx.beginPath();
    ctx.arc(table.x, table.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 柔和发光灯柱脉冲
  const glowAlpha = 0.16 + Math.sin(time * 2.5) * 0.04;
  for (const lx of [PIER_X + 210, PIER_X + 420, PIER_X + 630]) {
    ctx.fillStyle = `rgba(255, 224, 125, ${glowAlpha})`;
    ctx.beginPath();
    ctx.arc(lx, PIER_Y + 8, 16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFerry(ctx, state, time) {
  const ferry = state.ferry;
  const fx = ferry.x;
  const fy = ferry.y + Math.sin(time * 2.6) * 2.5;

  // 船体尾波
  ctx.strokeStyle = 'rgba(225, 252, 255, 0.42)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(fx - 12, fy + 2, 64, 28, 0, 0.25, Math.PI - 0.25);
  ctx.stroke();

  // 船身阴影
  ctx.fillStyle = 'rgba(18, 60, 74, 0.35)';
  ctx.beginPath();
  ctx.ellipse(fx - 14, fy + 8, 56, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // 渡轮船体（奶油白与陶红涂装）
  ctx.fillStyle = '#fbf6eb';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(fx - 64, fy - 16);
  ctx.lineTo(fx + 14, fy - 22);
  ctx.quadraticCurveTo(fx + 30, fy, fx + 14, fy + 22);
  ctx.lineTo(fx - 64, fy + 16);
  ctx.quadraticCurveTo(fx - 76, fy, fx - 64, fy - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 甲板与驾驶室
  ctx.fillStyle = '#d9583b';
  roundRectPath(ctx, fx - 54, fy - 12, 58, 24, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff5df';
  roundRectPath(ctx, fx - 40, fy - 8, 26, 16, 4);
  ctx.fill();
  ctx.stroke();

  // 黄铜烟囱
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.arc(fx - 4, fy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 靠岸跳板
  if (ferry.phase === 'docked') {
    ctx.fillStyle = '#b98952';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    roundRectPath(ctx, fx + 10, WORLD.DOCK_Y - 12, 24, 24, 3);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSynergyLinks(ctx, state, time) {
  for (const link of state.synergyLinks) {
    const a = state.plots[link.from];
    const b = state.plots[link.to];
    if (!a || !b) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 206, 62, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -time * 16;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEmptySlot(ctx, plot, state, time) {
  const { SLOT_W, SLOT_H } = WORLD;
  const x = plot.x - SLOT_W / 2;
  const y = plot.y - SLOT_H / 2;
  const isHovered = state.hoveredPlotId === plot.id;
  const hasTool = Boolean(state.activeTool);
  const pulse = 0.5 + Math.sin(time * 3 + plot.id) * 0.25;

  // 地块底垫
  ctx.fillStyle = isHovered && hasTool ? 'rgba(232, 247, 232, 0.94)' : 'rgba(251, 244, 228, 0.78)';
  roundRectPath(ctx, x, y, SLOT_W, SLOT_H, 10);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = isHovered && hasTool ? PALETTE.emerald : '#7e6243';
  ctx.lineWidth = isHovered && hasTool ? 2.8 : 2;
  ctx.setLineDash([6, 4]);
  roundRectPath(ctx, x + 1, y + 1, SLOT_W - 2, SLOT_H - 2, 10);
  ctx.stroke();
  ctx.restore();

  // 区域标签（Waterfront Prime / Promenade Hub）
  const isPrime = plot.zone === 'waterfront';
  ctx.fillStyle = isPrime ? '#df9f32' : '#8b7355';
  roundRectPath(ctx, plot.x - 42, y + 7, 84, 17, 6);
  ctx.fill();
  ctx.fillStyle = '#241b15';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isPrime ? 'PRIME +15%' : 'HUB SLOT', plot.x, y + 15.5);

  // 中心 + 建造号角图标
  ctx.fillStyle = isHovered && hasTool ? PALETTE.emerald : `rgba(36, 27, 21, ${0.14 + pulse * 0.06})`;
  ctx.beginPath();
  ctx.arc(plot.x, plot.y + 4, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isHovered && hasTool ? '#ffffff' : '#4f3d2e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(plot.x - 6, plot.y + 4);
  ctx.lineTo(plot.x + 6, plot.y + 4);
  ctx.moveTo(plot.x, plot.y - 2);
  ctx.lineTo(plot.x, plot.y + 10);
  ctx.stroke();

  ctx.fillStyle = isHovered && hasTool ? PALETTE.emerald : '#4a392b';
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(isHovered && hasTool ? `PLACE ${BUILDINGS[state.activeTool].shortName.toUpperCase()}` : '+ BUILD SLOT', plot.x, y + SLOT_H - 13);
}

function drawRoasteryBuilding(ctx, x, y, level) {
  // 底座与露台
  ctx.fillStyle = '#f2e6cf';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 50, y - 22, 100, 56, 8);
  ctx.fill();
  ctx.stroke();

  // 条纹遮阳棚
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#d9583b' : '#fbf6eb';
    ctx.fillRect(x - 48 + i * 19.2, y + 12, 19.2, 14);
  }
  ctx.strokeRect(x - 48, y + 12, 96, 14);

  // 铜色屋顶穹顶
  ctx.fillStyle = '#c85a32';
  ctx.beginPath();
  ctx.roundRect(x - 44, y - 34, 88, 32, 10);
  ctx.fill();
  ctx.stroke();

  // 咖啡烘豆铜壶与烟囱
  ctx.fillStyle = '#e59a3c';
  ctx.beginPath();
  ctx.arc(x - 8, y - 20, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7b4328';
  ctx.fillRect(x + 18, y - 46, 11, 20);
  ctx.strokeRect(x + 18, y - 46, 11, 20);

  if (level >= 2) {
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(x - 36, y - 40, 12, 8);
    ctx.strokeRect(x - 36, y - 40, 12, 8);
  }
  if (level >= 3) {
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(x - 8, y - 20, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCreameryBuilding(ctx, x, y, level) {
  ctx.fillStyle = '#eef6fb';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 48, y - 20, 96, 54, 12);
  ctx.fill();
  ctx.stroke();

  // 冷柜窗口
  ctx.fillStyle = '#8ee0ec';
  roundRectPath(ctx, x - 36, y + 10, 72, 14, 4);
  ctx.fill();
  ctx.stroke();

  // 钴蓝贝壳扇形穹顶
  ctx.fillStyle = '#2b6ca3';
  ctx.beginPath();
  ctx.ellipse(x, y - 16, 44, 24, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 标志性冰淇淋旋转屋顶雕塑
  ctx.fillStyle = '#ff9eb5';
  ctx.beginPath();
  ctx.arc(x, y - 34, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5d6';
  ctx.beginPath();
  ctx.arc(x, y - 44, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (level >= 2) {
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(x - 42, y - 16, 84, 5);
  }
  if (level >= 3) {
    ctx.fillStyle = '#2b6ca3';
    ctx.beginPath();
    ctx.arc(x + 28, y - 24, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBakeryBuilding(ctx, x, y, level) {
  // 红砖主屋
  ctx.fillStyle = '#b95534';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 50, y - 22, 100, 56, 6);
  ctx.fill();
  ctx.stroke();

  // 人字形屋脊瓦片
  ctx.fillStyle = '#e28839';
  ctx.beginPath();
  ctx.moveTo(x - 56, y - 16);
  ctx.lineTo(x, y - 44);
  ctx.lineTo(x + 56, y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 发光弧形窑炉门
  ctx.fillStyle = '#ffb83c';
  ctx.beginPath();
  ctx.arc(x, y + 18, 15, Math.PI, Math.PI * 2);
  ctx.lineTo(x + 15, y + 30);
  ctx.lineTo(x - 15, y + 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 砖石烟囱
  ctx.fillStyle = '#8b3e28';
  ctx.fillRect(x + 20, y - 48, 12, 20);
  ctx.strokeRect(x + 20, y - 48, 12, 20);

  if (level >= 2) {
    ctx.fillStyle = '#fbf6eb';
    ctx.fillRect(x - 40, y - 8, 16, 12);
    ctx.strokeRect(x - 40, y - 8, 16, 12);
  }
  if (level >= 3) {
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(x, y - 27, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTeahouseBuilding(ctx, x, y, level) {
  // 翡翠铁艺玻璃温室
  ctx.fillStyle = '#1e7356';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 52, y - 24, 104, 58, 10);
  ctx.fill();
  ctx.stroke();

  // 半透明亮青玻璃穹顶
  ctx.fillStyle = '#bcefe1';
  roundRectPath(ctx, x - 44, y - 34, 88, 42, 14);
  ctx.fill();
  ctx.stroke();

  // 玻璃窗格肋条与室内盆栽
  ctx.strokeStyle = '#1b5f47';
  ctx.lineWidth = 2;
  for (const gx of [-22, 0, 22]) {
    ctx.beginPath();
    ctx.moveTo(x + gx, y - 34);
    ctx.lineTo(x + gx, y + 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#2d9d68';
  ctx.beginPath();
  ctx.arc(x - 16, y - 8, 9, 0, Math.PI * 2);
  ctx.arc(x + 16, y - 6, 10, 0, Math.PI * 2);
  ctx.fill();

  if (level >= 2) {
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(x, y - 38, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
  }
  if (level >= 3) {
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.arc(x - 36, y + 16, 4.5, 0, Math.PI * 2);
    ctx.arc(x + 36, y + 16, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBistroBuilding(ctx, x, y, level) {
  // 深雪松木与黄铜豪华餐厅
  ctx.fillStyle = '#5a3a2c';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 54, y - 26, 108, 60, 8);
  ctx.fill();
  ctx.stroke();

  // 双铜烟囱
  ctx.fillStyle = '#c88b3a';
  ctx.fillRect(x - 28, y - 48, 10, 22);
  ctx.strokeRect(x - 28, y - 48, 10, 22);
  ctx.fillRect(x + 18, y - 48, 10, 22);
  ctx.strokeRect(x + 18, y - 48, 10, 22);

  // 暖橙露台雨棚
  ctx.fillStyle = '#e09f3e';
  roundRectPath(ctx, x - 48, y + 8, 96, 18, 4);
  ctx.fill();
  ctx.stroke();

  // 暖黄灯光落地窗
  ctx.fillStyle = '#ffe18a';
  roundRectPath(ctx, x - 36, y - 14, 28, 16, 3);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, x + 8, y - 14, 28, 16, 3);
  ctx.fill();
  ctx.stroke();

  if (level >= 2) {
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(x - 42, y - 24, 84, 5);
  }
  if (level >= 3) {
    ctx.fillStyle = '#d9583b';
    ctx.beginPath();
    ctx.arc(x, y - 28, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawGazeboBuilding(ctx, x, y, level, time) {
  // 协同增益范围光环
  const auraR = 66 + Math.sin(time * 2.5) * 4;
  ctx.fillStyle = 'rgba(255, 212, 74, 0.16)';
  ctx.beginPath();
  ctx.arc(x, y, auraR, 0, Math.PI * 2);
  ctx.fill();

  // 六边形石台与黄铜顶篷
  ctx.fillStyle = '#f2e5ca';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const px = x + Math.cos(a) * 46;
    const py = y + 4 + Math.sin(a) * 32;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 八角金色凉亭穹顶
  ctx.fillStyle = '#e5a432';
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 6);
  ctx.quadraticCurveTo(x, y - 52, x + 42, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 亭顶铜尖与垂挂彩灯
  ctx.fillStyle = '#fff5c0';
  ctx.beginPath();
  ctx.arc(x, y - 38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const lampCount = level >= 2 ? 7 : 5;
  for (let i = 0; i < lampCount; i += 1) {
    const lx = x - 34 + (i / (lampCount - 1)) * 68;
    const ly = y - 3 + Math.sin((i / (lampCount - 1)) * Math.PI) * 7;
    ctx.fillStyle = i % 2 === 0 ? '#ffe159' : '#ff9f43';
    ctx.beginPath();
    ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuildingBadgeOverlay(ctx, plot, state) {
  const b = plot.building;
  const spec = BUILDINGS[b.type];
  const x = plot.x;
  const y = plot.y;

  // 左上角等级标签
  ctx.fillStyle = PALETTE.ink;
  roundRectPath(ctx, x - 64, y - 48, 28, 19, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`L${b.level}`, x - 50, y - 38.5);

  // 右上角售价或光环标签
  const tagText = spec.serviceBuilding ? `$${b.price}` : '+AURA';
  ctx.fillStyle = spec.serviceBuilding ? PALETTE.parchment : '#fff1bf';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, x + 22, y - 48, 44, 19, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(tagText, x + 44, y - 38.5);

  // 右侧若存在员工指派，绘制小徽章
  if (b.staffId) {
    const staff = state.staff.find((s) => s.id === b.staffId);
    if (staff) {
      ctx.fillStyle = staff.apron;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x - 24, y - 38.5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 缺货警示徽章
  if (spec.serviceBuilding && !hasInputsForBuilding(state.stock, b.type)) {
    ctx.fillStyle = PALETTE.crimson;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, x - 34, y + 28, 68, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('! NO STOCK', x, y + 37);
  } else if (b.serving && b.serveDuration > 0) {
    const pct = Math.max(0, Math.min(1, 1 - b.serveTimer / b.serveDuration));
    ctx.fillStyle = 'rgba(36, 27, 21, 0.72)';
    roundRectPath(ctx, x - 34, y + 32, 68, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#47d18c';
    roundRectPath(ctx, x - 33, y + 33, 66 * pct, 5, 2);
    ctx.fill();
  }
}

function drawPlotSlot(ctx, plot, state, time) {
  if (!plot.building) {
    drawEmptySlot(ctx, plot, state, time);
    return;
  }

  const b = plot.building;
  const isSelected = state.selectedPlotId === plot.id;
  const isHovered = state.hoveredPlotId === plot.id;

  // 底座阴影与选中高亮框
  if (isSelected || isHovered) {
    ctx.strokeStyle = isSelected ? '#ffd24a' : '#ffffff';
    ctx.lineWidth = isSelected ? 3.5 : 2.2;
    roundRectPath(ctx, plot.x - 71, plot.y - 48, 142, 96, 12);
    ctx.stroke();
  }

  if (b.flash > 0) {
    ctx.fillStyle = `rgba(255, 224, 110, ${b.flash * 0.5})`;
    roundRectPath(ctx, plot.x - 68, plot.y - 45, 136, 90, 10);
    ctx.fill();
  }

  switch (b.type) {
    case 'roastery':
      drawRoasteryBuilding(ctx, plot.x, plot.y, b.level);
      break;
    case 'creamery':
      drawCreameryBuilding(ctx, plot.x, plot.y, b.level);
      break;
    case 'bakery':
      drawBakeryBuilding(ctx, plot.x, plot.y, b.level);
      break;
    case 'teahouse':
      drawTeahouseBuilding(ctx, plot.x, plot.y, b.level);
      break;
    case 'bistro':
      drawBistroBuilding(ctx, plot.x, plot.y, b.level);
      break;
    case 'gazebo':
      drawGazeboBuilding(ctx, plot.x, plot.y, b.level, time);
      break;
    default:
      break;
  }

  drawBuildingBadgeOverlay(ctx, plot, state);
}

/** 渲染完整港口舞台底图与全部 12 块建筑地块 */
export function renderWorld(ctx, state, time) {
  drawSeaAndHorizon(ctx, time);
  drawLighthouse(ctx, time);
  drawPierDeck(ctx, time);
  drawFerry(ctx, state, time);
  drawSynergyLinks(ctx, state, time);

  for (const plot of state.plots) {
    drawPlotSlot(ctx, plot, state, time);
  }
}
