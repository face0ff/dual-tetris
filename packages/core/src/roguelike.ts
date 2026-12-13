import type { BotDifficulty, GameConfig } from './config.js';
import type { AbilitySlots } from './protocol.js';
import { SeededRng } from './rng.js';

export type RelicId =
  | 'super_capacitor'
  | 'resonance'
  | 'bio_circuit'
  | 'rage_heart'
  | 'joker_printer'
  | 'cryo_shield'
  | 'quantum_echo'
  | 'wave_amp'
  | 'energy_vampire'
  | 'iron_wall'
  | 'combo_master'
  | 'titan_core';

export interface RelicDefinition {
  id: RelicId;
  name: string;
  nameEn: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price: number;
  description: string;
  descriptionEn: string;
}

export const RELICS: Record<RelicId, RelicDefinition> = {
  super_capacitor: {
    id: 'super_capacitor',
    name: 'Сверхконденсатор',
    nameEn: 'Super Capacitor',
    icon: '🔋',
    rarity: 'common',
    price: 75,
    description: 'Старт каждого боя с +15 энергии всех 4 цветов',
    descriptionEn: 'Start every battle with +15 energy of all 4 colors',
  },
  resonance: {
    id: 'resonance',
    name: 'Резонанс',
    nameEn: 'Resonance',
    icon: '⚡',
    rarity: 'rare',
    price: 95,
    description: 'Сжигание 2+ линий сразу даёт ×2 энергии',
    descriptionEn: 'Clearing 2+ lines at once grants 2× energy',
  },
  bio_circuit: {
    id: 'bio_circuit',
    name: 'Био-контур',
    nameEn: 'Bio Circuit',
    icon: '🩸',
    rarity: 'rare',
    price: 90,
    description: 'Каждая активация способности лечит +4 HP',
    descriptionEn: 'Every ability activation heals +4 HP',
  },
  rage_heart: {
    id: 'rage_heart',
    name: 'Сердце Ярости',
    nameEn: 'Heart of Rage',
    icon: '🔥',
    rarity: 'common',
    price: 70,
    description: 'Режим Ярости (×1.5 урона) включается при HP < 50%',
    descriptionEn: 'Rage mode (1.5× damage) activates below 50% HP',
  },
  joker_printer: {
    id: 'joker_printer',
    name: 'Принтер Джокеров',
    nameEn: 'Joker Printer',
    icon: '🃏',
    rarity: 'epic',
    price: 120,
    description: 'Каждые 8 фигур даёт 1 проникающего джокера 1×1',
    descriptionEn: 'Every 8 placed pieces grants 1 piercing 1×1 joker',
  },
  cryo_shield: {
    id: 'cryo_shield',
    name: 'Крио-щит',
    nameEn: 'Cryo Shield',
    icon: '❄️',
    rarity: 'rare',
    price: 95,
    description: 'Получаешь на 30% меньше урона от волн врага',
    descriptionEn: 'Take 30% less damage from enemy waves',
  },
  quantum_echo: {
    id: 'quantum_echo',
    name: 'Квантовое Эхо',
    nameEn: 'Quantum Echo',
    icon: '🔄',
    rarity: 'legendary',
    price: 145,
    description: '25% шанс, что способность не потратит энергию',
    descriptionEn: '25% chance an activated ability costs 0 energy',
  },
  wave_amp: {
    id: 'wave_amp',
    name: 'Усилитель Волн',
    nameEn: 'Wave Amplifier',
    icon: '💥',
    rarity: 'common',
    price: 80,
    description: 'Все твои волны наносят +4 дополнительного урона',
    descriptionEn: 'All your waves deal +4 bonus damage',
  },
  energy_vampire: {
    id: 'energy_vampire',
    name: 'Сифон Энергии',
    nameEn: 'Energy Siphon',
    icon: '🧲',
    rarity: 'epic',
    price: 115,
    description: 'Попадание твоей волны даёт +3 энергии всех цветов',
    descriptionEn: 'Your wave hits grant +3 energy of all colors',
  },
  iron_wall: {
    id: 'iron_wall',
    name: 'Стальной Буфер',
    nameEn: 'Iron Buffer',
    icon: '🛡️',
    rarity: 'common',
    price: 65,
    description: 'Переполнение поля наносит вдвое меньше урона',
    descriptionEn: 'Board overflow deals 50% less damage',
  },
  combo_master: {
    id: 'combo_master',
    name: 'Мастер Комбо',
    nameEn: 'Combo Master',
    icon: '⛓️',
    rarity: 'epic',
    price: 115,
    description: 'Бонус урона от серии комбо удваивается',
    descriptionEn: 'Combo damage bonus is doubled',
  },
  titan_core: {
    id: 'titan_core',
    name: 'Титановое Ядро',
    nameEn: 'Titan Core',
    icon: '💎',
    rarity: 'rare',
    price: 100,
    description: '+25 к макс. HP на весь забег и мгновенное лечение +25',
    descriptionEn: '+25 Max HP for the run and instant +25 HP heal',
  },
};

