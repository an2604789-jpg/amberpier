// 港口渡轮调度、客群波次生成、排队点单、价格博弈与金币飞向顶部账本动画
import { BUILDINGS, GUEST_TYPES, WORLD } from './config.js';
import {
  consumeInputsForBuilding,
  evaluatePriceAcceptance,
  getRegime,
  hasInputsForBuilding,
  recordLedger,
} from './economy.js';
import { getBuildingStaffBonus } from './staff.js';

function pushFeedback(state, guestLabel, stallName, text, tone) {
  state.recentFeedback.unshift({
    guest: guestLabel,
    stall: stallName,
    text,
    tone,
    day: state.day,
  });
  if (state.recentFeedback.length > 8) state.recentFeedback.length = 8;
}

function pickGuestArchetype(state, regime) {
  const weights = regime.guestWeights;
  const entries = Object.entries(weights);
  const total = entries.reduce((acc, [, w]) => acc + w, 0);
  let roll = state.rng.next() * total;
  for (const [key, w] of entries) {
    roll -= w;
    if (roll <= 0) return key;
  }
  return 'tourist';
}

/** 为抵达码头的顾客挑选最心仪的营业摊位 */
export function chooseTargetStall(state, guest) {
  const regime = getRegime(state.month);
  const typeInfo = GUEST_TYPES[guest.archetype];
  let bestPlot = null;
  let bestScore = -999;

  for (const plot of state.plots) {
    const b = plot.building;
    if (!b) continue;
    const spec = BUILDINGS[b.type];
    if (!spec.serviceBuilding) continue;
    if (b.queue.length >= spec.maxQueue + b.level) continue;

    const regimeDemand = regime.demand[b.type] ?? 1;
    const favBoost = typeInfo.favorites.includes(b.type) ? 1.35 : 0.9;
    const fairRatio = b.price / Math.max(1, spec.basePrice * (1 + (b.level - 1) * 0.2));
    const priceScore = Math.max(0.25, 1.5 - fairRatio * 0.5);
    const queuePenalty = b.queue.length * 0.34;
    const stockFactor = hasInputsForBuilding(state.stock, b.type) ? 1.15 : 0.6;
    const score =
      b.demandMul * regimeDemand * favBoost * priceScore * stockFactor -
      queuePenalty +
      state.rng.range(-0.18, 0.22);

    if (score > bestScore) {
      bestScore = score;
      bestPlot = plot;
    }
  }
  return bestPlot;
}

export function spawnGuest(state, startX, startY) {
  const regime = getRegime(state.month);
  const archetype = pickGuestArchetype(state, regime);
  const info = GUEST_TYPES[archetype];
  const guest = {
    id: `g-${state.nextId}`,
    archetype,
    label: info.label,
    x: startX + state.rng.range(-10, 10),
    y: startY + state.rng.range(-16, 16),
    vx: 0,
    vy: 0,
    speed: state.rng.range(64, 86),
    budgetMul: info.budgetMul * state.rng.range(0.92, 1.1),
    patience: info.patience,
    maxPatience: info.patience,
    state: 'walking',
    targetPlotId: null,
    seatTarget: null,
    seatTimer: 0,
    carriedItem: null,
    mood: null,
    moodTimer: 0,
    bobPhase: state.rng.range(0, Math.PI * 2),
  };
  state.nextId += 1;

  const targetPlot = chooseTargetStall(state, guest);
  if (targetPlot) {
    guest.targetPlotId = targetPlot.id;
    guest.patience += targetPlot.building.patienceBonus;
    guest.maxPatience = guest.patience;
  } else {
    guest.state = 'leaving';
  }
  state.customers.push(guest);
  return guest;
}

/** 驱动渡轮周期靠岸并放出旅客波次 */
export function stepFerry(state, dt) {
  const ferry = state.ferry;
  const regime = getRegime(state.month);
  const gazeboCount = state.plots.filter((p) => p.building?.type === 'gazebo').length;
  const serviceCount = state.plots.filter(
    (p) => p.building && BUILDINGS[p.building.type].serviceBuilding
  ).length;
  const maxGuests = Math.min(34, 12 + serviceCount * 4 + gazeboCount * 3);

  if (ferry.hornFlash > 0) ferry.hornFlash = Math.max(0, ferry.hornFlash - dt);

  if (ferry.phase === 'approaching') {
    ferry.x += (162 - ferry.x) * Math.min(1, dt * 3.2);
    if (Math.abs(162 - ferry.x) < 2) {
      ferry.x = 162;
      ferry.phase = 'docked';
      ferry.timer = 0;
      ferry.hornFlash = 0.7;
      const repFactor = 0.75 + (state.reputation / 100) * 0.85;
      ferry.passengersLeft = Math.max(
        6,
        Math.round((6 + serviceCount * 2.1 + gazeboCount * 1.6) * regime.footfallMul * repFactor)
      );
    }
  } else if (ferry.phase === 'docked') {
    ferry.timer += dt;
    if (ferry.passengersLeft > 0 && ferry.timer >= 0.22 && state.customers.length < maxGuests) {
      ferry.timer = 0;
      ferry.passengersLeft -= 1;
      spawnGuest(state, WORLD.DOCK_X + 10, WORLD.DOCK_Y);
    } else if (ferry.passengersLeft <= 0 && ferry.timer > 0.9) {
      ferry.phase = 'departing';
      ferry.timer = 0;
    }
  } else if (ferry.phase === 'departing') {
    ferry.x -= dt * 68;
    if (ferry.x <= 82) {
      ferry.phase = 'away';
      ferry.timer = 1.1;
    }
  } else {
    ferry.timer -= dt;
    if (ferry.timer <= 0) {
      ferry.phase = 'approaching';
    }
  }
}

