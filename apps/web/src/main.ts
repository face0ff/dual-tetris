import {
  BOSS_MODIFIERS,
  DEFAULT_CONFIG,
  RELICS,
  fits,
  getGhostY,
  getLeagueByRating,
  getLowestEmptyRow,
  rotateMatrixCW,
  type ActivePiece,
  type BlockSkinId,
  type BotDifficulty,
  type ChestRewardResult,
  type ChestTier,
  type ClientMessage,
  type GameConfig,
  type GameEvent,
  type InputAction,
  type LeaderboardEntry,
  type OnlinePlayerInfo,
  type OpenChallengeInfo,
  type PieceShape,
  type PlayerProfileData,
  type RoguelikeRunState,
  type RoomPlayerInfo,
  type RoomState,
  type ServerMessage,
  type SnapshotMessage,
  type WaveState,
} from '@dual-tetris/core';
import {
  getAbilityDisplayDesc,
  getAbilityDisplayName,
  getLang,
  getLeagueDisplayName,
  getQuestDisplayTitle,
  getSkinDisplay,
  getStrings,
  setLang,
} from './i18n.js';
import { platform } from './platform.js';
import { sfx } from './sound.js';
import { fx } from './fx.js';

let S = getStrings();

const W = 16;
const H = 15;

// Адаптивная геометрия холста (растягивается на всю высоту и ширину экрана телефона)
let CW = 368;
let CH = 812;
let CX = 22; // ширина клетки
let CY = 24; // высота клетки (адаптируется под высоту экрана!)
let BW = W * CX;
let BH = H * CY;
let BX = 8;
let ET = 36;
let FRONT = ET + BH;
let MT = FRONT + 52;

const COL = ['', '#22c55e', '#38bdf8', '#ef4444', '#facc15', '#f8fafc'];
const WC = ['', '34,197,94', '56,189,248', '239,68,68', '250,204,21'];

interface RowFlash {
  r: number;
  t: number;
}
interface MeteorFlash {
  x: number;
  r: number;
  t: number;
}
interface SparkFx {
  y: number;
  t: number;
}
interface LogMsg {
  t: string;
  l: number;
}
interface PendingInput {
  seq: number;
  a: InputAction;
}

// Элементы DOM
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const g2 = canvas.getContext('2d', { alpha: false })!;

function updateCanvasLayout(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const cssW = Math.max(320, Math.round(rect.width || window.innerWidth));
  const cssH = Math.max(580, Math.round(rect.height || window.innerHeight));

  CW = cssW;
  CH = cssH;
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Поле занимает почти всю ширину экрана
  CX = Math.max(16, Math.floor((CW - 10) / W));
  BW = W * CX;
  BX = Math.floor((CW - BW) / 2);

  // По высоте два поля занимают весь экран от верхнего бара HP до нижней панели энергии/способностей
  const topHud = 42;
  const bottomHud = 74;
  const minGap = 46;
  const availForBoards = Math.max(340, CH - topHud - bottomHud - minGap);

  CY = Math.max(12, Math.floor(availForBoards / (2 * H)));
  BH = H * CY;
  ET = topHud;
  FRONT = ET + BH;
  const actualGap = Math.max(42, CH - topHud - bottomHud - 2 * BH);
  MT = FRONT + actualGap;
}

window.addEventListener('resize', updateCanvasLayout);
updateCanvasLayout();

const screenHome = document.getElementById('screen-home')!;
const screenLobby = document.getElementById('screen-lobby')!;
const screenResult = document.getElementById('screen-result')!;
const homeError = document.getElementById('home-error')!;

const inputName = document.getElementById('input-name') as HTMLInputElement;
const inputRoomCode = document.getElementById('input-room-code') as HTMLInputElement;
const btnCreateRoom = document.getElementById('btn-create-room') as HTMLButtonElement;
const btnJoinRoom = document.getElementById('btn-join-room') as HTMLButtonElement;
const btnBotMatch = document.getElementById('btn-bot-match') as HTMLButtonElement;

const lobbyCodeEl = document.getElementById('lobby-code')!;
const lobbyLinkEl = document.getElementById('lobby-link')!;
const lobbyPlayersEl = document.getElementById('lobby-players')!;
const lobbyCountdownEl = document.getElementById('lobby-countdown')!;
const btnCopyLink = document.getElementById('btn-copy-link') as HTMLButtonElement;
const btnShareLink = document.getElementById('btn-share-link') as HTMLButtonElement;
const btnReady = document.getElementById('btn-ready') as HTMLButtonElement;
const btnLeaveLobby = document.getElementById('btn-leave-lobby') as HTMLButtonElement;

const resultTitleEl = document.getElementById('result-title')!;
const resultSubtitleEl = document.getElementById('result-subtitle')!;
const resultCoinsEarnedEl = document.getElementById('result-coins-earned')!;
const resultRematchStatusEl = document.getElementById('result-rematch-status')!;
const btnRematch = document.getElementById('btn-rematch') as HTMLButtonElement;
const btnResultMenu = document.getElementById('btn-result-menu') as HTMLButtonElement;

const btnAvatar = document.getElementById('btn-avatar') as HTMLButtonElement;
const profileStatsText = document.getElementById('profile-stats-text')!;
const profileCoinsEl = document.getElementById('profile-coins')!;
const btnOpenInventory = document.getElementById('btn-open-inventory') as HTMLButtonElement;
const btnOpenChests = document.getElementById('btn-open-chests') as HTMLButtonElement;

const screenInventory = document.getElementById('screen-inventory')!;
const btnCloseInventory = document.getElementById('btn-close-inventory') as HTMLButtonElement;
const inventoryLoadoutSlotsEl = document.getElementById('inventory-loadout-slots')!;
const inventoryCountEl = document.getElementById('inventory-count')!;
const inventoryListEl = document.getElementById('inventory-list')!;

const screenChests = document.getElementById('screen-chests')!;
const btnCloseChests = document.getElementById('btn-close-chests') as HTMLButtonElement;
const chestsCoinsEl = document.getElementById('chests-coins')!;
const chestRewardBoxEl = document.getElementById('chest-reward-box')!;
const skinsGridEl = document.getElementById('skins-grid')!;

const screenBots = document.getElementById('screen-bots')!;
const btnCloseBots = document.getElementById('btn-close-bots') as HTMLButtonElement;
const botsErrorEl = document.getElementById('bots-error')!;
const bossAttemptsLabelEl = document.getElementById('boss-attempts-label')!;
const adStatusTextEl = document.getElementById('ad-status-text')!;
const btnWatchAd = document.getElementById('btn-watch-ad') as HTMLButtonElement;

const btnOpenQuests = document.getElementById('btn-open-quests') as HTMLButtonElement;
const screenQuests = document.getElementById('screen-quests')!;
const btnCloseQuests = document.getElementById('btn-close-quests') as HTMLButtonElement;
const questsDateLabelEl = document.getElementById('quests-date-label')!;
const questsListEl = document.getElementById('quests-list')!;

const btnOpenMatchmaking = document.getElementById('btn-open-matchmaking') as HTMLButtonElement;
const screenMatchmaking = document.getElementById('screen-matchmaking')!;
const btnCloseMatchmaking = document.getElementById('btn-close-matchmaking') as HTMLButtonElement;
const mmLeagueBannerEl = document.getElementById('mm-league-banner')!;
const mmStatusBoxEl = document.getElementById('mm-status-box')!;
const btnPostChallenge = document.getElementById('btn-post-challenge') as HTMLButtonElement;
const btnCancelChallenge = document.getElementById('btn-cancel-challenge') as HTMLButtonElement;
const btnStartRankedBot = document.getElementById('btn-start-ranked-bot') as HTMLButtonElement;
const arenaChallengesListEl = document.getElementById('arena-challenges-list')!;
const arenaOnlineListEl = document.getElementById('arena-online-list')!;

const screenIncomingDuel = document.getElementById('screen-incoming-duel')!;
const incomingDuelTextEl = document.getElementById('incoming-duel-text')!;
const btnAcceptDuel = document.getElementById('btn-accept-duel') as HTMLButtonElement;
const btnDeclineDuel = document.getElementById('btn-decline-duel') as HTMLButtonElement;

const btnOpenStats = document.getElementById('btn-open-stats') as HTMLButtonElement;
const screenStats = document.getElementById('screen-stats')!;
const btnCloseStats = document.getElementById('btn-close-stats') as HTMLButtonElement;
const statsSummaryBoxEl = document.getElementById('stats-summary-box')!;
const statsLeaguesListEl = document.getElementById('stats-leagues-list')!;
const statsLeaderboardListEl = document.getElementById('stats-leaderboard-list')!;
const statsAbilitiesBoxEl = document.getElementById('stats-abilities-box')!;
const statsHistoryListEl = document.getElementById('stats-history-list')!;

const pingBadge = document.getElementById('ping-badge')!;
const btnLang = document.getElementById('btn-lang') as HTMLButtonElement;
const btnHelp = document.getElementById('btn-help') as HTMLButtonElement;
const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
const btnLeaveMatch = document.getElementById('btn-leave-match') as HTMLButtonElement;

const screenTutorial = document.getElementById('screen-tutorial')!;
const btnCloseTutorial = document.getElementById('btn-close-tutorial') as HTMLButtonElement;
const btnTutorialOk = document.getElementById('btn-tutorial-ok') as HTMLButtonElement;

const btnOpenRun = document.getElementById('btn-open-run') as HTMLButtonElement;
const screenRun = document.getElementById('screen-run')!;
const btnCloseRun = document.getElementById('btn-close-run') as HTMLButtonElement;
const runHeaderTitleEl = document.getElementById('run-header-title')!;
const runStatusBarEl = document.getElementById('run-status-bar')!;
const runFloorDotsEl = document.getElementById('run-floor-dots')!;
const runRelicsBarEl = document.getElementById('run-relics-bar')!;
const runLoadoutBarEl = document.getElementById('run-loadout-bar')!;
const runBodyEl = document.getElementById('run-body')!;
const runFooterEl = document.getElementById('run-footer')!;

// Состояние клиента
let ws: WebSocket | null = null;
let config: GameConfig = DEFAULT_CONFIG;
let youIndex: 0 | 1 = 0;
let roomCode = '';
let roomBet = 0;
let selectedMmBet = 0;
let mmSearching = false;
let pendingIncomingChallengeId: string | null = null;
let roomState: RoomState | 'home' = 'home';
let roomPlayers: RoomPlayerInfo[] = [];
let lanIp: string | null = null;

// Игровое состояние для отрисовки и клиентского предсказания
let latestSnapshot: SnapshotMessage | null = null;
let predictedCur: ActivePiece | null = null;
let pendingInputs: PendingInput[] = [];
let nextInputSeq = 1;
let renderedWaves: WaveState[] = [];
let paused = false;
let pauseRemainingSec = 0;

// Визуальные эффекты
let flashTimer: [number, number] = [0, 0];
let energyPulse: [number, number, number, number] = [0, 0, 0, 0];
let rowFlashes: [RowFlash[], RowFlash[]] = [[], []];
let meteorFlashes: [MeteorFlash[], MeteorFlash[]] = [[], []];
let sparks: SparkFx[] = [];
let msgs: LogMsg[] = [];

// Загрузка сохранённого профиля, имени и звука
const AVATARS = ['👾', '🔥', '⚡', '👑', '🐉', '🦊', '🤖', '💎'];
let myPlayerId = localStorage.getItem('dual_tetris_player_id') ?? '';
if (!myPlayerId) {
  myPlayerId = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  localStorage.setItem('dual_tetris_player_id', myPlayerId);
}
let myAvatar = localStorage.getItem('dual_tetris_avatar') ?? '👾';
let myProfile: PlayerProfileData | null = null;
let activeRun: RoguelikeRunState | null = null;
let inRoguelikeBattle = false;
let selectedLoadoutSlotIdx = 0;

btnAvatar.textContent = myAvatar;
inputName.value = localStorage.getItem('dual_tetris_name') ?? '';
btnSound.textContent = sfx.enabled ? '🔊' : '🔇';

btnAvatar.addEventListener('click', () => {
  const nextIdx = (AVATARS.indexOf(myAvatar) + 1) % AVATARS.length;
  myAvatar = AVATARS[nextIdx];
  localStorage.setItem('dual_tetris_avatar', myAvatar);
  btnAvatar.textContent = myAvatar;
  sendMsg({
    type: 'auth_profile',
    playerId: myPlayerId,
    name: savePlayerName(),
    avatar: myAvatar,
  });
});

inputName.addEventListener('change', () => {
  sendMsg({
    type: 'auth_profile',
    playerId: myPlayerId,
    name: savePlayerName(),
    avatar: myAvatar,
  });
});

btnSound.addEventListener('click', () => {
  const on = sfx.toggle();
  btnSound.textContent = on ? '🔊' : '🔇';
});

function applyTranslations(): void {
  S = getStrings();
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = S.pageTitle;
  btnLang.textContent = lang.toUpperCase();
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (!key) return;
    if (key === 'subtitle') {
      el.textContent = S.subtitle;
    } else if (key in S.ui) {
      el.textContent = S.ui[key as keyof typeof S.ui];
    }
  });
  inputName.placeholder = S.placeholders.inputName;
  pingBadge.title = S.titles.pingBadge;
  btnSound.title = S.titles.btnSound;
  btnLeaveMatch.title = S.titles.btnLeaveMatch;
  btnAvatar.title = S.titles.btnAvatar;
  btnShareLink.title = S.titles.btnShareLink;
  btnStartRankedBot.title = S.titles.btnRankedBot;
  btnRematch.textContent = S.ui.btnRematch;
  btnResultMenu.textContent = S.ui.btnMenu;
  btnLeaveLobby.textContent = S.ui.btnLeaveLobby;
  renderProfileUI();
  if (!screenRun.classList.contains('hidden')) {
    renderRunUI();
  }
  if (roomState === 'lobby' || roomState === 'countdown') {
    renderLobbyUI();
  }
}

btnLang.addEventListener('click', () => {
  setLang(getLang() === 'ru' ? 'en' : 'ru');
  applyTranslations();
});

function closeTutorial(): void {
  screenTutorial.classList.add('hidden');
  try {
    localStorage.setItem('nwd_tutorial_seen', '1');
  } catch {
    // ignore
  }
}

btnHelp.addEventListener('click', () => {
  screenTutorial.classList.remove('hidden');
});
btnCloseTutorial.addEventListener('click', closeTutorial);
btnTutorialOk.addEventListener('click', closeTutorial);