export type BossModifierId =
  | 'cryo_architect'
  | 'siphon'
  | 'monolith'
  | 'pyromancer';

export interface BossModifierDefinition {
  id: BossModifierId;
  name: string;
  nameEn: string;
  icon: string;
  maxHp: number;
  difficulty: BotDifficulty;
  description: string;
  descriptionEn: string;
}

export const BOSS_MODIFIERS: Record<BossModifierId, BossModifierDefinition> = {
  cryo_architect: {
    id: 'cryo_architect',
    name: 'Крио-Архитектор',
    nameEn: 'Cryo Architect',
    icon: '🧊',
    maxHp: 125,
    difficulty: 'hard',
    description: 'Каждые 22 сек замораживает тебя на 1.5 сек',
    descriptionEn: 'Freezes your controls for 1.5s every 22 seconds',
  },
  siphon: {
    id: 'siphon',
    name: 'Пожиратель Сифон',
    nameEn: 'Energy Siphon',
    icon: '⚡',
    maxHp: 135,
    difficulty: 'hard',
    description: 'Каждое попадание его волны крадёт по 8 энергии всех цветов',
    descriptionEn: 'Each wave hit drains 8 energy of every color',
  },
  monolith: {
    id: 'monolith',
    name: 'Монолит',
    nameEn: 'The Monolith',
    icon: '🧱',
    maxHp: 165,
    difficulty: 'boss',
    description: 'Каждые 18 сек подкидывает мусорный ряд снизу твоего поля',
    descriptionEn: 'Pushes 1 garbage row from the bottom every 18 seconds',
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Пиромант',
    nameEn: 'Pyromancer',
    icon: '🔥',
    maxHp: 150,
    difficulty: 'boss',
    description: 'Все его волны дополнительно обрушивают 3 метеорита',
    descriptionEn: 'Every wave hit also strikes 3 random blocks with meteors',
  },
};

export type RunNodeType = 'battle' | 'elite' | 'shop' | 'rest' | 'event' | 'boss';

export interface RunMapNode {
  id: string;
  floor: number; // 1..10
  type: RunNodeType;
  title: string;
  titleEn: string;
  enemyName?: string;
  enemyDifficulty?: BotDifficulty;
  enemyMaxHp?: number;
  bossModifier?: BossModifierId;
}

export type RunRewardOption =
  | {
      id: string;
      kind: 'relic';
      relicId: RelicId;
    }
  | {
      id: string;
      kind: 'upgrade_slot';
      slotIndex: number;
      abilityId: string;
      nextLevel: number;
    }
  | {
      id: string;
      kind: 'replace_slot';
      slotIndex: number;
      abilityId: string;
      level: number;
    }
  | {
      id: string;
      kind: 'heal';
      amount: number;
    };