function spawnSaleCoinsAndCallout(state, plot, totalAmount, hasTip) {
  const coinCount = totalAmount >= 30 ? 4 : totalAmount >= 18 ? 3 : 2;
  for (let i = 0; i < coinCount; i += 1) {
    state.coins.push({
      startX: plot.x + state.rng.range(-16, 16),
      startY: plot.y - 18,
      x: plot.x,
      y: plot.y - 18,
      ctrlX: plot.x - state.rng.range(45, 130),
      ctrlY: Math.min(plot.y - 95, 110 + state.rng.range(-30, 35)),
      targetX: WORLD.COIN_TARGET_X + state.rng.range(-8, 12),
      targetY: WORLD.COIN_TARGET_Y,
      t: -i * 0.08,
      duration: 0.72 + i * 0.06,
      value: Math.round(totalAmount / coinCount),
    });
  }

  state.callouts.push({
    x: plot.x,
    y: plot.y - 56,
    vy: -26,
    text: hasTip ? `+$${totalAmount} TIP!` : `+$${totalAmount}`,
    color: hasTip ? '#ffd24a' : '#fff6d6',
    life: 1.35,
    maxLife: 1.35,
  });
}

function moveTowards(entity, tx, ty, speed, dt) {
  const dx = tx - entity.x;
  const dy = ty - entity.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed * dt || dist < 1) {
    entity.x = tx;
    entity.y = ty;
    return true;
  }
  entity.x += (dx / dist) * speed * dt;
  entity.y += (dy / dist) * speed * dt;
  return false;
}

function releaseGuestWalkout(state, guest, plot, moodSymbol, feedbackText, lossAmount, lossKey) {
  const b = plot?.building;
  const spec = b ? BUILDINGS[b.type] : null;
  if (b) {
    b.queue = b.queue.filter((id) => id !== guest.id);
    if (b.serving === guest.id) {
      b.serving = null;
      b.serveTimer = 0;
    }
  }
  guest.mood = moodSymbol;
  guest.moodTimer = 2.4;
  guest.state = 'leaving';
  guest.targetPlotId = null;

  state.monthStats.walkouts += 1;
  if (state.monthStats.walkouts % 4 === 0) {
    state.reputation = Math.max(25, state.reputation - 1);
  }
  if (lossKey && lossAmount > 0) {
    state.avoidableLoss[lossKey] += Math.round(lossAmount);
  }
  if (spec) {
    pushFeedback(state, GUEST_TYPES[guest.archetype].label, spec.shortName, feedbackText, 'bad');
  }
}

