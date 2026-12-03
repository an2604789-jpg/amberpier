// 游戏世界状态工厂：12 格码头地块、邻接拓扑、账本与统计初始化
import { BUILDINGS, CHARTERS, STOCKS, WORLD } from './config.js';
import { createRng } from './random.js';

/** 构建 4x3 码头地块矩阵，标注临海首排与中央步道中轴及正交邻格 */
export function createPierPlots() {
  const plots = [];
  const cols = WORLD.GRID_COLS.length;
  const rows = WORLD.GRID_ROWS.length;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const id = row * cols + col;
      const neighbors = [];
      if (col > 0) neighbors.push(id - 1);
      if (col < cols - 1) neighbors.push(id + 1);
      if (row > 0) neighbors.push(id - cols);
      if (row < rows - 1) neighbors.push(id + cols);

      plots.push({
        id,
        row,
        col,
        x: WORLD.GRID_COLS[col],
        y: WORLD.GRID_ROWS[row],
        zone: row === 1 ? 'promenade' : 'waterfront',
        neighbors,
        building: null,
      });
    }
  }
  return plots;
}

export function createEmptyMonthStats() {
  return {
    salesByType: {
      roastery: 0,
      creamery: 0,
      bakery: 0,
      teahouse: 0,
      bistro: 0,
    },
    synergyBonus: 0,
    tipsEarned: 0,
    stockCost: 0,
    wagesPaid: 0,
    upkeepPaid: 0,
    rentPaid: 0,
    spoilageCost: 0,
    loanInterest: 0,
    buildSpend: 0,
    servedCount: 0,
    walkouts: 0,
  };
}

export function createEmptyAvoidableLoss() {
  return {
    stockoutSales: 0,
    spoilageCost: 0,
    idleWages: 0,
    overpriceWalkouts: 0,
    queueWalkouts: 0,
  };
}

function createInitialBirds(rng) {
  const birds = [];
  for (let i = 0; i < 6; i += 1) {
    birds.push({
      x: rng.range(80, 1200),
      y: rng.range(72, 610),
      vx: rng.range(12, 24) * (i % 2 === 0 ? 1 : -1),
      vy: rng.range(-4, 4),
      phase: rng.range(0, Math.PI * 2),
      scale: rng.range(0.75, 1.15),
    });
  }
  return birds;
}

export function createBuildingRecord(type, plotId) {
  const spec = BUILDINGS[type];
  return {
    id: `${type}-${plotId}`,
    type,
    level: 1,
    price: spec.basePrice,
    queue: [],
    serving: null,
    serveTimer: 0,
    totalSales: 0,
    todaySales: 0,
    revenue: 0,
    synergies: [],
    ticketMul: 1,
    demandMul: 1,
    tipBonus: 0,
    patienceBonus: 0,
    staffId: null,
    flash: 0,
    steamTimer: 0,
  };
}

/** 创建完整可运行的 Tycoon 局内状态 */
export function createInitialState(charterId = 'revival', seed = 7) {
  const charter = CHARTERS.find((c) => c.id === charterId) ?? CHARTERS[0];
  const rng = createRng(seed);
  const plots = createPierPlots();

  const stock = {
    beans: 28,
    flour: 22,
    dairy: 18,
  };
  const stockCap = {
    beans: STOCKS.beans.baseCap,
    flour: STOCKS.flour.baseCap,
    dairy: STOCKS.dairy.baseCap,
  };

  if (charter.starterPlot >= 0 && charter.starterType) {
    const starterPlot = plots[charter.starterPlot];
    starterPlot.building = createBuildingRecord(charter.starterType, starterPlot.id);
    stockCap.beans += 10;
  }

  return {
    screen: 'title',
    charterId: charter.id,
    rentMul: charter.rentMul,
    seed,
    rng,
    time: 0,
    speed: 1,
    paused: false,
    muted: false,
    cash: charter.cash,
    cashFlash: 0,
    reputation: 64,
    month: 1,
    day: 1,
    dayTime: 0,
    totalDays: 1,
    loanTaken: false,
    loanDebt: 0,
    nextId: 1,
    stock,
    stockCap,
    autoRestock: { beans: false, flour: false, dairy: false },
    plots,
    synergyLinks: [],
    staff: [],
    applicants: [],
    customers: [],
    recentFeedback: [],
    ferry: {
      x: 162,
      y: WORLD.DOCK_Y,
      phase: 'docked',
      timer: 0,
      passengersLeft: 4,
      hornFlash: 0,
    },
    coins: [],
    callouts: [],
    particles: [],
    birds: createInitialBirds(rng),
    ledger: [
      {
        day: 1,
        month: 1,
        amount: charter.cash,
        label: `${charter.name} Charter`,
        category: 'capital',
      },
    ],
    todayNet: 0,
    monthStats: createEmptyMonthStats(),
    avoidableLoss: createEmptyAvoidableLoss(),
    monthHistory: [],
    latestReport: null,
    activeTool: null,
    selectedPlotId: null,
    hoveredPlotId: null,
    activeModal: null,
    ledgerOpen: true,
    toast: null,
    autopilot: false,
  };
}
