/**
 * Полный двуязычный словарь интерфейса (RU / EN) для Яндекс Игр, CrazyGames и автономной версии.
 */
export type Lang = 'ru' | 'en';

export const RU_STRINGS = {
  title: 'NEON WAVE DUEL',
  pageTitle: 'NEON WAVE DUEL — Волновая Дуэль онлайн',
  subtitle: 'Волновая Дуэль · блоки, энергия и способности 1 на 1',
  you: 'ТЫ',
  youShort: 'Ты',
  opponent: 'СОПЕРНИК',
  opponentShort: 'Соперник',
  bot: 'БОТ',
  botShort: 'Бот',
  defaultPlayerName: 'Игрок',
  rage: '🔥 ЯРОСТЬ',
  comboPrefix: 'комбо ×',
  frozenPrefix: '❄ ЗАМОРОЖЕН ',
  frozenFloat: '❄ ЗАМОРОЗКА',
  overflowFloat: (dmg: number) => `ПЕРЕПОЛНЕНИЕ −${dmg}`,
  pauseLeft: (sec: number) => `Осталось: ${sec} сек.`,
  pingOffline: '🔴 офлайн',
  pingMs: (rtt: number) => `${rtt} мс`,
  waitingForPartner: 'Ожидание второго игрока...',
  readyBtn: 'ГОТОВ К БОЮ!',
  cancelReadyBtn: 'Отменить готовность',
  statusReady: 'Готов',
  statusNotReady: 'Не готов',
  statusOffline: 'Отключён',
  copiedLink: '✅ Ссылка скопирована!',
  copyLink: '📋 Скопировать ссылку',
  copyLinkPrompt: 'Скопируй ссылку и отправь другу:',
  shareTitle: 'NEON WAVE DUEL — Дуэль',
  shareText: (code: string) => `Заходи сыграть дуэль в NEON WAVE DUEL! Код: ${code}`,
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
  errEnterRoomCode: 'Введи 5-буквенный код комнаты',
  errChallenge: 'Ошибка вызова',
  errNoBossAttempts: 'Попытки на Босса закончились! Посмотри рекламу внизу.',
  errNotEnoughCoins: 'Недостаточно монет 🪙! Побеждай в матчах, чтобы заработать монеты.',
  callouts: ['', '', 'ДУБЛЬ!', 'ТРОЙКА!', 'ЧЕТВЁРКА!'] as readonly string[],

  // Динамические строки экранов
  profileStats: (icon: string, rating: number, level: number, wins: number, matches: number) =>
    `${icon} ${rating} 🏆 • Ур.${level} • ${wins}/${matches} побед`,
  deckBtn: (owned: number, total: number) => `🎒 Колода (${owned}/${total})`,
  leagueBannerTitle: (icon: string, name: string, rating: number) =>
    `${icon} Лига: ${name} (${rating} 🏆)`,
  yourBalance: (coins: number) => `Твой баланс: <b style="color:#fde047">${coins} 🪙</b>`,
  statsRating: (icon: string, rating: number, name: string) =>
    `🏆 Рейтинг: <b>${icon} ${rating}</b> (${name})`,
  statsWinrate: (pct: number, wins: number, losses: number) =>
    `📈 Побед: <b>${pct}%</b> (${wins}В / ${losses}П)`,
  statsStreak: (n: number) => `🔥 Серия побед: <b>${n}</b>`,
  statsBestStreak: (n: number) => `👑 Рекорд серии: <b>${n}</b>`,
  statsNoAbilities: 'Пока не использовано ни одной способности в матчах.',
  statsNoHistory: 'История матчей пока пуста.',
  statsHistoryResult: (res: 'win' | 'draw' | 'loss') =>
    res === 'win' ? '🏆 Победа' : res === 'draw' ? '🤝 Ничья' : '💀 Поражение',
  statsHistoryBet: (bet: number) => `Ставка ${bet} 🪙`,
  statsHistoryHp: (myHp: number, oppHp: number) => `Счёт HP: ${myHp} : ${oppHp}`,
  skinEquipped: 'Выбран ✓',
  skinEquip: 'Выбрать',
  bossAttempts: (rem: number) => `Попыток сегодня: ${rem}`,
  adAttemptsLeft: (left: number, max: number) =>
    `Доп. попытки за рекламу сегодня: ${left} из ${max}`,
  adWatching: (sec: number) => `🎬 Реклама идёт... (${sec} с)`,
  adWatchBtn: '🎬 Смотреть рекламу (+1 попытка)',
  questsBtnBadge: (cnt: number) => `📋 Задания (${cnt}!)`,
  questsDate: (dateUtc: string) => `День UTC: ${dateUtc} • Сброс в 00:00 UTC`,
  questProgress: (prog: number, target: number, coins: number, xp: number) =>
    `Прогресс: <b>${prog}/${target}</b> • Награда: <span style="color:#fde047">+${coins} 🪙</span> и <span style="color:#38bdf8">+${xp} XP</span>`,
  questClaimed: 'Получено ✓',
  questClaim: 'Забрать!',
  slotEnergy: (lv: number, cost: number) => `Ур.${lv} • ${cost} эн.`,
  levelShort: (lv: number) => `Ур.${lv}`,
  lockedInChests: '🔒 В сундуках',
  inSlot: (n: number) => `Слот ${n}`,
  toSlot: (n: number) => `В слот ${n}`,
  chestNewAbility: '✨ НОВАЯ СПОСОБНОСТЬ ОТКРЫТА!',
  chestDuplicate: (lv: number) => `⬆️ ДУБЛИКАТ: УРОВЕНЬ ПОВЫШЕН ДО ${lv}!`,
  chestMaxRefund: (coins: number) => `Макс. уровень! Возврат: +${coins} 🪙`,
  arenaMyChallenge: (bet: number) =>
    `📢 Твой вызов (ставка ${bet} 🪙) висит на доске — ждём соперника!`,
  arenaNoChallenges: 'Пока нет открытых вызовов. Нажми «📢 Вывесить вызов»!',
  arenaChallengeBet: (bet: number) =>
    `💰 Ставка Coin Duel: <b style="color:#fde047">${bet} 🪙</b> (банк ${bet * 2} 🪙)`,
  arenaChallengeFree: '⚔️ Рейтинговый бой без ставки',
  arenaAccept: '⚔️ Принять!',
  arenaYourChallenge: 'Твой вызов',
  arenaNoOnline: 'Сейчас кроме тебя никого нет в меню.',
  arenaInMatch: 'В бою...',
  arenaAvailable: 'Свободен для дуэли',
  arenaChallengeBtn: (bet: number) => (bet > 0 ? `⚔️ Вызвать (${bet} 🪙)` : '⚔️ Вызвать'),
  arenaSentChallenge: (name: string) =>
    `📨 Вызов отправлен игроку ${name}! Ожидаем ответа...`,
  incomingDuelLine: 'вызывает тебя на рейтинговую дуэль!',
  incomingDuelBet: (bet: number) =>
    `💰 Ставка Coin Duel: ${bet} 🪙 (банк ${bet * 2} 🪙)`,
  incomingDuelFree: '⚔️ Обычный рейтинговый бой (без ставки)',
  duelDeclined: (name: string) => `❌ Игрок ${name} отклонил вызов.`,
  resultCoins: (earned: number) => (earned > 0 ? `+${earned} 🪙 Монет` : '0 🪙'),
  resultRating: (sign: string, newR: number) => `🏆 Рейтинг: ${sign} (${newR})`,
  resultBetPot: (pot: number) => `💰 Выигрыш банка Coin Duel: ${pot} 🪙!`,
  resultBossLoot: (name: string, lv: number) =>
    `🪵 Трофей Босса Дня: ${name} (Ур.${lv})!`,
  leaderboardEmpty: 'Пока нет игроков в рейтинге.',
  leaderboardDuelBtn: '⚔️ Дуэль',

  // Статические data-i18n элементы в index.html
  ui: {
    btnInventory: '🎒 Колода',
    btnChests: '🎁 Сундуки',
    btnStats: '📊 Лиги',
    btnRun: '🌌 Неоновый Забег (Roguelike · 10 этажей)',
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

    // Lobby
    lobbyTitle: 'КОМНАТА ДУЭЛИ',
    lobbyCodeLabel: 'Код комнаты',
    lobbyCopyLink: '📋 Скопировать ссылку',
    lobbyBetLabel: 'Ставка дуэли (Coin Duel — победитель забирает 2× банк):',
    lobbyBetFree: 'Без ставки',
    lobbyPlayersLabel: 'Участники',
    lobbyReadyBtn: 'ГОТОВ К БОЮ!',

    // Inventory
    invTitle: '🎒 КОЛОДА И ИНВЕНТАРЬ',
    invHint: 'Выбери слот (1–4), затем нажми на способность ниже:',
    invCollectionLabel: 'Коллекция способностей',

    // Chests
    chestsTitle: '🎁 МАГАЗИН СУНДУКОВ',
    chestWoodenName: 'Деревянный',
    chestWoodenOdds: '75% Обычн • 20% Редк',
    chestSilverName: 'Серебряный',
    chestSilverOdds: '42% Редк • 15% Эпик',
    chestGoldName: 'Золотой',
    chestGoldOdds: '35% Эпик • 10% Легенд',
    chestLegendaryName: 'Легендарный',
    chestLegendaryOdds: '45% Эпик • 40% Легенд',
    skinsDivider: '🎨 Визуальные скины кубиков',

    // Bots
    botsTitle: '🤖 БОТЫ И БОСС ДНЯ',
    botEasyName: 'Лёгкий',
    botEasyDesc: 'Обучение • 100 HP',
    botEasyReward: 'Награда: +25 🪙',
    botMediumName: 'Средний',
    botMediumDesc: '4 способн. Ур.2 • 100 HP',
    botMediumReward: 'Награда: +25 🪙',
    botHardName: 'Сложный',
    botHardDesc: 'Rare/Epic Ур.3 • 100 HP',
    botHardReward: 'Награда: +25 🪙',
    botBossName: 'БОСС ДНЯ',
    botBossDesc: 'Легендарки Ур.4 • 120 HP',
    botBossReward: '+100 🪙 + 🪵 Сундук',
    botFightBtn: 'В бой',
    botBossFightBtn: 'Бой с Боссом',
    botAdPrompt: 'Нужна дополнительная попытка на Босса Дня?',
    botAdBtn: '🎬 Смотреть рекламу (+1 попытка)',

    // Quests
    questsTitle: '📋 ЗАДАНИЯ ДНЯ (UTC)',
    questsResetHint: 'Обновление каждый день в 00:00 UTC',

    // Arena
    arenaTitle: '🏆 АРЕНА И ДУЭЛИ',
    arenaBetLabel: 'Ставка вызова (Coin Duel — победитель забирает 2× банк):',
    arenaBetFree: 'Обычный',
    arenaBetPaid: 'Ставка',
    arenaPostBtn: '📢 Вывесить вызов',
    arenaCancelBtn: 'Снять мой вызов',
    arenaBotBtn: '🤖 С ботом',
    arenaOpenChallengesLabel: '📢 Открытые вызовы (нажми «Принять»):',
    arenaOnlineLabel: '🟢 Игроки онлайн (прямой вызов):',

    // Incoming Duel
    duelTitle: '⚔️ ВЫЗОВ НА ДУЭЛЬ!',
    duelAcceptBtn: '⚔️ Принять бой!',
    duelDeclineBtn: 'Отклонить',

    // Stats
    statsTitle: '📊 ЛИГИ И СТАТИСТИКА',
    statsLeaguesLabel: 'Рейтинговые лиги:',
    statsLeaderboardLabel: '🏆 Таблица лидеров сервера:',
    statsTopAbilitiesLabel: 'Топ используемых способностей:',
    statsHistoryLabel: 'История последних матчей:',

    // Run
    runTitle: '🌌 НЕОНОВЫЙ ЗАБЕГ',

    // Tutorial
    tutTitle: 'КАК ИГРАТЬ (20 СЕК)',
    tutStep1Title: '1. Собирай линии — стреляй волнами',
    tutStep1Text:
      'Каждая собранная линия запускает неоновую волну в поле соперника, сносит его ряды и снимает HP.',
    tutStep2Title: '2. Копи энергию — жми способности',
    tutStep2Text:
      'Цветные кубики заряжают 4 бака энергии. Нажимай кнопки 1–4 внизу экрана, чтобы лечиться, морозить врага, бить метеорами или получать проникающих джокеров!',
    tutStep3Title: '3. Управление',
    tutStep3Text:
      '📱 Телефон: свайп влево/вправо — сдвиг, тап или свайп вверх — поворот, резкий свайп вниз — сброс.\n💻 ПК: стрелки, Пробел — сброс, клавиши 1–4 — способности.',
    tutCloseBtn: 'Понятно, в бой! ⚔️',
  },

  placeholders: {
    inputName: 'Твой никнейм',
  },

  titles: {
    pingBadge: 'Задержка сети',
    btnSound: 'Звук и вибрация',
    btnLeaveMatch: 'Выйти в меню',
    btnAvatar: 'Сменить аватар',
    btnShareLink: 'Отправить ссылку',
    btnRankedBot: 'Рейтинговый бой с ботом твоей лиги',
  },

  rarities: {
    common: 'Обычная',
    rare: 'Редкая',
    epic: 'Эпическая',
    legendary: 'Легендарная',
  } as Record<string, string>,

  leagues: {
    bronze: 'Бронза',
    silver: 'Серебро',
    gold: 'Золото',
    platinum: 'Платина',
    diamond: 'Алмаз',
  } as Record<string, string>,

  skins: {
    classic: { name: 'Классика', desc: 'Чистые минималистичные блоки' },
    crystal: { name: '3D-Кристалл', desc: 'Объёмные блоки с 3D-гранями и бликом' },
    neon: { name: 'Неон', desc: 'Светящийся неоновый контур с тёмным центром' },
    cyber: { name: 'Кибер-Ядро', desc: 'Футуристичные блоки с ярким энерго-ядром' },
  } as Record<string, { name: string; desc: string }>,

  questTitles: {
    play_3_matches: 'Сыграй 3 матча в любом режиме',
    use_5_abilities: 'Используй способности 5 раз',
    win_2_matches: 'Одержи 2 победы (PvP или Бот)',
  } as Record<string, string>,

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

  abilityDescs: {
    heal: 'Восстанавливает 15 HP (работает в заморозке)',
    mega_heal: 'Восстанавливает 28 HP (работает в заморозке)',
    wave_shield: 'Гасит все летящие в тебя волны соперника и лечит 12 HP',
    vampire: 'Похищает 16 HP у соперника и передаёт тебе',
    top_cleanse: 'Стирает верхние 4 строки твоего поля, спасая от завала',
    gravity_compress: 'Схлопывает все пустые дыры в твоём стакане вниз',
    wave_reflect: 'Разворачивает все летящие в тебя волны обратно в соперника!',
    phoenix_rebirth: 'Очищает верхние 6 строк, снимает заморозку и лечит +25 HP',
    freeze: 'Замораживает управление соперника на 2.5 сек',
    deep_freeze: 'Замораживает управление соперника на 4.2 сек',
    force_drop: 'Мгновенно обрушивает фигуру соперника вниз и морозит на 1.5 сек',
    cryo_storm: 'Морозит соперника на 3.2 сек и сжигает по 12 энергии каждого цвета',
    gravity_surge: 'Ускоряет падение фигур соперника в 2.5× на 6 сек',
    energy_steal: 'Крадёт по 6 энергии каждого цвета у соперника и отдаёт тебе',
    ice_mirror: 'Гасит летящие в тебя волны и морозит соперника на 2.2 сек',
    time_stop: 'Замораживает соперника на 5.5 сек и обнуляет его комбо',
    destroy_cell: 'Уничтожает 5 случайных кубиков соперника',
    carpet_strike: 'Уничтожает 10 случайных кубиков соперника',
    laser_row: 'Стирает 2 самые заполненные строки соперника и наносит 8 урона',
    armageddon: 'Выпускает ударную волну ×3 и уничтожает 8 кубиков соперника',
    quick_shot: 'Мгновенно выпускает боевую волну ×1 в соперника',
    garbage_push: 'Подкидывает 1 мусорную строку снизу поля соперника',
    double_wave: 'Выпускает ударную волну ×2 и наносит 6 прямого урона',
    nova_blast: 'Стирает 3 полных ряда соперника, бьёт 6 метеорами и наносит 14 урона',
    joker: 'Даёт 2 проникающих джокера 1×1',
    joker_rain: 'Даёт 4 проникающих джокера 1×1 подряд',
    alchemy: 'Заполняет нижний ряд до 15/16 клеток под взрыв и даёт 1 джокер',
    energy_surge: 'Даёт 2 джокера 1×1 и заливает +14 энергии во все остальные баки',
    row_fill: 'Заполняет до 6 пустых клеток в самой нижней неполной строке',
    energy_convert: 'Заливает +12 энергии в зелёный, синий и красный баки',
    combo_spark: 'Повышает твоё комбо на +2 и даёт 2 проникающих джокера 1×1',
    golden_age: 'Даёт 5 проникающих джокеров 1×1 подряд и +10 энергии в другие баки',
  } as Record<string, string>,
};

