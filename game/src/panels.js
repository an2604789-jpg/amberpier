// 独立弹窗面板控制器：标题开局页、员工与实时客群面板、月度损益报告与多月柱状图、破产救援面板
import { BUILDINGS, CHARTERS, GUEST_TYPES } from './config.js';
import { computeAvoidableInsight, getNextRegime, getRegime } from './economy.js';

function fmtMoney(v) {
  return Math.round(v).toLocaleString('en-US');
}

function getStaffAvatarSvg(member) {
  const variant = member.avatarSeed % 3;
  const glasses =
    variant === 1
      ? `<circle cx="19" cy="20" r="2.6" fill="none" stroke="#241b15" stroke-width="1.3"/><circle cx="25" cy="20" r="2.6" fill="none" stroke="#241b15" stroke-width="1.3"/><line x1="21.6" y1="20" x2="22.4" y2="20" stroke="#241b15" stroke-width="1.3"/>`
      : '';
  const hairExtra =
    variant === 2
      ? `<circle cx="13" cy="21" r="3" fill="${member.hairColor}"/><circle cx="31" cy="21" r="3" fill="${member.hairColor}"/>`
      : '';
  return `
    <svg viewBox="0 0 44 44" class="staff-avatar">
      <circle cx="22" cy="22" r="20" fill="#efe1c6" stroke="#241b15" stroke-width="2"/>
      <path d="M10 39 C10 29, 34 29, 34 39 Z" fill="${member.apron}" stroke="#241b15" stroke-width="2"/>
      ${hairExtra}
      <circle cx="22" cy="20" r="8" fill="${member.skinTone}" stroke="#241b15" stroke-width="2"/>
      <path d="M14 18 Q22 9 30 18" fill="${member.hairColor}"/>
      ${glasses}
      <ellipse cx="22" cy="12" rx="9" ry="3.6" fill="${member.hat}" stroke="#241b15" stroke-width="1.8"/>
    </svg>
  `;
}

function buildLiveReport(state) {
  const ms = state.monthStats;
  const regime = getRegime(state.month);
  const salesTotal = Object.values(ms.salesByType).reduce((acc, v) => acc + v, 0);
  const grossRevenue = Math.round(salesTotal + ms.synergyBonus + ms.tipsEarned);
  const totalExpenses = Math.round(
    ms.stockCost + ms.wagesPaid + ms.upkeepPaid + ms.rentPaid + ms.spoilageCost + ms.loanInterest
  );
  return {
    month: state.month,
    regimeName: regime.name,
    regimeBadge: regime.badge,
    grossRevenue,
    totalExpenses,
    netProfit: grossRevenue - totalExpenses,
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
    insight: computeAvoidableInsight(state.avoidableLoss, regime),
    nextRegime: getNextRegime(state.month),
    isLivePreview: true,
  };
}

