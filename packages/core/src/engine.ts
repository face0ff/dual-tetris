import { DEFAULT_CONFIG, type AbilityDefinition, type GameConfig } from './config.js';
import type { BossModifierId, RelicId } from './roguelike.js';
import type {
  AbilityErrorCode,
  AbilitySlots,
  ActivePiece,
  EnergyState,
  GameEvent,
  InputAction,
  PieceShape,
  SnapshotMessage,
  WaveState,
} from './protocol.js';
import { SeededRng } from './rng.js';

/** 7 канонических тетромино из прототипа */
export const TETROMINO_SHAPES: readonly number[][][] = [
  [[1, 1, 1, 1]],
  [
    [1, 1],
    [1, 1],
  ],
  [
    [0, 1, 0],
    [1, 1, 1],
  ],
  [
    [0, 1, 1],
    [1, 1, 0],
  ],
  [
    [1, 1, 0],
    [0, 1, 1],
  ],
  [
    [1, 0, 0],
    [1, 1, 1],
  ],
  [
    [0, 0, 1],
    [1, 1, 1],
  ],
];

/** Поворот матрицы по часовой стрелке на 90 градусов */
export function rotateMatrixCW(m: number[][]): number[][] {
  return m[0].map((_, i) => m.map((r) => r[i]).reverse());
}

/** Возвращает индекс самой нижней пустой клетки в столбце x, либо -1 если столбец полон */
export function getLowestEmptyRow(board: number[][], x: number, height = board.length): number {
  if (x < 0 || x >= (board[0]?.length ?? 0)) return -1;
  for (let r = height - 1; r >= 0; r--) {
    if (board[r][x] === 0) {
      return r;
    }
  }
  return -1;
}

/** Проверка, помещается ли фигура m в координатах (x, y) на доске g (с учётом проникающего джокера c===5) */
export function fits(
  g: number[][],
  m: number[][],
  x: number,
  y: number,
  width = g[0].length,
  height = g.length,
  isJoker = false
): boolean {
  if (isJoker && m.length === 1 && m[0].length === 1) {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const lowestEmpty = getLowestEmptyRow(g, x, height);
    return lowestEmpty !== -1 && y <= lowestEmpty;
  }
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[0].length; c++) {
      if (m[r][c]) {
        const nx = x + c;
        const ny = y + r;
        if (nx < 0 || nx >= width || ny >= height || (ny >= 0 && g[ny][nx] !== 0)) {
          return false;
        }
      }
    }
  }
  return true;
}

export interface PlayerState {
  index: 0 | 1;
  board: number[][];
  hp: number;
  maxHp: number;
  combo: number;
  bag: number[];
  cur: ActivePiece;
  next: PieceShape;
  gravityTimer: number;
  freezeRemaining: number;
  fastGravityRemaining: number;
  jokersRemaining: number;
  energy: EnergyState;
  abilities: AbilitySlots;
  relics: RelicId[];
  phoenixUsed: boolean;
  piecesLocked: number;
  bossModifier?: BossModifierId;
  bossTimer: number;
  processedAbilityRequests: Set<string>;
  rng: SeededRng;
  ackSeq: number;
}

export interface MatchState {
  seed: number;
  config: GameConfig;
  tick: number;
  t: number;
  players: [PlayerState, PlayerState];
  waves: WaveState[];
  nextWaveId: number;
  events: GameEvent[];
  finished: boolean;
  winner: 0 | 1 | null;
  endReason: 'ko' | 'draw' | 'forfeit' | null;
}

export function createEmptyBoard(width: number, height: number): number[][] {
  return Array.from({ length: height }, () => Array<number>(width).fill(0));
}

export function drawNextPiece(player: Pick<PlayerState, 'bag' | 'jokersRemaining' | 'rng'>): PieceShape {
  if (player.jokersRemaining > 0) {
    player.jokersRemaining--;
    return { m: [[1]], c: 5 };
  }
  if (player.bag.length === 0) {
    player.bag = player.rng.shuffle([0, 1, 2, 3, 4, 5, 6]);
  }
  const shapeIdx = player.bag.pop()!;
  const shape = TETROMINO_SHAPES[shapeIdx].map((row) => row.slice());
  const color = player.rng.nextInt(1, 4);
  return { m: shape, c: color };
}

export function spawnPiece(state: MatchState, playerIndex: 0 | 1): void {
  const p = state.players[playerIndex];
  const { boardWidth, overflowDamage, overflowClearRows } = state.config;
  const nextShape = p.next;
  p.next = drawNextPiece(p);
  const spawnX = Math.floor((boardWidth - nextShape.m[0].length) / 2);
  p.cur = {
    m: nextShape.m.map((r) => r.slice()),
    c: nextShape.c,
    x: spawnX,
    y: 0,
  };

  const isJoker = p.cur.c === 5;
  if (!fits(p.board, p.cur.m, p.cur.x, p.cur.y, state.config.boardWidth, state.config.boardHeight, isJoker)) {
    const actualOverflowDmg = p.relics.includes('iron_wall')
      ? Math.round(overflowDamage * 0.5)
      : overflowDamage;
    p.hp -= actualOverflowDmg;
    const clearLimit = Math.min(overflowClearRows, state.config.boardHeight);
    for (let y = 0; y < clearLimit; y++) {
      p.board[y].fill(0);
    }
    state.events.push({
      type: 'overflow',
      player: playerIndex,
      damage: actualOverflowDmg,
    });
  }
}

export interface CreateMatchOptions {
  startHps?: [number?, number?];
  relics?: [RelicId[]?, RelicId[]?];
  bossModifier?: BossModifierId;
}

