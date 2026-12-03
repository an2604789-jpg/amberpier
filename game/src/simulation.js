// 主时间推进器：日光水波、建筑蒸汽、金币弧线飞入账本、自动补货与日夜轮转
import { BUILDINGS, STOCK_ORDER, WORLD } from './config.js';
import { stepCustomers, stepFerry } from './customers.js';
import { closeDay, orderStock } from './economy.js';
import { stepStaffWork } from './staff.js';

function stepAmbientParticles(state, dt) {
  // 建筑烟囱蒸汽与灯光粒子
  if (state.screen === 'playing' && !state.paused) {
    for (const plot of state.plots) {
      const b = plot.building;
      if (!b) continue;
      b.steamTimer -= dt * state.speed;
      if (b.steamTimer <= 0) {
        if (b.type === 'roastery' || b.type === 'bakery' || b.type === 'bistro') {
          b.steamTimer = state.rng.range(0.38, 0.7);
          state.particles.push({
            x: plot.x + (b.type === 'bistro' ? -18 : 22),
            y: plot.y - 36,
            vx: state.rng.range(4, 14),
            vy: state.rng.range(-24, -14),
            life: 1.15,
            maxLife: 1.15,
            size: state.rng.range(3.5, 6.5),
            color: b.type === 'bakery' ? '#ffe0b5' : '#f7f4ec',
            kind: 'steam',
          });
        } else if (b.type === 'gazebo') {
          b.steamTimer = 0.52;
          state.particles.push({
            x: plot.x + state.rng.range(-48, 48),
            y: plot.y + state.rng.range(-30, 20),
            vx: state.rng.range(-6, 6),
            vy: state.rng.range(-16, -6),
            life: 1.0,
            maxLife: 1.0,
            size: state.rng.range(2, 4),
            color: '#ffd65c',
            kind: 'sparkle',
          });
        }
      }
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  for (const bird of state.birds) {
    bird.x += bird.vx * dt;
    bird.y += bird.vy * dt;
    bird.phase += dt * 4.5;
    if (bird.x > WORLD.WIDTH + 50) bird.x = -50;
    if (bird.x < -50) bird.x = WORLD.WIDTH + 50;
    if (bird.y < 64 || bird.y > 630) bird.vy *= -1;
  }
}

function stepCoinsAndCallouts(state, dt) {
  if (state.cashFlash > 0) state.cashFlash = Math.max(0, state.cashFlash - dt);

  for (let i = state.coins.length - 1; i >= 0; i -= 1) {
    const c = state.coins[i];
    c.t += dt / c.duration;
    if (c.t >= 1) {
      state.cashFlash = 0.35;
      state.coins.splice(i, 1);
      continue;
    }
    const u = Math.max(0, c.t);
    const inv = 1 - u;
    c.x = inv * inv * c.startX + 2 * inv * u * c.ctrlX + u * u * c.targetX;
    c.y = inv * inv * c.startY + 2 * inv * u * c.ctrlY + u * u * c.targetY;
  }

  for (let i = state.callouts.length - 1; i >= 0; i -= 1) {
    const tx = state.callouts[i];
    tx.y += tx.vy * dt;
    tx.life -= dt;
    if (tx.life <= 0) state.callouts.splice(i, 1);
  }

  if (state.toast) {
    state.toast.timer -= dt;
    if (state.toast.timer <= 0) state.toast = null;
  }
}

function stepAutoRestock(state) {
  for (const key of STOCK_ORDER) {
    if (!state.autoRestock[key]) continue;
    const isNeeded = state.plots.some(
      (p) => p.building && Object.hasOwn(BUILDINGS[p.building.type].inputs, key)
    );
    if (isNeeded && state.stock[key] < 14) {
      orderStock(state, key, 'crate');
    }
  }
}

/** 步进整个港口世界状态，支持任意速度倍率与标题背景实时演算 */
export function stepWorld(state, dt, allowBackgroundSim = false) {
  state.time += dt;
  stepAmbientParticles(state, dt);
  stepCoinsAndCallouts(state, dt);

  if (allowBackgroundSim) {
    stepFerry(state, dt);
    stepCustomers(state, dt);
    stepStaffWork(state, dt);
    return;
  }

  if (state.screen !== 'playing' || state.paused) return;

  const simDt = dt * state.speed;
  stepAutoRestock(state);
  stepFerry(state, simDt);
  stepCustomers(state, simDt);
  stepStaffWork(state, simDt);

  state.dayTime += simDt;
  if (state.dayTime >= WORLD.DAY_SECONDS) {
    closeDay(state);
  }
}