function buildProfitChartSvg(reports) {
  const list = reports.slice(-4);
  const width = 480;
  const height = 220;
  const padL = 52;
  const padR = 16;
  const padT = 42;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(
    400,
    ...list.map((r) => Math.max(r.grossRevenue, r.totalExpenses))
  );
  const niceMax = Math.ceil((maxVal * 1.12) / 400) * 400;
  const stepW = plotW / Math.max(1, list.length);
  const barW = Math.min(34, stepW * 0.28);

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const val = Math.round(niceMax * ratio);
      const y = padT + plotH * (1 - ratio);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#dfd0b6" stroke-dasharray="${ratio === 0 ? '' : '4 4'}" stroke-width="${ratio === 0 ? 2 : 1.2}"/>
        <text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10.5" font-weight="800" fill="#5c4b3d">$${fmtMoney(val)}</text>
      `;
    })
    .join('');

  const bars = list
    .map((r, idx) => {
      const cx = padL + stepW * (idx + 0.5);
      const revH = (r.grossRevenue / niceMax) * plotH;
      const expH = (r.totalExpenses / niceMax) * plotH;
      const revY = padT + plotH - revH;
      const expY = padT + plotH - expH;
      const topY = Math.min(revY, expY) - 8;
      const netColor = r.netProfit >= 0 ? '#166e49' : '#b82a2a';
      const netText = `${r.netProfit >= 0 ? '+' : '-'}$${fmtMoney(Math.abs(r.netProfit))}`;

      return `
        <rect x="${cx - barW - 3}" y="${revY}" width="${barW}" height="${revH}" rx="4" fill="#23865f" stroke="#241b15" stroke-width="1.8"/>
        <rect x="${cx + 3}" y="${expY}" width="${barW}" height="${expH}" rx="4" fill="#d9583b" stroke="#241b15" stroke-width="1.8"/>
        <rect x="${cx - 36}" y="${Math.max(4, topY - 17)}" width="72" height="17" rx="5" fill="${r.netProfit >= 0 ? '#dcf5e8' : '#fde2e2'}" stroke="${netColor}" stroke-width="1.4"/>
        <text x="${cx}" y="${Math.max(15.5, topY - 5.5)}" text-anchor="middle" font-size="10.5" font-weight="900" fill="${netColor}">${netText}</text>
        <text x="${cx}" y="${height - 12}" text-anchor="middle" font-size="11.5" font-weight="900" fill="#241b15">M${r.month}${r.isLivePreview ? ' (Live)' : ''}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:196px;display:block">
      ${gridLines}
      ${bars}
      <rect x="${padL}" y="5" width="10" height="10" rx="2" fill="#23865f" stroke="#241b15" stroke-width="1.2"/>
      <text x="${padL + 14}" y="14" font-size="10.5" font-weight="800" fill="#241b15">Revenue</text>
      <rect x="${padL + 74}" y="5" width="10" height="10" rx="2" fill="#d9583b" stroke="#241b15" stroke-width="1.2"/>
      <text x="${padL + 88}" y="14" font-size="10.5" font-weight="800" fill="#241b15">Expenses</text>
    </svg>
  `;
}

function renderTitleOverlay(state) {
  const el = document.getElementById('title-overlay');
  if (state.screen !== 'title') {
    el.classList.add('hidden');
    return;
  }

  const chartersHtml = CHARTERS.map(
    (c) => `
      <button type="button" class="charter-card ${state.charterId === c.id ? 'selected' : ''}" data-charter="${c.id}">
        <span class="charter-tag">${c.tag}</span>
        <div class="charter-name">${c.name}</div>
        <div class="charter-desc">${c.summary}</div>
      </button>
    `
  ).join('');

  el.innerHTML = `
    <div class="title-card">
      <span class="title-kicker">MAKE.FUN HARBOR MARKET TYCOON</span>
      <h1 class="title-logo">AMBERPIER</h1>
      <p class="title-sub">Build across 12 pier slots with 6 stall blueprints, pair golden synergies, manage spoilage &amp; master shifting coastal demand.</p>
      <div class="charter-grid">${chartersHtml}</div>
      <button type="button" class="cta-btn" data-title="start">OPEN FOR BUSINESS</button>
      <div class="title-hints">
        <span>[1-6] Build Blueprint</span> &middot;
        <span>Click Slot to Build / Price</span> &middot;
        <span>[S] Crew &amp; Guests</span> &middot;
        <span>[P] Profit &amp; Loss</span> &middot;
        <span>[Space] Pause</span>
      </div>
    </div>
  `;
  el.classList.remove('hidden');
}

function renderCrewModal(state) {
  const el = document.getElementById('crew-modal');
  if (state.activeModal !== 'crew' || state.screen === 'title') {
    el.classList.add('hidden');
    return;
  }

  const builtStalls = state.plots.filter((p) => p.building && BUILDINGS[p.building.type].serviceBuilding);
  const staffHtml =
    state.staff.length > 0
      ? state.staff
          .map((member) => {
            const stars = '\u2605'.repeat(member.level) + '\u2606'.repeat(3 - member.level);
            const stallOpts = [
              `<option value="">-- Idle ($${member.wage}/d) --</option>`,
              ...builtStalls.map((p) => {
                const sp = BUILDINGS[p.building.type];
                const matchTag = member.specialty === p.building.type ? ' ★Match' : '';
                return `<option value="${p.id}" ${member.assignedPlotId === p.id ? 'selected' : ''}>#${p.id + 1} ${sp.shortName}${matchTag}</option>`;
              }),
            ].join('');
            const trainCost = member.level === 1 ? 110 : 185;
            return `
              <div class="staff-card">
                ${getStaffAvatarSvg(member)}
                <div class="staff-meta">
                  <div class="staff-name-row">
                    <span>${member.name}</span>
                    <span class="trait-chip">${member.trait.label}</span>
                    <span style="color:#d48c20">${stars}</span>
                  </div>
                  <div class="staff-sub">${member.roleTitle} (${BUILDINGS[member.specialty].shortName}) · $${member.wage}/d · ${member.servedCount} served</div>
                </div>
                <div class="staff-controls">
                  <select class="insp-select" data-staff-assign="${member.id}">${stallOpts}</select>
                  ${
                    member.level < 3
                      ? `<button class="mini-btn" data-staff-train="${member.id}" type="button">Train $${trainCost}</button>`
                      : `<span class="trait-chip">MAX</span>`
                  }
                  <button class="mini-btn" data-staff-fire="${member.id}" type="button" title="Dismiss">&times;</button>
                </div>
              </div>
            `;
          })
          .join('')
      : '<div class="staff-card">No crew hired yet. Hire a specialist below to boost serve speed &amp; tips!</div>';

  const applicantsHtml = state.applicants
    .map(
      (cand) => `
      <div class="applicant-card">
        <strong>${cand.name}</strong>
        <span>${cand.roleTitle} · ${cand.trait.label}</span>
        <span>Best: ${BUILDINGS[cand.specialty].shortName} · $${cand.wage}/d</span>
        <button class="btn-primary" data-hire="${cand.id}" type="button">Hire ($${cand.hireFee})</button>
      </div>
    `
    )
    .join('');

  // 计算实时客群分布
  const counts = { commuter: 0, tourist: 0, vip: 0, local: 0 };
  for (const c of state.customers) {
    if (counts[c.archetype] !== undefined) counts[c.archetype] += 1;
  }
  const totalLive = Math.max(1, state.customers.length);
  const regime = getRegime(state.month);

  const mixHtml = Object.entries(GUEST_TYPES)
    .map(([key, info]) => {
      const liveCount = counts[key];
      const pct =
        state.customers.length > 0
          ? Math.round((liveCount / totalLive) * 100)
          : regime.guestWeights[key];
      return `
        <div class="mix-row">
          <span>${info.label}</span>
          <div class="mix-track"><div class="mix-fill" style="width:${pct}%;background:${info.color}"></div></div>
          <span>${state.customers.length > 0 ? liveCount : `${pct}%`}</span>
        </div>
      `;
    })
    .join('');

  const feedHtml =
    state.recentFeedback.length > 0
      ? state.recentFeedback
          .slice(0, 5)
          .map(
            (fb) => `
            <div class="feedback-item ${fb.tone}">
              <span>${fb.guest} · ${fb.stall}</span>
              <strong>${fb.text}</strong>
            </div>
          `
          )
          .join('')
      : '<div class="feedback-item good"><span>Harbor Ferry</span><strong>Guests disembarking onto pier...</strong></div>';

  const pricingHtml = builtStalls
    .slice(0, 6)
    .map((p) => {
      const b = p.building;
      const spec = BUILDINGS[b.type];
      return `
        <div class="price-tile">
          <span>#${p.id + 1} ${spec.shortName}</span>
          <div class="price-stepper">
            <button class="mini-btn" data-matrix-price="${p.id}:-1" type="button">-</button>
            <strong>$${b.price}</strong>
            <button class="mini-btn" data-matrix-price="${p.id}:1" type="button">+</button>
          </div>
        </div>
      `;
    })
    .join('');

  el.innerHTML = `
    <div class="modal-panel">
      <div class="modal-header">
        <h2>CREW ROSTER &amp; LIVE GUEST PULSE — MONTH ${state.month} (${regime.name})</h2>
        <button type="button" class="modal-close" data-modal-close="crew">Back to Pier (Esc)</button>
      </div>
      <div class="crew-body">
        <div class="panel-section">
          <div class="section-title">
            <span>ACTIVE PIER CREW (${state.staff.length})</span>
            <span>Daily Payroll: $${state.staff.reduce((s, m) => s + m.wage, 0)}/d</span>
          </div>
          <div class="staff-list">${staffHtml}</div>
          <div class="section-title"><span>HIRING DOCK (NEW APPLICANTS)</span></div>
          <div class="applicant-grid">${applicantsHtml}</div>
        </div>

        <div class="panel-section">
          <div class="section-title">
            <span>LIVE GUEST PULSE (${state.customers.length} ON PIER)</span>
            <span>Served: ${state.monthStats.servedCount} · Walkouts: ${state.monthStats.walkouts}</span>
          </div>
          <div class="guest-mix">${mixHtml}</div>
          <div class="section-title"><span>REAL-TIME GUEST SENTIMENT &amp; PRICING</span></div>
          <div class="feedback-list">${feedHtml}</div>
          <div class="section-title"><span>QUICK STALL PRICING MATRIX</span></div>
          <div class="price-matrix">${pricingHtml}</div>
        </div>
      </div>
    </div>
  `;
  el.classList.remove('hidden');
}