export function createMatch(
  seed: number,
  config: GameConfig = DEFAULT_CONFIG,
  playerLoadouts?: [AbilitySlots?, AbilitySlots?],
  playerMaxHps?: [number?, number?],
  options?: CreateMatchOptions
): MatchState {
  const createPlayer = (index: 0 | 1): PlayerState => {
    const rng = new SeededRng(seed + index * 100003);
    const bag: number[] = [];
    const temp = { bag, jokersRemaining: 0, rng };
    const first = drawNextPiece(temp);
    const second = drawNextPiece(temp);
    const spawnX = Math.floor((config.boardWidth - first.m[0].length) / 2);
    const customSlots = playerLoadouts?.[index];
    const pMaxHp = playerMaxHps?.[index] ?? config.maxHp;
    const pStartHp = Math.min(pMaxHp, Math.max(1, options?.startHps?.[index] ?? pMaxHp));
    const pRelics: RelicId[] = options?.relics?.[index] ? [...options.relics[index]!] : [];
    const startEnergy = pRelics.includes('super_capacitor') ? Math.min(config.energyMax, 15) : 0;
    const abilities: AbilitySlots = customSlots
      ? (customSlots.map((s) => ({
          abilityId: s.abilityId ?? null,
          level: s.level ?? 1,
        })) as AbilitySlots)
      : [
          { abilityId: config.defaultLoadout[0] ?? null, level: 1 },
          { abilityId: config.defaultLoadout[1] ?? null, level: 1 },
          { abilityId: config.defaultLoadout[2] ?? null, level: 1 },
          { abilityId: config.defaultLoadout[3] ?? null, level: 1 },
        ];
    return {
      index,
      board: createEmptyBoard(config.boardWidth, config.boardHeight),
      hp: pStartHp,
      maxHp: pMaxHp,
      combo: 0,
      bag: temp.bag,
      cur: {
        m: first.m,
        c: first.c,
        x: spawnX,
        y: 0,
      },
      next: second,
      gravityTimer: 0,
      freezeRemaining: 0,
      fastGravityRemaining: 0,
      jokersRemaining: 0,
      energy: {
        green: startEnergy,
        blue: startEnergy,
        red: startEnergy,
        yellow: startEnergy,
      },
      abilities,
      relics: pRelics,
      phoenixUsed: false,
      piecesLocked: 0,
      bossModifier: index === 1 ? options?.bossModifier : undefined,
      bossTimer: 0,
      processedAbilityRequests: new Set<string>(),
      rng,
      ackSeq: 0,
    };
  };

  return {
    seed,
    config,
    tick: 0,
    t: 0,
    players: [createPlayer(0), createPlayer(1)],
    waves: [],
    nextWaveId: 1,
    events: [],
    finished: false,
    winner: null,
    endReason: null,
  };
}

export function isPlayerInRage(p: PlayerState, config: GameConfig): boolean {
  const threshold = p.relics.includes('rage_heart')
    ? p.maxHp * 0.5
    : config.rageHpThreshold;
  return p.hp < threshold;
}

/** Интервал падения на одну клетку по формуле 3.1 */
export function getGravityIntervalSec(state: MatchState, playerIndex: 0 | 1): number {
  const { config, t } = state;
  const p = state.players[playerIndex];
  const base = Math.max(config.gravityMinBaseSec, config.gravityBaseSec - config.gravityDecayPerSec * t);
  const rageMult = isPlayerInRage(p, config) ? config.rageGravityMultiplier : 1;
  const surgeMult = p.fastGravityRemaining > 0 ? 0.4 : 1;
  return base * config.gravityFactor * rageMult * surgeMult;
}

/** Начисление энергии за все цветные кубики (1..4) в уничтоженных линиях (Фаза 1А) */
export function addEnergy(
  player: PlayerState,
  colorCounts: number[],
  energyMax: number
): EnergyState {
  const gained: EnergyState = {
    green: colorCounts[1] ?? 0,
    blue: colorCounts[2] ?? 0,
    red: colorCounts[3] ?? 0,
    yellow: colorCounts[4] ?? 0,
  };
  player.energy.green = Math.min(energyMax, player.energy.green + gained.green);
  player.energy.blue = Math.min(energyMax, player.energy.blue + gained.blue);
  player.energy.red = Math.min(energyMax, player.energy.red + gained.red);
  player.energy.yellow = Math.min(energyMax, player.energy.yellow + gained.yellow);
  return gained;
}

/** Определяет доминирующий цвет в сгоревших линиях по правилу 3.3 */
export function pickDominantColor(colorCounts: number[], rng: SeededRng): number {
  let maxCount = 0;
  for (let c = 1; c <= 4; c++) {
    if (colorCounts[c] > maxCount) {
      maxCount = colorCounts[c];
    }
  }
  if (maxCount === 0) {
    return 0;
  }
  const candidates: number[] = [];
  for (let c = 1; c <= 4; c++) {
    if (colorCounts[c] === maxCount) {
      candidates.push(c);
    }
  }
  if (candidates.length === 1) {
    return candidates[0];
  }
  const idx = rng.nextInt(0, candidates.length - 1);
  return candidates[idx];
}