function renderRunUI(): void {
  const isEn = getLang() === 'en';
  runHeaderTitleEl.textContent = isEn ? '🌌 NEON RUN (ROGUELIKE)' : '🌌 НЕОНОВЫЙ ЗАБЕГ';
  runBodyEl.innerHTML = '';
  runFooterEl.innerHTML = '';

  if (!activeRun) {
    runStatusBarEl.innerHTML = `<span>${isEn ? '10 Floors · 2 Acts · 2 Unique Bosses' : '10 этажей · 2 Акта · 2 уникальных Босса'}</span>`;
    runFloorDotsEl.innerHTML = '';
    runRelicsBarEl.innerHTML = '';
    runLoadoutBarEl.innerHTML = '';
    const maxAsc = myProfile?.maxAscension ?? 0;
    const intro = document.createElement('div');
    intro.className = 'rules-box';
    intro.innerHTML = isEn
      ? `<b>Bring your 4 equipped abilities</b> into a 10-floor Roguelike Run!<br>• Choose branching paths (Battles, Elites, Cyber Market, Events, Repair Bays)<br>• Collect <b>20 passive Relics</b> & discover <b>32 abilities</b> for wild synergies<br>• HP carries over between battles. Defeat 2 unique Act Bosses to unlock the next Ascension tier (A1–A10)!<br><br>Unlocked Ascension: <b>${maxAsc}</b>`
      : `<b>Возьми свои 4 способности из колоды</b> в забег на 10 этажей!<br>• Выбирай путь на развилках (Бои, Элиты, Кибер-рынок, События, Ремонт)<br>• Собирай <b>20 пассивных Артефактов</b> и <b>32 способности</b> для мощных синергий<br>• HP переносится между боями. Победи 2 Боссов, чтобы открыть новый уровень Угрозы (A1–A10)!<br><br>Открытый уровень Угрозы (Ascension): <b>${maxAsc}</b>`;
    runBodyEl.append(intro);

    const startBtn = document.createElement('button');
    startBtn.className = 'btn btn-primary';
    startBtn.style.background = 'linear-gradient(135deg,#8b5cf6,#ec4899)';
    startBtn.textContent = isEn ? '🚀 Start New Run' : '🚀 Начать новый забег';
    startBtn.addEventListener('click', () => {
      connectWebSocket(() => {
        sendMsg({ type: 'start_run', ascension: maxAsc });
      });
    });
    runBodyEl.append(startBtn);
    return;
  }

  const run = activeRun;
  const act = run.floor <= 5 ? 1 : 2;
  runStatusBarEl.innerHTML = `
    <span style="color:#c084fc">${isEn ? 'Act' : 'Акт'} ${act} · ${run.floor}/${run.maxFloors}</span>
    <span style="color:#4ade80">❤️ ${run.hp}/${run.maxHp}</span>
    <span style="color:#fde047">💳 ${run.credits}</span>
    ${run.ascension > 0 ? `<span style="color:#fb7185">🔥 A${run.ascension}</span>` : ''}
  `;

  // Прогресс этажей 1..10
  runFloorDotsEl.innerHTML = '';
  for (let f = 1; f <= run.maxFloors; f++) {
    const dot = document.createElement('div');
    const isBoss = f === 5 || f === 10;
    const done = f < run.floor || run.phase === 'victory';
    const cur = f === run.floor && run.phase !== 'victory';
    dot.style.cssText = `flex:1;height:18px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;border:1px solid ${cur ? '#facc15' : done ? '#22c55e' : '#334155'};background:${cur ? 'rgba(250,204,21,0.22)' : done ? 'rgba(34,197,94,0.2)' : '#0f172a'};color:${cur ? '#fde047' : done ? '#4ade80' : '#64748b'}`;
    dot.textContent = isBoss ? '👑' : `${f}`;
    runFloorDotsEl.append(dot);
  }

  // Артефакты забега
  runRelicsBarEl.innerHTML = '';
  if (run.relics.length === 0) {
    runRelicsBarEl.innerHTML = `<span style="font-size:11px;color:#64748b">${isEn ? 'Relics: none yet (defeat Elites or visit Market)' : 'Артефакты: пока нет (побеждай Элит или зайди на Рынок)'}</span>`;
  } else {
    for (const rid of run.relics) {
      const r = RELICS[rid];
      if (!r) continue;
      const pill = document.createElement('span');
      pill.className = 'badge badge-ready';
      pill.style.background = 'rgba(139,92,246,0.22)';
      pill.style.color = '#e9d5ff';
      pill.title = isEn ? r.descriptionEn : r.description;
      pill.textContent = `${r.icon} ${isEn ? r.nameEn : r.name}`;
      runRelicsBarEl.append(pill);
    }
  }

  // Текущая колода забега
  runLoadoutBarEl.innerHTML = '';
  run.loadout.forEach((slot, idx) => {
    const def = slot.abilityId ? config.abilities[slot.abilityId] : null;
    const chip = document.createElement('div');
    chip.className = 'slot-chip';
    chip.style.cursor = 'default';
    if (def) {
      chip.style.borderColor = COL[def.color];
      const nm = getAbilityDisplayName(def.id, def.name);
      chip.innerHTML = `<div style="color:${COL[def.color]}">[${idx + 1}] ${nm}</div><div style="font-size:10px;color:#fde047">★${slot.level ?? 1}</div>`;
    } else {
      chip.textContent = `[${idx + 1}] —`;
    }
    runLoadoutBarEl.append(chip);
  });

  // Содержимое по фазе забега
  if (run.phase === 'map') {
    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.textContent = isEn ? `Choose your path on Floor ${run.floor}:` : `Выбери путь на этаже ${run.floor}:`;
    runBodyEl.append(lbl);

    for (const node of run.nodeChoices) {
      const btn = document.createElement('button');
      btn.className =
        node.type === 'boss'
          ? 'btn btn-danger'
          : node.type === 'elite'
            ? 'btn btn-blue'
            : 'btn btn-secondary';
      btn.style.cssText = 'flex-direction:column;align-items:flex-start;text-align:left;padding:12px 14px;gap:4px';
      const title = isEn ? node.titleEn : node.title;
      let sub = '';
      if (node.bossModifier) {
        const bm = BOSS_MODIFIERS[node.bossModifier];
        sub = `${bm.icon} ${isEn ? bm.descriptionEn : bm.description} (${node.enemyMaxHp} HP)`;
      } else if (node.enemyMaxHp) {
        sub = `${isEn ? 'Enemy HP' : 'Здоровье врага'}: ${node.enemyMaxHp} HP`;
      }
      btn.innerHTML = `<div style="font-size:14px;font-weight:800">${title}</div>${sub ? `<div style="font-size:11.5px;color:#cbd5e1;font-weight:500">${sub}</div>` : ''}`;
      btn.addEventListener('click', () => {
        if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
          inRoguelikeBattle = true;
        }
        sendMsg({ type: 'choose_run_node', nodeId: node.id });
      });
      runBodyEl.append(btn);
    }

    const abandonBtn = document.createElement('button');
    abandonBtn.className = 'btn btn-danger';
    abandonBtn.style.cssText = 'flex:1;padding:8px;font-size:12px';
    abandonBtn.textContent = isEn ? 'Abandon Run' : 'Сбросить забег';
    abandonBtn.addEventListener('click', () => {
      sendMsg({ type: 'abandon_run' });
    });
    runFooterEl.append(abandonBtn);
  } else if (run.phase === 'reward') {
    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.style.color = '#4ade80';
    lbl.textContent = isEn ? '🏆 Victory! Choose 1 reward:' : '🏆 Победа! Выбери 1 награду:';
    runBodyEl.append(lbl);

    for (const opt of run.rewardOptions) {
      const btn = document.createElement('button');
      btn.className = 'btn btn-secondary';
      btn.style.cssText = 'flex-direction:column;align-items:flex-start;text-align:left;padding:11px 13px;gap:3px;border-color:#38bdf8';
      if (opt.kind === 'relic') {
        const r = RELICS[opt.relicId];
        btn.style.borderColor = '#c084fc';
        btn.innerHTML = `<div style="font-size:14px;font-weight:800;color:#e9d5ff">${r.icon} ${isEn ? 'Relic' : 'Артефакт'}: ${isEn ? r.nameEn : r.name}</div><div style="font-size:11.5px;color:#cbd5e1;font-weight:500">${isEn ? r.descriptionEn : r.description}</div>`;
      } else if (opt.kind === 'upgrade_slot') {
        const def = config.abilities[opt.abilityId];
        const nm = def ? getAbilityDisplayName(def.id, def.name) : opt.abilityId;
        btn.innerHTML = `<div style="font-size:14px;font-weight:800;color:#fde047">⬆️ ${isEn ? 'Upgrade' : 'Улучшить'} [${opt.slotIndex + 1}] ${nm} → ★${opt.nextLevel}</div><div style="font-size:11.5px;color:#cbd5e1;font-weight:500">${isEn ? '+10% ability power for this run' : '+10% к силе способности на весь забег'}</div>`;
      } else if (opt.kind === 'replace_slot') {
        const def = config.abilities[opt.abilityId];
        const nm = def ? getAbilityDisplayName(def.id, def.name) : opt.abilityId;
        const desc = def ? getAbilityDisplayDesc(def.id, def.description) : '';
        btn.innerHTML = `<div style="font-size:14px;font-weight:800;color:${def ? COL[def.color] : '#fff'}">✨ ${isEn ? 'Equip in Slot' : 'В слот'} [${opt.slotIndex + 1}]: ${nm} ★${opt.level}</div><div style="font-size:11.5px;color:#cbd5e1;font-weight:500">${desc}</div>`;
      } else {
        btn.style.borderColor = '#22c55e';
        btn.innerHTML = `<div style="font-size:14px;font-weight:800;color:#4ade80">💚 ${isEn ? 'Repair Hull' : 'Восстановить HP'}: +${opt.amount} HP</div>`;
      }
      btn.addEventListener('click', () => {
        sendMsg({ type: 'choose_run_reward', rewardId: opt.id });
        sfx.coin();
      });
      runBodyEl.append(btn);
    }
  } else if (run.phase === 'rest') {
    const healBtn = document.createElement('button');
    healBtn.className = 'btn btn-primary';
    healBtn.textContent = isEn
      ? `💚 Repair +${Math.round(run.maxHp * 0.4)} HP`
      : `💚 Восстановить +${Math.round(run.maxHp * 0.4)} HP`;
    healBtn.addEventListener('click', () => {
      sendMsg({ type: 'run_rest_action', action: 'heal' });
      sfx.heal();
    });
    runBodyEl.append(healBtn);

    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.textContent = isEn ? 'Or upgrade 1 ability slot (+1 Lv):' : 'Или улучши 1 способность (+1 Ур.):';
    runBodyEl.append(lbl);

    const upgRow = document.createElement('div');
    upgRow.className = 'chest-grid';
    run.loadout.forEach((slot, idx) => {
      const def = slot.abilityId ? config.abilities[slot.abilityId] : null;
      if (!def) return;
      const b = document.createElement('button');
      b.className = 'btn btn-secondary';
      b.style.fontSize = '12px';
      b.textContent = `⬆️ [${idx + 1}] ${getAbilityDisplayName(def.id, def.name)} ★${slot.level ?? 1}`;
      b.addEventListener('click', () => {
        sendMsg({ type: 'run_rest_action', action: 'upgrade', slotIndex: idx });
        sfx.ability();
      });
      upgRow.append(b);
    });
    runBodyEl.append(upgRow);
  } else if (run.phase === 'shop') {
    const lbl = document.createElement('div');
    lbl.className = 'field-label';
    lbl.textContent = isEn ? '🛒 Cyber Market (spend run credits):' : '🛒 Кибер-рынок (трать кредиты забега):';
    runBodyEl.append(lbl);

    for (const item of run.shopItems) {
      const row = document.createElement('div');
      row.className = 'ability-item';
      let title = '';
      let desc = '';
      if (item.kind === 'relic' && item.relicId) {
        const r = RELICS[item.relicId];
        title = `${r.icon} ${isEn ? r.nameEn : r.name}`;
        desc = isEn ? r.descriptionEn : r.description;
      } else if (item.kind === 'upgrade_slot' && item.abilityId) {
        const def = config.abilities[item.abilityId];
        title = `⬆️ [${(item.slotIndex ?? 0) + 1}] ${def ? getAbilityDisplayName(def.id, def.name) : item.abilityId}`;
        desc = isEn ? '+1 Level for this run' : '+1 Уровень на весь забег';
      } else {
        title = `💚 +${item.healAmount ?? 35} HP`;
        desc = isEn ? 'Instant repair' : 'Мгновенное лечение';
      }
      row.innerHTML = `<div style="flex:1"><div style="font-weight:800;font-size:13px">${title}</div><div style="font-size:11px;color:#94a3b8">${desc}</div></div>`;
      const buyBtn = document.createElement('button');
      buyBtn.className = item.bought ? 'btn btn-secondary' : 'btn btn-blue';
      buyBtn.style.cssText = 'padding:7px 10px;font-size:12px';
      buyBtn.disabled = item.bought || run.credits < item.price;
      buyBtn.textContent = item.bought ? '✓' : `💳 ${item.price}`;
      buyBtn.addEventListener('click', () => {
        sendMsg({ type: 'run_shop_buy', itemId: item.id });
        sfx.coin();
      });
      row.append(buyBtn);
      runBodyEl.append(row);
    }

    const leaveBtn = document.createElement('button');
    leaveBtn.className = 'btn btn-primary';
    leaveBtn.style.flex = '1';
    leaveBtn.textContent = isEn ? '← Back to Floor' : '← Вернуться на этаж';
    leaveBtn.addEventListener('click', () => {
      sendMsg({ type: 'run_shop_leave' });
    });
    runFooterEl.append(leaveBtn);
  } else if (run.phase === 'event' && run.activeEvent) {
    const ev = run.activeEvent;
    const box = document.createElement('div');
    box.className = 'rules-box';
    box.innerHTML = `<div style="font-weight:800;font-size:15px;margin-bottom:6px">${isEn ? ev.titleEn : ev.title}</div><div>${isEn ? ev.textEn : ev.text}</div>`;
    runBodyEl.append(box);

    for (const ch of ev.choices) {
      const b = document.createElement('button');
      b.className = 'btn btn-blue';
      b.textContent = isEn ? ch.labelEn : ch.label;
      b.addEventListener('click', () => {
        sendMsg({ type: 'run_event_choice', choiceId: ch.id });
        sfx.ability();
      });
      runBodyEl.append(b);
    }
  } else if (run.phase === 'victory' || run.phase === 'defeat') {
    const isWin = run.phase === 'victory';
    const sum = run.lastSummary;
    const banner = document.createElement('div');
    banner.className = 'reward-banner chest-pop';
    banner.innerHTML = `
      <div style="font-size:22px;font-weight:900;color:${isWin ? '#4ade80' : '#fb7185'}">
        ${isWin ? (isEn ? '👑 RUN CLEARED!' : '👑 ЗАБЕГ ПРОЙДЕН!') : isEn ? '💀 RUN ENDED' : '💀 ЗАБЕГ ОКОНЧЕН'}
      </div>
      <div style="font-size:13px;color:#cbd5e1;margin-top:6px">
        ${isEn ? 'Floors cleared' : 'Пройдено этажей'}: <b>${sum?.floorsCleared ?? run.floor}/${run.maxFloors}</b>
      </div>
      <div style="font-size:15px;font-weight:800;color:#fde047;margin-top:6px">
        +${sum?.metaCoinsEarned ?? 0} 🪙 • +${sum?.metaXpEarned ?? 0} XP
      </div>
      ${run.rewardDoubled ? `<div style="font-size:12px;color:#4ade80;font-weight:700;margin-top:4px">${isEn ? '✅ Coins doubled!' : '✅ Монеты удвоены!'}</div>` : ''}
      ${sum?.ascensionUnlocked ? `<div style="font-size:13px;color:#c084fc;margin-top:4px">🔥 ${isEn ? 'Unlocked Ascension' : 'Открыт уровень Угрозы'}: ${sum.ascensionUnlocked}!</div>` : ''}
    `;
    runBodyEl.append(banner);

    // Rewarded Ad #1: Воскрешение при поражении (1 раз за забег, +50% Max HP)
    if (!isWin && !run.reviveUsed) {
      const reviveBtn = document.createElement('button');
      reviveBtn.className = 'btn btn-primary';
      reviveBtn.style.background = 'linear-gradient(135deg,#22c55e,#10b981)';
      const reviveLabel = isEn
        ? '📺 Watch Ad → Revive (+50% HP)'
        : '📺 Воскреснуть за рекламу (+50% HP)';
      reviveBtn.textContent = reviveLabel;
      reviveBtn.addEventListener('click', () => {
        runRewardedButton(reviveBtn, reviveLabel, () => {
          connectWebSocket(() => {
            sendMsg({ type: 'revive_run_ad' });
          });
          sfx.heal();
        });
      });
      runBodyEl.append(reviveBtn);
    }

    // Rewarded Ad #2: x2 монет за итоги забега (1 раз за забег)
    if (sum && sum.metaCoinsEarned > 0 && !run.rewardDoubled) {
      const dblBtn = document.createElement('button');
      dblBtn.className = 'btn btn-blue';
      dblBtn.style.background = 'linear-gradient(135deg,#eab308,#ca8a04)';
      const dblLabel = isEn
        ? `📺 Watch Ad → 2× Coins (+${sum.metaCoinsEarned} 🪙)`
        : `📺 x2 монет за рекламу (+${sum.metaCoinsEarned} 🪙)`;
      dblBtn.textContent = dblLabel;
      dblBtn.addEventListener('click', () => {
        runRewardedButton(dblBtn, dblLabel, () => {
          connectWebSocket(() => {
            sendMsg({ type: 'double_run_reward_ad' });
          });
          sfx.coin();
        });
      });
      runBodyEl.append(dblBtn);
    }

    const restartBtn = document.createElement('button');
    restartBtn.className = 'btn btn-primary';
    restartBtn.style.background = 'linear-gradient(135deg,#8b5cf6,#ec4899)';
    restartBtn.textContent = isEn ? '🔄 Start New Run' : '🔄 Новый забег';
    restartBtn.addEventListener('click', () => {
      sendMsg({ type: 'start_run', ascension: myProfile?.maxAscension ?? 0 });
    });
    runBodyEl.append(restartBtn);
  } else if (run.phase === 'battle') {
    const info = document.createElement('div');
    info.className = 'rules-box';
    info.textContent = isEn
      ? 'Previous battle was interrupted. Click below to return to the map.'
      : 'Прошлый бой был прерван. Нажми кнопку ниже, чтобы вернуться на карту забега.';
    runBodyEl.append(info);
    const resumeBtn = document.createElement('button');
    resumeBtn.className = 'btn btn-blue';
    resumeBtn.textContent = isEn ? '🗺️ Return to Map' : '🗺️ Вернуться на карту';
    resumeBtn.addEventListener('click', () => {
      sendMsg({ type: 'get_run_state' });
    });
    runBodyEl.append(resumeBtn);
  }

  // Всегда даём кнопку выхода в главное меню, чтобы невозможно было «застрять» в окне забега
  const backMenuBtn = document.createElement('button');
  backMenuBtn.className = 'btn btn-secondary';
  backMenuBtn.style.cssText = 'flex:1;padding:8px;font-size:12px';
  backMenuBtn.textContent = isEn ? '🏠 Main Menu' : '🏠 В главное меню';
  backMenuBtn.addEventListener('click', () => {
    inRoguelikeBattle = false;
    roomState = 'home';
    screenRun.classList.add('hidden');
    updateScreens();
  });
  runFooterEl.append(backMenuBtn);
}

