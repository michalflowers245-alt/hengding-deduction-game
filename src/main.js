import * as THREE from 'three';
import './style.css';
import { createStore, addStress, addCash } from './core/state.js';
import { createAudio } from './core/audio.js';
import { createInput } from './core/input.js';
import { createPlayer } from './systems/player.js';
import { buildOldDistrict } from './scenes/oldDistrict.js';
import {
  minorityConfig,
  createMinorityMatch,
  playPlayerRound,
  matchOver,
} from './gambles/minority.js';
import { NPCS, QUEST } from './data/content.js';

const $ = (id) => document.getElementById(id);
const store = createStore();
const FX = createAudio(() => banner('浏览器未启用音频；游戏仍可继续。'));
const input = createInput();

let scene, camera, renderer, player, district;
let previousFrameTime;
let rendererReady = false;
let paused = false;
let hintLevel = 0;
let match = null;
let nearest = null;
let bannerT = 0;

const questLabel = {
  talk_shen: '与沈陌对话',
  find_clue: '寻找催债残页',
  optional_info: '可买情报 / 进入赌局',
  enter_gamble: '进入地下酒吧赌局',
  done: '第一章已结算',
};

function banner(msg) {
  const el = $('banner');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(bannerT);
  bannerT = setTimeout(() => el.classList.remove('show'), 2800);
}

function lockPlayerPointer() {
  if (!player?.canvas || typeof player.canvas.requestPointerLock !== 'function') {
    banner('当前浏览器不支持鼠标锁定，无法用鼠标转动视角。');
    return;
  }
  try {
    const request = player.lock();
    if (request && typeof request.catch === 'function') {
      request.catch(() => banner('浏览器未授予鼠标锁定。请点击场景重试；如果浏览器不支持指针锁定，鼠标视角不可用。'));
    }
  } catch {
    banner('鼠标锁定失败。请点击场景重试，或检查浏览器的指针锁定权限。');
  }
}

function refreshHUD() {
  const S = store.get();
  $('ui-cash').textContent = `现金 ¥${S.cash.toLocaleString()}`;
  $('ui-debt').textContent = `债务 ¥${S.debt.toLocaleString()}`;
  $('ui-stress').textContent = `压力 ${S.stress|0}`;
  $('ui-clue').textContent = `线索 ${S.clues.length}`;
  $('ui-quest').textContent = `任务 ${questLabel[S.questStep] || S.questStep}`;
  $('stress-fill').style.width = `${S.stress}%`;
  const shake = S.stress > 70 ? Math.min(3, (S.stress - 70) / 15) : 0;
  document.getElementById('app').style.transform = shake ? `translate(${(Math.random() - 0.5) * shake}px,0)` : '';
}

function show(id, on) {
  $(id).classList.toggle('hidden', !on);
  if (id === 'hud') $(id).classList.toggle('hidden', !on);
}

function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0a0d);
  scene.fog = new THREE.Fog(0x0c0a0d, 18, 42);
  camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 80);
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  } catch {
    const notice = $('startup-error');
    notice.hidden = false;
    notice.textContent = '当前浏览器无法创建 WebGL 画布。请更新浏览器、启用硬件加速后重试；开始和读档功能已暂停。';
    $('btn-new').disabled = true;
    $('btn-load').disabled = true;
    return false;
  }
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1));
  renderer.shadowMap.enabled = false;
  $('app').insertBefore(renderer.domElement, $('hud'));

  scene.add(new THREE.AmbientLight(0xffe8d8, 0.85));
  scene.add(new THREE.HemisphereLight(0xc8d0e0, 0x1a1010, 0.55));
  const key = new THREE.DirectionalLight(0xfff0e0, 0.45);
  key.position.set(4, 12, 6);
  scene.add(key);

  district = buildOldDistrict(scene);
  player = createPlayer(camera, () => district.colliders);
  player.setCanvas(renderer.domElement);
  scene.add(player.pivot);
  return true;
}

function startExplore(fromSave) {
  if (!rendererReady) return;
  const S = store.get();
  store.set({ phase: 'explore' });
  $('screen-title').classList.add('hidden');
  $('screen-result').classList.add('hidden');
  $('screen-pause').classList.add('hidden');
  $('hud').classList.remove('hidden');
  closeDialogue();
  closeGamble();
  if (!fromSave) player.setPos(0, 8);
  else player.setPos(S.pos.x, S.pos.z);
  refreshHUD();
  banner('旧城区窄巷。找到沈陌，或先调查。');
  lockPlayerPointer();
}