/** Фиксация активной фигуры, сжигание линий, эффекты зелёного/жёлтого и выпуск волны */
export function lockPiece(state: MatchState, playerIndex: 0 | 1): void {
  const p = state.players[playerIndex];
  const { config } = state;
  const { m, c, x, y } = p.cur;

  for (let r = 0; r < m.length; r++) {
    for (let q = 0; q < m[0].length; q++) {
      if (m[r][q] && y + r >= 0 && y + r < config.boardHeight && x + q >= 0 && x + q < config.boardWidth) {
        p.board[y + r][x + q] = c;
      }
    }
  }

  let burnedCount = 0;
  let lowestBurnedRow = 0;
  const colorCounts = [0, 0, 0, 0, 0, 0];

  for (let row = config.boardHeight - 1; row >= 0; row--) {
    if (p.board[row].every((v) => v !== 0)) {
      if (burnedCount === 0) {
        lowestBurnedRow = row;
      }
      for (const cellColor of p.board[row]) {
        if (cellColor >= 1 && cellColor <= 5) {
          colorCounts[cellColor]++;
        }
      }
      p.board.splice(row, 1);
      p.board.unshift(Array<number>(config.boardWidth).fill(0));
      burnedCount++;
      row++;
    }
  }

  p.piecesLocked += 1;
  if (p.relics.includes('joker_printer') && p.piecesLocked % 8 === 0) {
    applyJokerAbility(state, playerIndex, { count: 1 });
  }
  if (p.relics.includes('golden_magnet') && p.piecesLocked % 10 === 0) {
    const col = p.rng.nextInt(1, 4);
    const bonus = [0, 0, 0, 0, 0, 0];
    bonus[col] = 4;
    addEnergy(p, bonus, config.energyMax);
  }

  if (burnedCount > 0) {
    p.combo++;
    let energyMult = p.relics.includes('resonance') && burnedCount >= 2 ? 2 : 1;
    if (p.relics.includes('overcharge_tank')) {
      energyMult *= 1.3;
    }
    const scaledCounts =
      energyMult > 1 ? colorCounts.map((v) => Math.ceil(v * energyMult)) : colorCounts;
    const gained = addEnergy(p, scaledCounts, config.energyMax);
    if (p.relics.includes('frost_touch') && burnedCount >= 3) {
      applyFreezeAbility(state, playerIndex, { duration: 1.5 });
    }
    state.events.push({
      type: 'energy_gain',
      player: playerIndex,
      gained,
      total: { ...p.energy },
    });

    const domColor = pickDominantColor(colorCounts, p.rng);

    state.events.push({
      type: 'line_clear',
      player: playerIndex,
      count: burnedCount,
      color: domColor,
      row: lowestBurnedRow,
    });

    if (config.autoColorEffects) {
      if (domColor === 1) {
        const healAmount = config.greenHealPerLine * burnedCount;
        p.hp = Math.min(p.maxHp, p.hp + healAmount);
        state.events.push({
          type: 'heal',
          player: playerIndex,
          amount: healAmount,
          hp: p.hp,
        });
      } else if (domColor === 4) {
        p.next = { m: [[1]], c: 5 };
        p.jokersRemaining = config.yellowExtraJokers;
        state.events.push({
          type: 'jokers',
          player: playerIndex,
          count: 1 + config.yellowExtraJokers,
        });
      }
    }

    const rage = isPlayerInRage(p, config) ? config.rageDamageMultiplier : 1;
    const comboMult = p.relics.includes('combo_master')
      ? config.comboBonusFactor * 2
      : config.comboBonusFactor;
    const dpp =
      config.baseDamagePerPower *
      (1 + (Math.max(0, p.combo - 1) * comboMult) / burnedCount) *
      rage;

    // Координата старта волны на оси u:
    // Для игрока 0 его край у зазора u = 0, строка cy находится на u = -(cy + 0.5), летит к u = gapCells (+).
    // Для игрока 1 его край у зазора u = gapCells, строка cy находится на u = gapCells + (cy + 0.5), летит к u = 0 (-).
    const startU =
      playerIndex === 0 ? -(lowestBurnedRow + 0.5) : config.gapCells + (lowestBurnedRow + 0.5);

    const waveId = state.nextWaveId++;
    state.waves.push({
      id: waveId,
      owner: playerIndex,
      u: startU,
      pow: burnedCount,
      dpp,
      col: domColor,
    });

    state.events.push({
      type: 'wave_spawn',
      player: playerIndex,
      waveId,
      pow: burnedCount,
      color: domColor,
      row: lowestBurnedRow,
    });
  } else {
    p.combo = 0;
  }

  p.gravityTimer = 0;
  spawnPiece(state, playerIndex);
}

/** Применение попадания волны по сопернику (3.2, 3.3) */
export function applyWaveImpact(state: MatchState, wave: WaveState): void {
  const targetIndex: 0 | 1 = wave.owner === 0 ? 1 : 0;
  const target = state.players[targetIndex];
  const attacker = state.players[wave.owner];
  const { config } = state;

  // 1. Наносит урон round(dpp * pow) с учётом артефактов (wave_amp, cryo_shield)
  let rawDamage = Math.round(wave.dpp * wave.pow);
  if (attacker.relics.includes('wave_amp')) {
    rawDamage += 4;
  }
  if (target.relics.includes('cryo_shield')) {
    rawDamage = Math.max(1, Math.round(rawDamage * 0.7));
  }
  const damage = rawDamage;
  target.hp -= damage;

  if (attacker.relics.includes('energy_vampire')) {
    addEnergy(attacker, [0, 3, 3, 3, 3, 0], config.energyMax);
  }
  if (attacker.relics.includes('vampiric_wave')) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + 3);
  }
  if (target.relics.includes('thorns')) {
    attacker.hp -= 4;
  }
  if (attacker.bossModifier === 'siphon') {
    target.energy.green = Math.max(0, target.energy.green - 8);
    target.energy.blue = Math.max(0, target.energy.blue - 8);
    target.energy.red = Math.max(0, target.energy.red - 8);
    target.energy.yellow = Math.max(0, target.energy.yellow - 8);
  }
  if (attacker.bossModifier === 'pyromancer') {
    applyDestroyCellAbility(state, wave.owner, { count: 3 });
  }

  // 2. Очищает pow непустых неполных строк с наибольшим числом занятых клеток.
  // При равенстве выбирается строка с меньшим индексом. Строки выше не сдвигаются.
  const candidateRows = target.board
    .map((row, idx) => ({
      idx,
      occupied: row.reduce((sum, v) => sum + (v !== 0 ? 1 : 0), 0),
    }))
    .filter((r) => r.occupied > 0 && r.occupied < config.boardWidth)
    .sort((a, b) => b.occupied - a.occupied || a.idx - b.idx)
    .slice(0, wave.pow);

  const rowsCleared: number[] = [];
  for (const r of candidateRows) {
    target.board[r.idx].fill(0);
    rowsCleared.push(r.idx);
  }

  state.events.push({
    type: 'impact',
    target: targetIndex,
    attacker: wave.owner,
    damage,
    rowsCleared,
    color: wave.col,
  });

  // 3. Применяет эффект цвета (3.3), если включены автоматические эффекты
  if (config.autoColorEffects) {
    if (wave.col === 2) {
      const duration = config.blueFreezeBaseSec + config.blueFreezePerPowerSec * wave.pow;
      target.freezeRemaining = duration;
      state.events.push({
        type: 'freeze',
        target: targetIndex,
        duration,
      });
    } else if (wave.col === 3) {
      const occupiedCells: Array<[number, number]> = [];
      for (let r = 0; r < config.boardHeight; r++) {
        for (let c = 0; c < config.boardWidth; c++) {
          if (target.board[r][c] !== 0) {
            occupiedCells.push([r, c]);
          }
        }
      }
      const meteorCount = Math.min(
        occupiedCells.length,
        config.redMeteorsBase + config.redMeteorsPerPower * wave.pow
      );
      const destroyed: Array<[number, number]> = [];
      for (let k = 0; k < meteorCount; k++) {
        const pickIdx = attacker.rng.nextInt(0, occupiedCells.length - 1);
        const [ry, rx] = occupiedCells.splice(pickIdx, 1)[0];
        target.board[ry][rx] = 0;
        destroyed.push([ry, rx]);
      }
      state.events.push({
        type: 'meteor',
        target: targetIndex,
        cells: destroyed,
      });
    }
  }
}

