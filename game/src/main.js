// AMBERPIER 浏览器主入口：自适应 DPR 舞台、地块点击/悬停、快捷键与帧循环
import { BUILDING_ORDER, BUILDINGS, WORLD } from './config.js';
import {
  advanceToNextMonth,
  buildOnSlot,
  computeSynergies,
  demolishBuilding,
  orderStock,
  setBuildingPrice,
  showToast,
  takeRescueLoan,
  upgradeBuilding,
} from './economy.js';
import { initHud, updateHud } from './hud.js';
import { initPanels, renderActivePanel } from './panels.js';
import { renderActors } from './render-actors.js';
import { renderWorld } from './render-world.js';
import { stageShot } from './shots.js';
import { stepWorld } from './simulation.js';
import {
  assignStaff,
  dismissStaff,
  hireStaff,
  refreshApplicants,
  trainStaff,
} from './staff.js';
import { createInitialState } from './state.js';
import {
  initAudio,
  playAlertPing,
  playBuildThud,
  playCoinChime,
  playReportChime,
  playStockCrate,
  playUpgradeFanfare,
  setMuted,
} from './audio.js';

const canvas = document.getElementById('pier-canvas');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed')) || 7;

let state = shotName ? stageShot(shotName, shotSeed) : createInitialState('revival', 7);
if (!shotName) refreshApplicants(state);
computeSynergies(state);

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(WORLD.WIDTH * dpr);
  canvas.height = Math.round(WORLD.HEIGHT * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function toWorldCoords(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * WORLD.WIDTH,
    y: ((evt.clientY - rect.top) / rect.height) * WORLD.HEIGHT,
  };
}

function findPlotAt(wx, wy) {
  const halfW = WORLD.SLOT_W / 2;
  const halfH = WORLD.SLOT_H / 2;
  return state.plots.find(
    (p) => Math.abs(wx - p.x) <= halfW && Math.abs(wy - p.y) <= halfH
  );
}

const actions = {
  selectCharter(charterId) {
    state = createInitialState(charterId, state.seed);
    refreshApplicants(state);
    computeSynergies(state);
    syncUi();
  },
  startGame() {
    initAudio();
    state.screen = 'playing';
    state.activeModal = null;
    playUpgradeFanfare();
    showToast(state, 'Welcome to Amberpier! Click a blueprint (1-6) then a slot.', 'info');
    syncUi();
  },
  restartGame() {
    initAudio();
    state = createInitialState('revival', state.seed + 1);
    refreshApplicants(state);
    computeSynergies(state);
    state.screen = 'playing';
    syncUi();
  },
  selectBuildTool(type) {
    initAudio();
    if (state.screen !== 'playing') return;
    state.activeTool = state.activeTool === type ? null : type;
    if (state.activeTool) state.selectedPlotId = null;
    syncUi();
  },
  setSpeed(spd) {
    initAudio();
    if (spd === 0) state.paused = !state.paused;
    else {
      state.paused = false;
      state.speed = spd;
    }
    syncUi();
  },
  orderStock(key, mode) {
    initAudio();
    if (orderStock(state, key, mode)) playStockCrate();
    else playAlertPing();
    syncUi();
  },
  nudgePrice(plotId, delta) {
    const b = state.plots[plotId]?.building;
    if (!b) return;
    setBuildingPrice(state, plotId, b.price + delta);
    syncUi();
  },
  upgradePlot(plotId) {
    initAudio();
    if (upgradeBuilding(state, plotId)) playUpgradeFanfare();
    else playAlertPing();
    syncUi();
  },
  demolishPlot(plotId) {
    initAudio();
    demolishBuilding(state, plotId);
    syncUi();
  },
  assignStaffToPlot(staffId, plotId) {
    if (!staffId) {
      const plot = state.plots[plotId];
      if (plot?.building?.staffId) assignStaff(state, plot.building.staffId, null);
    } else {
      assignStaff(state, staffId, plotId);
    }
    syncUi();
  },
  hireApplicant(applicantId) {
    initAudio();
    if (hireStaff(state, applicantId)) playUpgradeFanfare();
    else playAlertPing();
    syncUi();
  },
  trainCrew(staffId) {
    initAudio();
    if (trainStaff(state, staffId)) playUpgradeFanfare();
    else playAlertPing();
    syncUi();
  },
  fireCrew(staffId) {
    dismissStaff(state, staffId);
    syncUi();
  },
  toggleModal(kind) {
    initAudio();
    if (state.screen !== 'playing') return;
    state.activeModal = state.activeModal === kind ? null : kind;
    if (state.activeModal) state.activeTool = null;
    syncUi();
  },
  closeModal() {
    if (state.screen === 'playing') state.activeModal = null;
    syncUi();
  },
  nextMonth() {
    initAudio();
    const ok = advanceToNextMonth(state, refreshApplicants);
    if (ok) playUpgradeFanfare();
    else playAlertPing();
    syncUi();
  },
  takeLoan() {
    initAudio();
    if (takeRescueLoan(state)) playCoinChime(40);
    syncUi();
  },
  toggleMute() {
    initAudio();
    state.muted = !state.muted;
    setMuted(state.muted);
    syncUi();
  },
  clearSelection() {
    state.selectedPlotId = null;
    state.activeTool = null;
    syncUi();
  },
};