function renderProfitModal(state) {
  const el = document.getElementById('profit-modal');
  const showProfit = state.screen === 'profit' || state.activeModal === 'profit';
  if (!showProfit || state.screen === 'title') {
    el.classList.add('hidden');
    return;
  }

  const isMonthEnd = state.screen === 'profit';
  const report = isMonthEnd ? state.latestReport : buildLiveReport(state);
  const chartList = isMonthEnd ? state.monthHistory : [...state.monthHistory, report];
  const salesTotal = Object.values(report.salesByType).reduce((a, b) => a + b, 0);
  const netSign = report.netProfit >= 0 ? '+' : '-';
  const netClass = report.netProfit >= 0 ? 'pos' : 'neg';
  const hasAvoidable = report.insight.totalAvoidable > 20;

  const actionButton = isMonthEnd
    ? `<button type="button" class="cta-btn" style="padding:10px 20px;font-size:14px" data-profit="next-month">START MONTH ${state.month + 1} &rarr;</button>`
    : `<button type="button" class="cta-btn" style="padding:10px 20px;font-size:14px" data-modal-close="profit">RETURN TO PIER</button>`;

  const loanBtn =
    isMonthEnd && state.cash < 200 && !state.loanTaken
      ? `<button type="button" class="btn-primary" style="flex:0 0 auto" data-profit="loan">Credit Line (+$450)</button>`
      : '';

  const prevReport = chartList.length >= 2 ? chartList[chartList.length - 2] : null;
  const isTurnaround = prevReport && prevReport.netProfit < 0 && report.netProfit > 0;
  const insightTitle = isTurnaround
    ? `CFO TURNAROUND · Rebounded +$${fmtMoney(report.netProfit - prevReport.netProfit)} from M${prevReport.month} Dip`
    : `CFO INSIGHT · ${report.insight.headline}`;
  const insightDetail = isTurnaround
    ? `Recovered from M${prevReport.month}'s ${prevReport.insight.headline.toLowerCase()} by tuning prices, adding synergies, and keeping inventory lean.`
    : report.insight.detail;

  el.innerHTML = `
    <div class="modal-panel">
      <div class="modal-header">
        <h2>MONTH ${report.month} PROFIT &amp; LOSS STATEMENT · ${report.regimeBadge}</h2>
        ${isMonthEnd ? `<span>Served ${report.servedCount} Guests · Cash: $${fmtMoney(state.cash)}</span>` : `<button type="button" class="modal-close" data-modal-close="profit">Close (Esc)</button>`}
      </div>
      <div class="profit-body">
        <div class="kpi-row">
          <div class="kpi-card rev">
            <div class="kpi-label">GROSS REVENUE</div>
            <div class="kpi-val" style="color:#166e49">+$${fmtMoney(report.grossRevenue)}</div>
          </div>
          <div class="kpi-card exp">
            <div class="kpi-label">TOTAL OPERATING EXPENSES</div>
            <div class="kpi-val" style="color:#b83724">-$${fmtMoney(report.totalExpenses)}</div>
          </div>
          <div class="kpi-card net ${netClass}">
            <div class="kpi-label">${isMonthEnd ? 'MONTH NET PROFIT' : 'MONTH-TO-DATE NET'}</div>
            <div class="kpi-val" style="color:${report.netProfit >= 0 ? '#166e49' : '#b82a2a'}">${netSign}$${fmtMoney(Math.abs(report.netProfit))}</div>
          </div>
        </div>

        <div class="profit-split">
          <div class="chart-box">
            <div class="section-title"><span>MULTI-MONTH REVENUE VS EXPENSES</span><span>${chartList.length} Month(s)</span></div>
            ${buildProfitChartSvg(chartList)}
          </div>

          <div class="ledger-table-box">
            <div class="section-title"><span>ITEMIZED LEDGER BREAKDOWN</span><span>Served: ${report.servedCount}</span></div>
            <table class="pnl-table">
              <tr><td>Stall Product Sales</td><td style="color:#166e49">+$${fmtMoney(salesTotal)}</td></tr>
              <tr><td>Synergies &amp; Guest Tips</td><td style="color:#166e49">+$${fmtMoney(report.synergyBonus + report.tipsEarned)}</td></tr>
              <tr><td>Wholesale Stock Purchases</td><td style="color:#b83724">-$${fmtMoney(report.stockCost)}</td></tr>
              <tr><td>Staff Wages</td><td style="color:#b83724">-$${fmtMoney(report.wagesPaid)}</td></tr>
              <tr><td>Pier Rent &amp; Stall Upkeep</td><td style="color:#b83724">-$${fmtMoney(report.rentPaid + report.upkeepPaid)}</td></tr>
              <tr><td>Perishable Spoilage Waste</td><td style="color:#b83724">-$${fmtMoney(report.spoilageCost)}</td></tr>
              <tr class="total-row"><td>Net Operating Profit</td><td style="color:${report.netProfit >= 0 ? '#166e49' : '#b82a2a'}">${netSign}$${fmtMoney(Math.abs(report.netProfit))}</td></tr>
            </table>
          </div>
        </div>

        <div class="insight-forecast-row">
          <div class="insight-box ${hasAvoidable ? 'alert' : ''}">
            <div class="insight-title">${insightTitle}</div>
            <div class="insight-detail">${insightDetail}</div>
          </div>

          <div class="next-month-box">
            <div class="next-month-meta">
              <strong>FORECAST M${report.month + 1}: ${report.nextRegime.badge}</strong>
              <span>${report.nextRegime.summary}</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              ${loanBtn}
              ${actionButton}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  el.classList.remove('hidden');
}

function renderEndOverlay(state) {
  const el = document.getElementById('end-overlay');
  if (state.screen !== 'gameover') {
    el.classList.add('hidden');
    return;
  }

  const totalServed = state.monthHistory.reduce((acc, r) => acc + r.servedCount, state.monthStats.servedCount);
  el.innerHTML = `
    <div class="title-card">
      <span class="title-kicker">PIER CHARTER CLOSED</span>
      <h2 class="title-logo" style="font-size:36px">HARBOR BANKRUPTCY</h2>
      <p class="title-sub">Amberpier operated for ${state.month} month(s) and served ${totalServed} guests (Final Rep ★${state.reputation}).</p>
      <button type="button" class="cta-btn" data-title="restart">START NEW CHARTER (R)</button>
    </div>
  `;
  el.classList.remove('hidden');
}

export function initPanels(state, actions) {
  document.getElementById('title-overlay').addEventListener('click', (e) => {
    const charterBtn = e.target.closest('[data-charter]');
    if (charterBtn) {
      actions.selectCharter(charterBtn.dataset.charter);
      return;
    }
    if (e.target.closest('[data-title="start"]')) actions.startGame();
  });

  document.getElementById('crew-modal').addEventListener('click', (e) => {
    if (e.target.closest('[data-modal-close]')) {
      actions.closeModal();
      return;
    }
    const hireBtn = e.target.closest('[data-hire]');
    if (hireBtn) {
      actions.hireApplicant(hireBtn.dataset.hire);
      return;
    }
    const trainBtn = e.target.closest('[data-staff-train]');
    if (trainBtn) {
      actions.trainCrew(trainBtn.dataset.staffTrain);
      return;
    }
    const fireBtn = e.target.closest('[data-staff-fire]');
    if (fireBtn) {
      actions.fireCrew(fireBtn.dataset.staffFire);
      return;
    }
    const priceBtn = e.target.closest('[data-matrix-price]');
    if (priceBtn) {
      const [idStr, deltaStr] = priceBtn.dataset.matrixPrice.split(':');
      actions.nudgePrice(Number(idStr), Number(deltaStr));
    }
  });

  document.getElementById('crew-modal').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-staff-assign]');
    if (!sel) return;
    actions.assignStaffToPlot(sel.dataset.staffAssign, sel.value === '' ? null : Number(sel.value));
  });

  document.getElementById('profit-modal').addEventListener('click', (e) => {
    if (e.target.closest('[data-modal-close]')) actions.closeModal();
    else if (e.target.closest('[data-profit="next-month"]')) actions.nextMonth();
    else if (e.target.closest('[data-profit="loan"]')) actions.takeLoan();
  });

  document.getElementById('end-overlay').addEventListener('click', (e) => {
    if (e.target.closest('[data-title="restart"]')) actions.restartGame();
  });
}

export function renderActivePanel(state) {
  renderTitleOverlay(state);
  renderCrewModal(state);
  renderProfitModal(state);
  renderEndOverlay(state);
}
