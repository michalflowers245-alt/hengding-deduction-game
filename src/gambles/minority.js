/** 少数决断 — 配置（数据驱动入口） */
export const minorityConfig = {
  id: 'minority',
  name: '少数决断',
  players: 4,
  rounds: 3,
  range: [0, 100],
  surfaceCoef: 0.8,
  hiddenCoefRound: 3,
  hiddenCoef: 1.0,
  fakeQuota: 1,
  winNeed: 2,
  publicRules: [
    '每人秘密选择 0–100 的整数。',
    '目标值 = 全员平均数 × 0.8，最接近者赢本轮。',
    '先赢 2 轮者胜出；否则 3 轮后胜场最多者胜。',
    '每人每局限 1 次「伪造公示」。',
  ],
  hints: {
    1: '目标是平均数乘以系数，不是猜别人报什么那么简单。',
    2: '有人提过：系数并非每一轮都一样。',
    3: '把火力留给第三轮——如果你已经印证了残页。',
  },
};

export function coefForRound(round) {
  if (round === minorityConfig.hiddenCoefRound) return minorityConfig.hiddenCoef;
  return minorityConfig.surfaceCoef;
}

export function resolveRound(choices, round) {
  const vals = choices.map((c) => c.value);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const coef = coefForRound(round);
  const target = avg * coef;
  let best = null;
  let bestDist = Infinity;
  for (const c of choices) {
    const d = Math.abs(c.value - target);
    if (d < bestDist - 1e-9) {
      bestDist = d;
      best = c.id;
    } else if (Math.abs(d - bestDist) < 1e-9) {
      best = null;
    }
  }
  return { avg, coef, target, winner: best, choices: choices.map((c) => ({ ...c })) };
}

export function aiZhou(round, playerLast, flags) {
  if (round === 1) return 48 + Math.floor(Math.random() * 5);
  if (round === 2) {
    if (playerLast != null && Math.abs(playerLast - 50) < 8) return 22 + Math.floor(Math.random() * 8);
    return 40 + Math.floor(Math.random() * 20);
  }
  if (flags?.boughtInfo || flags?.h1Confirmed) return 55 + Math.floor(Math.random() * 15);
  return 35 + Math.floor(Math.random() * 25);
}

export function aiNpc(round, style) {
  if (style === 'safe') return 40 + Math.floor(Math.random() * 20);
  if (style === 'chaos') return Math.floor(Math.random() * 101);
  return 30 + Math.floor(Math.random() * 40);
}

export function createMinorityMatch(storeFlags) {
  return {
    round: 1,
    scores: { player: 0, zhou: 0, lin: 0, kao: 0 },
    history: [],
    playerLast: null,
    fakeLeft: minorityConfig.fakeQuota,
    flags: storeFlags,
  };
}

export function playPlayerRound(match, playerValue, useFake, fakeValue) {
  const round = match.round;
  const zhou = aiZhou(round, match.playerLast, match.flags);
  const lin = aiNpc(round, 'safe');
  const kao = aiNpc(round, round === 2 ? 'chaos' : 'safe');

  const choices = [
    { id: 'player', value: playerValue, public: useFake ? fakeValue : playerValue, fake: !!useFake },
    { id: 'zhou', value: zhou, public: zhou },
    { id: 'lin', value: lin, public: lin },
    { id: 'kao', value: kao, public: kao },
  ];

  if (useFake) match.fakeLeft = Math.max(0, match.fakeLeft - 1);

  const result = resolveRound(choices, round);
  match.history.push(result);
  match.playerLast = playerValue;
  if (result.winner) match.scores[result.winner] = (match.scores[result.winner] || 0) + 1;
  match.round += 1;
  return result;
}

export function matchOver(match) {
  if (match.scores.player >= minorityConfig.winNeed) return 'player';
  if (match.scores.zhou >= minorityConfig.winNeed) return 'zhou';
  if (match.scores.lin >= minorityConfig.winNeed) return 'lin';
  if (match.scores.kao >= minorityConfig.winNeed) return 'kao';
  if (match.round > minorityConfig.rounds) {
    const entries = Object.entries(match.scores).sort((a, b) => b[1] - a[1]);
    if (entries[0][1] === entries[1][1]) return 'draw';
    return entries[0][0];
  }
  return null;
}