function nearestInteract() {
  const p = player.getPos();
  let best = null;
  let bd = 999;
  for (const it of district.interacts) {
    if (it.type === 'clue' && store.get().clues.includes(it.id)) continue;
    const d = Math.hypot(it.pos.x - p.x, it.pos.z - p.z);
    if (d < it.r && d < bd) {
      bd = d;
      best = it;
    }
  }
  return best;
}

function updatePrompt() {
  nearest = nearestInteract();
  const el = $('prompt');
  if (!nearest || store.get().phase !== 'explore' || paused) {
    el.classList.remove('show');
    return;
  }
  el.textContent = `按 E · ${nearest.name}`;
  el.classList.add('show');
}

function openDialogue(npcId) {
  const npc = NPCS[npcId];
  if (!npc) return;
  store.set({ phase: 'dialogue' });
  document.exitPointerLock?.();
  player.setLocked(false);
  $('dialogue').classList.add('active');
  $('dlg-name').textContent = npc.name;
  $('dlg-persona').textContent = npc.persona;
  const S = store.get();
  let text = npc.lines.greet;
  const choices = [];

  if (npcId === 'shenmo') {
    if (!S.flags.talkedShen) {
      store.patch((s) => {
        s.flags.talkedShen = true;
        if (s.questStep === 'talk_shen') s.questStep = 'find_clue';
      });
    }
    text = npc.lines.greet;
    choices.push({ t: '赌局规则是什么？', act: 'ask_rule' });
    choices.push({ t: '有没有隐藏规则？', act: 'ask_hidden' });
    if (S.flags.h1Suspected) choices.push({ t: '残页说第三轮系数会变。', act: 'after_clue' });
    choices.push({ t: '我去巷尾那扇门。', act: 'push' });
    choices.push({ t: '离开', act: 'leave' });
  } else if (npcId === 'agui') {
    text = npc.lines.greet;
    choices.push({ t: '买情报（¥3000）', act: 'sell' });
    choices.push({ t: '离开', act: 'leave' });
  }

  $('dlg-text').textContent = text;
  renderChoices(npcId, choices);
  refreshHUD();
}

function renderChoices(npcId, choices) {
  const box = $('dlg-choices');
  box.innerHTML = '';
  choices.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.textContent = c.t;
    b.onclick = () => onChoice(npcId, c.act);
    box.appendChild(b);
  });
}

function onChoice(npcId, act) {
  FX.click();
  const npc = NPCS[npcId];
  const S = store.get();
  if (act === 'leave') {
    closeDialogue();
    return;
  }
  if (npcId === 'shenmo') {
    if (act === 'ask_rule') $('dlg-text').textContent = npc.lines.ask_rule;
    if (act === 'ask_hidden') $('dlg-text').textContent = npc.lines.ask_hidden;
    if (act === 'after_clue') {
      $('dlg-text').textContent = npc.lines.after_clue;
      addStress(S, 4);
      store.set({});
    }
    if (act === 'push') {
      $('dlg-text').textContent = npc.lines.push;
      store.patch((s) => {
        if (s.questStep === 'find_clue' && s.clues.length) s.questStep = 'enter_gamble';
        else if (s.questStep === 'optional_info') s.questStep = 'enter_gamble';
      });
    }
    refreshHUD();
    return;
  }
  if (npcId === 'agui' && act === 'sell') {
    if (S.cash < 3000) {
      $('dlg-text').textContent = npc.lines.poor;
      return;
    }
    store.patch((s) => {
      addCash(s, -3000);
      s.flags.boughtInfo = true;
      s.flags.h1Suspected = true;
      if (!s.clues.includes('agui_tip')) s.clues.push('agui_tip');
      if (s.questStep === 'find_clue') s.questStep = 'optional_info';
    });
    $('dlg-text').textContent = npc.lines.sell;
    FX.clue();
    banner('购得半真情报：第三轮系数不是 0.8');
    tryConfirmH1();
    refreshHUD();
  }
}

function tryConfirmH1() {
  store.patch((s) => {
    const hasNote = s.clues.includes('debt_note');
    const hasTip = s.clues.includes('agui_tip');
    if (hasNote && hasTip) {
      s.flags.h1Confirmed = true;
      banner('双证印证：第三轮系数变为 1.0');
    } else if (hasNote || hasTip) {
      s.flags.h1Suspected = true;
    }
  });
}

