// 核心经济系统：月度气象制度、邻接协同求解、进货/建造/升级/调价、日结与月度损益审计
import { BUILDINGS, MONTH_REGIMES, STOCKS, STOCK_ORDER, WORLD } from './config.js';
import {
  createBuildingRecord,
  createEmptyAvoidableLoss,
  createEmptyMonthStats,
} from './state.js';

export function getRegime(month) {
  return MONTH_REGIMES[(Math.max(1, month) - 1) % MONTH_REGIMES.length];
}

export function getNextRegime(month) {
  return getRegime(month + 1);
}

export function getStockUnitPrice(state, stockKey) {
  const base = STOCKS[stockKey].unitCost;
  const regime = getRegime(state.month);
  const mul = regime.stockMul[stockKey] ?? 1;
  return Number((base * mul).toFixed(2));
}

export function getOrderQuote(state, stockKey, mode = 'crate') {
  const spec = STOCKS[stockKey];
  const qty = mode === 'bulk' ? spec.bulkQty : spec.crateQty;
  const discount = mode === 'bulk' ? spec.bulkDiscount : 1;
  const cost = Math.round(qty * getStockUnitPrice(state, stockKey) * discount);
  return { qty, cost };
}

export function showToast(state, text, tone = 'info') {
  state.toast = { text, tone, timer: 2.6 };
}

/** 记录现金变动并写入实时流水账与月度统计 */
export function recordLedger(state, amount, label, category = 'other') {
  const rounded = Math.round(amount);
  state.cash = Math.round(state.cash + rounded);
  state.todayNet = Math.round(state.todayNet + rounded);

  if (rounded !== 0) {
    state.ledger.unshift({
      month: state.month,
      day: state.day,
      amount: rounded,
      label,
      category,
    });
    if (state.ledger.length > 18) state.ledger.length = 18;
  }

  const ms = state.monthStats;
  if (category === 'stock') ms.stockCost += Math.abs(rounded);
  else if (category === 'wages') ms.wagesPaid += Math.abs(rounded);
  else if (category === 'upkeep') ms.upkeepPaid += Math.abs(rounded);
  else if (category === 'rent') ms.rentPaid += Math.abs(rounded);
  else if (category === 'interest') ms.loanInterest += Math.abs(rounded);
  else if (category === 'build') ms.buildSpend += Math.abs(rounded);
}

/** 计算全码头建筑的邻接联动与区位加成 */
export function computeSynergies(state) {
  const links = [];

  for (const plot of state.plots) {
    const b = plot.building;
    if (!b) continue;

    b.synergies = [];
    b.ticketMul = 1 + (b.level - 1) * 0.16;
    b.demandMul = 1 + (b.level - 1) * 0.12;
    b.tipBonus = 0;
    b.patienceBonus = 0;

    if (plot.zone === 'waterfront') {
      if (b.type === 'creamery') {
        b.demandMul += 0.18;
        b.synergies.push('Seaside Scoop +18%');
      } else if (b.type === 'bistro' || b.type === 'teahouse') {
        b.ticketMul += 0.12;
        b.synergies.push('Harbor View +12%');
      } else if (b.type !== 'gazebo') {
        b.demandMul += 0.1;
        b.synergies.push('Waterfront +10%');
      }
    }

    let hasBakeryPair = false;
    let hasRoasteryPair = false;
    let hasGazebo = false;
    let hasTeaCalm = false;

    for (const nId of plot.neighbors) {
      const nPlot = state.plots[nId];
      const nb = nPlot?.building;
      if (!nb) continue;

      if (b.type === 'roastery' && nb.type === 'bakery' && !hasBakeryPair) {
        hasBakeryPair = true;
        b.ticketMul += 0.2;
        b.synergies.push('Morning Pair +20%');
        if (plot.id < nPlot.id) {
          links.push({ from: plot.id, to: nPlot.id, label: 'Morning Pair +20%' });
        }
      }
      if (b.type === 'bakery' && nb.type === 'roastery' && !hasRoasteryPair) {
        hasRoasteryPair = true;
        b.ticketMul += 0.2;
        b.synergies.push('Coffee Pair +20%');
        if (plot.id < nPlot.id) {
          links.push({ from: plot.id, to: nPlot.id, label: 'Morning Pair +20%' });
        }
      }
      if (nb.type === 'gazebo' && b.type !== 'gazebo' && !hasGazebo) {
        hasGazebo = true;
        const aura = 0.22 + (nb.level - 1) * 0.1;
        b.demandMul += aura;
        b.tipBonus += 0.14 + (nb.level - 1) * 0.06;
        b.synergies.push(`Lantern Aura +${Math.round(aura * 100)}%`);
        links.push({
          from: nPlot.id,
          to: plot.id,
          label: `Gazebo +${Math.round(aura * 100)}%`,
        });
      }
      if (nb.type === 'teahouse' && b.type !== 'teahouse' && !hasTeaCalm) {
        hasTeaCalm = true;
        b.patienceBonus += 2.2;
        b.synergies.push('Garden Calm');
      }
    }
  }

  state.synergyLinks = links;
  return links;
}