btnOpenRun.addEventListener('click', () => {
  connectWebSocket(() => {
    sendMsg({ type: 'get_run_state' });
  });
  renderRunUI();
  screenRun.classList.remove('hidden');
});
btnCloseRun.addEventListener('click', () => {
  inRoguelikeBattle = false;
  roomState = 'home';
  screenRun.classList.add('hidden');
  updateScreens();
});

// Определяем LAN IP сервера, чтобы ссылка работала с телефона в домашнем Wi-Fi
fetch('/api/network-info')
  .then((r) => r.json())
  .then((data: { lanIps?: string[] }) => {
    if (data.lanIps && data.lanIps.length > 0) {
      lanIp = data.lanIps[0];
    }
  })
  .catch(() => {});

function getShareableRoomUrl(code: string): string {
  if (platform.kind === 'android') {
    return `https://sonicvamp.win/?r=${code}`;
  }
  const loc = window.location;
  let host = loc.host;
  if ((loc.hostname === 'localhost' || loc.hostname === '127.0.0.1') && lanIp) {
    host = `${lanIp}:${loc.port || '80'}`;
  }
  const fallback = `${loc.protocol}//${host}/?r=${code}`;
  return platform.getInviteLink(code, fallback);
}

function showError(text: string): void {
  homeError.textContent = text;
  homeError.classList.remove('hidden');
  setTimeout(() => {
    homeError.classList.add('hidden');
  }, 4500);
}

function addMsg(t: string): void {
  msgs.unshift({ t, l: 4.0 });
  if (msgs.length > 3) msgs.length = 3;
}

function savePlayerName(): string {
  const val = inputName.value.trim() || S.defaultPlayerName;
  localStorage.setItem('dual_tetris_name', val);
  return val;
}

function getSessionToken(code: string): string | undefined {
  return sessionStorage.getItem(`dual_tetris_token_${code}`) ?? undefined;
}

function setSessionToken(code: string, token: string): void {
  sessionStorage.setItem(`dual_tetris_token_${code}`, token);
  sessionStorage.setItem('dual_tetris_active_room', code);
}

function clearActiveRoom(): void {
  sessionStorage.removeItem('dual_tetris_active_room');
}

function sendMsg(msg: ClientMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function renderProfileUI(): void {
  if (!myProfile) return;
  const totalAbilities = Object.keys(config.abilities).length;
  const ownedCount = Object.keys(myProfile.ownedAbilities).length;
  const leagueDef = getLeagueByRating(myProfile.rating ?? 500, config);
  const leagueName = getLeagueDisplayName(leagueDef.id, leagueDef.name);
  btnAvatar.textContent = myProfile.avatar || myAvatar;
  profileCoinsEl.textContent = `🪙 ${myProfile.coins}`;
  chestsCoinsEl.textContent = `🪙 ${myProfile.coins}`;
  profileStatsText.textContent = S.profileStats(
    leagueDef.icon,
    myProfile.rating ?? 500,
    myProfile.level ?? 1,
    myProfile.stats.wins,
    myProfile.stats.matches
  );
  btnOpenInventory.textContent = S.deckBtn(ownedCount, totalAbilities);
  inventoryCountEl.textContent = `${ownedCount}/${totalAbilities}`;

  // Баннер лиги в окне рейтингового поиска (Фаза 4)
  mmLeagueBannerEl.innerHTML = `
    <div style="font-size:15px;font-weight:900">${S.leagueBannerTitle(leagueDef.icon, leagueName, myProfile.rating ?? 500)}</div>
    <div style="font-size:11.5px;color:#cbd5e1;margin-top:2px">${S.yourBalance(myProfile.coins)}</div>
  `;

  // Заполнение окна Статистики и Лиг (Фаза 4)
  const winrate =
    myProfile.stats.matches > 0
      ? Math.round((myProfile.stats.wins / myProfile.stats.matches) * 100)
      : 0;
  statsSummaryBoxEl.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
      <div>${S.statsRating(leagueDef.icon, myProfile.rating ?? 500, leagueName)}</div>
      <div>${S.statsWinrate(winrate, myProfile.stats.wins, myProfile.stats.losses)}</div>
      <div>${S.statsStreak(myProfile.stats.currentStreak ?? 0)}</div>
      <div>${S.statsBestStreak(myProfile.stats.bestStreak ?? 0)}</div>
    </div>
  `;

  statsLeaguesListEl.innerHTML = '';
  for (const lg of Object.values(config.economy.leagues)) {
    const isSelected = selectedLeagueFilter === lg.id;
    const isCur = lg.id === leagueDef.id;
    const chip = document.createElement('div');
    chip.className = `slot-chip${isSelected || (!selectedLeagueFilter && isCur) ? ' active-slot' : ''}`;
    chip.style.cursor = 'pointer';
    if (isSelected) chip.style.borderColor = '#facc15';
    chip.innerHTML = `<div>${lg.icon} ${getLeagueDisplayName(lg.id, lg.name)}</div><div style="font-size:9.5px;color:#94a3b8">${lg.minRating}+</div>`;
    chip.addEventListener('click', () => {
      selectedLeagueFilter = selectedLeagueFilter === lg.id ? null : lg.id;
      sfx.rotate();
      renderProfileUI();
      renderLeaderboard(cachedLeaderboard);
    });
    statsLeaguesListEl.append(chip);
  }

  const usageEntries = Object.entries(myProfile.stats.abilityUsage ?? {}).sort(
    (a, b) => b[1] - a[1]
  );
  if (usageEntries.length === 0) {
    statsAbilitiesBoxEl.textContent = S.statsNoAbilities;
  } else {
    statsAbilitiesBoxEl.innerHTML = usageEntries
      .slice(0, 4)
      .map(([abId, cnt]) => {
        const d = config.abilities[abId];
        const abName = d ? getAbilityDisplayName(d.id, d.name) : abId;
        return `<span class="badge badge-wait" style="margin-right:4px">${abName}: ${cnt}×</span>`;
      })
      .join(' ');
  }

  statsHistoryListEl.innerHTML = '';
  const hist = myProfile.matchHistory ?? [];
  if (hist.length === 0) {
    statsHistoryListEl.innerHTML = `<div style="color:#64748b;font-size:12px">${S.statsNoHistory}</div>`;
  } else {
    for (const h of hist) {
      const row = document.createElement('div');
      row.className = 'ability-item';
      const isWin = h.result === 'win';
      const isDraw = h.result === 'draw';
      row.style.borderLeft = `4px solid ${isWin ? '#22c55e' : isDraw ? '#facc15' : '#f43f5e'}`;
      const rSign = h.ratingDelta >= 0 ? `+${h.ratingDelta}` : `${h.ratingDelta}`;
      const cSign = h.coinsDelta >= 0 ? `+${h.coinsDelta}` : `${h.coinsDelta}`;
      row.innerHTML = `
        <div style="flex:1">
          <div style="font-weight:700;font-size:12.5px">
            ${S.statsHistoryResult(isWin ? 'win' : isDraw ? 'draw' : 'loss')} vs ${h.opponentName}
            ${h.bet > 0 ? `<span class="badge badge-ready" style="margin-left:4px">${S.statsHistoryBet(h.bet)}</span>` : ''}
          </div>
          <div style="font-size:11px;color:#94a3b8">${S.statsHistoryHp(h.myHp, h.oppHp)}</div>
        </div>
        <div style="text-align:right;font-size:11.5px;font-weight:700">
          <div style="color:${h.ratingDelta >= 0 ? '#4ade80' : '#fda4af'}">${rSign} 🏆</div>
          <div style="color:#fde047">${cSign} 🪙</div>
        </div>
      `;
      statsHistoryListEl.append(row);
    }
  }

  // Отрисовка магазина визуальных скинов кубиков
  skinsGridEl.innerHTML = '';
  const ownedSkins = myProfile.ownedSkins ?? ['classic'];
  const equippedSkin = myProfile.equippedSkin ?? 'classic';
  const skinIcons: Record<BlockSkinId, string> = {
    classic: '🟩',
    crystal: '💎',
    neon: '✨',
    cyber: '⚡',
  };
  for (const sk of Object.values(config.economy.skins)) {
    const isOwned = ownedSkins.includes(sk.id);
    const isEq = equippedSkin === sk.id;
    const skText = getSkinDisplay(sk.id, sk.name, sk.description);
    const card = document.createElement('div');
    card.className = 'chest-card';
    if (isEq) card.style.borderColor = '#22c55e';
    card.innerHTML = `
      <div style="font-size:22px">${skinIcons[sk.id] ?? '🟩'}</div>
      <div style="font-weight:800;font-size:12.5px">${skText.name}</div>
      <div style="font-size:10.5px;color:#94a3b8">${skText.desc}</div>
    `;
    const btn = document.createElement('button');
    btn.style.width = '100%';
    btn.style.padding = '7px';
    btn.style.fontSize = '12px';
    btn.className = isEq ? 'btn btn-primary' : isOwned ? 'btn btn-secondary' : 'btn btn-blue';
    btn.disabled = isEq;
    btn.textContent = isEq ? S.skinEquipped : isOwned ? S.skinEquip : `🪙 ${sk.price}`;
    btn.addEventListener('click', () => {
      sendMsg({
        type: 'buy_or_equip_skin',
        skinId: sk.id,
        requestId: `sk_${myPlayerId}_${sk.id}_${Date.now()}`,
      });
      sfx.rotate();
    });
    card.append(btn);
    skinsGridEl.append(card);
  }

  // Обновление попыток на Босса и статуса рекламы (Фаза 3)
  if (myProfile.daily) {
    const rem = myProfile.daily.bossAttemptsRemaining;
    const adUsed = myProfile.daily.adAttemptsUsedToday;
    const maxAd = config.economy.dailyBossMaxAdAttempts;
    bossAttemptsLabelEl.textContent = S.bossAttempts(rem);
    adStatusTextEl.textContent = S.adAttemptsLeft(maxAd - adUsed, maxAd);
    btnWatchAd.disabled = adUsed >= maxAd;

    const claimableCount = myProfile.daily.quests.filter(
      (q) => q.progress >= q.target && !q.claimed
    ).length;
    btnOpenQuests.textContent =
      claimableCount > 0 ? S.questsBtnBadge(claimableCount) : S.ui.btnQuests;
    questsDateLabelEl.textContent = S.questsDate(myProfile.daily.dateUtc);

    questsListEl.innerHTML = '';
    for (const q of myProfile.daily.quests) {
      const item = document.createElement('div');
      item.className = 'ability-item';
      const done = q.progress >= q.target;
      item.style.borderLeft = `4px solid ${q.claimed ? '#475569' : done ? '#22c55e' : '#38bdf8'}`;
      const info = document.createElement('div');
      info.style.flex = '1';
      info.innerHTML = `
        <div style="font-weight:700;font-size:13px">${getQuestDisplayTitle(q.id, q.title)}</div>
        <div style="font-size:11.5px;color:#94a3b8;margin-top:2px">
          ${S.questProgress(q.progress, q.target, q.rewardCoins, q.rewardXp)}
        </div>
      `;
      item.append(info);

      const qBtn = document.createElement('button');
      qBtn.className = q.claimed
        ? 'btn btn-secondary'
        : done
          ? 'btn btn-primary'
          : 'btn btn-secondary';
      qBtn.style.padding = '7px 10px';
      qBtn.style.fontSize = '12px';
      qBtn.disabled = q.claimed || !done;
      qBtn.textContent = q.claimed ? S.questClaimed : done ? S.questClaim : `${q.progress}/${q.target}`;
      if (done && !q.claimed) {
        qBtn.addEventListener('click', () => {
          sendMsg({
            type: 'claim_daily_quest',
            questId: q.id,
            requestId: `q_${myPlayerId}_${q.id}_${myProfile?.daily.dateUtc}`,
          });
          sfx.lineClear(2);
        });
      }
      item.append(qBtn);
      questsListEl.append(item);
    }
  }

  // Отрисовка 4 слотов колоды в модалке инвентаря
  inventoryLoadoutSlotsEl.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const abId = myProfile.loadout[i];
    const def = abId ? config.abilities[abId] : null;
    const owned = abId ? myProfile.ownedAbilities[abId] : null;
    const chip = document.createElement('div');
    chip.className = `slot-chip${selectedLoadoutSlotIdx === i ? ' active-slot' : ''}`;
    if (def) {
      chip.style.borderColor = selectedLoadoutSlotIdx === i ? '#38bdf8' : COL[def.color];
      chip.innerHTML = `<div style="color:${COL[def.color]}">[${i + 1}] ${getAbilityDisplayName(def.id, def.name)}</div><div style="font-size:10px;color:#94a3b8">${S.slotEnergy(owned?.level ?? 1, def.energyCost)}</div>`;
    } else {
      chip.innerHTML = `<div>[${i + 1}] ${S.emptySlot}</div>`;
    }
    chip.addEventListener('click', () => {
      selectedLoadoutSlotIdx = i;
      renderProfileUI();
    });
    inventoryLoadoutSlotsEl.append(chip);
  }

  // Отрисовка списка всех способностей
  inventoryListEl.innerHTML = '';
  const allDefs = Object.values(config.abilities);

  for (const def of allDefs) {
    const owned = myProfile.ownedAbilities[def.id];
    const isEquipped = myProfile.loadout.includes(def.id);
    const item = document.createElement('div');
    item.className = `ability-item${owned ? '' : ' locked'}`;
    item.style.borderLeft = `4px solid ${COL[def.color]}`;

    const infoDiv = document.createElement('div');
    infoDiv.style.flex = '1';
    infoDiv.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <strong style="font-size:13.5px;color:${COL[def.color]}">${getAbilityDisplayName(def.id, def.name)}</strong>
        <span class="rarity-tag rarity-${def.rarity}">${S.rarities[def.rarity] ?? def.rarity}</span>
        ${owned ? `<span style="font-size:11px;color:#fde047;font-weight:700">${S.levelShort(owned.level)}</span>` : `<span style="font-size:11px;color:#64748b">${S.lockedInChests}</span>`}
        <span style="font-size:11px;color:#94a3b8">⚡ ${def.energyCost}</span>
      </div>
      <div style="font-size:11.5px;color:#cbd5e1;margin-top:3px">${getAbilityDisplayDesc(def.id, def.description)}</div>
    `;

    item.append(infoDiv);

    if (owned) {
      const btn = document.createElement('button');
      btn.className = isEquipped ? 'btn btn-secondary' : 'btn btn-blue';
      btn.style.padding = '7px 10px';
      btn.style.fontSize = '12px';
      btn.textContent = isEquipped
        ? S.inSlot(myProfile.loadout.indexOf(def.id) + 1)
        : S.toSlot(selectedLoadoutSlotIdx + 1);
      btn.addEventListener('click', () => {
        if (!myProfile) return;
        const nextLoadout = [...myProfile.loadout] as [
          string | null,
          string | null,
          string | null,
          string | null,
        ];
        // Если уже стоит в другом слоте — меняем местами
        const existingIdx = nextLoadout.indexOf(def.id);
        if (existingIdx !== -1 && existingIdx !== selectedLoadoutSlotIdx) {
          nextLoadout[existingIdx] = nextLoadout[selectedLoadoutSlotIdx];
        }
        nextLoadout[selectedLoadoutSlotIdx] = def.id;
        sendMsg({ type: 'equip_loadout', loadout: nextLoadout });
      });
      item.append(btn);
    }

    inventoryListEl.append(item);
  }
}

