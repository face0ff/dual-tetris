/**
 * Двуязычный словарь интерфейса (RU / EN) для Яндекс Игр, CrazyGames и автономной версии.
 */
export type Lang = 'ru' | 'en';

export const RU_STRINGS = {
  title: 'NEON WAVE DUEL',
  subtitle: 'Волновая Дуэль · блоки, энергия и способности 1 на 1',
  you: 'ТЫ',
  opponent: 'СОПЕРНИК',
  bot: 'БОТ',
  rage: '🔥 ЯРОСТЬ',
  comboPrefix: 'комбо ×',
  frozenPrefix: '❄ ЗАМОРОЖЕН ',
  waitingForPartner: 'Ожидание второго игрока...',
  readyBtn: 'ГОТОВ К БОЮ!',
  cancelReadyBtn: 'Отменить готовность',
  statusReady: 'Готов',
  statusNotReady: 'Не готов',
  statusOffline: 'Отключён',
  copiedLink: '✅ Ссылка скопирована!',
  copyLink: '📋 Скопировать ссылку',
  countdownPrefix: 'Старт через ',
  pausedBanner: '⏸ Пауза: соперник переподключается',
  victory: 'ПОБЕДА!',
  defeat: 'ПОРАЖЕНИЕ',
  draw: 'НИЧЬЯ',
  reasonKoVictory: 'Ты разгромил поле соперника!',
  reasonKoDefeat: 'Твоё здоровье упало до нуля.',
  reasonForfeitVictory: 'Соперник покинул бой.',
  reasonForfeitDefeat: 'Связь с комнатой потеряна.',
  reasonDraw: 'Оба игрока пали одновременно!',
  rematchWaiting: 'Ожидание ответа соперника на реванш...',
  rematchRequestedByOpponent: 'Соперник предлагает реванш!',
  msgHeal: (who: string, amount: number) => `${who}: 🟩 лечение +${amount}`,
  msgJokers: (who: string, count: number) => `${who}: 🟨 ${count} джокера!`,
  msgWaveShot: (who: string, pow: number) => `${who}: выстрел ×${pow}`,
  msgWaveCollide: '⚡ Волны столкнулись!',
  msgFreeze: '❄ Заморозка управления!',
  msgMeteor: '☄ Метеоритный дождь!',
  msgImpact: (who: string, dmg: number, rows: number) =>
    `${who} попал −${dmg} HP, рядов: ${rows}`,
  msgOverflow: (who: string, dmg: number) => `${who}: переполнение −${dmg} HP`,
  msgAbilityUsed: (who: string, name: string) => `⚡ ${who}: ${name}!`,
  emptySlot: 'Пусто',
  errRoomNotFound: 'Комната с таким кодом не найдена',
  errRoomFull: 'В этой комнате уже два игрока',
  errDisconnected: 'Соединение с сервером потеряно, переподключаемся...',
  callouts: ['', '', 'ДУБЛЬ!', 'ТРОЙКА!', 'ЧЕТВЁРКА!'] as readonly string[],
  ui: {
    btnInventory: '🎒 Колода',
    btnChests: '🎁 Сундуки',
    btnStats: '📊 Лиги',
    btnArena: '🏆 Рейтинговый поиск / Coin Duel',
    btnCreateRoom: '⚔️ Создать комнату (играть с другом)',
    divJoin: 'или войти по коду',
    btnJoin: 'Войти',
    divSolo: 'одиночный режим и задания',
    btnBots: '🤖 Боты и Босс',
    btnQuests: '📋 Задания дня',
    btnRematch: '🔄 Реванш',
    btnMenu: 'В главное меню',
    btnLeaveLobby: 'Покинуть комнату',
    tutTitle: 'КАК ИГРАТЬ (20 СЕК)',
    tutStep1Title: '1. Собирай линии — стреляй волнами',
    tutStep1Text: 'Каждая собранная линия запускает неоновую волну в поле соперника, сносит его ряды и снимает HP.',
    tutStep2Title: '2. Копи энергию — жми способности',
    tutStep2Text: 'Цветные кубики заряжают 4 бака энергии. Нажимай кнопки 1–4 внизу экрана, чтобы лечиться, морозить врага, бить метеорами или получать проникающих джокеров!',
    tutStep3Title: '3. Управление',
    tutStep3Text: '📱 Телефон: свайп влево/вправо — сдвиг, тап или свайп вверх — поворот, резкий свайп вниз — сброс.\n💻 ПК: стрелки, Пробел — сброс, клавиши 1–4 — способности.',
    tutCloseBtn: 'Понятно, в бой! ⚔️',
  },
  abilityNames: {
    heal: 'Лечение',
    mega_heal: 'Мега-лечение',
    wave_shield: 'Щит волн',
    vampire: 'Вампиризм',
    freeze: 'Заморозка',
    deep_freeze: 'Глубокий лёд',
    force_drop: 'Грави-удар',
    cryo_storm: 'Крио-шторм',
    destroy_cell: 'Метеоры',
    carpet_strike: 'Ковровый удар',
    laser_row: 'Лазерный срез',
    armageddon: 'Армагеддон',
    joker: 'Джокеры',
    joker_rain: 'Дождь джокеров',
    alchemy: 'Алхимия',
    energy_surge: 'Энерго-шторм',
    top_cleanse: 'Зачистка верха',
    gravity_compress: 'Компрессор',
    wave_reflect: 'Отражатель',
    phoenix_rebirth: 'Феникс',
    gravity_surge: 'Ускоритель',
    energy_steal: 'Кража энергии',
    ice_mirror: 'Ледяная стена',
    time_stop: 'Стоп-время',
    quick_shot: 'Импульс',
    garbage_push: 'Сдвиг снизу',
    double_wave: 'Двойной залп',
    nova_blast: 'Сверхновая',
    row_fill: 'Золотой ряд',
    energy_convert: 'Трансмутация',
    combo_spark: 'Искра комбо',
    golden_age: 'Золотой век',
  } as Record<string, string>,
};