/** 采购原料箱（单箱 15 份或 82 折批量 45 份） */
export function orderStock(state, stockKey, mode = 'crate') {
  const spec = STOCKS[stockKey];
  if (!spec) return false;
  const room = Math.max(0, state.stockCap[stockKey] - state.stock[stockKey]);
  if (room <= 0) {
    showToast(state, `${spec.name} storage is already full.`, 'warn');
    return false;
  }

  const quote = getOrderQuote(state, stockKey, mode);
  if (state.cash < quote.cost) {
    showToast(state, `Need $${quote.cost} to buy ${spec.name}.`, 'warn');
    return false;
  }

  const added = Math.min(quote.qty, room);
  state.stock[stockKey] += added;
  recordLedger(
    state,
    -quote.cost,
    `${spec.label} ${mode === 'bulk' ? 'Bulk' : 'Crate'} (+${added})`,
    'stock'
  );
  showToast(state, `Stocked +${added} ${spec.name} (-$${quote.cost})`, 'good');
  return true;
}

/** 在指定空位建造新建筑 */
export function buildOnSlot(state, plotId, type) {
  const plot = state.plots[plotId];
  const spec = BUILDINGS[type];
  if (!plot || !spec || plot.building) return false;

  if (state.cash < spec.cost) {
    showToast(state, `Need $${spec.cost} to build ${spec.name}.`, 'warn');
    return false;
  }

  plot.building = createBuildingRecord(type, plotId);
  for (const key of Object.keys(spec.inputs)) {
    state.stockCap[key] += 10;
  }

  recordLedger(state, -spec.cost, `Built ${spec.name} (#${plotId + 1})`, 'build');
  computeSynergies(state);

  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2;
    state.particles.push({
      x: plot.x,
      y: plot.y,
      vx: Math.cos(angle) * state.rng.range(40, 95),
      vy: Math.sin(angle) * state.rng.range(28, 70) - 18,
      life: 0.55,
      maxLife: 0.55,
      size: state.rng.range(3, 6),
      color: i % 2 === 0 ? '#ffd24a' : spec.color,
      kind: 'burst',
    });
  }

  state.selectedPlotId = plotId;
  state.activeTool = null;
  showToast(state, `${spec.name} opened on Slot ${plotId + 1}!`, 'good');
  return true;
}

/** 升级已建建筑（Lv.1 -> Lv.2 -> Lv.3） */
export function upgradeBuilding(state, plotId) {
  const plot = state.plots[plotId];
  const b = plot?.building;
  if (!b) return false;
  const spec = BUILDINGS[b.type];
  if (b.level >= 3) return false;

  const cost = spec.upgrades[b.level - 1];
  if (state.cash < cost) {
    showToast(state, `Need $${cost} to upgrade ${spec.name}.`, 'warn');
    return false;
  }

  b.level += 1;
  for (const key of Object.keys(spec.inputs)) {
    state.stockCap[key] += 12;
  }
  recordLedger(state, -cost, `Upgrade ${spec.name} Lv.${b.level}`, 'build');
  computeSynergies(state);

  state.callouts.push({
    x: plot.x,
    y: plot.y - 34,
    vy: -26,
    text: `LEVEL ${b.level}!`,
    color: '#ffd24a',
    life: 1.1,
    maxLife: 1.1,
  });
  showToast(state, `${spec.name} upgraded to Lv.${b.level}!`, 'good');
  return true;
}

export function setBuildingPrice(state, plotId, nextPrice) {
  const b = state.plots[plotId]?.building;
  if (!b) return false;
  const spec = BUILDINGS[b.type];
  if (!spec.serviceBuilding) return false;
  b.price = Math.max(spec.minPrice, Math.min(spec.maxPrice, Math.round(nextPrice)));
  return true;
}

export function demolishBuilding(state, plotId) {
  const plot = state.plots[plotId];
  const b = plot?.building;
  if (!b) return false;
  const spec = BUILDINGS[b.type];
  const refund = Math.round(spec.cost * 0.5);

  if (b.staffId) {
    const member = state.staff.find((s) => s.id === b.staffId);
    if (member) member.assignedPlotId = null;
  }
  for (const c of state.customers) {
    if (c.targetPlotId === plotId && c.state !== 'leaving') {
      c.state = 'leaving';
      c.targetPlotId = null;
    }
  }
  plot.building = null;
  recordLedger(state, refund, `Salvaged ${spec.name}`, 'other');
  computeSynergies(state);
  state.selectedPlotId = null;
  showToast(state, `Cleared slot (+$${refund} salvage)`, 'info');
  return true;
}