function showChestReward(reward: ChestRewardResult): void {
  const def = config.abilities[reward.abilityId];
  const name = def ? getAbilityDisplayName(def.id, def.name) : reward.abilityId;
  const desc = def ? getAbilityDisplayDesc(def.id, def.description) : '';
  const col = def ? COL[def.color] : '#38bdf8';
  chestRewardBoxEl.classList.remove('hidden');
  chestRewardBoxEl.classList.remove('chest-pop');
  void chestRewardBoxEl.offsetWidth;
  chestRewardBoxEl.classList.add('chest-pop');
  chestRewardBoxEl.innerHTML = `
    <div style="font-size:12px;font-weight:800;color:#fde047">
      ${reward.isNew ? S.chestNewAbility : S.chestDuplicate(reward.newLevel)}
    </div>
    <div style="font-size:19px;font-weight:900;color:${col};margin:4px 0">${name}</div>
    <div style="font-size:12px;color:#cbd5e1">${desc}</div>
    ${reward.refundCoins > 0 ? `<div style="font-size:12px;color:#4ade80;margin-top:4px">${S.chestMaxRefund(reward.refundCoins)}</div>` : ''}
  `;
  sfx.chest();
  fx.burst(CW / 2, CH / 2, '#fde047', 40, 220, 4, 120);
}

btnOpenInventory.addEventListener('click', () => {
  renderProfileUI();
  screenInventory.classList.remove('hidden');
});
btnCloseInventory.addEventListener('click', () => {
  screenInventory.classList.add('hidden');
});

btnOpenChests.addEventListener('click', () => {
  chestRewardBoxEl.classList.add('hidden');
  renderProfileUI();
  screenChests.classList.remove('hidden');
});
btnCloseChests.addEventListener('click', () => {
  screenChests.classList.add('hidden');
});

btnCloseBots.addEventListener('click', () => {
  screenBots.classList.add('hidden');
});

btnOpenQuests.addEventListener('click', () => {
  renderProfileUI();
  screenQuests.classList.remove('hidden');
});
btnCloseQuests.addEventListener('click', () => {
  screenQuests.classList.add('hidden');
});

btnOpenStats.addEventListener('click', () => {
  renderProfileUI();
  sendMsg({ type: 'get_leaderboard' });
  screenStats.classList.remove('hidden');
});
btnCloseStats.addEventListener('click', () => {
  screenStats.classList.add('hidden');
});

function renderArenaUI(
  challenges: OpenChallengeInfo[],
  onlinePlayers: OnlinePlayerInfo[]
): void {
  const myCh = challenges.find((c) => c.hostPlayerId === myPlayerId);
  btnPostChallenge.classList.toggle('hidden', Boolean(myCh));
  btnCancelChallenge.classList.toggle('hidden', !myCh);
  if (myCh) {
    mmStatusBoxEl.textContent = S.arenaMyChallenge(myCh.bet);
  }

  arenaChallengesListEl.innerHTML = '';
  if (challenges.length === 0) {
    arenaChallengesListEl.innerHTML = `<div style="color:#64748b;font-size:12px">${S.arenaNoChallenges}</div>`;
  } else {
    for (const c of challenges) {
      const lg = getLeagueByRating(c.hostRating, config);
      const isMine = c.hostPlayerId === myPlayerId;
      const row = document.createElement('div');
      row.className = 'ability-item';
      row.style.borderLeft = `4px solid ${c.bet > 0 ? '#facc15' : '#38bdf8'}`;
      row.innerHTML = `
        <div style="flex:1">
          <div style="font-weight:800;font-size:12.5px">
            ${c.hostAvatar} ${c.hostName} <span style="color:#fde047">${lg.icon} ${c.hostRating}</span>
          </div>
          <div style="font-size:11px;color:#94a3b8">
            ${c.bet > 0 ? S.arenaChallengeBet(c.bet) : S.arenaChallengeFree}
          </div>
        </div>
      `;
      if (!isMine) {
        const acceptBtn = document.createElement('button');
        acceptBtn.className = 'btn btn-primary';
        acceptBtn.style.padding = '7px 11px';
        acceptBtn.style.fontSize = '12px';
        acceptBtn.textContent = S.arenaAccept;
        acceptBtn.addEventListener('click', () => {
          sendMsg({ type: 'accept_challenge', challengeId: c.id });
        });
        row.append(acceptBtn);
      } else {
        const badge = document.createElement('span');
        badge.className = 'badge badge-ready';
        badge.textContent = S.arenaYourChallenge;
        row.append(badge);
      }
      arenaChallengesListEl.append(row);
    }
  }

  arenaOnlineListEl.innerHTML = '';
  const others = onlinePlayers.filter((p) => p.playerId !== myPlayerId);
  if (others.length === 0) {
    arenaOnlineListEl.innerHTML = `<div style="color:#64748b;font-size:12px">${S.arenaNoOnline}</div>`;
  } else {
    for (const p of others) {
      const lg = getLeagueByRating(p.rating, config);
      const row = document.createElement('div');
      row.className = 'ability-item';
      row.innerHTML = `
        <div style="flex:1">
          <div style="font-weight:800;font-size:12.5px">
            🟢 ${p.avatar} ${p.name} <span style="color:#fde047">${lg.icon} ${p.rating}</span>
          </div>
          <div style="font-size:11px;color:#94a3b8">${p.inMatch ? S.arenaInMatch : S.arenaAvailable}</div>
        </div>
      `;
      const duelBtn = document.createElement('button');
      duelBtn.className = 'btn btn-blue';
      duelBtn.style.padding = '7px 10px';
      duelBtn.style.fontSize = '12px';
      duelBtn.disabled = p.inMatch;
      duelBtn.textContent = S.arenaChallengeBtn(selectedMmBet);
      duelBtn.addEventListener('click', () => {
        sendMsg({
          type: 'send_direct_duel',
          targetPlayerId: p.playerId,
          bet: selectedMmBet,
        });
        mmStatusBoxEl.textContent = S.arenaSentChallenge(p.name);
      });
      row.append(duelBtn);
      arenaOnlineListEl.append(row);
    }
  }
}

btnOpenMatchmaking.addEventListener('click', () => {
  renderProfileUI();
  mmStatusBoxEl.textContent = '';
  sendMsg({ type: 'get_arena_state' });
  screenMatchmaking.classList.remove('hidden');
});
btnCloseMatchmaking.addEventListener('click', () => {
  sendMsg({ type: 'cancel_challenge' });
  screenMatchmaking.classList.add('hidden');
});

document.querySelectorAll<HTMLElement>('[data-mm-bet]').forEach((el) => {
  el.addEventListener('click', () => {
    selectedMmBet = Number(el.dataset.mmBet ?? 0);
    document.querySelectorAll<HTMLElement>('[data-mm-bet]').forEach((c) => {
      c.classList.toggle('active-slot', Number(c.dataset.mmBet ?? 0) === selectedMmBet);
    });
    sendMsg({ type: 'get_arena_state' });
  });
});

btnPostChallenge.addEventListener('click', () => {
  savePlayerName();
  sendMsg({ type: 'create_challenge', bet: selectedMmBet });
});

btnCancelChallenge.addEventListener('click', () => {
  mmStatusBoxEl.textContent = '';
  sendMsg({ type: 'cancel_challenge' });
});

btnStartRankedBot.addEventListener('click', () => {
  savePlayerName();
  sendMsg({ type: 'start_ranked_bot', bet: selectedMmBet });
});

btnAcceptDuel.addEventListener('click', () => {
  if (!pendingIncomingChallengeId) return;
  sendMsg({ type: 'accept_challenge', challengeId: pendingIncomingChallengeId });
  pendingIncomingChallengeId = null;
  screenIncomingDuel.classList.add('hidden');
});

btnDeclineDuel.addEventListener('click', () => {
  if (pendingIncomingChallengeId) {
    sendMsg({ type: 'decline_direct_duel', challengeId: pendingIncomingChallengeId });
  }
  pendingIncomingChallengeId = null;
  screenIncomingDuel.classList.add('hidden');
});

document.querySelectorAll<HTMLButtonElement>('.btn-room-bet').forEach((btn) => {
  btn.addEventListener('click', () => {
    const bet = Number(btn.dataset.bet ?? 0);
    sendMsg({ type: 'set_room_bet', bet });
  });
});

document.querySelectorAll<HTMLButtonElement>('.btn-start-bot').forEach((btn) => {
  btn.addEventListener('click', () => {
    const difficulty = (btn.dataset.diff as BotDifficulty) || 'medium';
    const name = savePlayerName();
    botsErrorEl.classList.add('hidden');
    connectWebSocket(() => {
      sendMsg({
        type: 'start_bot_match',
        name,
        playerId: myPlayerId,
        difficulty,
      });
    });
  });
});

let adReqSeq = 1;
let adTimerId: ReturnType<typeof setInterval> | null = null;
function grantRewardedAdAttempt(): void {
  sendMsg({
    type: 'watch_rewarded_ad',
    requestId: `ad_${myPlayerId}_${Date.now()}_${adReqSeq++}`,
  });
  sfx.coin();
}

function runRewardedButton(
  btn: HTMLButtonElement,
  defaultLabel: string,
  onGrant: () => void
): void {
  if (adTimerId) return;
  platform.showRewardedAd(onGrant, () => {
    let secLeft = 5;
    btn.disabled = true;
    sfx.setAdMuted(true);
    btn.textContent = S.adWatching(secLeft);
    adTimerId = setInterval(() => {
      secLeft -= 1;
      if (secLeft > 0) {
        btn.textContent = S.adWatching(secLeft);
      } else {
        if (adTimerId) clearInterval(adTimerId);
        adTimerId = null;
        sfx.setAdMuted(false);
        btn.disabled = false;
        btn.textContent = defaultLabel;
        onGrant();
      }
    }, 1000);
  });
}

btnWatchAd.addEventListener('click', () => {
  runRewardedButton(btnWatchAd, S.adWatchBtn, grantRewardedAdAttempt);
});

let chestReqSeq = 1;
document.querySelectorAll<HTMLButtonElement>('.btn-buy-chest').forEach((btn) => {
  btn.addEventListener('click', () => {
    const chestId = btn.dataset.chest as ChestTier;
    if (!chestId) return;
    connectWebSocket(() => {
      sendMsg({
        type: 'open_chest',
        chestId,
        requestId: `ch_${myPlayerId}_${Date.now()}_${chestReqSeq++}`,
      });
    });
  });
});

function updateScreens(): void {
  screenHome.classList.toggle('hidden', roomState !== 'home');
  screenLobby.classList.toggle('hidden', roomState !== 'lobby' && roomState !== 'countdown');
  screenResult.classList.toggle('hidden', roomState !== 'finished');
  btnLeaveMatch.style.display = roomState === 'playing' ? 'inline-block' : 'none';
  if (roomState === 'lobby' && roomCode) {
    platform.showInviteButton(roomCode);
  } else {
    platform.hideInviteButton();
  }
  updateCanvasLayout();
}

function renderLobbyUI(countdownSec?: number): void {
  lobbyCodeEl.textContent = roomCode;
  const isAndroid = platform.kind === 'android';
  if (isAndroid) {
    lobbyLinkEl.style.display = 'none';
    btnCopyLink.textContent = getLang() === 'en' ? '📋 Copy Room Code' : '📋 Скопировать код';
  } else {
    lobbyLinkEl.style.display = '';
    lobbyLinkEl.textContent = getShareableRoomUrl(roomCode);
    btnCopyLink.textContent = S.copyLink;
  }

  document.querySelectorAll<HTMLButtonElement>('.btn-room-bet').forEach((btn) => {
    const b = Number(btn.dataset.bet ?? 0);
    btn.className = b === roomBet ? 'btn btn-blue btn-room-bet' : 'btn btn-secondary btn-room-bet';
  });

  lobbyPlayersEl.innerHTML = '';
  for (let idx = 0; idx < 2; idx++) {
    const p = roomPlayers.find((pl) => pl.index === idx);
    const row = document.createElement('div');
    row.className = 'player-row';
    if (p) {
      const isMe = p.index === youIndex;
      const nameDiv = document.createElement('div');
      nameDiv.className = 'player-name';
      nameDiv.textContent = `${p.name}${isMe ? ` (${S.youShort})` : ''}`;

      const badge = document.createElement('span');
      if (!p.connected) {
        badge.className = 'badge badge-wait';
        badge.textContent = S.statusOffline;
      } else if (p.ready) {
        badge.className = 'badge badge-ready';
        badge.textContent = S.statusReady;
      } else {
        badge.className = 'badge badge-wait';
        badge.textContent = S.statusNotReady;
      }
      row.append(nameDiv, badge);
    } else {
      const waitDiv = document.createElement('div');
      waitDiv.style.color = '#64748b';
      waitDiv.style.fontSize = '13px';
      waitDiv.textContent = S.waitingForPartner;
      row.append(waitDiv);
    }
    lobbyPlayersEl.append(row);
  }

  const me = roomPlayers.find((pl) => pl.index === youIndex);
  if (me?.ready) {
    btnReady.textContent = S.cancelReadyBtn;
    btnReady.className = 'btn btn-secondary';
  } else {
    btnReady.textContent = S.readyBtn;
    btnReady.className = 'btn btn-primary';
  }

  if (roomState === 'countdown' && countdownSec !== undefined) {
    lobbyCountdownEl.textContent = `${S.countdownPrefix}${countdownSec}...`;
    lobbyCountdownEl.classList.remove('hidden');
  } else {
    lobbyCountdownEl.classList.add('hidden');
  }
}