function closeDialogue() {
  $('dialogue').classList.remove('active');
  store.set({ phase: 'explore' });
  refreshHUD();
  lockPlayerPointer();
}

function pickupClue() {
  store.patch((s) => {
    if (!s.clues.includes('debt_note')) s.clues.push('debt_note');
    s.flags.h1Suspected = true;
    if (s.questStep === 'find_clue') s.questStep = 'optional_info';
  });
  tryConfirmH1();
  FX.clue();
  banner('获得线索：催债通知残页——「第三轮，系数归位。」');
  refreshHUD();
}

function interact() {
  if (store.get().phase !== 'explore' || paused || !nearest) return;
  FX.click();
  if (nearest.type === 'npc') openDialogue(nearest.id);
  else if (nearest.type === 'clue') pickupClue();
  else if (nearest.type === 'door') openGamble();
}

function openGamble() {
  const S = store.get();
  if (!S.flags.talkedShen) {
    banner('先去找沈陌弄清条件。');
    return;
  }
  document.exitPointerLock?.();
  player.setLocked(false);
  store.set({ phase: 'gamble' });
  match = createMinorityMatch({ ...S.flags });
  hintLevel = 0;
  $('gamble').classList.add('active');
  $('g-title').textContent = minorityConfig.name;
  $('g-rules').innerHTML = minorityConfig.publicRules.map((r) => `· ${r}`).join('<br>');
  $('g-log').innerHTML = '';
  $('g-num').value = 50;
  $('g-fake').checked = false;
  $('g-fake-num').disabled = true;
  updateGambleUI();
  banner('周衡："合作吧。前两轮都报五十。"');
}

function closeGamble() {
  $('gamble').classList.remove('active');
}

function updateGambleUI() {
  if (!match) return;
  const S = store.get();
  $('g-status').textContent =
    `第 ${Math.min(match.round, minorityConfig.rounds)} / ${minorityConfig.rounds} 轮 · 伪造剩余 ${match.fakeLeft}` +
    (S.flags.h1Confirmed ? ' · 你已印证：第3轮系数=1.0' : S.flags.h1Suspected ? ' · 你怀疑系数会变' : '');
  $('g-scores').textContent =
    `胜场 你${match.scores.player} · 周衡${match.scores.zhou} · 林${match.scores.lin} · 考${match.scores.kao}`;
  $('g-submit').disabled = match.round > minorityConfig.rounds || !!matchOver(match);
}

function appendLog(html) {
  $('g-log').innerHTML += `<div>${html}</div>`;
  $('g-log').scrollTop = $('g-log').scrollHeight;
}

function submitRound() {
  if (!match || matchOver(match) || match.round > minorityConfig.rounds) return;
  let v = parseInt($('g-num').value, 10);
  if (Number.isNaN(v)) v = 0;
  v = Math.max(0, Math.min(100, v));
  const useFake = $('g-fake').checked && match.fakeLeft > 0;
  let fv = parseInt($('g-fake-num').value, 10);
  if (Number.isNaN(fv)) fv = v;
  fv = Math.max(0, Math.min(100, fv));

  const result = playPlayerRound(match, v, useFake, fv);
  const names = { player: '你', zhou: '周衡', lin: '林', kao: '考' };
  appendLog(
    `R${result.choices ? match.round - 1 : '?'} 均值 ${result.avg.toFixed(1)} × ${result.coef} = 目标 ${result.target.toFixed(1)}` +
      `<br>提交：你${v}${useFake ? `（伪示${fv}）` : ''} / 周${result.choices.find((c) => c.id === 'zhou').value} / 林${result.choices.find((c) => c.id === 'lin').value} / 考${result.choices.find((c) => c.id === 'kao').value}` +
      `<br>本轮胜者：<b>${result.winner ? names[result.winner] : '平局'}</b>`
  );
  updateGambleUI();

  const winner = matchOver(match);
  if (winner || match.round > minorityConfig.rounds) {
    const w = winner || matchOver(match);
    finishGamble(w === 'player');
  }
}