export const EN_STRINGS: typeof RU_STRINGS = {
  title: 'NEON WAVE DUEL',
  subtitle: 'PvP Block Battler · waves, energy & abilities 1v1',
  you: 'YOU',
  opponent: 'RIVAL',
  bot: 'BOT',
  rage: '🔥 RAGE',
  comboPrefix: 'combo ×',
  frozenPrefix: '❄ FROZEN ',
  waitingForPartner: 'Waiting for opponent...',
  readyBtn: 'READY TO DUEL!',
  cancelReadyBtn: 'Cancel Ready',
  statusReady: 'Ready',
  statusNotReady: 'Not Ready',
  statusOffline: 'Offline',
  copiedLink: '✅ Link Copied!',
  copyLink: '📋 Copy Invite Link',
  countdownPrefix: 'Starting in ',
  pausedBanner: '⏸ Paused: opponent reconnecting',
  victory: 'VICTORY!',
  defeat: 'DEFEAT',
  draw: 'DRAW',
  reasonKoVictory: 'You crushed your opponent!',
  reasonKoDefeat: 'Your HP dropped to zero.',
  reasonForfeitVictory: 'Opponent left the match.',
  reasonForfeitDefeat: 'Connection to the room was lost.',
  reasonDraw: 'Both players fell at the same time!',
  rematchWaiting: 'Waiting for opponent to accept rematch...',
  rematchRequestedByOpponent: 'Opponent wants a rematch!',
  msgHeal: (who: string, amount: number) => `${who}: 🟩 heal +${amount}`,
  msgJokers: (who: string, count: number) => `${who}: 🟨 ${count} jokers!`,
  msgWaveShot: (who: string, pow: number) => `${who}: wave ×${pow}`,
  msgWaveCollide: '⚡ Waves collided!',
  msgFreeze: '❄ Controls frozen!',
  msgMeteor: '☄ Meteor strike!',
  msgImpact: (who: string, dmg: number, rows: number) =>
    `${who} hit −${dmg} HP, rows: ${rows}`,
  msgOverflow: (who: string, dmg: number) => `${who}: overflow −${dmg} HP`,
  msgAbilityUsed: (who: string, name: string) => `⚡ ${who}: ${name}!`,
  emptySlot: 'Empty',
  errRoomNotFound: 'Room with this code was not found',
  errRoomFull: 'This room is already full',
  errDisconnected: 'Disconnected from server, reconnecting...',
  callouts: ['', '', 'DOUBLE!', 'TRIPLE!', 'QUAD!'],
  ui: {
    btnInventory: '🎒 Deck',
    btnChests: '🎁 Chests',
    btnStats: '📊 Leagues',
    btnArena: '🏆 Ranked Arena / Coin Duel',
    btnCreateRoom: '⚔️ Create Room (Play with Friend)',
    divJoin: 'or join by code',
    btnJoin: 'Join',
    divSolo: 'solo mode & daily quests',
    btnBots: '🤖 Bots & Boss',
    btnQuests: '📋 Daily Quests',
    btnRematch: '🔄 Rematch',
    btnMenu: 'Main Menu',
    btnLeaveLobby: 'Leave Room',
    tutTitle: 'HOW TO PLAY (20 SEC)',
    tutStep1Title: '1. Clear lines to fire Neon Waves',
    tutStep1Text: 'Every cleared line launches a wave across the arena, destroying rival rows and dealing HP damage.',
    tutStep2Title: '2. Charge energy & cast Abilities',
    tutStep2Text: 'Colored blocks fill 4 energy tanks. Tap the 4 ability buttons at the bottom to heal, freeze, launch meteors, or spawn piercing jokers!',
    tutStep3Title: '3. Controls',
    tutStep3Text: '📱 Mobile: swipe left/right to move, tap or swipe up to rotate, flick down to hard drop.\n💻 PC: Arrow keys, Space to drop, keys 1–4 for abilities.',
    tutCloseBtn: 'Got it, let’s duel! ⚔️',
  },
  abilityNames: {
    heal: 'Heal',
    mega_heal: 'Mega Heal',
    wave_shield: 'Wave Shield',
    vampire: 'Vampire',
    freeze: 'Freeze',
    deep_freeze: 'Deep Freeze',
    force_drop: 'Gravity Slam',
    cryo_storm: 'Cryo Storm',
    destroy_cell: 'Meteors',
    carpet_strike: 'Carpet Strike',
    laser_row: 'Laser Slice',
    armageddon: 'Armageddon',
    joker: 'Jokers',
    joker_rain: 'Joker Rain',
    alchemy: 'Alchemy',
    energy_surge: 'Energy Surge',
    top_cleanse: 'Top Cleanse',
    gravity_compress: 'Compressor',
    wave_reflect: 'Wave Reflect',
    phoenix_rebirth: 'Phoenix',
    gravity_surge: 'Gravity Surge',
    energy_steal: 'Energy Heist',
    ice_mirror: 'Ice Wall',
    time_stop: 'Time Stop',
    quick_shot: 'Quick Pulse',
    garbage_push: 'Garbage Push',
    double_wave: 'Double Volley',
    nova_blast: 'Supernova',
    row_fill: 'Golden Row',
    energy_convert: 'Transmute',
    combo_spark: 'Combo Spark',
    golden_age: 'Golden Age',
  },
};

export type AppStrings = typeof RU_STRINGS;

let currentLang: Lang = detectInitialLang();

function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('nwd_lang');
    if (saved === 'ru' || saved === 'en') return saved;
    const nav = (navigator.language || 'ru').toLowerCase();
    return nav.startsWith('ru') || nav.startsWith('uk') || nav.startsWith('be') ? 'ru' : 'en';
  } catch {
    return 'ru';
  }
}

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    localStorage.setItem('nwd_lang', lang);
  } catch {
    // ignore
  }
}

export function getStrings(): AppStrings {
  return currentLang === 'en' ? EN_STRINGS : RU_STRINGS;
}

export function getAbilityDisplayName(abilityId: string, fallback: string): string {
  const dict = getStrings().abilityNames;
  return dict[abilityId] || fallback;
}