function syncUi() {
  updateHud(state);
  renderActivePanel(state);
}

initHud(state, actions);
initPanels(state, actions);
syncUi();

// 暴露只读调试探针以便本地自动化测试验证状态变化
window.__AMBERPIER__ = () => ({
  screen: state.screen,
  cash: state.cash,
  month: state.month,
  day: state.day,
  builtCount: state.plots.filter((p) => p.building !== null).length,
  staffCount: state.staff.length,
  customerCount: state.customers.length,
  activeTool: state.activeTool,
  activeModal: state.activeModal,
});

canvas.addEventListener('mousemove', (evt) => {
  const { x, y } = toWorldCoords(evt);
  const hit = findPlotAt(x, y);
  state.hoveredPlotId = hit ? hit.id : null;
});

canvas.addEventListener('mouseleave', () => {
  state.hoveredPlotId = null;
});

canvas.addEventListener('click', (evt) => {
  initAudio();
  if (state.screen !== 'playing' || state.activeModal) return;
  const { x, y } = toWorldCoords(evt);
  const hit = findPlotAt(x, y);
  if (!hit) {
    state.selectedPlotId = null;
    syncUi();
    return;
  }

  if (state.activeTool) {
    if (!hit.building) {
      if (buildOnSlot(state, hit.id, state.activeTool)) playBuildThud();
      else playAlertPing();
    } else {
      state.selectedPlotId = hit.id;
      state.activeTool = null;
    }
    syncUi();
    return;
  }

  state.selectedPlotId = hit.building ? hit.id : null;
  syncUi();
});

canvas.addEventListener('contextmenu', (evt) => {
  evt.preventDefault();
  actions.clearSelection();
});

window.addEventListener('keydown', (evt) => {
  if (evt.key === 'Escape') {
    if (state.activeModal) actions.closeModal();
    else actions.clearSelection();
    return;
  }
  if (state.screen === 'title' && evt.key === 'Enter') {
    actions.startGame();
    return;
  }
  if (state.screen === 'gameover' && (evt.key === 'r' || evt.key === 'R')) {
    actions.restartGame();
    return;
  }
  if (state.screen !== 'playing') return;

  if (evt.key >= '1' && evt.key <= '6') {
    const idx = Number(evt.key) - 1;
    if (BUILDING_ORDER[idx]) actions.selectBuildTool(BUILDING_ORDER[idx]);
  } else if (evt.key === ' ') {
    evt.preventDefault();
    actions.setSpeed(0);
  } else if (evt.key === 's' || evt.key === 'S') {
    actions.toggleModal('crew');
  } else if (evt.key === 'p' || evt.key === 'P') {
    actions.toggleModal('profit');
  } else if (evt.key === 'l' || evt.key === 'L') {
    state.ledgerOpen = !state.ledgerOpen;
    syncUi();
  } else if (evt.key === 'm' || evt.key === 'M') {
    actions.toggleMute();
  }
});

let lastTs = performance.now();
let prevServed = state.monthStats.servedCount;
let prevScreen = state.screen;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (!shotName) {
    stepWorld(state, dt, state.screen === 'title');
    if (state.monthStats.servedCount > prevServed) {
      prevServed = state.monthStats.servedCount;
      playCoinChime();
    }
    if (state.screen !== prevScreen) {
      prevScreen = state.screen;
      if (state.screen === 'profit' && state.latestReport) {
        playReportChime(state.latestReport.netProfit >= 0);
      }
      renderActivePanel(state);
    }
    updateHud(state);
  }

  ctx.clearRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);
  renderWorld(ctx, state, state.time);
  renderActors(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