/** Преобразование серверной координаты волны u в экранную Y-координату */
function waveUToScreenY(u: number): number {
  const G = config.gapCells;
  const localU = youIndex === 0 ? u : G - u;
  if (localU < 0) {
    return MT - localU * CY;
  }
  if (localU > G) {
    return FRONT - (localU - G) * CY;
  }
  return MT - (localU / G) * (MT - FRONT);
}

function getPlayerLabel(idx: 0 | 1): string {
  if (idx === youIndex) return S.youShort;
  const opp = roomPlayers.find((p) => p.index === idx);
  if (opp?.isBot) return S.botShort;
  return opp?.name || S.opponentShort;
}

function processGameEvents(events: GameEvent[]): void {
  for (const ev of events) {
    switch (ev.type) {
      case 'heal': {
        addMsg(S.msgHeal(getPlayerLabel(ev.player), ev.amount));
        {
          const opp = ev.player !== youIndex;
          const hy = opp ? ET - 6 : MT + BH + 10;
          fx.burst(BX + 40, hy, '#4ade80', 16, 90, 3, -60);
          fx.float(BX + 56, hy, `+${ev.amount}`, '#4ade80', 20);
          if (!opp) sfx.heal();
        }
        break;
      }
      case 'jokers': {
        addMsg(S.msgJokers(getPlayerLabel(ev.player), ev.count));
        break;
      }
      case 'line_clear': {
        const opp = ev.player !== youIndex;
        const ly = rowToScreenY(opp, ev.row) + CY / 2;
        fx.lineBurst(BX, BX + BW, ly, COL[ev.color] || '#e2e8f0', 12 + ev.count * 10);
        if (!opp) {
          fx.shake(1.5 + ev.count * 1.2, 0.18);
          const callouts = S.callouts;
          if (ev.count >= 2) {
            fx.float(CW / 2, ly - 10, callouts[Math.min(4, ev.count)], '#fde047', 22 + ev.count * 2);
          }
        }
        break;
      }
      case 'wave_spawn': {
        addMsg(S.msgWaveShot(getPlayerLabel(ev.player), ev.pow));
        if (ev.player === youIndex) {
          sfx.lineClear(ev.pow);
        }
        break;
      }
      case 'wave_collide': {
        sparks.push({ y: waveUToScreenY(ev.u), t: 0.5 });
        fx.burst(CW / 2, waveUToScreenY(ev.u), '#fde68a', 26, 200, 3.5, 60);
        fx.shake(2.5, 0.15);
        addMsg(S.msgWaveCollide);
        sfx.collide();
        break;
      }
      case 'freeze': {
        addMsg(S.msgFreeze);
        {
          const opp = ev.target !== youIndex;
          const my = (opp ? ET : MT) + BH / 2;
          fx.lineBurst(BX, BX + BW, my, '#7dd3fc', 40);
          fx.float(CW / 2, my, S.frozenFloat, '#bae6fd', 22);
          sfx.freeze();
        }
        break;
      }
      case 'meteor': {
        for (const [r, c] of ev.cells) {
          meteorFlashes[ev.target].push({ x: c, r, t: 0.8 });
          fx.burst(
            BX + c * CX + CX / 2,
            rowToScreenY(ev.target !== youIndex, r) + CY / 2,
            '#fb923c',
            6,
            130
          );
        }
        if (ev.cells.length > 0) {
          fx.shake(ev.target === youIndex ? 5 : 2.5, 0.3);
          sfx.meteor();
        }
        addMsg(S.msgMeteor);
        break;
      }
      case 'impact': {
        flashTimer[ev.target] = 0.4;
        for (const r of ev.rowsCleared) {
          rowFlashes[ev.target].push({ r, t: 0.6 });
        }
        addMsg(S.msgImpact(getPlayerLabel(ev.attacker), ev.damage, ev.rowsCleared.length));
        sfx.impact();
        {
          const toMe = ev.target === youIndex;
          const hy = toMe ? MT : FRONT;
          fx.lineBurst(BX, BX + BW, hy, COL[ev.color] || '#f8fafc', 20 + Math.min(40, ev.damage * 2));
          fx.float(
            CW / 2,
            hy + (toMe ? -18 : 22),
            `-${ev.damage}`,
            toMe ? '#fb7185' : '#fde68a',
            18 + Math.min(14, ev.damage / 2)
          );
          fx.shake(toMe ? 3 + Math.min(8, ev.damage * 0.45) : 1.8, toMe ? 0.32 : 0.15);
        }
        break;
      }
      case 'overflow': {
        flashTimer[ev.player] = 0.5;
        addMsg(S.msgOverflow(getPlayerLabel(ev.player), ev.damage));
        sfx.impact();
        fx.shake(ev.player === youIndex ? 8 : 3, 0.4);
        fx.float(CW / 2, (ev.player === youIndex ? MT : ET) + 30, S.overflowFloat(ev.damage), '#fb7185', 18);
        break;
      }
      case 'energy_gain': {
        if (ev.player === youIndex) {
          if (ev.gained.green > 0) energyPulse[0] = 0.45;
          if (ev.gained.blue > 0) energyPulse[1] = 0.45;
          if (ev.gained.red > 0) energyPulse[2] = 0.45;
          if (ev.gained.yellow > 0) energyPulse[3] = 0.45;
        }
        break;
      }
      case 'ability_activated': {
        const def = config.abilities[ev.abilityId];
        const abilityName = def ? def.name : ev.abilityId;
        addMsg(S.msgAbilityUsed(getPlayerLabel(ev.player), abilityName));
        if (ev.player === youIndex) {
          energyPulse[ev.slotIndex] = 0.5;
          sfx.ability();
          const gapPx = 6;
          const slotW = (BW - gapPx * 3) / 4;
          const sx = BX + ev.slotIndex * (slotW + gapPx) + slotW / 2;
          const sy = MT + BH + 32 + 19;
          fx.burst(sx, sy, COL[ev.energyColor] || '#fff', 22, 170, 3.5, -40);
          fx.shake(1.5, 0.12);
        } else {
          fx.float(CW / 2, ET + BH / 2, `⚡ ${abilityName}`, COL[ev.energyColor] || '#fff', 20);
        }
        break;
      }
    }
  }
}

let abilityReqSeq = 1;
function sendActivateAbility(slotIndex: number): void {
  if (roomState !== 'playing' || paused || !latestSnapshot) return;
  const requestId = `ab_${youIndex}_${Date.now()}_${abilityReqSeq++}`;
  sendMsg({
    type: 'activate_ability',
    slotIndex,
    requestId,
  });
}

function getSlotHitAtClientPos(clientX: number, clientY: number): number {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return -1;
  const cx = ((clientX - rect.left) / rect.width) * CW;
  const cy = ((clientY - rect.top) / rect.height) * CH;
  const slotY = MT + BH + 32;
  const slotH = 38;
  if (cy < slotY - 4 || cy > slotY + slotH + 6) return -1;
  const gap = 6;
  const slotW = (BW - gap * 3) / 4;
  for (let i = 0; i < 4; i++) {
    const sx = BX + i * (slotW + gap);
    if (cx >= sx && cx <= sx + slotW) {
      return i;
    }
  }
  return -1;
}

/** Применяет локальную команду к предсказанной активной фигуре (включая проникающий джокер) */
function applyPredictedAction(piece: ActivePiece, board: number[][], action: InputAction): boolean {
  if (latestSnapshot && latestSnapshot.freeze[youIndex] > 0) return false;
  const isJoker = piece.c === 5;

  switch (action) {
    case 'L': {
      if (isJoker) {
        const nx = piece.x - 1;
        const lowest = getLowestEmptyRow(board, nx, H);
        if (nx >= 0 && lowest !== -1) {
          piece.x = nx;
          if (piece.y > lowest) piece.y = lowest;
          return true;
        }
        return false;
      }
      if (fits(board, piece.m, piece.x - 1, piece.y, W, H, false)) {
        piece.x -= 1;
        return true;
      }
      return false;
    }
    case 'R': {
      if (isJoker) {
        const nx = piece.x + 1;
        const lowest = getLowestEmptyRow(board, nx, H);
        if (nx < W && lowest !== -1) {
          piece.x = nx;
          if (piece.y > lowest) piece.y = lowest;
          return true;
        }
        return false;
      }
      if (fits(board, piece.m, piece.x + 1, piece.y, W, H, false)) {
        piece.x += 1;
        return true;
      }
      return false;
    }
    case 'ROT': {
      if (isJoker) return true;
      const rotated = rotateMatrixCW(piece.m);
      for (const kick of config.wallKicks) {
        if (fits(board, rotated, piece.x + kick, piece.y, W, H, false)) {
          piece.m = rotated;
          piece.x += kick;
          return true;
        }
      }
      return false;
    }
    case 'SD':
      if (fits(board, piece.m, piece.x, piece.y + 1, W, H, isJoker)) {
        piece.y += 1;
        return true;
      }
      return false;
    case 'HD':
      while (fits(board, piece.m, piece.x, piece.y + 1, W, H, isJoker)) {
        piece.y += 1;
      }
      return true;
  }
}

function sendGameInput(action: InputAction): void {
  if (roomState !== 'playing' || paused || !latestSnapshot) return;
  if (latestSnapshot.freeze[youIndex] > 0) return;

  const seq = nextInputSeq++;
  pendingInputs.push({ seq, a: action });
  sendMsg({ type: 'input', seq, a: action });

  if (predictedCur) {
    const moved = applyPredictedAction(predictedCur, latestSnapshot.boards[youIndex], action);
    if (moved) {
      if (action === 'L' || action === 'R' || action === 'SD') sfx.move();
      else if (action === 'ROT') sfx.rotate();
      else if (action === 'HD') {
        sfx.drop();
        pendingInputs = [];
      }
    }
  }
}

// Замер пинга каждые 2 секунды
setInterval(() => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    sendMsg({ type: 'ping', t: performance.now() });
  }
}, 2000);

