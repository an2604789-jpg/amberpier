// 确定性实机模拟截图脚本：通过真实运行多月商业循环生成 4 个截图场景
import { WORLD } from './config.js';
import {
  advanceToNextMonth,
  buildOnSlot,
  orderStock,
  setBuildingPrice,
  upgradeBuilding,
} from './economy.js';
import { stepWorld } from './simulation.js';
import { assignStaff, hireStaff, refreshApplicants, trainStaff } from './staff.js';
import { createInitialState } from './state.js';

function ensureHealthyStock(state, minBeans, minFlour, minDairy) {
  if (state.stock.beans < minBeans) orderStock(state, 'beans', 'crate');
  if (state.stock.flour < minFlour) orderStock(state, 'flour', 'crate');
  if (state.stock.dairy < minDairy) orderStock(state, 'dairy', 'crate');
}

function simulateMonth(state, onDayStart) {
  const startMonth = state.month;
  let lastDay = 0;
  let guard = 0;
  while (state.screen === 'playing' && state.month === startMonth && guard < 1200) {
    if (state.day !== lastDay) {
      lastDay = state.day;
      if (onDayStart) onDayStart(state.day);
    }
    stepWorld(state, 0.2);
    guard += 1;
  }
}

/** 构造真实 3 个月的经营历程：M1稳步盈利 -> M2热浪囤乳过度导致可避免亏损 -> M3调整后强势反弹 */
function runThreeMonthCampaign(state, stopInM3Day = 0) {
  state.screen = 'playing';
  refreshApplicants(state);

  // 第 1 月（Clear Harbor）：建立咖啡+烘焙晨间组合与海滨冰淇淋
  buildOnSlot(state, 5, 'bakery');
  buildOnSlot(state, 1, 'creamery');
  simulateMonth(state, (day) => {
    if (day === 3 && state.applicants[0]) hireStaff(state, state.applicants[0].id);
    if (day === 6 && state.applicants[0]) hireStaff(state, state.applicants[0].id);
    ensureHealthyStock(state, 16, 16, 16);
  });

  if (state.screen === 'profit') advanceToNextMonth(state, refreshApplicants);

  // 第 2 月（Sunburst Heatwave）：可避免的失误——热浪期全线提价过高 + 大量囤积易腐乳面引发腐败 + 2 名闲置员工空发薪
  orderStock(state, 'dairy', 'bulk');
  orderStock(state, 'flour', 'bulk');
  setBuildingPrice(state, 4, 24);
  setBuildingPrice(state, 5, 31);
  setBuildingPrice(state, 1, 27);
  for (let h = 0; h < 2 && state.applicants[0]; h += 1) {
    const idleHire = hireStaff(state, state.applicants[0].id);
    if (idleHire) assignStaff(state, idleHire.id, null);
  }
  simulateMonth(state, (day) => {
    if (day === 6) {
      orderStock(state, 'dairy', 'bulk');
      orderStock(state, 'flour', 'bulk');
    }
  });

  if (state.screen === 'profit') advanceToNextMonth(state, refreshApplicants);

  // 第 3 月（Gale & Bean Tariff）：玩家吸取教训——恢复合理定价，加建玻璃茶室、海港小酒馆与提灯凉亭联动
  setBuildingPrice(state, 4, 14);
  setBuildingPrice(state, 5, 18);
  setBuildingPrice(state, 1, 16);
  buildOnSlot(state, 9, 'teahouse');
  buildOnSlot(state, 6, 'gazebo');
  buildOnSlot(state, 2, 'bistro');
  upgradeBuilding(state, 4);

  const assignIdleCrew = () => {
    for (const s of state.staff) {
      if (s.assignedPlotId === null) {
        const openPlot = state.plots.find(
          (p) => p.building && !p.building.staffId && p.building.type !== 'gazebo'
        );
        if (openPlot) assignStaff(state, s.id, openPlot.id);
      }
    }
  };
  assignIdleCrew();

  const tryExpandM3 = () => {
    if (!state.plots[9].building) buildOnSlot(state, 9, 'teahouse');
    if (!state.plots[6].building) buildOnSlot(state, 6, 'gazebo');
    if (!state.plots[2].building) buildOnSlot(state, 2, 'bistro');
    assignIdleCrew();
  };

  for (const s of state.staff) trainStaff(state, s.id);
  for (let tries = 0; tries < 4 && state.staff.length < 4 && state.applicants[0]; tries += 1) {
    if (!hireStaff(state, state.applicants[0].id)) break;
  }

  if (stopInM3Day > 0) {
    let guard = 0;
    while (state.screen === 'playing' && state.month === 3 && guard < 1200) {
      tryExpandM3();
      ensureHealthyStock(state, 20, 20, 20);
      stepWorld(state, 0.15);
      guard += 1;
      if (state.day >= stopInM3Day && state.customers.length >= 12 && state.plots[2].building) break;
    }
    return;
  }

  simulateMonth(state, () => {
    tryExpandM3();
    ensureHealthyStock(state, 20, 20, 20);
  });
}

/** 根据 URL ?shot=gameplay|title|crew|profit 返回确定性可渲染的真实状态 */
export function stageShot(kind = 'gameplay', seed = 7) {
  const state = createInitialState('revival', seed);

  if (kind === 'title') {
    refreshApplicants(state);
    buildOnSlot(state, 5, 'bakery');
    buildOnSlot(state, 1, 'creamery');
    buildOnSlot(state, 6, 'gazebo');
    for (let i = 0; i < 480; i += 1) stepWorld(state, WORLD.STEP, true);
    state.screen = 'title';
    state.selectedPlotId = null;
    state.activeModal = null;
    return state;
  }

  if (kind === 'crew') {
    runThreeMonthCampaign(state, 7);
    state.activeModal = 'crew';
    state.selectedPlotId = null;
    state.toast = null;
    return state;
  }

  runThreeMonthCampaign(state, 0);

  if (kind === 'profit') {
    state.toast = null;
    state.selectedPlotId = null;
    return state;
  }

  // 默认封面图 gameplay：进入第 4 月（Lantern Festival）第 5 天繁华瞬间
  if (state.screen === 'profit') advanceToNextMonth(state, refreshApplicants);

  // 第 4 月增建第 7 栋建筑（保留 Slots 0, 3, 7, 8, 11 共 5 个醒目可建空位！）
  buildOnSlot(state, 10, 'creamery');
  upgradeBuilding(state, 5);
  upgradeBuilding(state, 6);
  state.selectedPlotId = null;

  // 推进至第 5 天且画面同时拥有 >=14 位顾客与 >=4 枚正在飞向账本的金币
  for (let i = 0; i < 2400; i += 1) {
    ensureHealthyStock(state, 22, 22, 22);
    stepWorld(state, 0.12);
    if (state.day >= 5 && state.coins.length >= 4 && state.customers.length >= 14 && state.callouts.length >= 2) {
      break;
    }
  }
  state.toast = null;
  return state;
}