function finishGamble(playerWin) {
  const S = store.get();
  store.patch((s) => {
    s.flags.chapter1Done = true;
    s.flags.chapter1Win = playerWin;
    s.questStep = 'done';
    if (playerWin) {
      s.debt = Math.floor(s.debt / 2);
      addCash(s, 8000);
      addStress(s, -10);
    } else {
      s.debt = Math.floor(s.debt * 2);
      addStress(s, 35);
    }
    s.pos = player.getPos();
  });
  if (playerWin) FX.win();
  else FX.lose();
  closeGamble();
  store.set({ phase: 'result' });
  $('screen-result').classList.remove('hidden');
  $('res-title').textContent = playerWin ? '赌局胜利' : '赌局失败';
  $('res-body').innerHTML = playerWin
    ? `你赢下「少数决断」。<br>债务减半 → <b>¥${store.get().debt.toLocaleString()}</b>，现金 +8000。<br>沈陌收下档案：「欢迎入局。」`
    : `你输掉「少数决断」。<br>债务翻倍 → <b>¥${store.get().debt.toLocaleString()}</b>。<br>名字仍被写入衡定会外围名单——失败也是一种入场。`;
  refreshHUD();
  store.save();
}

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = previousFrameTime === undefined ? 0 : Math.min((now - previousFrameTime) / 1000, 0.05);
  previousFrameTime = now;
  const S = store.get();
  const block = paused || S.phase !== 'explore';
  if (player) {
    player.setLocked(!!document.pointerLockElement);
    player.update(dt, input, block);
  }
  if (!block) updatePrompt();
  if (S.stress > 75 && Math.random() < dt * 0.3) FX.stress();
  if (renderer && scene && camera) renderer.render(scene, camera);
}

function bindUI() {
  $('btn-new').onclick = () => {
    if (!rendererReady) return;
    FX.unlock();
    store.reset();
    startExplore(false);
  };
  $('btn-load').onclick = () => {
    if (!rendererReady) return;
    FX.unlock();
    if (!store.load()) {
      banner('没有存档');
      return;
    }
    startExplore(true);
  };
  $('btn-resume').onclick = () => {
    paused = false;
    $('screen-pause').classList.add('hidden');
    if (store.get().phase === 'explore') lockPlayerPointer();
  };
  $('btn-save').onclick = () => {
    store.patch((s) => {
      s.pos = player.getPos();
    });
    store.save();
    banner('已存档');
  };
  $('btn-title').onclick = () => {
    paused = false;
    $('screen-pause').classList.add('hidden');
    $('hud').classList.add('hidden');
    closeDialogue();
    closeGamble();
    $('screen-title').classList.remove('hidden');
    document.exitPointerLock?.();
    store.set({ phase: 'title' });
  };
  $('btn-res-cont').onclick = () => {
    $('screen-result').classList.add('hidden');
    startExplore(true);
  };
  $('btn-res-retry').onclick = () => {
    $('screen-result').classList.add('hidden');
    openGamble();
  };
  $('g-fake').onchange = () => {
    $('g-fake-num').disabled = !$('g-fake').checked;
  };
  $('g-submit').onclick = () => {
    FX.click();
    submitRound();
  };
  $('g-hint').onclick = () => {
    hintLevel = Math.min(3, hintLevel + 1);
    const h = minorityConfig.hints[String(hintLevel)];
    banner(`提示 Lv${hintLevel}：${h}`);
    addStress(store.get(), 2);
    refreshHUD();
  };
  $('g-abort').onclick = () => {
    closeGamble();
    store.set({ phase: 'explore' });
    addStress(store.get(), 8);
    banner('你退出赌局。沈陌冷笑：逃跑也记账。');
    refreshHUD();
    lockPlayerPointer();
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE') interact();
    if (e.code === 'Escape') {
      if (store.get().phase === 'dialogue') {
        closeDialogue();
        return;
      }
      if (store.get().phase === 'explore') {
        paused = !paused;
        $('screen-pause').classList.toggle('hidden', !paused);
        if (paused) document.exitPointerLock?.();
        else lockPlayerPointer();
      }
    }
    if (e.code === 'F5') {
      e.preventDefault();
      store.patch((s) => {
        s.pos = player?.getPos?.() || s.pos;
      });
      store.save();
      banner('已存档 (F5)');
    }
  });

  document.addEventListener('pointerlockchange', () => {
    player?.setLocked(!!document.pointerLockElement);
  });

  renderer?.domElement?.addEventListener('click', () => {
    if (store.get().phase === 'explore' && !paused) {
      FX.unlock();
      lockPlayerPointer();
    }
  });

  window.addEventListener('resize', () => {
    if (!camera || !renderer) return;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}

rendererReady = initThree();
bindUI();
refreshHUD();
if (rendererReady) loop();