function connectWebSocket(onOpen?: () => void): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    if (onOpen) onOpen();
    return;
  }
  if (ws && ws.readyState === WebSocket.CONNECTING) {
    if (onOpen) {
      ws.addEventListener('open', () => setTimeout(onOpen, 50), { once: true });
    }
    return;
  }

  ws = new WebSocket(platform.getWsUrl());

  ws.addEventListener('open', () => {
    sendMsg({ type: 'ping', t: performance.now() });
    sendMsg({
      type: 'auth_profile',
      playerId: myPlayerId,
      name: savePlayerName(),
      avatar: myAvatar,
    });
    if (onOpen) {
      onOpen();
      return;
    }
    const queryCode = new URLSearchParams(window.location.search).get('r');
    const pathMatch = window.location.pathname.match(/^\/r\/([A-Za-z0-9]{4,8})\/?$/);
    const urlCode = (queryCode || (pathMatch ? pathMatch[1] : null))?.trim().toUpperCase() || null;
    const savedRoom = sessionStorage.getItem('dual_tetris_active_room');
    const targetCode = urlCode || savedRoom;

    if (targetCode) {
      sendMsg({
        type: 'join_room',
        code: targetCode,
        name: savePlayerName(),
        sessionToken: getSessionToken(targetCode),
      });
    }
  });

  ws.addEventListener('message', (ev) => {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(ev.data as string) as ServerMessage;
    } catch {
      return;
    }

    if (msg.type === 'pong') {
      const rtt = Math.max(1, Math.round(performance.now() - msg.t));
      const dot = rtt < 60 ? '🟢' : rtt < 130 ? '🟡' : '🔴';
      pingBadge.textContent = `${dot} ${S.pingMs(rtt)}`;
      return;
    }

    if (msg.type === 'profile') {
      myProfile = msg.profile;
      myPlayerId = msg.profile.playerId;
      localStorage.setItem('dual_tetris_player_id', myPlayerId);
      renderProfileUI();
      return;
    }

    if (msg.type === 'chest_opened') {
      myProfile = msg.profile;
      renderProfileUI();
      showChestReward(msg.reward);
      return;
    }

    if (msg.type === 'leaderboard') {
      renderLeaderboard(msg.entries);
      return;
    }

    if (msg.type === 'run_state') {
      activeRun = msg.run;
      renderRunUI();
      if (
        activeRun &&
        (activeRun.phase === 'reward' ||
          activeRun.phase === 'victory' ||
          activeRun.phase === 'defeat')
      ) {
        inRoguelikeBattle = false;
        roomState = 'home';
        updateScreens();
        screenRun.classList.remove('hidden');
      }
      return;
    }

    if (msg.type === 'arena_state') {
      renderArenaUI(msg.challenges, msg.onlinePlayers);
      return;
    }

    if (msg.type === 'incoming_duel') {
      const c = msg.challenge;
      pendingIncomingChallengeId = c.id;
      const lg = getLeagueByRating(c.hostRating, config);
      incomingDuelTextEl.innerHTML = `
        <div style="font-size:18px;font-weight:800;margin-bottom:4px">
          ${c.hostAvatar} ${c.hostName} (${lg.icon} ${c.hostRating} 🏆)
        </div>
        <div>${S.incomingDuelLine}</div>
        <div style="margin-top:6px;font-weight:800;color:#fde047">
          ${c.bet > 0 ? S.incomingDuelBet(c.bet) : S.incomingDuelFree}
        </div>
      `;
      screenIncomingDuel.classList.remove('hidden');
      sfx.lineClear(2);
      return;
    }

    if (msg.type === 'duel_declined') {
      mmStatusBoxEl.textContent = S.duelDeclined(msg.byName);
      showError(S.duelDeclined(msg.byName));
      return;
    }

    if (msg.type === 'matchmaking_status') {
      mmSearching = msg.searching;
      return;
    }

    if (msg.type === 'error') {
      if (
        msg.code === 'NOT_ENOUGH_COINS_FOR_BET' ||
        msg.code === 'TARGET_OFFLINE' ||
        msg.code === 'TARGET_BUSY' ||
        msg.code === 'CHALLENGE_EXPIRED'
      ) {
        mmStatusBoxEl.textContent = msg.message || S.errChallenge;
        showError(msg.message || S.errChallenge);
        return;
      }
      if (msg.code === 'NO_BOSS_ATTEMPTS') {
        botsErrorEl.textContent = msg.message || S.errNoBossAttempts;
        botsErrorEl.classList.remove('hidden');
        return;
      }
      if (msg.code === 'NOT_ENOUGH_COINS') {
        chestRewardBoxEl.classList.remove('hidden');
        chestRewardBoxEl.innerHTML = `<div style="color:#fda4af;font-weight:700">${S.errNotEnoughCoins}</div>`;
        return;
      }
      if (msg.code === 'ROOM_NOT_FOUND') {
        clearActiveRoom();
        if (
          platform.kind === 'standalone' &&
          (window.location.pathname.startsWith('/r/') || window.location.search.includes('r='))
        ) {
          window.history.replaceState({}, '', '/');
        }
        roomState = 'home';
        updateScreens();
        showError(S.errRoomNotFound);
      } else if (msg.code === 'ROOM_FULL') {
        showError(S.errRoomFull);
      } else if (msg.message) {
        showError(msg.message);
      }
      return;
    }

    if (msg.type === 'room') {
      roomCode = msg.code;
      roomBet = msg.bet ?? 0;
      youIndex = msg.youIndex;
      roomPlayers = msg.players;
      paused = Boolean(msg.paused);
      pauseRemainingSec = msg.pauseRemainingSec ?? 0;
      setSessionToken(msg.code, msg.sessionToken);

      if (
        platform.kind === 'standalone' &&
        window.location.search !== `?r=${msg.code}` &&
        !msg.players[1]?.isBot
      ) {
        window.history.replaceState({}, '', `/?r=${msg.code}`);
      }

      roomState = msg.state;
      updateScreens();
      if (roomState === 'lobby' || roomState === 'countdown') {
        renderLobbyUI(msg.countdownSec);
      } else if (roomState === 'finished') {
        const opp = roomPlayers.find((p) => p.index !== youIndex);
        const me = roomPlayers.find((p) => p.index === youIndex);
        if (me?.rematchVote && !opp?.rematchVote) {
          resultRematchStatusEl.textContent = S.rematchWaiting;
        } else if (!me?.rematchVote && opp?.rematchVote) {
          resultRematchStatusEl.textContent = S.rematchRequestedByOpponent;
        } else {
          resultRematchStatusEl.textContent = '';
        }
      }
      return;
    }

    if (msg.type === 'match_start') {
      config = msg.config;
      youIndex = msg.youIndex;
      roomState = 'playing';
      screenBots.classList.add('hidden');
      screenQuests.classList.add('hidden');
      screenInventory.classList.add('hidden');
      screenChests.classList.add('hidden');
      screenMatchmaking.classList.add('hidden');
      screenStats.classList.add('hidden');
      screenIncomingDuel.classList.add('hidden');
      screenRun.classList.add('hidden');
      mmSearching = false;
      sfx.startMusic();
      platform.gameplayStart();
      latestSnapshot = null;
      predictedCur = null;
      pendingInputs = [];
      nextInputSeq = 1;
      renderedWaves = [];
      flashTimer = [0, 0];
      rowFlashes = [[], []];
      meteorFlashes = [[], []];
      sparks = [];
      msgs = [];
      btnRematch.disabled = false;
      resultRematchStatusEl.textContent = '';
      updateScreens();
      return;
    }

    if (msg.type === 'snapshot') {
      const prevCur = latestSnapshot?.cur[youIndex];
      latestSnapshot = msg;
      if (msg.paused !== undefined) paused = msg.paused;
      if (msg.pauseRemainingSec !== undefined) pauseRemainingSec = msg.pauseRemainingSec;

      const ack = msg.ackSeq[youIndex];
      pendingInputs = pendingInputs.filter((inp) => inp.seq > ack);

      const authCur = msg.cur[youIndex];
      const isNewSpawn = !prevCur || authCur.y < prevCur.y || authCur.c !== prevCur.c;
      if (isNewSpawn) {
        pendingInputs = [];
      }

      predictedCur = {
        m: authCur.m.map((r) => r.slice()),
        c: authCur.c,
        x: authCur.x,
        y: authCur.y,
      };
      for (const inp of pendingInputs) {
        if (inp.a !== 'HD') {
          applyPredictedAction(predictedCur, msg.boards[youIndex], inp.a);
        }
      }

      renderedWaves = msg.waves.map((w) => ({ ...w }));
      processGameEvents(msg.events);
      return;
    }

    if (msg.type === 'match_end') {
      sfx.stopMusic();
      platform.gameplayStop();
      if (msg.winner === youIndex) sfx.win();
      else if (msg.winner !== null) sfx.lose();

      // Показываем Interstitial-рекламу на порталах (с встроенным кулдауном 90 сек и авто-мьютом)
      setTimeout(() => {
        platform.showInterstitialAd();
      }, 350);

      // В Roguelike-забеге возвращаемся сразу на экран наград/итога забега
      if (
        inRoguelikeBattle ||
        (activeRun &&
          (activeRun.phase === 'reward' ||
            activeRun.phase === 'victory' ||
            activeRun.phase === 'defeat'))
      ) {
        inRoguelikeBattle = false;
        roomState = 'home';
        updateScreens();
        renderRunUI();
        screenRun.classList.remove('hidden');
        return;
      }

      roomState = 'finished';
      updateScreens();

      const earned = msg.coinsEarned?.[youIndex] ?? 0;
      const xp = msg.xpEarned?.[youIndex] ?? 0;
      const rDelta = msg.ratingDelta?.[youIndex] ?? 0;
      const newR = msg.newRating?.[youIndex];
      let rewardHtml = S.resultCoins(earned);
      if (xp > 0) rewardHtml += ` • +${xp} XP`;
      if (newR !== undefined) {
        const rSign = rDelta >= 0 ? `+${rDelta}` : `${rDelta}`;
        rewardHtml += `<div style="font-size:14px;color:${rDelta >= 0 ? '#4ade80' : '#fda4af'};margin-top:3px">${S.resultRating(rSign, newR)}</div>`;
      }
      if (msg.betPot && msg.betPot > 0 && msg.winner === youIndex) {
        rewardHtml += `<div style="font-size:13px;color:#fde047;margin-top:3px">${S.resultBetPot(msg.betPot)}</div>`;
      }
      if (msg.bonusChestReward) {
        const bDef = config.abilities[msg.bonusChestReward.abilityId];
        const bName = bDef
          ? getAbilityDisplayName(bDef.id, bDef.name)
          : msg.bonusChestReward.abilityId;
        rewardHtml += `<div style="font-size:13px;color:#4ade80;margin-top:4px">${S.resultBossLoot(bName, msg.bonusChestReward.newLevel)}</div>`;
      }
      resultCoinsEarnedEl.innerHTML = rewardHtml;

      if (msg.winner === null) {
        resultTitleEl.textContent = S.draw;
        resultSubtitleEl.textContent = S.reasonDraw;
      } else if (msg.winner === youIndex) {
        resultTitleEl.textContent = S.victory;
        resultSubtitleEl.textContent =
          msg.reason === 'forfeit' ? S.reasonForfeitVictory : S.reasonKoVictory;
      } else {
        resultTitleEl.textContent = S.defeat;
        resultSubtitleEl.textContent =
          msg.reason === 'forfeit' ? S.reasonForfeitDefeat : S.reasonKoDefeat;
      }
      return;
    }
  });

  ws.addEventListener('close', () => {
    pingBadge.textContent = S.pingOffline;
    if (roomState === 'playing' || roomState === 'lobby' || roomState === 'countdown') {
      setTimeout(() => connectWebSocket(), 1200);
    }
  });
}

// Обработчики кнопок интерфейса
btnCreateRoom.addEventListener('click', () => {
  const name = savePlayerName();
  connectWebSocket(() => {
    sendMsg({ type: 'create_room', name, playerId: myPlayerId });
  });
});

btnJoinRoom.addEventListener('click', () => {
  const code = inputRoomCode.value.trim().toUpperCase();
  if (code.length < 4) {
    showError(S.errEnterRoomCode);
    return;
  }
  const name = savePlayerName();
  connectWebSocket(() => {
    sendMsg({
      type: 'join_room',
      code,
      name,
      sessionToken: getSessionToken(code),
      playerId: myPlayerId,
    });
  });
});

inputRoomCode.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') btnJoinRoom.click();
});

btnBotMatch.addEventListener('click', () => {
  botsErrorEl.classList.add('hidden');
  renderProfileUI();
  screenBots.classList.remove('hidden');
});

btnCopyLink.addEventListener('click', async () => {
  const isAndroid = platform.kind === 'android';
  const copyVal = isAndroid ? roomCode : getShareableRoomUrl(roomCode);
  const doneLabel = isAndroid
    ? getLang() === 'en'
      ? '✅ Code Copied!'
      : '✅ Код скопирован!'
    : S.copiedLink;
  const idleLabel = isAndroid
    ? getLang() === 'en'
      ? '📋 Copy Room Code'
      : '📋 Скопировать код'
    : S.copyLink;
  try {
    await navigator.clipboard.writeText(copyVal);
    btnCopyLink.textContent = doneLabel;
    setTimeout(() => {
      btnCopyLink.textContent = idleLabel;
    }, 2000);
  } catch {
    prompt(S.copyLinkPrompt, copyVal);
  }
});

btnShareLink.addEventListener('click', async () => {
  const url = getShareableRoomUrl(roomCode);
  if (navigator.share) {
    try {
      await navigator.share({
        title: S.shareTitle,
        text: S.shareText(roomCode),
        url,
      });
      return;
    } catch {
      // Пользователь закрыл окно шаринга
    }
  }
  btnCopyLink.click();
});

btnReady.addEventListener('click', () => {
  const me = roomPlayers.find((p) => p.index === youIndex);
  sendMsg({ type: 'ready', value: !me?.ready });
});

function leaveToHome(): void {
  sfx.stopMusic();
  platform.gameplayStop();
  sendMsg({ type: 'leave' });
  clearActiveRoom();
  if (
    platform.kind === 'standalone' &&
    (window.location.pathname.startsWith('/r/') || window.location.search.includes('r='))
  ) {
    window.history.replaceState({}, '', '/');
  }
  roomState = 'home';
  latestSnapshot = null;
  updateScreens();
}

btnLeaveLobby.addEventListener('click', leaveToHome);
btnLeaveMatch.addEventListener('click', leaveToHome);
btnResultMenu.addEventListener('click', leaveToHome);

btnRematch.addEventListener('click', () => {
  btnRematch.disabled = true;
  sendMsg({ type: 'rematch' });
});

// Клавиатурное управление (раздел 6 + клавиши 1..4 для активации способностей)
window.addEventListener('keydown', (e) => {
  if (roomState !== 'playing') return;
  const k = e.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', '1', '2', '3', '4'].includes(k)) {
    e.preventDefault();
  }
  if (k === 'ArrowLeft') sendGameInput('L');
  else if (k === 'ArrowRight') sendGameInput('R');
  else if (k === 'ArrowDown') sendGameInput('SD');
  else if (k === 'ArrowUp') sendGameInput('ROT');
  else if (k === ' ') sendGameInput('HD');
  else if (k >= '1' && k <= '4') sendActivateAbility(Number(k) - 1);
});

// Клик мышью по кнопкам способностей на ПК
canvas.addEventListener('mousedown', (e) => {
  if (roomState !== 'playing') return;
  const hitSlot = getSlotHitAtClientPos(e.clientX, e.clientY);
  if (hitSlot !== -1) {
    e.preventDefault();
    sendActivateAbility(hitSlot);
  }
});

// Мобильное управление свайпами
interface TouchTrack {
  x: number;
  y: number;
  ax: number;
  ay: number;
  t0: number;
  lk: 'h' | 'v' | null;
  h: Array<{ y: number; t: number }>;
}
let T: TouchTrack | null = null;

function cellPx(): number {
  return (CX * canvas.getBoundingClientRect().width) / CW;
}

canvas.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const hitSlot = getSlotHitAtClientPos(t.clientX, t.clientY);
    if (hitSlot !== -1 && roomState === 'playing') {
      T = null;
      sendActivateAbility(hitSlot);
      return;
    }
    const n = performance.now();
    T = {
      x: t.clientX,
      y: t.clientY,
      ax: t.clientX,
      ay: t.clientY,
      t0: n,
      lk: null,
      h: [{ y: t.clientY, t: n }],
    };
  },
  { passive: false }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    e.preventDefault();
    if (!T) return;
    const t = e.touches[0];
    const c = cellPx();
    const dx = t.clientX - T.x;
    const dy = t.clientY - T.y;
    const n = performance.now();
    const tc = config.touch;

    T.h.push({ y: t.clientY, t: n });
    T.h = T.h.filter((p) => n - p.t < tc.hardDropWindowMs);

    if (!T.lk && Math.max(Math.abs(dx), Math.abs(dy)) > c * tc.lockThresholdCells) {
      const a = Math.abs(dx);
      const b = Math.abs(dy);
      if (b > a * tc.axisLockRatio) T.lk = 'v';
      else if (a > b * tc.axisLockRatio) T.lk = 'h';
    }

    if (roomState !== 'playing') return;

    if (T.lk === 'h') {
      while (t.clientX - T.ax >= c * tc.horizontalStepCells) {
        sendGameInput('R');
        T.ax += c;
      }
      while (T.ax - t.clientX >= c * tc.horizontalStepCells) {
        sendGameInput('L');
        T.ax -= c;
      }
    } else if (T.lk === 'v') {
      while (t.clientY - T.ay >= c * tc.verticalStepCells) {
        sendGameInput('SD');
        T.ay += c;
      }
    }
  },
  { passive: false }
);

canvas.addEventListener(
  'touchend',
  (e) => {
    e.preventDefault();
    if (!T) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - T.x;
    const dy = t.clientY - T.y;
    const n = performance.now();
    const dt = n - T.t0;
    const c = cellPx();
    const lk = T.lk;
    const tc = config.touch;
    const h = T.h.filter((p) => n - p.t < tc.hardDropWindowMs);
    T = null;

    if (roomState !== 'playing') return;

    const vel = h.length ? (t.clientY - h[0].y) / Math.max(30, n - h[0].t) : 0;

    if (!lk) {
      if (dt < tc.tapMaxDurationMs && Math.hypot(dx, dy) < c * tc.tapMaxMoveCells) {
        sendGameInput('ROT');
      }
    } else if (lk === 'v') {
      if (dy < -c * tc.swipeUpRotateCells) {
        sendGameInput('ROT');
      } else if (
        dy > 0 &&
        (vel > tc.hardDropVelocityPxPerMs ||
          (dy > c * tc.hardDropMinCells && dt < tc.hardDropMaxDurationMs))
      ) {
        sendGameInput('HD');
      }
    }
  },
  { passive: false }
);

let cachedLeaderboard: LeaderboardEntry[] = [];
let selectedLeagueFilter: string | null = null;

