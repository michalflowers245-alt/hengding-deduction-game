import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRound, coefForRound, matchOver } from './minority.js';

test('公开规则使用平均数的 0.8 倍作为目标', () => {
  const result = resolveRound([
    { id: 'a', value: 10 },
    { id: 'b', value: 20 },
    { id: 'c', value: 30 },
    { id: 'd', value: 40 },
  ], 1);
  assert.equal(result.avg, 25);
  assert.equal(result.target, 20);
  assert.equal(result.winner, 'b');
});

test('第三轮启用隐藏系数 1.0', () => {
  assert.equal(coefForRound(3), 1.0);
});

test('两名玩家并列最近时不指定单一胜者', () => {
  const result = resolveRound([
    { id: 'a', value: 19 },
    { id: 'b', value: 21 },
    { id: 'c', value: 30 },
    { id: 'd', value: 30 },
  ], 1);
  assert.equal(result.target, 20);
  assert.equal(result.winner, null);
});

test('先获得两胜的玩家结束比赛', () => {
  assert.equal(matchOver({
    round: 3,
    scores: { player: 2, zhou: 0, lin: 0, kao: 0 },
  }), 'player');
});