export interface RunShopItem {
  id: string;
  kind: 'relic' | 'upgrade_slot' | 'heal';
  price: number;
  bought: boolean;
  relicId?: RelicId;
  slotIndex?: number;
  abilityId?: string;
  healAmount?: number;
}

export interface RunEventData {
  id: string;
  title: string;
  titleEn: string;
  text: string;
  textEn: string;
  choices: Array<{
    id: string;
    label: string;
    labelEn: string;
  }>;
}

export type RunPhase =
  | 'map'
  | 'battle'
  | 'reward'
  | 'rest'
  | 'shop'
  | 'event'
  | 'victory'
  | 'defeat';

export interface RoguelikeRunState {
  runId: string;
  seed: number;
  ascension: number;
  floor: number; // текущий этаж 1..10
  maxFloors: number; // 10 (2 Акта по 5 этажей)
  phase: RunPhase;
  hp: number;
  maxHp: number;
  credits: number;
  relics: RelicId[];
  loadout: AbilitySlots;
  nodeChoices: RunMapNode[];
  activeNode: RunMapNode | null;
  rewardOptions: RunRewardOption[];
  shopItems: RunShopItem[];
  activeEvent: RunEventData | null;
  lastSummary?: {
    floorsCleared: number;
    metaCoinsEarned: number;
    metaXpEarned: number;
    ascensionUnlocked?: number;
  };
}

/** Генерация 2 развилок (или 1 босса на этажах 5 и 10) для указанного этажа */
export function generateFloorNodes(
  floor: number,
  ascension: number,
  rng: SeededRng
): RunMapNode[] {
  const act = floor <= 5 ? 1 : 2;
  const hpBonus = ascension * 10;

  if (floor === 5) {
    const modId: BossModifierId = rng.next() < 0.5 ? 'cryo_architect' : 'siphon';
    const mod = BOSS_MODIFIERS[modId];
    return [
      {
        id: `f5_boss`,
        floor: 5,
        type: 'boss',
        title: `👑 БОСС АКТА 1: ${mod.name}`,
        titleEn: `👑 ACT 1 BOSS: ${mod.nameEn}`,
        enemyName: `${mod.icon} ${mod.name}`,
        enemyDifficulty: mod.difficulty,
        enemyMaxHp: mod.maxHp + hpBonus,
        bossModifier: modId,
      },
    ];
  }

  if (floor === 10) {
    const modId: BossModifierId = rng.next() < 0.5 ? 'monolith' : 'pyromancer';
    const mod = BOSS_MODIFIERS[modId];
    return [
      {
        id: `f10_boss`,
        floor: 10,
        type: 'boss',
        title: `👑 ФИНАЛЬНЫЙ БОСС: ${mod.name}`,
        titleEn: `👑 FINAL BOSS: ${mod.nameEn}`,
        enemyName: `${mod.icon} ${mod.name}`,
        enemyDifficulty: mod.difficulty,
        enemyMaxHp: mod.maxHp + hpBonus + 10,
        bossModifier: modId,
      },
    ];
  }

  const makeBattleNode = (idx: number): RunMapNode => {
    const diff: BotDifficulty = act === 1 ? (floor <= 2 ? 'easy' : 'medium') : 'hard';
    const names =
      act === 1
        ? ['Неон-Дрон', 'Страж Сетки', 'Импульс-Бот']
        : ['Кибер-Самурай', 'Шторм-Ядро', 'Омега-Страж'];
    const name = names[rng.nextInt(0, names.length - 1)];
    return {
      id: `f${floor}_b${idx}`,
      floor,
      type: 'battle',
      title: `⚔️ Бой: ${name}`,
      titleEn: `⚔️ Battle: ${name}`,
      enemyName: `🤖 ${name}`,
      enemyDifficulty: diff,
      enemyMaxHp: (act === 1 ? 85 + floor * 5 : 100 + (floor - 5) * 8) + hpBonus,
    };
  };

  const makeEliteNode = (idx: number): RunMapNode => {
    const modId: BossModifierId = act === 1 ? 'cryo_architect' : 'siphon';
    const mod = BOSS_MODIFIERS[modId];
    return {
      id: `f${floor}_e${idx}`,
      floor,
      type: 'elite',
      title: `💀 Элита (Артефакт!): ${mod.name}`,
      titleEn: `💀 Elite (Relic!): ${mod.nameEn}`,
      enemyName: `💀 ${mod.name}`,
      enemyDifficulty: act === 1 ? 'medium' : 'hard',
      enemyMaxHp: (act === 1 ? 105 : 125) + hpBonus,
      bossModifier: modId,
    };
  };

  // Этаж 1: выбор между обычным боем и событием
  if (floor === 1) {
    return [
      makeBattleNode(0),
      {
        id: `f1_ev`,
        floor: 1,
        type: 'event',
        title: '❓ Неоновая Аномалия',
        titleEn: '❓ Neon Anomaly',
      },
    ];
  }

  // Этаж 4 и 9 (перед боссами): выбор между Станцией ремонта и Кибер-рынком
  if (floor === 4 || floor === 9) {
    return [
      {
        id: `f${floor}_rest`,
        floor,
        type: 'rest',
        title: '💤 Станция ремонта (+40% HP / Улучшение)',
        titleEn: '💤 Repair Bay (+40% HP / Upgrade)',
      },
      {
        id: `f${floor}_shop`,
        floor,
        type: 'shop',
        title: '🛒 Кибер-рынок (Артефакты и апгрейды)',
        titleEn: '🛒 Cyber Market (Relics & Upgrades)',
      },
    ];
  }

  // Этажи 2, 3, 6, 7, 8: развилка Бой/Элита vs Элита/Рынок/Событие
  const left = floor === 3 || floor === 7 ? makeEliteNode(0) : makeBattleNode(0);
  const roll = rng.next();
  let right: RunMapNode;
  if (roll < 0.35) {
    right = makeEliteNode(1);
  } else if (roll < 0.7) {
    right = {
      id: `f${floor}_ev1`,
      floor,
      type: 'event',
      title: '❓ Заброшенный Терминал',
      titleEn: '❓ Abandoned Terminal',
    };
  } else {
    right = {
      id: `f${floor}_shop1`,
      floor,
      type: 'shop',
      title: '🛒 Кибер-рынок',
      titleEn: '🛒 Cyber Market',
    };
  }
  return [left, right];
}