export type AbilityActivationResult =
  | { ok: true; ability: AbilityDefinition }
  | { ok: false; errorCode: AbilityErrorCode };

function getEnergyKeyByColor(color: 1 | 2 | 3 | 4): keyof EnergyState {
  switch (color) {
    case 1:
      return 'green';
    case 2:
      return 'blue';
    case 3:
      return 'red';
    case 4:
      return 'yellow';
  }
}

export function applyHealAbility(
  state: MatchState,
  playerIndex: 0 | 1,
  params: Record<string, number>
): void {
  const p = state.players[playerIndex];
  const amount = Math.max(1, params.amount ?? 15);
  p.hp = Math.min(p.maxHp, p.hp + amount);
  state.events.push({
    type: 'heal',
    player: playerIndex,
    amount,
    hp: p.hp,
  });
}

export function applyFreezeAbility(
  state: MatchState,
  playerIndex: 0 | 1,
  params: Record<string, number>
): void {
  const targetIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const target = state.players[targetIndex];
  const duration = Math.max(0.5, params.duration ?? 2.5);
  target.freezeRemaining = Math.max(target.freezeRemaining, duration);
  state.events.push({
    type: 'freeze',
    target: targetIndex,
    duration,
  });
}

export function applyDestroyCellAbility(
  state: MatchState,
  playerIndex: 0 | 1,
  params: Record<string, number>
): void {
  const targetIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const target = state.players[targetIndex];
  const attacker = state.players[playerIndex];
  const { config } = state;

  const occupiedCells: Array<[number, number]> = [];
  for (let r = 0; r < config.boardHeight; r++) {
    for (let c = 0; c < config.boardWidth; c++) {
      if (target.board[r][c] !== 0) {
        occupiedCells.push([r, c]);
      }
    }
  }
  const destroyCount = Math.min(occupiedCells.length, Math.max(1, params.count ?? 5));
  const destroyed: Array<[number, number]> = [];
  for (let k = 0; k < destroyCount; k++) {
    const pickIdx = attacker.rng.nextInt(0, occupiedCells.length - 1);
    const [ry, rx] = occupiedCells.splice(pickIdx, 1)[0];
    target.board[ry][rx] = 0;
    destroyed.push([ry, rx]);
  }
  state.events.push({
    type: 'meteor',
    target: targetIndex,
    cells: destroyed,
  });
}

export function applyJokerAbility(
  state: MatchState,
  playerIndex: 0 | 1,
  params: Record<string, number>
): void {
  const p = state.players[playerIndex];
  const count = Math.max(1, params.count ?? 2);
  if (p.next.c === 5) {
    p.jokersRemaining += count;
  } else {
    p.next = { m: [[1]], c: 5 };
    p.jokersRemaining += count - 1;
  }
  state.events.push({
    type: 'jokers',
    player: playerIndex,
    count,
  });
}