export const EN_STRINGS: typeof RU_STRINGS = {
  title: 'NEON WAVE DUEL',
  pageTitle: 'NEON WAVE DUEL — Online Block Battler',
  subtitle: 'PvP Block Battler · waves, energy & abilities 1v1',
  you: 'YOU',
  youShort: 'You',
  opponent: 'RIVAL',
  opponentShort: 'Rival',
  bot: 'BOT',
  botShort: 'Bot',
  defaultPlayerName: 'Player',
  rage: '🔥 RAGE',
  comboPrefix: 'combo ×',
  frozenPrefix: '❄ FROZEN ',
  frozenFloat: '❄ FROZEN',
  overflowFloat: (dmg: number) => `OVERFLOW −${dmg}`,
  pauseLeft: (sec: number) => `Time left: ${sec}s`,
  pingOffline: '🔴 offline',
  pingMs: (rtt: number) => `${rtt} ms`,
  waitingForPartner: 'Waiting for opponent...',
  readyBtn: 'READY TO DUEL!',
  cancelReadyBtn: 'Cancel Ready',
  statusReady: 'Ready',
  statusNotReady: 'Not Ready',
  statusOffline: 'Offline',
  copiedLink: '✅ Link Copied!',
  copyLink: '📋 Copy Invite Link',
  copyLinkPrompt: 'Copy this link and send it to a friend:',
  shareTitle: 'NEON WAVE DUEL — 1v1 Duel',
  shareText: (code: string) => `Join me for a 1v1 duel in NEON WAVE DUEL! Room code: ${code}`,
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
  errEnterRoomCode: 'Enter a 5-letter room code',
  errChallenge: 'Challenge error',
  errNoBossAttempts: 'No Boss attempts left today! Watch an ad below for +1.',
  errNotEnoughCoins: 'Not enough coins 🪙! Win matches to earn more.',
  callouts: ['', '', 'DOUBLE!', 'TRIPLE!', 'QUAD!'],

  profileStats: (icon: string, rating: number, level: number, wins: number, matches: number) =>
    `${icon} ${rating} 🏆 • Lv.${level} • ${wins}/${matches} wins`,
  deckBtn: (owned: number, total: number) => `🎒 Deck (${owned}/${total})`,
  leagueBannerTitle: (icon: string, name: string, rating: number) =>
    `${icon} League: ${name} (${rating} 🏆)`,
  yourBalance: (coins: number) => `Your balance: <b style="color:#fde047">${coins} 🪙</b>`,
  statsRating: (icon: string, rating: number, name: string) =>
    `🏆 Rating: <b>${icon} ${rating}</b> (${name})`,
  statsWinrate: (pct: number, wins: number, losses: number) =>
    `📈 Winrate: <b>${pct}%</b> (${wins}W / ${losses}L)`,
  statsStreak: (n: number) => `🔥 Win Streak: <b>${n}</b>`,
  statsBestStreak: (n: number) => `👑 Best Streak: <b>${n}</b>`,
  statsNoAbilities: 'No abilities used in matches yet.',
  statsNoHistory: 'No match history yet.',
  statsHistoryResult: (res: 'win' | 'draw' | 'loss') =>
    res === 'win' ? '🏆 Victory' : res === 'draw' ? '🤝 Draw' : '💀 Defeat',
  statsHistoryBet: (bet: number) => `Bet ${bet} 🪙`,
  statsHistoryHp: (myHp: number, oppHp: number) => `HP Score: ${myHp} : ${oppHp}`,
  skinEquipped: 'Equipped ✓',
  skinEquip: 'Equip',
  bossAttempts: (rem: number) => `Attempts today: ${rem}`,
  adAttemptsLeft: (left: number, max: number) => `Bonus ad attempts today: ${left} of ${max}`,
  adWatching: (sec: number) => `🎬 Playing ad... (${sec}s)`,
  adWatchBtn: '🎬 Watch Ad (+1 Attempt)',
  questsBtnBadge: (cnt: number) => `📋 Quests (${cnt}!)`,
  questsDate: (dateUtc: string) => `UTC Day: ${dateUtc} • Resets at 00:00 UTC`,
  questProgress: (prog: number, target: number, coins: number, xp: number) =>
    `Progress: <b>${prog}/${target}</b> • Reward: <span style="color:#fde047">+${coins} 🪙</span> & <span style="color:#38bdf8">+${xp} XP</span>`,
  questClaimed: 'Claimed ✓',
  questClaim: 'Claim!',
  slotEnergy: (lv: number, cost: number) => `Lv.${lv} • ${cost} en.`,
  levelShort: (lv: number) => `Lv.${lv}`,
  lockedInChests: '🔒 In Chests',
  inSlot: (n: number) => `Slot ${n}`,
  toSlot: (n: number) => `Equip #${n}`,
  chestNewAbility: '✨ NEW ABILITY UNLOCKED!',
  chestDuplicate: (lv: number) => `⬆️ DUPLICATE: UPGRADED TO LV.${lv}!`,
  chestMaxRefund: (coins: number) => `Max Level! Refund: +${coins} 🪙`,
  arenaMyChallenge: (bet: number) =>
    `📢 Your challenge (bet ${bet} 🪙) is live — waiting for a rival!`,
  arenaNoChallenges: 'No open challenges yet. Click "📢 Post Challenge"!',
  arenaChallengeBet: (bet: number) =>
    `💰 Coin Duel Bet: <b style="color:#fde047">${bet} 🪙</b> (pot ${bet * 2} 🪙)`,
  arenaChallengeFree: '⚔️ Free Ranked Duel',
  arenaAccept: '⚔️ Accept!',
  arenaYourChallenge: 'Your challenge',
  arenaNoOnline: 'No other players in the lobby right now.',
  arenaInMatch: 'In match...',
  arenaAvailable: 'Available for duel',
  arenaChallengeBtn: (bet: number) => (bet > 0 ? `⚔️ Duel (${bet} 🪙)` : '⚔️ Duel'),
  arenaSentChallenge: (name: string) => `📨 Challenge sent to ${name}! Waiting for reply...`,
  incomingDuelLine: 'challenges you to a ranked duel!',
  incomingDuelBet: (bet: number) => `💰 Coin Duel Bet: ${bet} 🪙 (pot ${bet * 2} 🪙)`,
  incomingDuelFree: '⚔️ Free Ranked Duel (no bet)',
  duelDeclined: (name: string) => `❌ ${name} declined your challenge.`,
  resultCoins: (earned: number) => (earned > 0 ? `+${earned} 🪙 Coins` : '0 🪙'),
  resultRating: (sign: string, newR: number) => `🏆 Rating: ${sign} (${newR})`,
  resultBetPot: (pot: number) => `💰 Coin Duel Pot Won: ${pot} 🪙!`,
  resultBossLoot: (name: string, lv: number) => `🪵 Daily Boss Loot: ${name} (Lv.${lv})!`,
  leaderboardEmpty: 'No ranked players yet.',
  leaderboardDuelBtn: '⚔️ Duel',

  ui: {
    btnInventory: '🎒 Deck',
    btnChests: '🎁 Chests',
    btnStats: '📊 Leagues',
    btnRun: '🌌 Neon Run (Roguelike · 10 Floors)',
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

    // Lobby
    lobbyTitle: 'DUEL ROOM',
    lobbyCodeLabel: 'Room Code',
    lobbyCopyLink: '📋 Copy Invite Link',
    lobbyBetLabel: 'Duel Bet (Coin Duel — winner takes 2× pot):',
    lobbyBetFree: 'No Bet',
    lobbyPlayersLabel: 'Players',
    lobbyReadyBtn: 'READY TO DUEL!',

    // Inventory
    invTitle: '🎒 DECK & INVENTORY',
    invHint: 'Select a slot (1–4), then tap an ability below:',
    invCollectionLabel: 'Ability Collection',

    // Chests
    chestsTitle: '🎁 CHEST SHOP',
    chestWoodenName: 'Wooden',
    chestWoodenOdds: '75% Common • 20% Rare',
    chestSilverName: 'Silver',
    chestSilverOdds: '42% Rare • 15% Epic',
    chestGoldName: 'Gold',
    chestGoldOdds: '35% Epic • 10% Legend',
    chestLegendaryName: 'Legendary',
    chestLegendaryOdds: '45% Epic • 40% Legend',
    skinsDivider: '🎨 Block Skins',

    // Bots
    botsTitle: '🤖 BOTS & DAILY BOSS',
    botEasyName: 'Easy',
    botEasyDesc: 'Training • 100 HP',
    botEasyReward: 'Reward: +25 🪙',
    botMediumName: 'Medium',
    botMediumDesc: '4 abilities Lv.2 • 100 HP',
    botMediumReward: 'Reward: +25 🪙',
    botHardName: 'Hard',
    botHardDesc: 'Rare/Epic Lv.3 • 100 HP',
    botHardReward: 'Reward: +25 🪙',
    botBossName: 'DAILY BOSS',
    botBossDesc: 'Legendaries Lv.4 • 120 HP',
    botBossReward: '+100 🪙 + 🪵 Chest',
    botFightBtn: 'Fight',
    botBossFightBtn: 'Fight Boss',
    botAdPrompt: 'Need an extra attempt for the Daily Boss?',
    botAdBtn: '🎬 Watch Ad (+1 Attempt)',

    // Quests
    questsTitle: '📋 DAILY QUESTS (UTC)',
    questsResetHint: 'Resets every day at 00:00 UTC',

    // Arena
    arenaTitle: '🏆 ARENA & DUELS',
    arenaBetLabel: 'Challenge Bet (Coin Duel — winner takes 2× pot):',
    arenaBetFree: 'Free',
    arenaBetPaid: 'Bet',
    arenaPostBtn: '📢 Post Challenge',
    arenaCancelBtn: 'Cancel Challenge',
    arenaBotBtn: '🤖 Vs Bot',
    arenaOpenChallengesLabel: '📢 Open Challenges (tap Accept):',
    arenaOnlineLabel: '🟢 Online Players (direct duel):',

    // Incoming Duel
    duelTitle: '⚔️ DUEL CHALLENGE!',
    duelAcceptBtn: '⚔️ Accept Duel!',
    duelDeclineBtn: 'Decline',

    // Stats
    statsTitle: '📊 LEAGUES & STATS',
    statsLeaguesLabel: 'Ranked Leagues:',
    statsLeaderboardLabel: '🏆 Server Leaderboard:',
    statsTopAbilitiesLabel: 'Most Used Abilities:',
    statsHistoryLabel: 'Recent Match History:',

    // Run
    runTitle: '🌌 NEON RUN',

    // Tutorial
    tutTitle: 'HOW TO PLAY (20 SEC)',
    tutStep1Title: '1. Clear lines to fire Neon Waves',
    tutStep1Text:
      'Every cleared line launches a wave across the arena, destroying rival rows and dealing HP damage.',
    tutStep2Title: '2. Charge energy & cast Abilities',
    tutStep2Text:
      'Colored blocks fill 4 energy tanks. Tap the 4 ability buttons at the bottom to heal, freeze, launch meteors, or spawn piercing jokers!',
    tutStep3Title: '3. Controls',
    tutStep3Text:
      '📱 Mobile: swipe left/right to move, tap or swipe up to rotate, flick down to hard drop.\n💻 PC: Arrow keys, Space to drop, keys 1–4 for abilities.',
    tutCloseBtn: 'Got it, let’s duel! ⚔️',
  },

  placeholders: {
    inputName: 'Your nickname',
  },

  titles: {
    pingBadge: 'Network latency',
    btnSound: 'Sound & vibration',
    btnLeaveMatch: 'Back to menu',
    btnAvatar: 'Change avatar',
    btnShareLink: 'Share link',
    btnRankedBot: 'Ranked match vs league bot',
  },

  rarities: {
    common: 'Common',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
  },

  leagues: {
    bronze: 'Bronze',
    silver: 'Silver',
    gold: 'Gold',
    platinum: 'Platinum',
    diamond: 'Diamond',
  },

  skins: {
    classic: { name: 'Classic', desc: 'Clean minimalist blocks' },
    crystal: { name: '3D Crystal', desc: 'Beveled 3D blocks with specular shine' },
    neon: { name: 'Neon', desc: 'Glowing neon outline with dark core' },
    cyber: { name: 'Cyber Core', desc: 'Futuristic blocks with bright energy core' },
  },

  questTitles: {
    play_3_matches: 'Play 3 matches in any mode',
    use_5_abilities: 'Use abilities 5 times',
    win_2_matches: 'Win 2 matches (PvP or Bot)',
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

  abilityDescs: {
    heal: 'Restores 15 HP (works while frozen)',
    mega_heal: 'Restores 28 HP (works while frozen)',
    wave_shield: 'Cancels all incoming rival waves and heals 12 HP',
    vampire: 'Steals 16 HP from your rival and heals you',
    top_cleanse: 'Clears the top 4 rows of your board to prevent overflow',
    gravity_compress: 'Collapses all empty holes in your stack downward',
    wave_reflect: 'Reflects all incoming rival waves back at them!',
    phoenix_rebirth: 'Clears top 6 rows, removes freeze, and heals +25 HP',
    freeze: 'Freezes rival controls for 2.5 sec',
    deep_freeze: 'Freezes rival controls for 4.2 sec',
    force_drop: 'Instantly slams rival piece down and freezes for 1.5 sec',
    cryo_storm: 'Freezes rival for 3.2 sec and drains 12 energy of each color',
    gravity_surge: 'Speeds up rival piece drop by 2.5× for 6 sec',
    energy_steal: 'Steals 6 energy of each color from your rival',
    ice_mirror: 'Cancels incoming waves and freezes rival for 2.2 sec',
    time_stop: 'Freezes rival for 5.5 sec and resets their combo',
    destroy_cell: 'Destroys 5 random blocks on rival board',
    carpet_strike: 'Destroys 10 random blocks on rival board',
    laser_row: 'Clears rival’s 2 fullest rows and deals 8 HP damage',
    armageddon: 'Launches a ×3 shockwave and destroys 8 rival blocks',
    quick_shot: 'Instantly launches a ×1 battle wave at your rival',
    garbage_push: 'Pushes 1 garbage row from the bottom of rival board',
    double_wave: 'Launches a ×2 wave and deals 6 direct HP damage',
    nova_blast: 'Clears 3 rival rows, drops 6 meteors, and deals 14 damage',
    joker: 'Grants 2 piercing 1×1 jokers',
    joker_rain: 'Grants 4 piercing 1×1 jokers in a row',
    alchemy: 'Fills bottom row to 15/16 blocks and grants 1 joker',
    energy_surge: 'Grants 2 jokers and +14 energy to all other tanks',
    row_fill: 'Fills up to 6 empty cells in the lowest incomplete row',
    energy_convert: 'Adds +12 energy to green, blue, and red tanks',
    combo_spark: 'Boosts your combo by +2 and grants 2 piercing jokers',
    golden_age: 'Grants 5 piercing jokers in a row and +10 energy to other tanks',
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

export function getAbilityDisplayDesc(abilityId: string, fallback: string): string {
  const dict = getStrings().abilityDescs;
  return dict[abilityId] || fallback;
}

export function getLeagueDisplayName(leagueId: string, fallback: string): string {
  const dict = getStrings().leagues;
  return dict[leagueId] || fallback;
}

export function getSkinDisplay(
  skinId: string,
  fallbackName: string,
  fallbackDesc: string
): { name: string; desc: string } {
  const entry = getStrings().skins[skinId];
  return entry ?? { name: fallbackName, desc: fallbackDesc };
}

export function getQuestDisplayTitle(questId: string, fallback: string): string {
  return getStrings().questTitles[questId] || fallback;
}