export function pickRandomRelics(
  owned: RelicId[],
  count: number,
  rng: SeededRng
): RelicId[] {
  const available = (Object.keys(RELICS) as RelicId[]).filter((id) => !owned.includes(id));
  return rng.shuffle(available).slice(0, count);
}

export function generateRewardOptions(
  run: RoguelikeRunState,
  isEliteOrBoss: boolean,
  config: GameConfig,
  rng: SeededRng
): RunRewardOption[] {
  if (isEliteOrBoss) {
    const relics = pickRandomRelics(run.relics, 3, rng);
    if (relics.length > 0) {
      return relics.map((relicId, idx) => ({
        id: `rew_rel_${idx}_${relicId}`,
        kind: 'relic',
        relicId,
      }));
    }
  }

  const options: RunRewardOption[] = [];
  const maxLvl = config.economy.maxAbilityLevel;

  // 1. Улучшение случайного слота
  const upgradableSlots = run.loadout
    .map((s, idx) => ({ s, idx }))
    .filter((x) => x.s.abilityId && (x.s.level ?? 1) < maxLvl);
  if (upgradableSlots.length > 0) {
    const pick = upgradableSlots[rng.nextInt(0, upgradableSlots.length - 1)];
    options.push({
      id: `rew_upg_${pick.idx}`,
      kind: 'upgrade_slot',
      slotIndex: pick.idx,
      abilityId: pick.s.abilityId!,
      nextLevel: (pick.s.level ?? 1) + 1,
    });
  }

  // 2. Замена слота на редкую/эпическую/легендарную способность
  const strongPool = Object.values(config.abilities).filter(
    (a) => a.rarity !== 'common' && !run.loadout.some((s) => s.abilityId === a.id)
  );
  if (strongPool.length > 0) {
    const ab = strongPool[rng.nextInt(0, strongPool.length - 1)];
    const targetSlot = ab.color - 1; // ставим в слот соответствующего цвета
    options.push({
      id: `rew_rep_${ab.id}`,
      kind: 'replace_slot',
      slotIndex: targetSlot,
      abilityId: ab.id,
      level: run.floor >= 6 ? 2 : 1,
    });
  }

  // 3. Артефакт (шанс даже после обычного боя) или лечение +25 HP
  const extraRelic = pickRandomRelics(run.relics, 1, rng)[0];
  if (extraRelic && rng.next() < 0.45) {
    options.push({
      id: `rew_rel_bonus_${extraRelic}`,
      kind: 'relic',
      relicId: extraRelic,
    });
  } else {
    options.push({
      id: `rew_heal`,
      kind: 'heal',
      amount: 25,
    });
  }

  return options;
}