/** Ручная активация способности игроком из слота slotIndex (Фаза 1Б) */
export function activateAbility(
  state: MatchState,
  playerIndex: 0 | 1,
  slotIndex: number,
  requestId?: string
): AbilityActivationResult {
  if (state.finished) {
    return { ok: false, errorCode: 'MATCH_NOT_PLAYING' };
  }
  const p = state.players[playerIndex];

  if (requestId) {
    if (p.processedAbilityRequests.has(requestId)) {
      return { ok: false, errorCode: 'DUPLICATE_REQUEST' };
    }
  }

  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 3) {
    return { ok: false, errorCode: 'ABILITY_NOT_FOUND' };
  }

  const slot = p.abilities[slotIndex];
  if (!slot || !slot.abilityId) {
    return { ok: false, errorCode: 'EMPTY_SLOT' };
  }

  const def = state.config.abilities[slot.abilityId];
  if (!def) {
    return { ok: false, errorCode: 'ABILITY_NOT_FOUND' };
  }

  if (p.freezeRemaining > 0 && !def.allowWhenFrozen) {
    return { ok: false, errorCode: 'ABILITY_NOT_AVAILABLE' };
  }

  const energyKey = getEnergyKeyByColor(def.color);
  const effectiveCost =
    p.relics.includes('berserker_fury') && p.hp < p.maxHp * 0.5
      ? Math.max(1, Math.round(def.energyCost * 0.75))
      : def.energyCost;
  if (p.energy[energyKey] < effectiveCost) {
    return { ok: false, errorCode: 'NOT_ENOUGH_ENERGY' };
  }

  // Списываем энергию (с учётом артефакта Квантовое Эхо — 25% шанс 0 стоимости) и фиксируем requestId
  const freeCast = p.relics.includes('quantum_echo') && p.rng.next() < 0.25;
  const energySpent = freeCast ? 0 : effectiveCost;
  p.energy[energyKey] -= energySpent;
  if (requestId) {
    p.processedAbilityRequests.add(requestId);
  }

  if (p.relics.includes('bio_circuit')) {
    p.hp = Math.min(p.maxHp, p.hp + 4);
  }

  state.events.push({
    type: 'ability_activated',
    player: playerIndex,
    slotIndex,
    abilityId: def.id,
    energyColor: def.color,
    energySpent,
  });

  // Масштабирование параметров по уровню способности (Ур. 1..5 -> +10% за каждый уровень выше 1)
  const level = Math.max(1, Math.min(state.config.economy?.maxAbilityLevel ?? 5, slot.level ?? 1));
  const bonusStep = state.config.economy?.levelBonusPerStep ?? 0.1;
  const mult = 1 + (level - 1) * bonusStep;
  const scaledParams: Record<string, number> = {};
  for (const [k, v] of Object.entries(def.params)) {
    scaledParams[k] = k === 'duration' ? Number((v * mult).toFixed(2)) : Math.round(v * mult);
  }

  const targetIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;
  const target = state.players[targetIndex];

  switch (def.effectType) {
    case 'heal':
    case 'mega_heal':
      applyHealAbility(state, playerIndex, scaledParams);
      break;
    case 'wave_shield': {
      // Гасит все летящие в игрока волны соперника и лечит
      state.waves = state.waves.filter((w) => w.owner === playerIndex);
      applyHealAbility(state, playerIndex, scaledParams);
      break;
    }
    case 'vampire': {
      const dmg = Math.max(1, scaledParams.amount ?? 16);
      target.hp -= dmg;
      state.events.push({
        type: 'impact',
        target: targetIndex,
        attacker: playerIndex,
        damage: dmg,
        rowsCleared: [],
        color: 1,
      });
      applyHealAbility(state, playerIndex, { amount: dmg });
      checkVictory(state);
      break;
    }
    case 'freeze':
    case 'deep_freeze':
      applyFreezeAbility(state, playerIndex, scaledParams);
      break;
    case 'force_drop': {
      // Мгновенно роняет активную фигуру соперника вниз и замораживает
      const isTargetJoker = target.cur.c === 5;
      while (
        fits(
          target.board,
          target.cur.m,
          target.cur.x,
          target.cur.y + 1,
          state.config.boardWidth,
          state.config.boardHeight,
          isTargetJoker
        )
      ) {
        target.cur.y += 1;
      }
      lockPiece(state, targetIndex);
      applyFreezeAbility(state, playerIndex, scaledParams);
      checkVictory(state);
      break;
    }
    case 'cryo_storm': {
      applyFreezeAbility(state, playerIndex, scaledParams);
      const drain = Math.max(1, scaledParams.drain ?? 12);
      target.energy.green = Math.max(0, target.energy.green - drain);
      target.energy.blue = Math.max(0, target.energy.blue - drain);
      target.energy.red = Math.max(0, target.energy.red - drain);
      target.energy.yellow = Math.max(0, target.energy.yellow - drain);
      break;
    }
    case 'destroy_cell':
    case 'carpet_strike':
      applyDestroyCellAbility(state, playerIndex, scaledParams);
      break;
    case 'laser_row': {
      const rowsCount = Math.max(1, scaledParams.rows ?? 2);
      const dmg = Math.max(1, scaledParams.damage ?? 8);
      target.hp -= dmg;
      const candidateRows = target.board
        .map((row, idx) => ({
          idx,
          occupied: row.reduce((sum, v) => sum + (v !== 0 ? 1 : 0), 0),
        }))
        .filter((r) => r.occupied > 0)
        .sort((a, b) => b.occupied - a.occupied || a.idx - b.idx)
        .slice(0, rowsCount);
      const rowsCleared: number[] = [];
      for (const r of candidateRows) {
        target.board[r.idx].fill(0);
        rowsCleared.push(r.idx);
      }
      state.events.push({
        type: 'impact',
        target: targetIndex,
        attacker: playerIndex,
        damage: dmg,
        rowsCleared,
        color: 3,
      });
      checkVictory(state);
      break;
    }
    case 'armageddon': {
      const wavePow = Math.max(1, scaledParams.wavePow ?? 3);
      const startU = playerIndex === 0 ? -0.5 : state.config.gapCells + 0.5;
      const waveId = state.nextWaveId++;
      state.waves.push({
        id: waveId,
        owner: playerIndex,
        u: startU,
        pow: wavePow,
        dpp: state.config.baseDamagePerPower,
        col: 3,
      });
      state.events.push({
        type: 'wave_spawn',
        player: playerIndex,
        waveId,
        pow: wavePow,
        color: 3,
        row: 0,
      });
      applyDestroyCellAbility(state, playerIndex, { count: scaledParams.count ?? 8 });
      break;
    }
    case 'joker':
    case 'joker_rain':
      applyJokerAbility(state, playerIndex, scaledParams);
      break;
    case 'alchemy': {
      // Находит самую нижнюю непустую строку игрока и заполняет её до W-1 клеток
      const W = state.config.boardWidth;
      const H = state.config.boardHeight;
      for (let r = H - 1; r >= 0; r--) {
        if (p.board[r].some((v) => v !== 0)) {
          for (let c = 0; c < W - 1; c++) {
            if (p.board[r][c] === 0) {
              p.board[r][c] = 4;
            }
          }
          p.board[r][W - 1] = 0;
          break;
        }
      }
      applyJokerAbility(state, playerIndex, { count: scaledParams.jokers ?? 1 });
      break;
    }
    case 'energy_surge': {
      const boost = Math.max(1, scaledParams.boost ?? 14);
      const maxE = state.config.energyMax;
      p.energy.green = Math.min(maxE, p.energy.green + boost);
      p.energy.blue = Math.min(maxE, p.energy.blue + boost);
      p.energy.red = Math.min(maxE, p.energy.red + boost);
      applyJokerAbility(state, playerIndex, { count: scaledParams.jokers ?? 2 });
      break;
    }
    case 'top_cleanse': {
      const rows = Math.min(state.config.boardHeight, Math.max(1, scaledParams.rows ?? 4));
      for (let r = 0; r < rows; r++) {
        p.board[r].fill(0);
      }
      break;
    }
    case 'gravity_compress': {
      const W = state.config.boardWidth;
      const H = state.config.boardHeight;
      for (let c = 0; c < W; c++) {
        const colVals: number[] = [];
        for (let r = H - 1; r >= 0; r--) {
          if (p.board[r][c] !== 0) colVals.push(p.board[r][c]);
        }
        for (let r = H - 1; r >= 0; r--) {
          p.board[r][c] = colVals[H - 1 - r] ?? 0;
        }
      }
      if (scaledParams.heal) {
        applyHealAbility(state, playerIndex, { amount: scaledParams.heal });
      }
      break;
    }
    case 'wave_reflect': {
      const bonusDmg = scaledParams.bonusDmg ?? 3;
      for (const w of state.waves) {
        if (w.owner !== playerIndex) {
          w.owner = playerIndex;
          w.dpp += bonusDmg;
          w.col = 1;
        }
      }
      break;
    }
    case 'phoenix_rebirth': {
      const rows = Math.min(state.config.boardHeight, Math.max(1, scaledParams.rows ?? 6));
      for (let r = 0; r < rows; r++) {
        p.board[r].fill(0);
      }
      p.freezeRemaining = 0;
      applyHealAbility(state, playerIndex, { amount: scaledParams.amount ?? 25 });
      break;
    }
    case 'gravity_surge': {
      target.fastGravityRemaining = Math.max(
        target.fastGravityRemaining,
        scaledParams.duration ?? 6
      );
      break;
    }
    case 'energy_steal': {
      const amt = Math.max(1, scaledParams.steal ?? 6);
      const maxE = state.config.energyMax;
      for (const key of ['green', 'blue', 'red', 'yellow'] as const) {
        const taken = Math.min(target.energy[key], amt);
        target.energy[key] -= taken;
        p.energy[key] = Math.min(maxE, p.energy[key] + taken);
      }
      break;
    }
    case 'ice_mirror': {
      state.waves = state.waves.filter((w) => w.owner === playerIndex);
      applyFreezeAbility(state, playerIndex, { duration: scaledParams.duration ?? 2.2 });
      break;
    }
    case 'time_stop': {
      target.combo = 0;
      applyFreezeAbility(state, playerIndex, { duration: scaledParams.duration ?? 5.5 });
      break;
    }
    case 'quick_shot': {
      const wavePow = Math.max(1, scaledParams.wavePow ?? 1);
      const startU = playerIndex === 0 ? -0.5 : state.config.gapCells + 0.5;
      const waveId = state.nextWaveId++;
      state.waves.push({
        id: waveId,
        owner: playerIndex,
        u: startU,
        pow: wavePow,
        dpp: state.config.baseDamagePerPower,
        col: 3,
      });
      state.events.push({
        type: 'wave_spawn',
        player: playerIndex,
        waveId,
        pow: wavePow,
        color: 3,
        row: 0,
      });
      break;
    }
    case 'garbage_push': {
      const rows = Math.max(1, scaledParams.rows ?? 1);
      for (let k = 0; k < rows; k++) {
        const hole = p.rng.nextInt(0, state.config.boardWidth - 1);
        const garbageRow = Array.from({ length: state.config.boardWidth }, (_, c) =>
          c === hole ? 0 : 1 + ((c + state.tick + k) % 4)
        );
        target.board.shift();
        target.board.push(garbageRow);
      }
      break;
    }
    case 'double_wave': {
      const wavePow = Math.max(1, scaledParams.wavePow ?? 2);
      const dmg = Math.max(1, scaledParams.damage ?? 6);
      target.hp -= dmg;
      const startU = playerIndex === 0 ? -0.5 : state.config.gapCells + 0.5;
      const waveId = state.nextWaveId++;
      state.waves.push({
        id: waveId,
        owner: playerIndex,
        u: startU,
        pow: wavePow,
        dpp: state.config.baseDamagePerPower,
        col: 3,
      });
      state.events.push({
        type: 'wave_spawn',
        player: playerIndex,
        waveId,
        pow: wavePow,
        color: 3,
        row: 0,
      });
      state.events.push({
        type: 'impact',
        target: targetIndex,
        attacker: playerIndex,
        damage: dmg,
        rowsCleared: [],
        color: 3,
      });
      checkVictory(state);
      break;
    }
    case 'nova_blast': {
      const rowsCount = Math.max(1, scaledParams.rows ?? 3);
      const dmg = Math.max(1, scaledParams.damage ?? 14);
      target.hp -= dmg;
      const candidateRows = target.board
        .map((row, idx) => ({
          idx,
          occupied: row.reduce((sum, v) => sum + (v !== 0 ? 1 : 0), 0),
        }))
        .filter((r) => r.occupied > 0)
        .sort((a, b) => b.occupied - a.occupied || a.idx - b.idx)
        .slice(0, rowsCount);
      const rowsCleared: number[] = [];
      for (const r of candidateRows) {
        target.board[r.idx].fill(0);
        rowsCleared.push(r.idx);
      }
      state.events.push({
        type: 'impact',
        target: targetIndex,
        attacker: playerIndex,
        damage: dmg,
        rowsCleared,
        color: 3,
      });
      applyDestroyCellAbility(state, playerIndex, { count: scaledParams.count ?? 6 });
      checkVictory(state);
      break;
    }
    case 'row_fill': {
      const W = state.config.boardWidth;
      const H = state.config.boardHeight;
      let toFill = Math.max(1, scaledParams.cells ?? 6);
      for (let r = H - 1; r >= 0 && toFill > 0; r--) {
        const emptyCols: number[] = [];
        for (let c = 0; c < W; c++) {
          if (p.board[r][c] === 0) emptyCols.push(c);
        }
        if (emptyCols.length > 0 && emptyCols.length < W) {
          for (const c of emptyCols) {
            if (toFill <= 0) break;
            p.board[r][c] = 4;
            toFill--;
          }
          break;
        }
      }
      break;
    }
    case 'energy_convert': {
      const boost = Math.max(1, scaledParams.boost ?? 12);
      const maxE = state.config.energyMax;
      p.energy.green = Math.min(maxE, p.energy.green + boost);
      p.energy.blue = Math.min(maxE, p.energy.blue + boost);
      p.energy.red = Math.min(maxE, p.energy.red + boost);
      break;
    }
    case 'combo_spark': {
      p.combo += Math.max(1, scaledParams.combo ?? 2);
      applyJokerAbility(state, playerIndex, { count: scaledParams.jokers ?? 2 });
      break;
    }
    case 'golden_age': {
      const boost = Math.max(1, scaledParams.boost ?? 10);
      const maxE = state.config.energyMax;
      p.energy.green = Math.min(maxE, p.energy.green + boost);
      p.energy.blue = Math.min(maxE, p.energy.blue + boost);
      p.energy.red = Math.min(maxE, p.energy.red + boost);
      applyJokerAbility(state, playerIndex, { count: scaledParams.jokers ?? 5 });
      break;
    }
  }

  return { ok: true, ability: def };
}

