// 顶部状态栏、底部 6 类建造蓝图栏、右侧实时账本与单栋摊位检查器
import { BUILDING_ORDER, BUILDINGS, STOCK_ORDER, STOCKS, WORLD } from './config.js';
import { getNextRegime, getOrderQuote, getRegime, getStockUnitPrice } from './economy.js';

function getBuildingIconSvg(type) {
  switch (type) {
    case 'roastery':
      return `<svg viewBox="0 0 48 48" class="build-icon"><rect x="6" y="20" width="36" height="20" rx="4" fill="#f2e6cf" stroke="#241b15" stroke-width="2.5"/><path d="M8 20 Q24 6 40 20 Z" fill="#d9583b" stroke="#241b15" stroke-width="2.5"/><rect x="31" y="7" width="6" height="10" fill="#7b4328" stroke="#241b15" stroke-width="2"/><circle cx="22" cy="18" r="6" fill="#e59a3c" stroke="#241b15" stroke-width="2"/></svg>`;
    case 'creamery':
      return `<svg viewBox="0 0 48 48" class="build-icon"><rect x="8" y="22" width="32" height="18" rx="5" fill="#eef6fb" stroke="#241b15" stroke-width="2.5"/><path d="M8 22 Q24 8 40 22 Z" fill="#2b6ca3" stroke="#241b15" stroke-width="2.5"/><circle cx="24" cy="12" r="5" fill="#ff9eb5" stroke="#241b15" stroke-width="2"/><circle cx="24" cy="7" r="3.5" fill="#fff5d6" stroke="#241b15" stroke-width="1.8"/></svg>`;
    case 'bakery':
      return `<svg viewBox="0 0 48 48" class="build-icon"><rect x="7" y="20" width="34" height="20" rx="3" fill="#b95534" stroke="#241b15" stroke-width="2.5"/><polygon points="4,21 24,7 44,21" fill="#e28839" stroke="#241b15" stroke-width="2.5"/><path d="M18 40 V31 A6 6 0 0 1 30 31 V40 Z" fill="#ffb83c" stroke="#241b15" stroke-width="2"/></svg>`;
    case 'teahouse':
      return `<svg viewBox="0 0 48 48" class="build-icon"><rect x="7" y="18" width="34" height="22" rx="5" fill="#bcefe1" stroke="#241b15" stroke-width="2.5"/><path d="M7 18 Q24 6 41 18 Z" fill="#2a8c68" stroke="#241b15" stroke-width="2.5"/><line x1="24" y1="12" x2="24" y2="40" stroke="#1b5f47" stroke-width="2"/><circle cx="16" cy="28" r="4" fill="#2d9d68"/></svg>`;
    case 'bistro':
      return `<svg viewBox="0 0 48 48" class="build-icon"><rect x="6" y="19" width="36" height="21" rx="4" fill="#5a3a2c" stroke="#241b15" stroke-width="2.5"/><rect x="13" y="8" width="5" height="11" fill="#c88b3a" stroke="#241b15" stroke-width="2"/><rect x="30" y="8" width="5" height="11" fill="#c88b3a" stroke="#241b15" stroke-width="2"/><rect x="11" y="24" width="11" height="8" rx="1.5" fill="#ffe18a" stroke="#241b15" stroke-width="1.8"/><rect x="26" y="24" width="11" height="8" rx="1.5" fill="#ffe18a" stroke="#241b15" stroke-width="1.8"/></svg>`;
    default:
      return `<svg viewBox="0 0 48 48" class="build-icon"><polygon points="24,22 41,30 35,41 13,41 7,30" fill="#f2e5ca" stroke="#241b15" stroke-width="2.2"/><path d="M6 25 Q24 5 42 25 Z" fill="#e5a432" stroke="#241b15" stroke-width="2.5"/><circle cx="24" cy="11" r="3.5" fill="#fff5c0" stroke="#241b15" stroke-width="1.8"/></svg>`;
  }
}

