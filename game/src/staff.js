// 员工雇佣、分配、培训与专精加权计算
import { BUILDINGS, STAFF_NAMES, STAFF_ROLES, STAFF_TRAITS } from './config.js';
import { recordLedger, showToast } from './economy.js';

const ROLE_KEYS = Object.keys(STAFF_ROLES);

function makeApplicant(state, idxHint = 0) {
  const rng = state.rng;
  const roleKey = ROLE_KEYS[(state.month + idxHint + rng.int(0, ROLE_KEYS.length - 1)) % ROLE_KEYS.length];
  const role = STAFF_ROLES[roleKey];
  const trait = STAFF_TRAITS[rng.int(0, STAFF_TRAITS.length - 1)];
  const usedNames = new Set([
    ...state.staff.map((s) => s.name),
    ...state.applicants.map((a) => a.name),
  ]);
  const pool = STAFF_NAMES.filter((n) => !usedNames.has(n));
  const name = (pool.length > 0 ? rng.pick(pool) : rng.pick(STAFF_NAMES)) ?? 'Nora Vance';
  const id = `crew-${state.nextId}`;
  state.nextId += 1;

  return {
    id,
    name,
    roleKey,
    roleTitle: role.title,
    specialty: role.specialty,
    apron: role.apron,
    hat: role.hat,
    trait,
    level: 1,
    wage: Math.max(18, role.baseWage + trait.wageMod),
    hireFee: role.hireFee,
    avatarSeed: rng.int(1, 9999),
    skinTone: rng.pick(['#f2cfb3', '#e0b18c', '#c88e64', '#f7dcc6']),
    hairColor: rng.pick(['#2d221e', '#6f422b', '#b87032', '#1d3247']),
  };
}

export function refreshApplicants(state) {
  state.applicants = [];
  for (let i = 0; i < 3; i += 1) {
    state.applicants.push(makeApplicant(state, i));
  }
}

export function hireStaff(state, applicantId) {
  const idx = state.applicants.findIndex((a) => a.id === applicantId);
  if (idx === -1) return null;
  const cand = state.applicants[idx];

  if (state.cash < cand.hireFee) {
    showToast(state, `Need $${cand.hireFee} signing fee for ${cand.name}.`, 'warn');
    return null;
  }

  state.applicants.splice(idx, 1);
  state.applicants.push(makeApplicant(state, state.staff.length));

  const member = {
    ...cand,
    assignedPlotId: null,
    servedCount: 0,
    bobPhase: state.rng.range(0, Math.PI * 2),
  };

  // 自动优先匹配专精且尚无员工的营业建筑
  const matchPlot =
    state.plots.find((p) => p.building && p.building.type === member.specialty && !p.building.staffId) ??
    state.plots.find(
      (p) => p.building && BUILDINGS[p.building.type].serviceBuilding && !p.building.staffId
    );
  if (matchPlot) {
    member.assignedPlotId = matchPlot.id;
    matchPlot.building.staffId = member.id;
  }

  state.staff.push(member);
  recordLedger(state, -cand.hireFee, `Hired ${member.name} (${member.roleTitle})`, 'wages');
  showToast(state, `${member.name} joined your pier crew!`, 'good');
  return member;
}

export function assignStaff(state, staffId, plotId) {
  const member = state.staff.find((s) => s.id === staffId);
  if (!member) return false;

  if (member.assignedPlotId !== null) {
    const prevPlot = state.plots[member.assignedPlotId];
    if (prevPlot?.building && prevPlot.building.staffId === member.id) {
      prevPlot.building.staffId = null;
    }
  }

  if (plotId === null || plotId === undefined) {
    member.assignedPlotId = null;
    return true;
  }

  const targetPlot = state.plots[plotId];
  if (!targetPlot?.building) return false;

  if (targetPlot.building.staffId) {
    const displaced = state.staff.find((s) => s.id === targetPlot.building.staffId);
    if (displaced) displaced.assignedPlotId = null;
  }

  member.assignedPlotId = plotId;
  targetPlot.building.staffId = member.id;
  return true;
}

export function trainStaff(state, staffId) {
  const member = state.staff.find((s) => s.id === staffId);
  if (!member || member.level >= 3) return false;

  const cost = member.level === 1 ? 110 : 185;
  if (state.cash < cost) {
    showToast(state, `Need $${cost} to train ${member.name}.`, 'warn');
    return false;
  }

  member.level += 1;
  member.wage += 6;
  recordLedger(state, -cost, `Trained ${member.name} Lv.${member.level}`, 'wages');
  showToast(state, `${member.name} reached Skill Lv.${member.level}!`, 'good');
  return true;
}

export function dismissStaff(state, staffId) {
  const idx = state.staff.findIndex((s) => s.id === staffId);
  if (idx === -1) return false;
  const member = state.staff[idx];

  if (member.assignedPlotId !== null) {
    const prev = state.plots[member.assignedPlotId];
    if (prev?.building && prev.building.staffId === member.id) {
      prev.building.staffId = null;
    }
  }
  state.staff.splice(idx, 1);
  showToast(state, `Released ${member.name} (-$${member.wage}/day saved).`, 'info');
  return true;
}

export function getBuildingStaffBonus(state, plot) {
  const b = plot?.building;
  if (!b || !b.staffId) return { speedMul: 1, tipBonus: 0, staff: null, matched: false };

  const member = state.staff.find((s) => s.id === b.staffId);
  if (!member) return { speedMul: 1, tipBonus: 0, staff: null, matched: false };

  const matched = member.specialty === b.type;
  const levelBoost = 0.2 + (member.level - 1) * 0.16;
  const specialtyBoost = matched ? 0.2 : 0.04;
  const speedMul = 1 + levelBoost + specialtyBoost + member.trait.speedBonus;
  const tipBonus = (matched ? 0.08 : 0.02) + (member.level - 1) * 0.05 + member.trait.tipBonus;

  return { speedMul, tipBonus, staff: member, matched };
}

export function stepStaffWork(state, dt) {
  for (const member of state.staff) {
    member.bobPhase += dt * (member.assignedPlotId !== null ? 4.4 : 1.6);
  }
}