function renderLeaderboard(entries: LeaderboardEntry[]): void {
  cachedLeaderboard = entries;
  statsLeaderboardListEl.innerHTML = '';
  const filtered = selectedLeagueFilter
    ? entries.filter((e) => getLeagueByRating(e.rating, config).id === selectedLeagueFilter)
    : entries;

  if (filtered.length === 0) {
    if (selectedLeagueFilter) {
      const lg = config.economy.leagues[selectedLeagueFilter as keyof typeof config.economy.leagues];
      const lgName = lg ? getLeagueDisplayName(lg.id, lg.name) : selectedLeagueFilter;
      const isEn = getLang() === 'en';
      statsLeaderboardListEl.innerHTML = `<div style="color:#94a3b8;font-size:12px">${
        isEn
          ? `No players in ${lg?.icon ?? ''} ${lgName} (${lg?.minRating ?? 0}+ 🏆) yet. Tap again to show all.`
          : `В лиге ${lg?.icon ?? ''} ${lgName} (${lg?.minRating ?? 0}+ 🏆) пока нет игроков. Нажми ещё раз, чтобы показать всех.`
      }</div>`;
    } else {
      statsLeaderboardListEl.innerHTML = `<div style="color:#64748b;font-size:12px">${S.leaderboardEmpty}</div>`;
    }
    return;
  }
  for (const e of filtered) {
    const lg = getLeagueByRating(e.rating, config);
    const isMe = e.playerId === myPlayerId;
    const row = document.createElement('div');
    row.className = 'ability-item';
    if (isMe) row.style.borderColor = '#38bdf8';
    const medal = e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : `#${e.rank}`;
    row.innerHTML = `
      <div style="font-weight:800;font-size:12.5px;display:flex;align-items:center;gap:6px">
        <span>${medal}</span>
        <span>${e.online ? '🟢' : '⚪'}</span>
        <span>${e.avatar}</span>
        <span>${e.name}${isMe ? ` (${S.youShort})` : ''}</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        <span style="font-size:12px;font-weight:800;color:#fde047">${lg.icon} ${e.rating} 🏆</span>
      </div>
    `;
    if (!isMe && e.online) {
      const btn = document.createElement('button');
      btn.className = 'btn btn-blue';
      btn.style.padding = '4px 8px';
      btn.style.fontSize = '11px';
      btn.textContent = S.leaderboardDuelBtn;
      btn.addEventListener('click', () => {
        sendMsg({
          type: 'send_direct_duel',
          targetPlayerId: e.playerId,
          bet: selectedMmBet,
        });
        screenStats.classList.add('hidden');
        screenMatchmaking.classList.remove('hidden');
        mmStatusBoxEl.textContent = S.arenaSentChallenge(e.name);
      });
      row.querySelector('div:last-child')?.append(btn);
    }
    statsLeaderboardListEl.append(row);
  }
}

// Хелпер: скошенный 8-угольный sci-fi контур
function traceChamferRect(x: number, y: number, w: number, h: number, cut = 6): void {
  const c = Math.min(cut, w / 3, h / 3);
  g2.beginPath();
  g2.moveTo(x + c, y);
  g2.lineTo(x + w - c, y);
  g2.lineTo(x + w, y + c);
  g2.lineTo(x + w, y + h - c);
  g2.lineTo(x + w - c, y + h);
  g2.lineTo(x + c, y + h);
  g2.lineTo(x, y + h - c);
  g2.lineTo(x, y + c);
  g2.closePath();
}

// Хелпер: иконка способности по effectType / цвету
function getAbilityIcon(color: 1 | 2 | 3 | 4, effectType?: string): string {
  if (effectType === 'wave_shield' || effectType === 'wave_reflect' || effectType === 'ice_mirror')
    return '🛡️';
  if (effectType === 'vampire') return '🩸';
  if (effectType === 'phoenix_rebirth') return '🔥';
  if (effectType === 'time_stop') return '⏱️';
  if (effectType === 'laser_row' || effectType === 'nova_blast') return '⚡';
  if (color === 1) return '✚';
  if (color === 2) return '❄';
  if (color === 3) return '☄';
  return '🃏';
}

// Кэш предрендеренных 3D-неоновых спрайтов клеток (убирает лаги shadowBlur на мобильных -> 60 FPS!)
const CELL_PAD = 4;
let spriteCacheKey = '';
const cellSprites: Record<number, HTMLCanvasElement> = {};
const ghostSprites: Record<number, HTMLCanvasElement> = {};

function rebuildCellSprites(skin: BlockSkinId): void {
  const key = `${skin}_${CX}_${CY}`;
  if (spriteCacheKey === key) return;
  spriteCacheKey = key;

  const sw = Math.max(4, Math.ceil(CX + CELL_PAD * 2));
  const sh = Math.max(4, Math.ceil(CY + CELL_PAD * 2));
  const bx = CELL_PAD + 1;
  const by = CELL_PAD + 1;
  const bw = Math.max(2, CX - 2);
  const bh = Math.max(2, CY - 2);

  for (let colorIdx = 1; colorIdx <= 5; colorIdx++) {
    const col = COL[colorIdx] || '#ffffff';

    // 1. Основной 3D-неоновый спрайт клетки
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const ctx = c.getContext('2d')!;

    if (skin === 'neon') {
      ctx.fillStyle = '#07111f';
      ctx.fillRect(bx, by, bw, bh);
      ctx.shadowColor = col;
      ctx.shadowBlur = 7;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(bx + 3, by + 3, Math.max(2, bw - 6), Math.max(2, bh - 6));
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + bw / 2 - 2, by + bh / 2 - 2, 4, 4);
    } else if (skin === 'cyber') {
      ctx.fillStyle = '#0b1324';
      ctx.fillRect(bx, by, bw, bh);
      ctx.shadowColor = col;
      ctx.shadowBlur = 6;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx + 0.8, by + 0.8, bw - 1.6, bh - 1.6);
      ctx.shadowBlur = 0;
      ctx.fillStyle = col;
      ctx.fillRect(bx + 3.5, by + 3.5, Math.max(2, bw - 7), Math.max(2, bh - 7));
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(bx + bw / 2 - 2.5, by + bh / 2 - 2.5, 5, 5);
    } else {
      const isCrystal = skin === 'crystal';
      ctx.shadowColor = col;
      ctx.shadowBlur = isCrystal ? 8 : 6;
      ctx.fillStyle = col;
      ctx.fillRect(bx, by, bw, bh);
      ctx.shadowBlur = 0;

      const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      grad.addColorStop(0, isCrystal ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.34)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.06)');
      grad.addColorStop(1, 'rgba(0,0,0,0.36)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, bh);

      const bevel = isCrystal ? 3.2 : 2.5;
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fillRect(bx, by, bw, bevel);
      ctx.fillRect(bx, by, bevel, bh);

      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(bx, by + bh - bevel, bw, bevel);
      ctx.fillRect(bx + bw - bevel, by, bevel, bh);

      ctx.fillStyle = isCrystal ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.14)';
      ctx.fillRect(
        bx + bevel + 1,
        by + bevel + 1,
        Math.max(2, bw - (bevel + 1) * 2),
        Math.max(2, bh - (bevel + 1) * 2)
      );

      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bx + 0.4, by + 0.4, bw - 0.8, bh - 0.8);
    }
    cellSprites[colorIdx] = c;

    // 2. Спрайт неонового призрака приземления
    const gc = document.createElement('canvas');
    gc.width = sw;
    gc.height = sh;
    const gctx = gc.getContext('2d')!;
    gctx.globalAlpha = 0.22;
    gctx.fillStyle = col;
    gctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    gctx.globalAlpha = 0.78;
    gctx.strokeStyle = col;
    gctx.lineWidth = 1.4;
    gctx.shadowColor = col;
    gctx.shadowBlur = 5;
    gctx.strokeRect(bx + 0.7, by + 0.7, bw - 1.4, bh - 1.4);
    ghostSprites[colorIdx] = gc;
  }
}

// Мгновенная отрисовка клетки через предрендеренный спрайт (1 drawImage вместо shadowBlur!)
function drawCell(x: number, y: number, colorIdx: number, alpha = 1, isGhost = false): void {
  const skin: BlockSkinId = myProfile?.equippedSkin ?? 'classic';
  rebuildCellSprites(skin);
  const sprite = isGhost ? ghostSprites[colorIdx] : cellSprites[colorIdx];
  if (!sprite) return;
  if (alpha !== 1) {
    g2.globalAlpha = alpha;
    g2.drawImage(sprite, x - CELL_PAD, y - CELL_PAD);
    g2.globalAlpha = 1;
  } else {
    g2.drawImage(sprite, x - CELL_PAD, y - CELL_PAD);
  }
}

function rowToScreenY(isOpponent: boolean, r: number): number {
  return isOpponent ? ET + (H - 1 - r) * CY : MT + r * CY;
}

function drawNextBox(piece: PieceShape, x: number, y: number, accent: string, alignLeft: boolean): void {
  const boxW = 62;
  const boxH = Math.min(44, Math.max(34, MT - FRONT - 8));
  g2.save();
  traceChamferRect(x, y, boxW, boxH, 7);
  g2.fillStyle = 'rgba(9, 17, 32, 0.92)';
  g2.fill();
  g2.strokeStyle = accent;
  g2.lineWidth = 1.6;
  g2.stroke();

  // Декоративная подпись NEXT и техно-линия рядом с левым боксом
  if (alignLeft) {
    g2.fillStyle = '#94a3b8';
    g2.font = 'bold 9.5px system-ui';
    g2.textAlign = 'left';
    g2.fillText('NEXT', x + boxW + 7, y + 11);
    g2.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    g2.lineWidth = 1;
    g2.beginPath();
    g2.moveTo(x + boxW + 38, y + 8);
    g2.lineTo(BX + BW - boxW - 8, y + 8);
    g2.stroke();
    g2.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    g2.beginPath();
    g2.moveTo(x + boxW + 6, y + boxH - 8);
    g2.lineTo(BX + BW - boxW - 8, y + boxH - 8);
    g2.stroke();
  }

  const m = piece.m;
  const s = 11;
  const col = COL[piece.c] || '#fff';
  m.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v) {
        const px = x + boxW / 2 - (m[0].length * s) / 2 + j * s;
        const py = y + boxH / 2 - (m.length * s) / 2 + i * s;
        g2.fillStyle = col;
        g2.fillRect(px, py, s - 1.2, s - 1.2);
        g2.fillStyle = 'rgba(255,255,255,0.45)';
        g2.fillRect(px, py, s - 1.2, 2);
        g2.fillRect(px, py, 2, s - 1.2);
      }
    })
  );
  g2.restore();
}