export function initHud(state, actions) {
  const buildBar = document.getElementById('build-bar');
  buildBar.innerHTML = BUILDING_ORDER.map((type) => {
    const spec = BUILDINGS[type];
    return `
      <button class="build-card" data-build="${type}" type="button">
        <span class="build-hotkey">${spec.hotkey}</span>
        ${getBuildingIconSvg(type)}
        <div class="build-info">
          <div class="build-top">
            <span class="build-name">${spec.shortName}</span>
            <span class="build-cost">$${spec.cost}</span>
          </div>
          <div class="build-sub">${spec.stockTag} · ${spec.tagline}</div>
        </div>
      </button>
    `;
  }).join('');

  buildBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-build]');
    if (!btn) return;
    actions.selectBuildTool(btn.dataset.build);
  });

  document.querySelectorAll('.spd-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setSpeed(Number(btn.dataset.speed));
    });
  });

  const stockStrip = document.getElementById('stock-strip');
  stockStrip.innerHTML = STOCK_ORDER.map((key) => {
    const spec = STOCKS[key];
    return `
      <div class="stock-pill" data-stock="${key}">
        <div class="stock-meta">
          <div class="stock-head">
            <span>${spec.label}</span>
            <span id="stock-val-${key}">0/60</span>
          </div>
          <div class="stock-bar">
            <div id="stock-fill-${key}" class="stock-bar-fill" style="background:${spec.color}"></div>
          </div>
        </div>
        <button class="stock-buy-btn" data-order="${key}" type="button" title="Buy 15-unit crate">+15</button>
      </div>
    `;
  }).join('');

  stockStrip.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-order]');
    if (!btn) return;
    actions.orderStock(btn.dataset.order, e.shiftKey ? 'bulk' : 'crate');
  });

  document.getElementById('btn-crew').addEventListener('click', () => actions.toggleModal('crew'));
  document.getElementById('btn-profit').addEventListener('click', () => actions.toggleModal('profit'));
  document.getElementById('btn-mute').addEventListener('click', () => actions.toggleMute());

  document.getElementById('inspector-card').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-insp]');
    if (!btn || state.selectedPlotId === null) return;
    const act = btn.dataset.insp;
    if (act === 'price-down') actions.nudgePrice(state.selectedPlotId, -1);
    else if (act === 'price-up') actions.nudgePrice(state.selectedPlotId, 1);
    else if (act === 'upgrade') actions.upgradePlot(state.selectedPlotId);
    else if (act === 'demolish') actions.demolishPlot(state.selectedPlotId);
    else if (act === 'close') actions.clearSelection();
  });

  document.getElementById('inspector-card').addEventListener('change', (e) => {
    const sel = e.target.closest('#insp-staff-select');
    if (!sel || state.selectedPlotId === null) return;
    actions.assignStaffToPlot(sel.value || null, state.selectedPlotId);
  });
}

function updateInspector(state) {
  const card = document.getElementById('inspector-card');
  const plot = state.selectedPlotId !== null ? state.plots[state.selectedPlotId] : null;
  if (!plot || !plot.building || state.screen !== 'playing' || state.activeModal) {
    card.classList.add('hidden');
    return;
  }

  const b = plot.building;
  const spec = BUILDINGS[b.type];
  const nextCost = b.level < 3 ? spec.upgrades[b.level - 1] : null;
  const synHtml =
    b.synergies.length > 0
      ? b.synergies.map((s) => `<span class="syn-tag">${s}</span>`).join('')
      : '<span class="syn-tag">Place neighbors for synergy</span>';

  const staffOpts = [
    `<option value="">-- Unassigned --</option>`,
    ...state.staff.map(
      (s) =>
        `<option value="${s.id}" ${b.staffId === s.id ? 'selected' : ''}>${s.name} (${s.roleTitle} Lv.${s.level})</option>`
    ),
  ].join('');

  const priceRow = spec.serviceBuilding
    ? `<div class="insp-row">
         <span>Ticket Price</span>
         <div class="price-stepper">
           <button class="mini-btn" data-insp="price-down" type="button">-</button>
           <strong>$${b.price}</strong>
           <button class="mini-btn" data-insp="price-up" type="button">+</button>
         </div>
       </div>`
    : `<div class="insp-row"><span>Aura Reach</span><strong>Adjacent Stalls (+${22 + (b.level - 1) * 10}%)</strong></div>`;

  card.innerHTML = `
    <div class="insp-head">
      <span class="insp-title">${spec.name} · Lv.${b.level}</span>
      <div>
        <span class="insp-zone">${plot.zone === 'waterfront' ? 'PRIME' : 'HUB'}</span>
        <button class="mini-btn" data-insp="close" type="button">&times;</button>
      </div>
    </div>
    <div class="insp-synergies">${synHtml}</div>
    ${priceRow}
    <div class="insp-row">
      <span>Today Sales</span>
      <strong>${b.todaySales} served ($${b.revenue} total)</strong>
    </div>
    ${
      spec.serviceBuilding
        ? `<div class="insp-row">
             <span>Staff</span>
             <select id="insp-staff-select" class="insp-select">${staffOpts}</select>
           </div>`
        : ''
    }
    <div class="insp-actions">
      ${
        nextCost
          ? `<button class="btn-primary" data-insp="upgrade" type="button">Upgrade Lv.${b.level + 1} ($${nextCost})</button>`
          : `<button class="btn-primary" disabled type="button">Max Level</button>`
      }
      <button class="btn-danger" data-insp="demolish" type="button">Sell +$${Math.round(spec.cost * 0.5)}</button>
    </div>
  `;
  card.classList.remove('hidden');
}

