// 确定性 Mulberry32 伪随机数生成器，保证截图与复现运行严格一致

export function createRng(seed = 1) {
  let state = (seed >>> 0) || 1;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }

  function pick(items) {
    if (!items || items.length === 0) return null;
    return items[Math.floor(next() * items.length)];
  }

  function chance(probability) {
    return next() < probability;
  }

  return { next, range, int, pick, chance };
}
