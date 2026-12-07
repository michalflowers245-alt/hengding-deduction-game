const SAVE_KEY = 'hengding_mvp_v1';

export function freshState() {
  return {
    phase: 'title', // title | explore | dialogue | gamble | result
    name: '无名者',
    cash: 5200,
    debt: 120000,
    stress: 18,
    focus: 100,
    clues: [],
    flags: {
      talkedShen: false,
      boughtInfo: false,
      h1Suspected: false, // 第三轮系数可能变
      h1Confirmed: false,
      chapter1Done: false,
      chapter1Win: false,
    },
    questStep: 'talk_shen',
    fakeLeft: 1,
    gambleWins: 0,
    gambleLosses: 0,
    pos: { x: 0, y: 0, z: 8 },
    yaw: 0,
  };
}

export function createStore() {
  let S = freshState();
  const listeners = new Set();
  return {
    get: () => S,
    set(patch) {
      Object.assign(S, patch);
      listeners.forEach((fn) => fn(S));
    },
    patch(fn) {
      fn(S);
      listeners.forEach((l) => l(S));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    reset() {
      S = freshState();
      listeners.forEach((fn) => fn(S));
    },
    save() {
      const snap = {
        ...S,
        clues: [...S.clues],
        flags: { ...S.flags },
        pos: { ...S.pos },
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
    },
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        S = { ...freshState(), ...data, clues: data.clues || [], flags: { ...freshState().flags, ...data.flags } };
        listeners.forEach((fn) => fn(S));
        return true;
      } catch {
        return false;
      }
    },
  };
}

export function addStress(S, n) {
  S.stress = Math.max(0, Math.min(100, S.stress + n));
}

export function addCash(S, n) {
  S.cash = Math.max(0, S.cash + n);
}