export function updateHud(state) {
  const regime = getRegime(state.month);
  const nextRegime = getNextRegime(state.month);

  document.getElementById('hud-cash').textContent = `$${state.cash.toLocaleString('en-US')}`;
  const deltaEl = document.getElementById('hud-delta');
  const sign = state.todayNet >= 0 ? '+' : '-';
  deltaEl.textContent = `${sign}$${Math.abs(state.todayNet)}`;
  deltaEl.className = `delta-badge ${state.todayNet >= 0 ? 'pos' : 'neg'}`;

  document.getElementById('cash-pill').classList.toggle('flash', state.cashFlash > 0);
  document.getElementById('hud-date').textContent = `M${state.month} · D${state.day}`;
  document.getElementById('hud-regime').textContent = regime.badge;
  document.getElementById('hud-day-fill').style.width = `${Math.min(100, (state.dayTime / WORLD.DAY_SECONDS) * 100)}%`;
  document.getElementById('hud-rep').textContent = `${state.reputation}`;

  const activeSpeed = state.paused ? 0 : state.speed;
  document.querySelectorAll('.spd-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.speed) === activeSpeed);
  });

  document.getElementById('btn-crew').classList.toggle('active', state.activeModal === 'crew');
  document.getElementById('btn-profit').classList.toggle('active', state.activeModal === 'profit');
  document.getElementById('btn-mute').textContent = state.muted ? '\u{1F507}' : '\u{1F50A}';

  for (const key of STOCK_ORDER) {
    const qty = state.stock[key];
    const cap = state.stockCap[key];
    const pill = document.querySelector(`[data-stock="${key}"]`);
    const valEl = document.getElementById(`stock-val-${key}`);
    const fillEl = document.getElementById(`stock-fill-${key}`);
    const orderBtn = pill.querySelector('.stock-buy-btn');
    const quote = getOrderQuote(state, key, 'crate');
    valEl.textContent = `${qty}/${cap}`;
    fillEl.style.width = `${Math.min(100, (qty / Math.max(1, cap)) * 100)}%`;
    pill.classList.toggle('low', qty <= 8);
    orderBtn.textContent = `+$${quote.cost}`;
    orderBtn.title = `Buy +${quote.qty} ${STOCKS[key].name} ($${getStockUnitPrice(state, key)}/u; Shift+Click for Bulk)`;
  }

  document.querySelectorAll('.build-card').forEach((btn) => {
    const type = btn.dataset.build;
    const spec = BUILDINGS[type];
    btn.classList.toggle('selected', state.activeTool === type);
    btn.classList.toggle('poor', state.cash < spec.cost);
  });

  // 右侧实时流水账卡
  const ledgerCard = document.getElementById('ledger-card');
  ledgerCard.classList.toggle('hidden', !state.ledgerOpen || state.screen === 'title');
  const todayEl = document.getElementById('ledger-today');
  todayEl.textContent = `Today ${sign}$${Math.abs(state.todayNet)}`;
  todayEl.className = `ledger-net ${state.todayNet >= 0 ? 'pos' : 'neg'}`;

  document.getElementById('ledger-list').innerHTML = state.ledger
    .slice(0, 6)
    .map(
      (item) => `
      <li class="ledger-item">
        <span class="ledger-label">D${item.day} ${item.label}</span>
        <span class="ledger-amt ${item.amount >= 0 ? 'pos' : 'neg'}">${item.amount >= 0 ? '+' : '-'}$${Math.abs(item.amount)}</span>
      </li>`
    )
    .join('');

  document.getElementById('forecast-chip').textContent = `NEXT M${state.month + 1}: ${nextRegime.badge}`;

  const toastEl = document.getElementById('toast-banner');
  if (state.toast && state.toast.timer > 0) {
    toastEl.textContent = state.toast.text;
    toastEl.classList.remove('hidden');
  } else {
    toastEl.classList.add('hidden');
  }

  updateInspector(state);
}