/** Применение одной команды игрока (L, R, ROT, SD, HD) */
export function applyPlayerInput(
  state: MatchState,
  playerIndex: 0 | 1,
  action: InputAction,
  seq?: number
): boolean {
  if (state.finished) return false;
  const p = state.players[playerIndex];
  if (seq !== undefined && seq > p.ackSeq) {
    p.ackSeq = seq;
  }
  // При заморозке управление игнорируется (3.3)
  if (p.freezeRemaining > 0) {
    return false;
  }

  const { boardWidth, boardHeight, wallKicks } = state.config;
  const isJoker = p.cur.c === 5;

  switch (action) {
    case 'L': {
      if (isJoker) {
        const nx = p.cur.x - 1;
        const lowest = getLowestEmptyRow(p.board, nx, boardHeight);
        if (nx >= 0 && lowest !== -1) {
          p.cur.x = nx;
          if (p.cur.y > lowest) p.cur.y = lowest;
          return true;
        }
        return false;
      }
      if (fits(p.board, p.cur.m, p.cur.x - 1, p.cur.y, boardWidth, boardHeight, false)) {
        p.cur.x -= 1;
        return true;
      }
      return false;
    }
    case 'R': {
      if (isJoker) {
        const nx = p.cur.x + 1;
        const lowest = getLowestEmptyRow(p.board, nx, boardHeight);
        if (nx < boardWidth && lowest !== -1) {
          p.cur.x = nx;
          if (p.cur.y > lowest) p.cur.y = lowest;
          return true;
        }
        return false;
      }
      if (fits(p.board, p.cur.m, p.cur.x + 1, p.cur.y, boardWidth, boardHeight, false)) {
        p.cur.x += 1;
        return true;
      }
      return false;
    }
    case 'ROT': {
      if (isJoker) return true;
      const rotated = rotateMatrixCW(p.cur.m);
      for (const kick of wallKicks) {
        if (fits(p.board, rotated, p.cur.x + kick, p.cur.y, boardWidth, boardHeight, false)) {
          p.cur.m = rotated;
          p.cur.x += kick;
          return true;
        }
      }
      return false;
    }
    case 'SD': {
      if (fits(p.board, p.cur.m, p.cur.x, p.cur.y + 1, boardWidth, boardHeight, isJoker)) {
        p.cur.y += 1;
        return true;
      }
      return false;
    }
    case 'HD': {
      while (fits(p.board, p.cur.m, p.cur.x, p.cur.y + 1, boardWidth, boardHeight, isJoker)) {
        p.cur.y += 1;
      }
      lockPiece(state, playerIndex);
      checkVictory(state);
      return true;
    }
  }
}