/** 更新每位顾客的寻路、排队制作、成交扣库、就座与离场 */
export function stepCustomers(state, dt) {
  const regime = getRegime(state.month);

  for (const plot of state.plots) {
    const b = plot.building;
    if (!b) continue;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);

    const spec = BUILDINGS[b.type];
    if (!spec.serviceBuilding) continue;

    // 清理失效队列成员
    b.queue = b.queue.filter((gid) => state.customers.some((c) => c.id === gid && c.state === 'queueing'));

    if (!b.serving && b.queue.length > 0) {
      const nextGuestId = b.queue[0];
      const guest = state.customers.find((c) => c.id === nextGuestId);
      if (!guest) {
        b.queue.shift();
        continue;
      }

      if (!hasInputsForBuilding(state.stock, b.type)) {
        b.queue.shift();
        releaseGuestWalkout(state, guest, plot, '!', 'Sold out!', b.price, 'stockoutSales');
        continue;
      }

      const check = evaluatePriceAcceptance(b, guest, regime);
      if (!check.accepts) {
        b.queue.shift();
        releaseGuestWalkout(
          state,
          guest,
          plot,
          '$?',
          `Too pricey ($${b.price})`,
          b.price,
          'overpriceWalkouts'
        );
        continue;
      }

      b.serving = guest.id;
      const staffBonus = getBuildingStaffBonus(state, plot);
      b.serveTimer = spec.serveTime / staffBonus.speedMul;
      b.serveDuration = b.serveTimer;
    }

    if (b.serving) {
      b.serveTimer -= dt;
      if (b.serveTimer <= 0) {
        const guest = state.customers.find((c) => c.id === b.serving);
        b.queue = b.queue.filter((id) => id !== b.serving);
        b.serving = null;
        b.serveTimer = 0;

        if (guest && hasInputsForBuilding(state.stock, b.type)) {
          consumeInputsForBuilding(state.stock, b.type);
          const staffBonus = getBuildingStaffBonus(state, plot);
          const typeInfo = GUEST_TYPES[guest.archetype];

          const baseSale = b.price;
          const synergyExtra = Math.round(baseSale * Math.max(0, b.ticketMul - 1));
          const tipChance = typeInfo.tipChance + b.tipBonus + staffBonus.tipBonus;
          const hasTip = state.rng.chance(Math.min(0.88, tipChance));
          const tipAmount = hasTip ? Math.max(2, Math.round(baseSale * 0.24)) : 0;
          const totalSale = baseSale + synergyExtra + tipAmount;

          b.totalSales += 1;
          b.todaySales += 1;
          b.revenue += totalSale;
          b.flash = 0.45;
          if (staffBonus.staff) staffBonus.staff.servedCount += 1;

          state.monthStats.salesByType[b.type] += baseSale;
          state.monthStats.synergyBonus += synergyExtra;
          state.monthStats.tipsEarned += tipAmount;
          state.monthStats.servedCount += 1;

          recordLedger(
            state,
            totalSale,
            `${spec.shortName}${synergyExtra > 0 ? ' +Syn' : ''}${tipAmount > 0 ? ' +Tip' : ''}`,
            'sale'
          );
          spawnSaleCoinsAndCallout(state, plot, totalSale, tipAmount > 0);
          pushFeedback(
            state,
            typeInfo.label,
            spec.shortName,
            synergyExtra > 0 ? `Loved pairing ($${totalSale})` : `Happy order ($${totalSale})`,
            'good'
          );

          guest.carriedItem = b.type;
          guest.mood = hasTip ? '★' : '♥';
          guest.moodTimer = 2.6;
          guest.targetPlotId = null;

          if (state.rng.chance(0.62)) {
            const table = state.rng.pick(WORLD.PROMENADE_TABLES);
            const side = state.rng.chance(0.5) ? -14 : 14;
            guest.state = 'to_seat';
            guest.seatTarget = {
              x: table.x + side,
              y: table.y + 1,
            };
            guest.seatTimer = state.rng.range(3.0, 4.8);
          } else {
            guest.state = 'leaving';
          }
        }
      }
    }
  }

  for (let i = state.customers.length - 1; i >= 0; i -= 1) {
    const g = state.customers[i];
    g.bobPhase += dt * (g.state === 'seated' || g.state === 'queueing' ? 2.2 : 8.5);
    if (g.moodTimer > 0) g.moodTimer = Math.max(0, g.moodTimer - dt);

    if (g.state === 'walking') {
      const plot = state.plots[g.targetPlotId];
      if (!plot?.building) {
        g.state = 'leaving';
        continue;
      }
      const qTargetX = plot.x - 42 + (plot.building.queue.length % 3) * 18;
      const qTargetY = plot.y + 42;
      if (moveTowards(g, qTargetX, qTargetY, g.speed, dt)) {
        g.state = 'queueing';
        if (!plot.building.queue.includes(g.id)) {
          plot.building.queue.push(g.id);
        }
      }
    } else if (g.state === 'queueing') {
      const plot = state.plots[g.targetPlotId];
      if (!plot?.building) {
        g.state = 'leaving';
        continue;
      }
      const qIdx = Math.max(0, plot.building.queue.indexOf(g.id));
      const slotX = plot.x - 36 + qIdx * 18;
      const slotY = plot.y + 44;
      moveTowards(g, slotX, slotY, 60, dt);

      if (plot.building.serving !== g.id) {
        g.patience -= dt;
        if (g.patience <= 0) {
          releaseGuestWalkout(state, g, plot, '⏳', 'Queue too slow', plot.building.price, 'queueWalkouts');
        }
      }
    } else if (g.state === 'to_seat') {
      if (moveTowards(g, g.seatTarget.x, g.seatTarget.y, g.speed * 0.85, dt)) {
        g.state = 'seated';
      }
    } else if (g.state === 'seated') {
      g.seatTimer -= dt;
      if (g.seatTimer <= 0) g.state = 'leaving';
    } else if (g.state === 'leaving') {
      if (moveTowards(g, WORLD.DOCK_X - 18, WORLD.DOCK_Y + state.rng.range(-8, 8), g.speed * 0.95, dt)) {
        state.customers.splice(i, 1);
      }
    }
  }
}