export function generateShopItems(
  run: RoguelikeRunState,
  config: GameConfig,
  rng: SeededRng
): RunShopItem[] {
  const items: RunShopItem[] = [];
  const relics = pickRandomRelics(run.relics, 2, rng);
  relics.forEach((relicId, i) => {
    items.push({
      id: `shop_rel_${i}_${relicId}`,
      kind: 'relic',
      relicId,
      price: RELICS[relicId].price,
      bought: false,
    });
  });

  const upgradable = run.loadout
    .map((s, idx) => ({ s, idx }))
    .filter((x) => x.s.abilityId && (x.s.level ?? 1) < config.economy.maxAbilityLevel);
  if (upgradable.length > 0) {
    const pick = upgradable[rng.nextInt(0, upgradable.length - 1)];
    items.push({
      id: `shop_upg_${pick.idx}`,
      kind: 'upgrade_slot',
      slotIndex: pick.idx,
      abilityId: pick.s.abilityId!,
      price: 55,
      bought: false,
    });
  }

  items.push({
    id: 'shop_heal',
    kind: 'heal',
    healAmount: 35,
    price: 40,
    bought: false,
  });

  return items;
}

export function generateRunEvent(rng: SeededRng): RunEventData {
  const events: RunEventData[] = [
    {
      id: 'blood_altar',
      title: '🩸 Кровавый Конденсатор',
      titleEn: '🩸 Blood Capacitor',
      text: 'Древний терминал предлагает обменять часть твоего здоровья на редкий артефакт.',
      textEn: 'An ancient terminal offers a random Artifact in exchange for your HP.',
      choices: [
        {
          id: 'sacrifice_hp_for_relic',
          label: 'Отдать 20 HP → Получить Артефакт',
          labelEn: 'Lose 20 HP → Gain Random Relic',
        },
        {
          id: 'safe_credits',
          label: 'Обойти стороной (+45 кредитов)',
          labelEn: 'Walk away (+45 credits)',
        },
      ],
    },
    {
      id: 'overclock_lab',
      title: '⚡ Лаборатория Разгона',
      titleEn: '⚡ Overclock Lab',
      text: 'Ты нашёл реактор улучшения способностей. Можно рискнуть и усилить случайный слот.',
      textEn: 'You found an ability overclocker. Upgrade a random slot or repair your hull.',
      choices: [
        {
          id: 'upgrade_random_slot',
          label: 'Улучшить случайную способность (+1 Ур.)',
          labelEn: 'Upgrade a random ability (+1 Lv.)',
        },
        {
          id: 'heal_safe',
          label: 'Восстановить +30 HP',
          labelEn: 'Restore +30 HP',
        },
      ],
    },
  ];
  return events[rng.nextInt(0, events.length - 1)];
}