export function checkVictory(state: MatchState): void {
  if (state.finished) return;
  // Проверка артефакта Перо Феникса (1 раз за бой спасает от смерти)
  for (const idx of [0, 1] as const) {
    const p = state.players[idx];
    if (p.hp <= 0 && !p.phoenixUsed && p.relics.includes('phoenix_feather')) {
      p.phoenixUsed = true;
      p.hp = Math.min(p.maxHp, 30);
      for (let r = 0; r < Math.min(6, state.config.boardHeight); r++) {
        p.board[r].fill(0);
      }
      state.events.push({ type: 'heal', player: idx, amount: 30, hp: p.hp });
    }
  }
  const hp0 = state.players[0].hp;
  const hp1 = state.players[1].hp;
  if (hp0 <= 0 || hp1 <= 0) {
    state.finished = true;
    if (hp0 <= 0 && hp1 <= 0) {
      if (hp0 > hp1) {
        state.winner = 0;
        state.endReason = 'ko';
      } else if (hp1 > hp0) {
        state.winner = 1;
        state.endReason = 'ko';
      } else {
        state.winner = null;
        state.endReason = 'draw';
      }
    } else if (hp0 <= 0) {
      state.winner = 1;
      state.endReason = 'ko';
    } else {
      state.winner = 0;
      state.endReason = 'ko';
    }
  }
}

