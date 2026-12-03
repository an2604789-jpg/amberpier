// 港口动态角色与视觉反馈渲染器：员工、顾客、飞行金币弧线、浮动收益文本与海鸥粒子
import { BUILDINGS, GUEST_TYPES, PALETTE } from './config.js';

function drawStaff(ctx, state) {
  for (const member of state.staff) {
    if (member.assignedPlotId === null) continue;
    const plot = state.plots[member.assignedPlotId];
    if (!plot?.building) continue;

    const bob = Math.sin(member.bobPhase) * 1.4;
    const sx = plot.x - 42;
    const sy = plot.y + 15 + bob;

    // 脚底阴影
    ctx.fillStyle = 'rgba(36, 27, 21, 0.32)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 9, 9.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 员工专职围裙躯干与服务立牌
    ctx.fillStyle = member.apron;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 白色围裙前襟高光
    ctx.fillStyle = '#fff9ec';
    ctx.fillRect(sx - 4, sy - 3, 8, 8);

    // 头部与高顶厨师/咖啡师白帽
    ctx.fillStyle = member.skinTone;
    ctx.beginPath();
    ctx.arc(sx, sy - 9.5, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = member.hat;
    ctx.beginPath();
    ctx.roundRect(sx - 5.5, sy - 20, 11, 8, 4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCarriedItem(ctx, g) {
  if (!g.carriedItem) return;
  const spec = BUILDINGS[g.carriedItem];
  ctx.fillStyle = spec ? spec.color : '#ffd24a';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(g.x + 8, g.y - 3, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawCustomers(ctx, state) {
  const sorted = [...state.customers].sort((a, b) => a.y - b.y);
  for (const g of sorted) {
    const info = GUEST_TYPES[g.archetype] ?? GUEST_TYPES.tourist;
    const bob = Math.sin(g.bobPhase) * (g.state === 'seated' ? 0.5 : 1.9);
    const gx = g.x;
    const gy = g.y + bob;

    // 脚底阴影
    ctx.fillStyle = 'rgba(36, 27, 21, 0.25)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 8, 8.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 躯干与服饰
    ctx.fillStyle = info.color;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(gx, gy, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 头部与客群帽子
    ctx.fillStyle = '#f5d2b3';
    ctx.beginPath();
    ctx.arc(gx, gy - 8.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = info.hat;
    ctx.beginPath();
    ctx.ellipse(gx, gy - 12.8, 6.6, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawCarriedItem(ctx, g);

    // 情绪气泡（★ / ♥ / ! / ⏳）
    if (g.mood && g.moodTimer > 0) {
      const bad = g.mood === '!' || g.mood === '$?' || g.mood === '⏳';
      ctx.fillStyle = bad ? '#fff0ec' : '#fffbe6';
      ctx.strokeStyle = bad ? PALETTE.crimson : PALETTE.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(gx - 11, gy - 32, 22, 15, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bad ? PALETTE.crimson : '#d4820a';
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.mood, gx, gy - 24.5);
    }
  }
}

function drawCoins(ctx, state) {
  for (const c of state.coins) {
    if (c.t < 0) continue;
    const prevT = Math.max(0, c.t - 0.16);
    const inv = 1 - prevT;
    const trailX = inv * inv * c.startX + 2 * inv * prevT * c.ctrlX + prevT * prevT * c.targetX;
    const trailY = inv * inv * c.startY + 2 * inv * prevT * c.ctrlY + prevT * prevT * c.targetY;

    // 金色发光尾迹
    ctx.strokeStyle = 'rgba(255, 224, 90, 0.78)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(trailX, trailY);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();

    // 外圈柔光
    ctx.fillStyle = 'rgba(255, 216, 74, 0.32)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 15, 0, Math.PI * 2);
    ctx.fill();

    // 醒目金币主体与内嵌 $ 徽纹
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = '#854d04';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#854d04';
    ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', c.x, c.y + 0.5);

    ctx.fillStyle = '#fff9cc';
    ctx.beginPath();
    ctx.arc(c.x - 4, c.y - 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCallouts(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const tx of state.callouts) {
    const alpha = Math.max(0, Math.min(1, tx.life / tx.maxLife + 0.25));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(tx.text, tx.x, tx.y);
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.text, tx.x, tx.y);
    ctx.restore();
  }
}

function drawParticlesAndBirds(ctx, state) {
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * (p.kind === 'steam' ? 0.55 : 0.9);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === 'steam' ? 1.5 - alpha * 0.5 : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(255, 252, 245, 0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const b of state.birds) {
    const wing = Math.sin(b.phase) * 4 * b.scale;
    ctx.beginPath();
    ctx.moveTo(b.x - 9 * b.scale, b.y + wing);
    ctx.quadraticCurveTo(b.x - 4 * b.scale, b.y - 4 * b.scale, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 4 * b.scale, b.y - 4 * b.scale, b.x + 9 * b.scale, b.y + wing);
    ctx.stroke();
  }
}

export function renderActors(ctx, state) {
  drawStaff(ctx, state);
  drawCustomers(ctx, state);
  drawParticlesAndBirds(ctx, state);
  drawCoins(ctx, state);
  drawCallouts(ctx, state);
}