/** 评估顾客对当前摊位定价的接受度 */
export function evaluatePriceAcceptance(building, guest, regime) {
  const spec = BUILDINGS[building.type];
  const levelQuality = 1 + (building.level - 1) * 0.22;
  const fairPrice = spec.basePrice * levelQuality * guest.budgetMul * regime.priceTolerance;
  const ratio = building.price / Math.max(1, fairPrice);

  if (ratio <= 0.94) return { accepts: true, ratio, sentiment: 'Bargain!' };
  if (ratio <= 1.22) return { accepts: true, ratio, sentiment: 'Fair price' };
  const acceptChance = Math.max(0.08, 1 - (ratio - 1.22) * 2.1);
  return {
    accepts: ratio <= 1.55 && acceptChance > 0.45,
    ratio,
    sentiment: 'Too pricey!',
  };
}

/** 判断指定建筑在给定库存下是否可制作一份商品 */
export function hasInputsForBuilding(stock, type) {
  const inputs = BUILDINGS[type].inputs;
  for (const [key, need] of Object.entries(inputs)) {
    if ((stock[key] ?? 0) < need) return false;
  }
  return true;
}

export function consumeInputsForBuilding(stock, type) {
  const inputs = BUILDINGS[type].inputs;
  for (const [key, need] of Object.entries(inputs)) {
    stock[key] = Math.max(0, stock[key] - need);
  }
}

/** 日结：支付运营维护费与员工日薪，更新声誉，并在第 10 日触发月结损益表 */
export function closeDay(state) {
  let dailyUpkeep = 0;
  for (const plot of state.plots) {
    if (plot.building) {
      dailyUpkeep += BUILDINGS[plot.building.type].upkeep;
    }
  }
  if (dailyUpkeep > 0) {
    recordLedger(state, -dailyUpkeep, `Stalls Upkeep`, 'upkeep');
  }

  let dailyWages = 0;
  let idleWages = 0;
  for (const member of state.staff) {
    dailyWages += member.wage;
    const assignedPlot = member.assignedPlotId !== null ? state.plots[member.assignedPlotId] : null;
    if (!assignedPlot || !assignedPlot.building) {
      idleWages += member.wage;
    }
  }
  if (idleWages > 0) state.avoidableLoss.idleWages += idleWages;
  if (dailyWages > 0) {
    recordLedger(state, -dailyWages, `Crew Wages`, 'wages');
  }

  // 根据当日服务与口碑自然回复声誉
  const dailyServed = state.plots.reduce((sum, p) => sum + (p.building?.todaySales ?? 0), 0);
  if (dailyServed >= 10 && state.reputation < 96) {
    state.reputation = Math.min(96, state.reputation + Math.min(6, Math.floor(dailyServed / 8)));
  }

  for (const plot of state.plots) {
    if (plot.building) plot.building.todaySales = 0;
  }

  state.todayNet = 0;
  state.dayTime = 0;

  if (state.day >= WORLD.DAYS_PER_MONTH) {
    closeMonthReport(state);
    return;
  }

  state.day += 1;
  state.totalDays += 1;
}

/** 根据本月可避免亏损数据生成 CFO 经营诊断 */
export function computeAvoidableInsight(avoidable, regime) {
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const candidates = [
    {
      key: 'spoilage',
      loss: avoidable.spoilageCost,
      title: `Spoilage Waste ($${fmt(avoidable.spoilageCost)})`,
      fix:
        regime.spoilageMul > 1.2
          ? `Hot ${regime.name} weather spoiled excess Dairy/Flour above threshold. Buy 15-unit Crates instead of Bulk before warm months.`
          : 'Excess perishable stock spoiled at month-end. Keep Dairy under 24 units unless high volume demands it.',
    },
    {
      key: 'stockout',
      loss: avoidable.stockoutSales,
      title: `Missed Stockout Sales ($${fmt(avoidable.stockoutSales)})`,
      fix: 'Guests queued at empty counters and walked away. Enable Auto-Restock or buffer +15 crates before busy weekends.',
    },
    {
      key: 'overprice',
      loss: avoidable.overpriceWalkouts,
      title: `Price Walkouts ($${fmt(avoidable.overpriceWalkouts)})`,
      fix: 'Stall prices exceeded guest budgets during weak demand. Trim prices $1-$2 or add Lantern Gazebo aura.',
    },
    {
      key: 'idle',
      loss: avoidable.idleWages,
      title: `Idle Crew Wages ($${fmt(avoidable.idleWages)})`,
      fix: 'Unassigned staff collected daily wages without boosting throughput. Assign every crew member or release spare hires.',
    },
  ];

  candidates.sort((a, b) => b.loss - a.loss);
  const top = candidates[0];
  const totalAvoidable = candidates.reduce((sum, c) => sum + Math.round(c.loss), 0);

  if (totalAvoidable <= 20) {
    return {
      totalAvoidable,
      headline: 'Sharp Operations — Minimal Waste',
      detail: 'Stock levels, pricing, and staff coverage stayed tightly aligned with harbor demand this month.',
    };
  }
  return {
    totalAvoidable,
    headline: `Avoidable Drag: ${top.title}`,
    detail: top.fix,
  };
}