/** Продвижение симуляции матча на dt секунд */
export function stepMatch(state: MatchState, dt: number): void {
  if (state.finished) return;

  state.tick += 1;
  state.t += dt;

  // 1. Шаг каждого игрока (таймер заморозки, гравитация и таймеры уникальных боссов)
  for (const playerIndex of [0, 1] as const) {
    const p = state.players[playerIndex];
    p.freezeRemaining = Math.max(0, p.freezeRemaining - dt);
    p.fastGravityRemaining = Math.max(0, p.fastGravityRemaining - dt);

    if (p.bossModifier === 'cryo_architect') {
      p.bossTimer += dt;
      if (p.bossTimer >= 22) {
        p.bossTimer = 0;
        const targetIdx: 0 | 1 = playerIndex === 0 ? 1 : 0;
        state.players[targetIdx].freezeRemaining = Math.max(
          state.players[targetIdx].freezeRemaining,
          1.5
        );
        state.events.push({ type: 'freeze', target: targetIdx, duration: 1.5 });
      }
    } else if (p.bossModifier === 'monolith') {
      p.bossTimer += dt;
      if (p.bossTimer >= 18) {
        p.bossTimer = 0;
        const targetIdx: 0 | 1 = playerIndex === 0 ? 1 : 0;
        const target = state.players[targetIdx];
        const hole = p.rng.nextInt(0, state.config.boardWidth - 1);
        const garbageRow = Array.from({ length: state.config.boardWidth }, (_, c) =>
          c === hole ? 0 : 1 + ((c + state.tick) % 4)
        );
        target.board.shift();
        target.board.push(garbageRow);
      }
    }

    const interval = getGravityIntervalSec(state, playerIndex);
    p.gravityTimer += dt;
    if (p.gravityTimer >= interval) {
      p.gravityTimer = 0;
      const isJoker = p.cur.c === 5;
      if (
        fits(
          p.board,
          p.cur.m,
          p.cur.x,
          p.cur.y + 1,
          state.config.boardWidth,
          state.config.boardHeight,
          isJoker
        )
      ) {
        p.cur.y += 1;
      } else {
        lockPiece(state, playerIndex);
      }
    }
  }

  // 2. Движение волн
  const dist = state.config.waveSpeedCellsPerSec * dt;
  for (const w of state.waves) {
    w.u += w.owner === 0 ? dist : -dist;
  }

  // 3. Столкновение встречных волн (3.2)
  for (const w0 of state.waves) {
    if (w0.owner !== 0 || w0.pow <= 0) continue;
    for (const w1 of state.waves) {
      if (w1.owner !== 1 || w1.pow <= 0) continue;
      if (w0.u >= w1.u) {
        const reduced = Math.min(w0.pow, w1.pow);
        w0.pow -= reduced;
        w1.pow -= reduced;
        state.events.push({
          type: 'wave_collide',
          u: (w0.u + w1.u) / 2,
          reduced,
        });
        if (w0.pow <= 0) break;
      }
    }
  }

  // 4. Достижение края поля соперника
  for (const w of state.waves) {
    if (w.pow <= 0) continue;
    if (w.owner === 0 && w.u >= state.config.gapCells) {
      applyWaveImpact(state, w);
      w.pow = 0;
    } else if (w.owner === 1 && w.u <= 0) {
      applyWaveImpact(state, w);
      w.pow = 0;
    }
  }

  state.waves = state.waves.filter((w) => w.pow > 0);

  // 5. Проверка условия победы (3.4)
  checkVictory(state);
}

/** Вычисляет Y-координату призрака (ghost piece) для активной фигуры */
export function getGhostY(
  board: number[][],
  piece: ActivePiece,
  width = board[0].length,
  height = board.length
): number {
  const isJoker = piece.c === 5;
  let gy = piece.y;
  while (fits(board, piece.m, piece.x, gy + 1, width, height, isJoker)) {
    gy++;
  }
  return gy;
}

/** Создаёт снапшот текущего состояния матча и очищает буфер событий */
export function createSnapshot(state: MatchState, clearEvents = true): SnapshotMessage {
  const events = state.events.slice();
  if (clearEvents) {
    state.events.length = 0;
  }
  const clonePiece = (p: PieceShape): PieceShape => ({
    m: p.m.map((r) => r.slice()),
    c: p.c,
  });
  const cloneActive = (p: ActivePiece): ActivePiece => ({
    m: p.m.map((r) => r.slice()),
    c: p.c,
    x: p.x,
    y: p.y,
  });

  return {
    type: 'snapshot',
    tick: state.tick,
    ackSeq: [state.players[0].ackSeq, state.players[1].ackSeq],
    boards: [
      state.players[0].board.map((r) => r.slice()),
      state.players[1].board.map((r) => r.slice()),
    ],
    hp: [state.players[0].hp, state.players[1].hp],
    maxHp: [state.players[0].maxHp, state.players[1].maxHp],
    combo: [state.players[0].combo, state.players[1].combo],
    freeze: [state.players[0].freezeRemaining, state.players[1].freezeRemaining],
    jokers: [state.players[0].jokersRemaining, state.players[1].jokersRemaining],
    energy: [{ ...state.players[0].energy }, { ...state.players[1].energy }],
    abilities: [
      state.players[0].abilities.map((s) => ({ ...s })) as AbilitySlots,
      state.players[1].abilities.map((s) => ({ ...s })) as AbilitySlots,
    ],
    next: [clonePiece(state.players[0].next), clonePiece(state.players[1].next)],
    cur: [cloneActive(state.players[0].cur), cloneActive(state.players[1].cur)],
    waves: state.waves.map((w) => ({ ...w })),
    t: state.t,
    events,
  };
}