function drawPlayerBoard(playerIndex: 0 | 1, isOpponent: boolean, barColor: string): void {
  if (!latestSnapshot) return;
  const oy = isOpponent ? ET : MT;
  const board = latestSnapshot.boards[playerIndex];
  const hp = latestSnapshot.hp[playerIndex];
  const playerMaxHp = latestSnapshot.maxHp?.[playerIndex] ?? config.maxHp;
  const combo = latestSnapshot.combo[playerIndex];
  const freeze = latestSnapshot.freeze[playerIndex];
  const nextPiece = latestSnapshot.next[playerIndex];
  const curPiece =
    !isOpponent && predictedCur ? predictedCur : latestSnapshot.cur[playerIndex];
  const isRage = hp < config.rageHpThreshold;
  const accentCol = isRage ? '#ef4444' : isOpponent ? '#f43f5e' : '#38bdf8';

  // Глубокий киберпанк-фон поля (без дорогого clip() для 60 FPS на Android WebView)
  traceChamferRect(BX - 2, oy - 2, BW + 4, BH + 4, 8);
  g2.fillStyle = flashTimer[playerIndex] > 0 ? '#38101a' : '#081222';
  g2.fill();

  // Тонкая неоновая сетка — 1 единственный beginPath/stroke на всё поле!
  g2.strokeStyle = isOpponent ? 'rgba(244, 63, 94, 0.08)' : 'rgba(56, 189, 248, 0.09)';
  g2.lineWidth = 1;
  g2.beginPath();
  for (let i = 1; i < W; i++) {
    const gx = BX + i * CX;
    g2.moveTo(gx, oy);
    g2.lineTo(gx, oy + BH);
  }
  for (let r = 1; r < H; r++) {
    const gyLine = oy + r * CY;
    g2.moveTo(BX, gyLine);
    g2.lineTo(BX + BW, gyLine);
  }
  g2.stroke();

  // Зафиксированные клетки
  board.forEach((row, r) =>
    row.forEach((val, c) => {
      if (val) {
        drawCell(BX + c * CX, rowToScreenY(isOpponent, r), val);
      }
    })
  );

  // Активная фигура и её неоновый призрак (для джокера — сквозной луч)
  if (curPiece) {
    const { m, c, x, y } = curPiece;
    const gy = !isOpponent ? getGhostY(board, curPiece, W, H) : y;

    if (!isOpponent && c === 5 && gy > y) {
      g2.fillStyle = 'rgba(248, 250, 252, 0.16)';
      g2.fillRect(BX + x * CX + CX * 0.25, rowToScreenY(false, y), CX * 0.5, (gy - y + 1) * CY);
    }

    m.forEach((row, ry) =>
      row.forEach((val, rx) => {
        if (val) {
          if (!isOpponent) {
            drawCell(
              BX + (x + rx) * CX,
              rowToScreenY(false, gy + ry),
              c,
              c === 5 ? 1 : 0.85,
              true
            );
          }
          if (y + ry >= 0 && y + ry < H) {
            drawCell(BX + (x + rx) * CX, rowToScreenY(isOpponent, y + ry), c);
          }
        }
      })
    );
  }

  // Подсветка разрушенных волной строк
  for (const f of rowFlashes[playerIndex]) {
    g2.fillStyle = '#ffffff';
    g2.globalAlpha = Math.max(0, f.t / 0.6);
    g2.fillRect(BX, rowToScreenY(isOpponent, f.r), BW, CY);
    g2.globalAlpha = 1;
  }

  // Вспышки метеоритов
  for (const f of meteorFlashes[playerIndex]) {
    g2.fillStyle = '#fb923c';
    g2.globalAlpha = Math.max(0, f.t / 0.8);
    g2.fillRect(BX + f.x * CX, rowToScreenY(isOpponent, f.r), CX, CY);
    g2.globalAlpha = 1;
  }

  // Оверлей заморозки
  if (freeze > 0) {
    g2.fillStyle = 'rgba(56, 189, 248, 0.22)';
    g2.fillRect(BX, oy, BW, BH);
    g2.fillStyle = '#e0f2fe';
    g2.font = 'bold 16px system-ui';
    g2.textAlign = 'center';
    g2.fillText(`${S.frozenPrefix}${freeze.toFixed(1)}`, BX + BW / 2, oy + BH / 2);
  }

  // Скошенная sci-fi рамка доски + светящиеся боковые энерго-полосы (как на референсе!)
  g2.save();
  traceChamferRect(BX - 2, oy - 2, BW + 4, BH + 4, 8);
  g2.lineWidth = 2;
  g2.strokeStyle = isRage ? '#ef4444' : '#334e6f';
  g2.stroke();

  // Боковые неоновые энерго-полосы слева и справа (быстрое свечение без shadowBlur)
  const glowH = BH * 0.42;
  const glowY = oy + (BH - glowH) / 2;
  g2.fillStyle = accentCol;
  g2.globalAlpha = 0.28;
  g2.fillRect(BX - 6, glowY - 4, 6, glowH + 8);
  g2.fillRect(BX + BW, glowY - 4, 6, glowH + 8);
  g2.globalAlpha = 1;
  g2.fillRect(BX - 4, glowY, 2.5, glowH);
  g2.fillRect(BX + BW + 1.5, glowY, 2.5, glowH);

  // Угловые техно-скобки
  g2.strokeStyle = accentCol;
  g2.lineWidth = 2;
  const brk = 12;
  // Верх-лево
  g2.beginPath();
  g2.moveTo(BX - 2, oy + brk);
  g2.lineTo(BX - 2, oy + 6);
  g2.lineTo(BX + 6, oy - 2);
  g2.lineTo(BX + brk + 4, oy - 2);
  g2.stroke();
  // Верх-право
  g2.beginPath();
  g2.moveTo(BX + BW - brk - 4, oy - 2);
  g2.lineTo(BX + BW - 6, oy - 2);
  g2.lineTo(BX + BW + 2, oy + 6);
  g2.lineTo(BX + BW + 2, oy + brk);
  g2.stroke();
  // Низ-лево
  g2.beginPath();
  g2.moveTo(BX - 2, oy + BH - brk);
  g2.lineTo(BX - 2, oy + BH - 6);
  g2.lineTo(BX + 6, oy + BH + 2);
  g2.lineTo(BX + brk + 4, oy + BH + 2);
  g2.stroke();
  // Низ-право
  g2.beginPath();
  g2.moveTo(BX + BW - brk - 4, oy + BH + 2);
  g2.lineTo(BX + BW - 6, oy + BH + 2);
  g2.lineTo(BX + BW + 2, oy + BH - 6);
  g2.lineTo(BX + BW + 2, oy + BH - brk);
  g2.stroke();
  g2.restore();

  // Sci-Fi полоса HP и подпись игрока
  const by = isOpponent ? ET - 18 : MT + BH + 5;
  const ly = isOpponent ? ET - 23 : MT + BH + 29;
  const title = getPlayerLabel(playerIndex).toUpperCase();

  g2.save();
  g2.textAlign = 'left';
  g2.fillStyle = '#f1f5f9';
  g2.font = '900 12px system-ui';
  const labelText =
    title +
    (isRage ? `  ${S.rage}` : '') +
    (combo > 1 ? `   ${S.comboPrefix}${combo}` : '');
  g2.fillText(labelText, BX, ly);

  // Декоративные техно-насечки //// рядом с именем
  const tw = g2.measureText(labelText).width;
  g2.fillStyle = accentCol;
  g2.globalAlpha = 0.65;
  for (let k = 0; k < 4; k++) {
    g2.beginPath();
    g2.moveTo(BX + tw + 8 + k * 6, ly);
    g2.lineTo(BX + tw + 11 + k * 6, ly - 8);
    g2.lineTo(BX + tw + 14 + k * 6, ly - 8);
    g2.lineTo(BX + tw + 11 + k * 6, ly);
    g2.closePath();
    g2.fill();
  }
  g2.globalAlpha = 1;

  // Мини-индикаторы энергии соперника справа над его полосой HP (с иконками!)
  const energy = latestSnapshot.energy?.[playerIndex] ?? { green: 0, blue: 0, red: 0, yellow: 0 };
  if (isOpponent) {
    const eVals = [energy.green, energy.blue, energy.red, energy.yellow];
    const eIcons = ['✚', '❄', '☄', '★'];
    const pillW = 38;
    const gap = 4;
    const startX = BX + BW - (pillW * 4 + gap * 3);
    for (let i = 0; i < 4; i++) {
      const px = startX + i * (pillW + gap);
      const py = ET - 34;
      traceChamferRect(px, py, pillW, 13, 3);
      g2.fillStyle = 'rgba(11, 20, 36, 0.92)';
      g2.fill();
      g2.strokeStyle = COL[i + 1];
      g2.globalAlpha = 0.7;
      g2.lineWidth = 1;
      g2.stroke();
      g2.globalAlpha = 1;
      g2.fillStyle = COL[i + 1];
      g2.font = 'bold 9.5px system-ui';
      g2.textAlign = 'center';
      g2.fillText(`${eIcons[i]} ${eVals[i]}`, px + pillW / 2, py + 9.5);
    }
    g2.textAlign = 'left';
  }

  // Глянцевая светящаяся шкала HP
  const hpH = 13;
  const hpRatio = Math.max(0, Math.min(1, hp / Math.max(1, playerMaxHp)));
  traceChamferRect(BX, by, BW, hpH, 4);
  g2.fillStyle = '#0c1627';
  g2.fill();
  g2.strokeStyle = isRage ? '#ef4444' : isOpponent ? 'rgba(244,63,94,0.6)' : 'rgba(34,197,94,0.6)';
  g2.lineWidth = 1.2;
  g2.stroke();

  if (hpRatio > 0) {
    g2.save();
    traceChamferRect(BX + 1, by + 1, Math.max(4, (BW - 2) * hpRatio), hpH - 2, 3);
    const hpGrad = g2.createLinearGradient(BX, by, BX + BW, by);
    if (isRage || isOpponent) {
      hpGrad.addColorStop(0, '#e11d48');
      hpGrad.addColorStop(0.5, '#fb7185');
      hpGrad.addColorStop(1, '#f43f5e');
    } else {
      hpGrad.addColorStop(0, '#16a34a');
      hpGrad.addColorStop(0.5, '#4ade80');
      hpGrad.addColorStop(1, '#22c55e');
    }
    g2.fillStyle = hpGrad;
    g2.fill();
    // Глянцевый верхний блик
    g2.fillStyle = 'rgba(255,255,255,0.28)';
    g2.fillRect(BX + 2, by + 1.5, Math.max(0, (BW - 4) * hpRatio), 3.5);
    g2.restore();
  }

  // Текст HP строго по центру шкалы (без shadowBlur)
  g2.fillStyle = '#ffffff';
  g2.font = 'bold 10.5px system-ui';
  g2.textAlign = 'center';
  g2.fillText(`${Math.max(0, Math.round(hp))} / ${playerMaxHp}`, BX + BW / 2, by + 10);
  g2.restore();

  // Панель из 4 киберпанк-карточек способностей внизу экрана
  if (!isOpponent) {
    const eByColor: Record<1 | 2 | 3 | 4, number> = {
      1: energy.green,
      2: energy.blue,
      3: energy.red,
      4: energy.yellow,
    };
    const slots = latestSnapshot.abilities?.[playerIndex] ?? [
      { abilityId: config.defaultLoadout[0] },
      { abilityId: config.defaultLoadout[1] },
      { abilityId: config.defaultLoadout[2] },
      { abilityId: config.defaultLoadout[3] },
    ];
    const gap = 6;
    const slotW = (BW - gap * 3) / 4;
    const slotY = MT + BH + 33;
    const slotH = 40;

    for (let i = 0; i < 4; i++) {
      const sx = BX + i * (slotW + gap);
      const pulse = energyPulse[i] > 0;
      const slot = slots[i];
      const def = slot?.abilityId ? config.abilities[slot.abilityId] : undefined;

      g2.save();
      traceChamferRect(sx, slotY, slotW, slotH, 6);

      if (!def) {
        g2.fillStyle = '#0a1220';
        g2.fill();
        g2.lineWidth = 1;
        g2.strokeStyle = '#1e293b';
        g2.stroke();
        g2.fillStyle = '#64748b';
        g2.font = '10px system-ui';
        g2.textAlign = 'center';
        g2.fillText(S.emptySlot, sx + slotW / 2, slotY + 24);
        g2.restore();
        continue;
      }

      const curEnergy = eByColor[def.color] ?? 0;
      const frozenBlocked = freeze > 0 && !def.allowWhenFrozen;
      const isReady = curEnergy >= def.energyCost && !frozenBlocked;
      const colHex = COL[def.color];

      // Стеклянный фон карточки
      const cardGrad = g2.createLinearGradient(sx, slotY, sx, slotY + slotH);
      cardGrad.addColorStop(0, isReady ? '#142844' : '#0b1424');
      cardGrad.addColorStop(1, '#070d18');
      g2.fillStyle = cardGrad;
      g2.fill();

      // Заполнение прогресса внутри карточки (без дорогого clip())
      const fillRatio = Math.min(1, curEnergy / Math.max(1, def.energyCost));
      g2.fillStyle = colHex;
      g2.globalAlpha = isReady ? 0.34 : 0.14;
      g2.fillRect(sx + 2, slotY + 2, Math.max(0, (slotW - 4) * fillRatio), slotH - 4);
      g2.globalAlpha = 1;

      // Неоновая скошенная рамка (быстрое свечение без shadowBlur)
      g2.lineWidth = isReady || pulse ? 2.2 : 1.2;
      g2.strokeStyle = isReady || pulse ? colHex : `${colHex}66`;
      g2.stroke();

      // Крупная иконка способности справа (как на референсе!)
      const icon = getAbilityIcon(def.color, def.effectType);
      g2.fillStyle = isReady ? '#ffffff' : colHex;
      g2.globalAlpha = isReady ? 0.95 : 0.72;
      g2.font = 'bold 16px system-ui';
      g2.textAlign = 'right';
      g2.fillText(icon, sx + slotW - 5, slotY + 27);
      g2.globalAlpha = 1;

      // Название способности слева сверху
      const lvl = slot?.level && slot.level > 1 ? `★${slot.level}` : '';
      const dispName = getAbilityDisplayName(def.id, def.name);
      g2.fillStyle = isReady ? '#ffffff' : '#e2e8f0';
      g2.font = 'bold 9.5px system-ui';
      g2.textAlign = 'left';
      g2.fillText(`${i + 1}. ${dispName}${lvl}`, sx + 5, slotY + 14, slotW - 10);

      // Мини-полоска заряда + счётчик энергии слева снизу
      const barW = Math.max(18, slotW - 28);
      g2.fillStyle = 'rgba(255,255,255,0.12)';
      g2.fillRect(sx + 5, slotY + 31, barW, 3);
      g2.fillStyle = colHex;
      g2.fillRect(sx + 5, slotY + 31, barW * fillRatio, 3);

      g2.fillStyle = isReady ? colHex : '#94a3b8';
      g2.font = 'bold 10px system-ui';
      g2.fillText(`${curEnergy}/${def.energyCost}`, sx + 5, slotY + 28);
      g2.restore();
    }
    g2.textAlign = 'left';
  }

  // Окна следующей фигуры в зазоре: слева — NEXT игрока (циан), справа — NEXT соперника (золото)
  const boxH = Math.min(44, Math.max(34, MT - FRONT - 8));
  const boxY = FRONT + (MT - FRONT - boxH) / 2;
  drawNextBox(
    nextPiece,
    isOpponent ? BX + BW - 62 : BX,
    boxY,
    isOpponent ? '#facc15' : '#38bdf8',
    !isOpponent
  );
}

let lastFrameTime = performance.now();

function renderLoop(now: number): void {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  fx.update(dt);

  if (latestSnapshot && !paused && roomState === 'playing') {
    for (const idx of [0, 1] as const) {
      flashTimer[idx] = Math.max(0, flashTimer[idx] - dt);
      rowFlashes[idx].forEach((f) => (f.t -= dt));
      rowFlashes[idx] = rowFlashes[idx].filter((f) => f.t > 0);
      meteorFlashes[idx].forEach((f) => (f.t -= dt));
      meteorFlashes[idx] = meteorFlashes[idx].filter((f) => f.t > 0);
      latestSnapshot.freeze[idx] = Math.max(0, latestSnapshot.freeze[idx] - dt);
    }
    for (let i = 0; i < 4; i++) {
      energyPulse[i] = Math.max(0, energyPulse[i] - dt);
    }

    const waveStep = config.waveSpeedCellsPerSec * dt;
    for (const w of renderedWaves) {
      w.u += w.owner === 0 ? waveStep : -waveStep;
    }

    sparks.forEach((s) => (s.t -= dt));
    sparks = sparks.filter((s) => s.t > 0);
    msgs.forEach((m) => (m.l -= dt));
    msgs = msgs.filter((m) => m.l > 0);
  }

  const bgCanvasGrad = g2.createLinearGradient(0, 0, 0, CH);
  bgCanvasGrad.addColorStop(0, '#090e1c');
  bgCanvasGrad.addColorStop(0.5, '#060a14');
  bgCanvasGrad.addColorStop(1, '#08101e');
  g2.fillStyle = bgCanvasGrad;
  g2.fillRect(0, 0, CW, CH);
  g2.save();
  const shakeOff = fx.offset();
  g2.translate(shakeOff.x, shakeOff.y);

  if (latestSnapshot) {
    sfx.setRage(
      latestSnapshot.hp[0] < config.rageHpThreshold ||
        latestSnapshot.hp[1] < config.rageHpThreshold
    );
    const oppIndex: 0 | 1 = youIndex === 0 ? 1 : 0;
    drawPlayerBoard(oppIndex, true, '#f43f5e');
    drawPlayerBoard(youIndex, false, '#22c55e');

    for (const w of renderedWaves) {
      const up = w.owner === youIndex;
      const wy = waveUToScreenY(w.u);
      const col = WC[w.col] || (up ? '34,211,238' : '244,63,94');
      const h = 4 + w.pow * 2.4;
      const gr = g2.createLinearGradient(0, wy, 0, wy + (up ? 72 : -72));
      gr.addColorStop(0, `rgba(${col},.85)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g2.fillStyle = gr;
      g2.fillRect(BX - 8, up ? wy : wy - 72, BW + 16, 72);
      g2.fillStyle = `rgba(${col}, 0.32)`;
      g2.fillRect(BX - 8, wy - h, BW + 16, h * 2);
      g2.fillStyle = `rgb(${col})`;
      g2.fillRect(BX - 8, wy - h / 2, BW + 16, h);
      g2.fillStyle = '#ffffff';
      g2.fillRect(BX - 8, wy - 1.2, BW + 16, 2.4);
    }

    for (const s of sparks) {
      g2.globalAlpha = Math.min(1, s.t * 2);
      g2.fillStyle = '#fde68a';
      g2.beginPath();
      g2.arc(CW / 2, s.y, 40 * (1 - s.t), 0, 7);
      g2.fill();
      g2.globalAlpha = 1;
    }

    g2.textAlign = 'center';
    g2.font = '11px system-ui';
    const gapCenterY = FRONT + (MT - FRONT) / 2 - 10;
    msgs.forEach((m, i) => {
      g2.globalAlpha = Math.min(1, m.l);
      g2.fillStyle = '#fde68a';
      g2.fillText(m.t, CW / 2, gapCenterY + i * 13, BW - 130);
      g2.globalAlpha = 1;
    });

    if (paused && roomState === 'playing') {
      g2.fillStyle = 'rgba(5, 8, 15, 0.78)';
      g2.fillRect(0, 0, CW, CH);
      g2.fillStyle = '#facc15';
      g2.font = 'bold 16px system-ui';
      g2.textAlign = 'center';
      g2.fillText(S.pausedBanner, CW / 2, CH / 2 - 10);
      g2.fillStyle = '#cbd5e1';
      g2.font = '14px system-ui';
      g2.fillText(S.pauseLeft(pauseRemainingSec), CW / 2, CH / 2 + 16);
    }
  }

  fx.draw(g2);
  g2.restore();

  requestAnimationFrame(renderLoop);
}

// Мгновенное переподключение при возврате в браузер из мессенджера на телефоне
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
      connectWebSocket();
    } else if (ws.readyState === WebSocket.OPEN) {
      sendMsg({ type: 'ping', t: performance.now() });
    }
  }
});

updateScreens();
applyTranslations();
if (!localStorage.getItem('nwd_tutorial_seen')) {
  screenTutorial.classList.remove('hidden');
}
platform.init().then(() => {
  applyTranslations();
  // CrazyGames Invite Link / Instant Multiplayer авто-вход
  const cgInviteCode = platform.getInviteRoomCode();
  if (cgInviteCode) {
    const name = savePlayerName();
    connectWebSocket(() => {
      sendMsg({
        type: 'join_room',
        code: cgInviteCode,
        name,
        sessionToken: getSessionToken(cgInviteCode),
        playerId: myPlayerId,
      });
    });
  } else if (platform.isInstantMultiplayer()) {
    const name = savePlayerName();
    connectWebSocket(() => {
      sendMsg({ type: 'create_room', name, playerId: myPlayerId });
    });
  }
});
connectWebSocket();
requestAnimationFrame(renderLoop);