/** 月结：计算易腐原料损耗、港口月租与贷款利息，生成月度报告并打开 Profit Screen */
export function closeMonthReport(state) {
  const regime = getRegime(state.month);
  let spoilageCost = 0;

  for (const key of STOCK_ORDER) {
    const spec = STOCKS[key];
    if (!spec.perishable) continue;
    const excess = Math.max(0, state.stock[key] - spec.spoilThreshold);
    if (excess > 0) {
      const spoiled = Math.min(
        state.stock[key],
        Math.max(1, Math.round(excess * spec.spoilRate * regime.spoilageMul))
      );
      state.stock[key] -= spoiled;
      spoilageCost += Math.round(spoiled * getStockUnitPrice(state, key));
    }
  }
  if (spoilageCost > 0) {
    state.monthStats.spoilageCost += spoilageCost;
    state.avoidableLoss.spoilageCost += spoilageCost;
  }

  const builtCount = state.plots.filter((p) => p.building !== null).length;
  const monthlyRent = Math.round((WORLD.BASE_RENT + builtCount * 16) * state.rentMul);
  recordLedger(state, -monthlyRent, `Month ${state.month} Pier Lease`, 'rent');

  if (state.loanDebt > 0) {
    const interest = Math.round(state.loanDebt * 0.1);
    recordLedger(state, -interest, `Credit Line Interest`, 'interest');
  }

  const ms = state.monthStats;
  const salesTotal = Object.values(ms.salesByType).reduce((acc, v) => acc + v, 0);
  const grossRevenue = Math.round(salesTotal + ms.synergyBonus + ms.tipsEarned);
  const totalExpenses = Math.round(
    ms.stockCost + ms.wagesPaid + ms.upkeepPaid + ms.rentPaid + ms.spoilageCost + ms.loanInterest
  );
  const netProfit = grossRevenue - totalExpenses;
  const insight = computeAvoidableInsight(state.avoidableLoss, regime);

  const report = {
    month: state.month,
    regimeName: regime.name,
    regimeBadge: regime.badge,
    grossRevenue,
    totalExpenses,
    netProfit,
    salesByType: { ...ms.salesByType },
    synergyBonus: Math.round(ms.synergyBonus),
    tipsEarned: Math.round(ms.tipsEarned),
    stockCost: Math.round(ms.stockCost),
    wagesPaid: Math.round(ms.wagesPaid),
    upkeepPaid: Math.round(ms.upkeepPaid),
    rentPaid: Math.round(ms.rentPaid),
    spoilageCost: Math.round(ms.spoilageCost),
    loanInterest: Math.round(ms.loanInterest),
    servedCount: ms.servedCount,
    walkouts: ms.walkouts,
    avoidable: { ...state.avoidableLoss },
    insight,
    nextRegime: getNextRegime(state.month),
    cashEnd: state.cash,
  };

  state.monthHistory.push(report);
  state.latestReport = report;
  state.screen = 'profit';
  state.activeModal = 'profit';
}

export function takeRescueLoan(state) {
  if (state.loanTaken) return false;
  state.loanTaken = true;
  state.loanDebt = 450;
  recordLedger(state, 450, 'Harbor Credit Line (+$450)', 'capital');
  showToast(state, 'Emergency Harbor Credit (+$450) issued!', 'good');
  return true;
}

/** 结束月报进入下个月，若现金严峻透支且已用过信贷则触发破产结算 */
export function advanceToNextMonth(state, refreshApplicantsFn) {
  if (state.cash < -250 && state.loanTaken) {
    state.screen = 'gameover';
    state.activeModal = null;
    return false;
  }

  state.month += 1;
  state.day = 1;
  state.dayTime = 0;
  state.todayNet = 0;
  state.monthStats = createEmptyMonthStats();
  state.avoidableLoss = createEmptyAvoidableLoss();
  if (refreshApplicantsFn) refreshApplicantsFn(state);

  state.screen = 'playing';
  state.activeModal = null;
  const nextRegime = getRegime(state.month);
  showToast(state, `Month ${state.month}: ${nextRegime.name} begins!`, 'info');
  return true;
}
