import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMessage } from '@dual-tetris/core';
import { createDualTetrisServer, type DualTetrisServer } from '../apps/server/src/server.js';

class TestWsClient {
  public ws: WebSocket;
  public messages: ServerMessage[] = [];
  private listeners: Array<(msg: ServerMessage) => void> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on('message', (raw) => {
      const parsed = JSON.parse(raw.toString()) as ServerMessage;
      this.messages.push(parsed);
      for (const l of this.listeners.slice()) {
        l(parsed);
      }
    });
  }

  static async connect(port: number): Promise<TestWsClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?v=1`);
      const client = new TestWsClient(ws);
      ws.once('open', () => resolve(client));
      ws.once('error', reject);
    });
  }

  send(data: unknown): void {
    this.ws.send(JSON.stringify(data));
  }

  waitFor<T extends ServerMessage['type']>(
    type: T,
    predicate?: (msg: Extract<ServerMessage, { type: T }>) => boolean,
    timeoutMs = 5000
  ): Promise<Extract<ServerMessage, { type: T }>> {
    for (const existing of this.messages) {
      if (existing.type === type) {
        const typed = existing as Extract<ServerMessage, { type: T }>;
        if (!predicate || predicate(typed)) {
          return Promise.resolve(typed);
        }
      }
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timeout waiting for message type: ${type}`));
      }, timeoutMs);

      const handler = (msg: ServerMessage) => {
        if (msg.type === type) {
          const typed = msg as Extract<ServerMessage, { type: T }>;
          if (!predicate || predicate(typed)) {
            cleanup();
            resolve(typed);
          }
        }
      };

      const cleanup = () => {
        clearTimeout(timer);
        const idx = this.listeners.indexOf(handler);
        if (idx !== -1) this.listeners.splice(idx, 1);
      };

      this.listeners.push(handler);
    });
  }

  close(): void {
    this.ws.close();
  }
}

describe('Интеграционные и нагрузочные тесты сервера DUAL TETRIS', () => {
  let server: DualTetrisServer | null = null;

  afterEach(async () => {
    if (server) {
      await server.close();
      server = null;
    }
  });

  it('Два клиента создают комнату, играют матч со скриптовым вводом до победы и делают реванш', async () => {
    // Для быстрого теста ставим maxHp: 30 и overflowDamage: 15
    server = createDualTetrisServer({
      maxHp: 30,
      overflowDamage: 15,
      maxInputsPerSec: 200,
    });
    const port = await server.listen(0, '127.0.0.1');

    const c1 = await TestWsClient.connect(port);
    const c2 = await TestWsClient.connect(port);

    // 1. Создание комнаты
    c1.send({ type: 'create_room', name: 'Муж' });
    const roomCreated = await c1.waitFor('room');
    expect(roomCreated.code).toHaveLength(5);
    expect(roomCreated.youIndex).toBe(0);

    // 2. Вход второго игрока
    c2.send({ type: 'join_room', code: roomCreated.code, name: 'Жена' });
    const roomJoined = await c2.waitFor('room', (r) => r.players.length === 2);
    expect(roomJoined.youIndex).toBe(1);

    // 3. Оба нажимают «Готов»
    c1.send({ type: 'ready', value: true });
    c2.send({ type: 'ready', value: true });

    const matchStart1 = await c1.waitFor('match_start', undefined, 6000);
    const matchStart2 = await c2.waitFor('match_start', undefined, 6000);
    expect(matchStart1.seed).toBe(matchStart2.seed);

    // 4. Игрок 1 быстро сбрасывает фигуры по центру, вызывая переполнение до победы игрока 2
    for (let seq = 1; seq <= 35; seq++) {
      c1.send({ type: 'input', seq, a: 'HD' });
    }

    const matchEnd1 = await c1.waitFor('match_end', undefined, 5000);
    const matchEnd2 = await c2.waitFor('match_end', undefined, 5000);
    expect(matchEnd1.winner).toBe(1);
    expect(matchEnd2.winner).toBe(1);
    expect(matchEnd1.reason).toBe('ko');

    // 5. Проверка реванша
    c1.messages.length = 0;
    c2.messages.length = 0;

    c1.send({ type: 'rematch' });
    c2.send({ type: 'rematch' });

    const rematchStart1 = await c1.waitFor('match_start', undefined, 5000);
    const rematchStart2 = await c2.waitFor('match_start', undefined, 5000);
    expect(rematchStart1.seed).toBe(rematchStart2.seed);

    c1.close();
    c2.close();
  });

  it('Обрыв связи ставит матч на паузу, переподключение по sessionToken возвращает в игру, а невалидные команды игнорируются', async () => {
    server = createDualTetrisServer({
      reconnectTimeoutSec: 15,
    });
    const port = await server.listen(0, '127.0.0.1');

    const c1 = await TestWsClient.connect(port);
    const c2 = await TestWsClient.connect(port);

    c1.send({ type: 'create_room', name: 'P1' });
    const r1 = await c1.waitFor('room');
    const p1Token = r1.sessionToken;

    c2.send({ type: 'join_room', code: r1.code, name: 'P2' });
    await c2.waitFor('room', (r) => r.players.length === 2);

    c1.send({ type: 'ready', value: true });
    c2.send({ type: 'ready', value: true });

    await c1.waitFor('match_start', undefined, 6000);
    await c2.waitFor('match_start', undefined, 6000);

    // Попытка отправить мусор или невалидные команды
    c1.ws.send('not-a-json');
    c1.send({ type: 'unknown_command', hack: 999 });
    c1.send({ type: 'input', seq: -5, a: 'TELEPORT' });

    // Имитируем обрыв связи у c1
    c1.close();

    const pausedRoom = await c2.waitFor('room', (r) => r.paused === true, 3000);
    expect(pausedRoom.paused).toBe(true);

    // Переподключение c1 с тем же sessionToken
    const c1Reconnected = await TestWsClient.connect(port);
    c1Reconnected.send({
      type: 'join_room',
      code: r1.code,
      sessionToken: p1Token,
    });

    const resumedRoom = await c2.waitFor('room', (r) => r.paused === false, 3000);
    expect(resumedRoom.paused).toBe(false);
    const reconnectedSnap = await c1Reconnected.waitFor('snapshot', undefined, 3000);
    expect(reconnectedSnap.hp).toEqual([100, 100]);

    c1Reconnected.close();
    c2.close();
  });

  it('Нагрузочный тест: сервер держит 50 одновременных матчей без деградации тика', async () => {
    server = createDualTetrisServer();
    const port = await server.listen(0, '127.0.0.1');

    const clients: TestWsClient[] = [];
    for (let i = 0; i < 50; i++) {
      const client = await TestWsClient.connect(port);
      client.send({ type: 'start_bot_match', name: `Player_${i}` });
      clients.push(client);
    }

    await Promise.all(clients.map((c) => c.waitFor('match_start', undefined, 5000)));
    expect(server.rooms.size).toBe(50);

    // Замеряем скорость обработки тиков в течение ~400 мс при активном вводе всех 50 матчей
    const t0 = performance.now();
    for (let step = 1; step <= 5; step++) {
      for (const c of clients) {
        c.send({ type: 'input', seq: step, a: step % 2 === 0 ? 'L' : 'R' });
      }
      await new Promise((r) => setTimeout(r, 60));
    }
    const elapsed = performance.now() - t0;

    // Проверяем, что все 50 матчей продвинулись по тикам без зависаний
    for (const room of server.rooms.values()) {
      expect(room.match).not.toBeNull();
      expect(room.match!.tick).toBeGreaterThanOrEqual(5);
    }
    expect(elapsed).toBeLessThan(1500);

    for (const c of clients) {
      c.close();
    }
  });

  it('Фаза 1А и 1Б по WebSocket: передача энергии и слотов, ручная активация способности, защита от дублей requestId и переподключение', async () => {
    server = createDualTetrisServer();
    const port = await server.listen(0, '127.0.0.1');

    const c1 = await TestWsClient.connect(port);
    const c2 = await TestWsClient.connect(port);

    c1.send({ type: 'create_room', name: 'P1' });
    const created = await c1.waitFor('room');
    const p1Token = created.sessionToken;

    c2.send({ type: 'join_room', code: created.code, name: 'P2' });
    await c2.waitFor('room', (r) => r.players.length === 2);

    c1.send({ type: 'ready', value: true });
    c2.send({ type: 'ready', value: true });

    await c1.waitFor('match_start', undefined, 6000);
    await c2.waitFor('match_start', undefined, 6000);

    // 1. Попытка активировать способность при 0 энергии возвращает ошибку NOT_ENOUGH_ENERGY
    c1.send({ type: 'activate_ability', slotIndex: 1, requestId: 'ws-req-0' });
    const errMsg = await c1.waitFor('error', (e) => e.code === 'NOT_ENOUGH_ENERGY');
    expect(errMsg.code).toBe('NOT_ENOUGH_ENERGY');

    // 2. Начислим игроку 0 на сервере 40 синей энергии и активируем слот 1 (Заморозка, цена 20)
    const room = server.rooms.get(created.code)!;
    room.match!.players[0].energy.blue = 40;

    c1.messages.length = 0;
    c2.messages.length = 0;

    c1.send({ type: 'activate_ability', slotIndex: 1, requestId: 'ws-freeze-1' });
    // Повторная отправка того же requestId
    c1.send({ type: 'activate_ability', slotIndex: 1, requestId: 'ws-freeze-1' });

    const snap1 = await c1.waitFor(
      'snapshot',
      (s) => s.events.some((ev) => ev.type === 'ability_activated'),
      3000
    );
    const snap2 = await c2.waitFor(
      'snapshot',
      (s) => s.events.some((ev) => ev.type === 'ability_activated'),
      3000
    );

    // Энергия списалась ровно один раз (40 - 20 = 20), а игрок 2 заморожен
    expect(snap1.energy[0].blue).toBe(20);
    expect(snap2.freeze[1]).toBeGreaterThan(2.0);

    // 3. Проверка сохранения энергии и слотов при переподключении
    c1.close();
    await c2.waitFor('room', (r) => r.paused === true, 3000);

    const c1Re = await TestWsClient.connect(port);
    c1Re.send({ type: 'join_room', code: created.code, sessionToken: p1Token });
    const reSnap = await c1Re.waitFor('snapshot', undefined, 3000);
    expect(reSnap.energy[0].blue).toBe(20);
    expect(reSnap.abilities[0]).toHaveLength(4);
    expect(reSnap.abilities[0][1].abilityId).toBe('freeze');

    c1Re.close();
    c2.close();
  });

  it('Фаза 2 по WebSocket: профиль игрока, открытие сундуков с защитой от дублей requestId, экипировка колоды и награда монетами за матч', async () => {
    server = createDualTetrisServer({
      maxHp: 15,
      overflowDamage: 15,
    });
    const port = await server.listen(0, '127.0.0.1');

    const c1 = await TestWsClient.connect(port);
    const c2 = await TestWsClient.connect(port);

    // 1. Авторизация гостевого профиля (стартовый баланс 150 монет и 4 базовые способности)
    c1.send({ type: 'auth_profile', playerId: 'test_husband_1', name: 'Муж', avatar: '👑' });
    const profMsg = await c1.waitFor('profile');
    expect(profMsg.profile.coins).toBe(150);
    expect(Object.keys(profMsg.profile.ownedAbilities)).toEqual([
      'heal',
      'freeze',
      'destroy_cell',
      'joker',
    ]);

    // 2. Открытие деревянного сундука (100 монет) + проверка идемпотентности по requestId
    c1.send({ type: 'open_chest', chestId: 'wooden', requestId: 'chest-req-1' });
    c1.send({ type: 'open_chest', chestId: 'wooden', requestId: 'chest-req-1' });

    const opened = await c1.waitFor('chest_opened');
    expect(opened.profile.coins).toBe(50);
    expect(opened.reward.coinsRemaining).toBe(50);
    expect(opened.profile.ownedAbilities[opened.reward.abilityId]).toBeDefined();

    // 3. Экипировка выпавшей способности в слот 0
    const newLoadout: [string | null, string | null, string | null, string | null] = [
      opened.reward.abilityId,
      'freeze',
      'destroy_cell',
      'joker',
    ];
    c1.messages.length = 0;
    c1.send({ type: 'equip_loadout', loadout: newLoadout });
    const updatedProf = await c1.waitFor('profile');
    expect(updatedProf.profile.loadout[0]).toBe(opened.reward.abilityId);

    // 4. Попытка экипировать несуществующую/закрытую способность отклоняется
    c1.send({
      type: 'equip_loadout',
      loadout: ['non_existent_ability', 'freeze', 'destroy_cell', 'joker'],
    });
    const equipErr = await c1.waitFor('error', (e) => e.code === 'ABILITY_NOT_OWNED');
    expect(equipErr.code).toBe('ABILITY_NOT_OWNED');

    // 5. Проведение PvP-матча и проверка начисления монет (+60 победителю, +15 проигравшему)
    c2.send({ type: 'auth_profile', playerId: 'test_wife_1', name: 'Жена', avatar: '🦊' });
    await c2.waitFor('profile');

    c1.send({ type: 'create_room', name: 'Муж', playerId: 'test_husband_1' });
    const roomCreated = await c1.waitFor('room');
    c2.send({ type: 'join_room', code: roomCreated.code, name: 'Жена', playerId: 'test_wife_1' });
    await c2.waitFor('room', (r) => r.players.length === 2);

    c1.send({ type: 'ready', value: true });
    c2.send({ type: 'ready', value: true });

    await c1.waitFor('match_start', undefined, 6000);
    await c2.waitFor('match_start', undefined, 6000);

    // Игрок 2 переполняет поле -> Игрок 1 побеждает
    for (let seq = 1; seq <= 20; seq++) {
      c2.send({ type: 'input', seq, a: 'HD' });
    }

    const end1 = await c1.waitFor('match_end', undefined, 5000);
    expect(end1.winner).toBe(0);
    expect(end1.coinsEarned).toEqual([50, 10]);
    expect(server.store.getOrCreateProfile('test_husband_1').coins).toBe(50 + 50);
    expect(server.store.getOrCreateProfile('test_wife_1').coins).toBe(150 + 10);

    c1.close();
    c2.close();
  });

  it('Фаза 3 по WebSocket: уровни ботов, лимит попыток на Босса, Rewarded Ad (+1 попытка), трофейный сундук Босса и ежедневные задания', async () => {
    server = createDualTetrisServer();
    const port = await server.listen(0, '127.0.0.1');

    const c1 = await TestWsClient.connect(port);
    c1.send({ type: 'auth_profile', playerId: 'phase3_hero', name: 'Герой' });
    const initProf = await c1.waitFor('profile');
    expect(initProf.profile.daily.bossAttemptsRemaining).toBe(3);

    // 1. Потратим все 3 бесплатные попытки на Босса
    for (let attempt = 1; attempt <= 3; attempt++) {
      c1.messages.length = 0;
      c1.send({
        type: 'start_bot_match',
        name: 'Герой',
        playerId: 'phase3_hero',
        difficulty: 'boss',
      });
      await c1.waitFor('match_start');
      const snap = await c1.waitFor('snapshot');
      // Проверим, что у Босса (игрок 1) 120 HP
      expect(snap.maxHp?.[1]).toBe(120);
      expect(snap.hp[1]).toBe(120);
      c1.send({ type: 'leave' });
    }

    // 2. 4-я попытка на Босса должна вернуть ошибку NO_BOSS_ATTEMPTS
    c1.messages.length = 0;
    c1.send({
      type: 'start_bot_match',
      name: 'Герой',
      playerId: 'phase3_hero',
      difficulty: 'boss',
    });
    const noAttErr = await c1.waitFor('error', (e) => e.code === 'NO_BOSS_ATTEMPTS');
    expect(noAttErr.code).toBe('NO_BOSS_ATTEMPTS');

    // 3. Просмотр Rewarded Ad восстанавливает +1 попытку (повтор с тем же requestId идемпотентен)
    c1.messages.length = 0;
    c1.send({ type: 'watch_rewarded_ad', requestId: 'ad-req-1' });
    c1.send({ type: 'watch_rewarded_ad', requestId: 'ad-req-1' });
    const profAfterAd = await c1.waitFor('profile');
    expect(profAfterAd.profile.daily.bossAttemptsRemaining).toBe(1);
    expect(profAfterAd.profile.daily.adAttemptsUsedToday).toBe(1);

    // 4. Побеждаем Босса на полученной попытке и получаем +100 монет, +80 XP и трофейный сундук!
    c1.messages.length = 0;
    c1.send({
      type: 'start_bot_match',
      name: 'Герой',
      playerId: 'phase3_hero',
      difficulty: 'boss',
    });
    const roomMsg = await c1.waitFor('room');
    await c1.waitFor('match_start');

    const activeRoom = server.rooms.get(roomMsg.code)!;
    // Обнулим HP Босса, чтобы зафиксировать победу игрока 0 в ближайший тик
    activeRoom.match!.players[1].hp = 0;

    const endMsg = await c1.waitFor('match_end', undefined, 3000);
    expect(endMsg.winner).toBe(0);
    expect(endMsg.coinsEarned?.[0]).toBe(100);
    expect(endMsg.xpEarned?.[0]).toBe(80);
    expect(endMsg.bonusChestReward).toBeDefined();

    // 5. Проверим выполнение и получение награды за ежедневное задание
    const profNow = server.store.getOrCreateProfile('phase3_hero');
    const qPlay = profNow.daily.quests.find((q) => q.id === 'play_3_matches')!;
    // Доведём прогресс до 3/3
    server.store.recordMatchResult(['phase3_hero', undefined], 0, true, 'easy');
    server.store.recordMatchResult(['phase3_hero', undefined], 0, true, 'easy');

    c1.messages.length = 0;
    c1.send({
      type: 'claim_daily_quest',
      questId: 'play_3_matches',
      requestId: 'claim-q1',
    });
    const claimedProf = await c1.waitFor('profile');
    const claimedQuest = claimedProf.profile.daily.quests.find((q) => q.id === 'play_3_matches')!;
    expect(claimedQuest.claimed).toBe(true);
    expect(claimedProf.profile.xp).toBeGreaterThanOrEqual(80 + qPlay.rewardXp);

    c1.close();
  });

  it('Фаза 4 по WebSocket: автоподбор соперника (Matchmaking), Coin Duel со ставкой монетами (2x банк победителю), рейтинг Elo и история матчей', async () => {
    server = createDualTetrisServer({
      maxHp: 15,
      overflowDamage: 15,
    });
    const port = await server.listen(0, '127.0.0.1');

    const c1 = await TestWsClient.connect(port);
    const c2 = await TestWsClient.connect(port);

    c1.send({ type: 'auth_profile', playerId: 'duel_p1', name: 'Гладиатор 1' });
    c2.send({ type: 'auth_profile', playerId: 'duel_p2', name: 'Гладиатор 2' });
    const p1Init = await c1.waitFor('profile');
    const p2Init = await c2.waitFor('profile');
    expect(p1Init.profile.rating).toBe(500);
    expect(p1Init.profile.league).toBe('bronze');
    expect(p1Init.profile.coins).toBe(150);
    expect(p2Init.profile.coins).toBe(150);

    // 1. Попытка поставить больше монет, чем есть на балансе (500 > 150), отклоняется
    c1.send({ type: 'find_match', bet: 500, name: 'Гладиатор 1', playerId: 'duel_p1' });
    const betErr = await c1.waitFor('error', (e) => e.code === 'NOT_ENOUGH_COINS_FOR_BET');
    expect(betErr.code).toBe('NOT_ENOUGH_COINS_FOR_BET');

    // 2. Оба игрока встают в поиск Coin Duel со ставкой 100 монет -> мгновенный матч!
    c1.messages.length = 0;
    c2.messages.length = 0;
    c1.send({ type: 'find_match', bet: 100, name: 'Гладиатор 1', playerId: 'duel_p1' });
    const mmStatus = await c1.waitFor('matchmaking_status');
    expect(mmStatus.searching).toBe(true);
    expect(mmStatus.bet).toBe(100);

    c2.send({ type: 'find_match', bet: 100, name: 'Гладиатор 2', playerId: 'duel_p2' });
    await c1.waitFor('match_start');
    await c2.waitFor('match_start');

    // Ставка 100 монет списана в резерв у обоих (осталось по 50)
    expect(server.store.getOrCreateProfile('duel_p1').coins).toBe(50);
    expect(server.store.getOrCreateProfile('duel_p2').coins).toBe(50);

    // 3. Игрок 2 проигрывает -> Игрок 1 забирает весь банк 200 монет (итого 250) и +16 рейтинга (516)!
    for (let seq = 1; seq <= 20; seq++) {
      c2.send({ type: 'input', seq, a: 'HD' });
    }

    const end1 = await c1.waitFor('match_end', undefined, 5000);
    expect(end1.winner).toBe(0);
    expect(end1.betPot).toBe(200);
    expect(end1.coinsEarned).toEqual([200, 0]);
    expect(end1.ratingDelta).toEqual([16, -16]);
    expect(end1.newRating).toEqual([516, 484]);

    const p1After = server.store.getOrCreateProfile('duel_p1');
    const p2After = server.store.getOrCreateProfile('duel_p2');
    expect(p1After.coins).toBe(250);
    expect(p2After.coins).toBe(50);
    expect(p1After.stats.currentStreak).toBe(1);
    expect(p1After.stats.bestStreak).toBe(1);
    expect(p1After.matchHistory).toHaveLength(1);
    expect(p1After.matchHistory[0].bet).toBe(100);
    expect(p1After.matchHistory[0].coinsDelta).toBe(100); // чистая прибыль +100

    // 4. Покупка и экипировка визуального скина кубиков (3D-Кристалл за 300 монет -> сначала добавим 50 монет) + Таблица лидеров
    server.store.refundBet('duel_p1', 50, 'test_topup');
    c1.messages.length = 0;
    c1.send({ type: 'buy_or_equip_skin', skinId: 'crystal', requestId: 'skin-req-1' });
    c1.send({ type: 'buy_or_equip_skin', skinId: 'crystal', requestId: 'skin-req-1' });
    const skinProf = await c1.waitFor('profile');
    expect(skinProf.profile.equippedSkin).toBe('crystal');
    expect(skinProf.profile.ownedSkins).toContain('crystal');
    expect(skinProf.profile.coins).toBe(300 - 300);

    c1.send({ type: 'get_leaderboard' });
    const lbMsg = await c1.waitFor('leaderboard');
    expect(lbMsg.entries.length).toBeGreaterThanOrEqual(2);
    expect(lbMsg.entries[0].playerId).toBe('duel_p1');
    expect(lbMsg.entries[0].rating).toBe(516);
    expect(lbMsg.entries[0].online).toBe(true);

    // 5. Проверка Доски открытых вызовов и Прямого вызова на дуэль (Direct Duel) из Таблицы лидеров
    server.store.refundBet('duel_p1', 50, 'test_duel_stake');
    c1.messages.length = 0;
    c2.messages.length = 0;
    c1.send({ type: 'send_direct_duel', targetPlayerId: 'duel_p2', bet: 50 });
    const incoming = await c2.waitFor('incoming_duel');
    expect(incoming.challenge.hostPlayerId).toBe('duel_p1');
    expect(incoming.challenge.bet).toBe(50);

    // Игрок 2 принимает прямой вызов -> мгновенно стартует рейтинговый матч со ставкой 50!
    c2.send({ type: 'accept_challenge', challengeId: incoming.challenge.id });
    await c1.waitFor('match_start');
    await c2.waitFor('match_start');

    c1.close();
    c2.close();
  });

  it('Фаза R1 (Roguelike) по WebSocket: старт забега, выбор узла боя, перенос HP, выбор награды и переход на 2-й этаж', async () => {
    server = createDualTetrisServer();
    const port = await server.listen(0, '127.0.0.1');
    const c1 = await TestWsClient.connect(port);

    c1.send({ type: 'auth_profile', playerId: 'rl_player_1', name: 'Рейдер' });
    await c1.waitFor('profile');

    // 1. Старт забега
    c1.send({ type: 'start_run' });
    const runStart = await c1.waitFor('run_state', (m) => m.run !== null);
    expect(runStart.run!.floor).toBe(1);
    expect(runStart.run!.phase).toBe('map');
    const battleNode = runStart.run!.nodeChoices.find((n) => n.type === 'battle')!;
    expect(battleNode).toBeDefined();

    // 2. Вход в боевой узел
    c1.messages.length = 0;
    c1.send({ type: 'choose_run_node', nodeId: battleNode.id });
    const roomMsg = await c1.waitFor('room');
    await c1.waitFor('match_start');

    // Симулируем победу игрока с остатком 77 HP
    const activeRoom = server.rooms.get(roomMsg.code)!;
    activeRoom.match!.players[0].hp = 77;
    activeRoom.match!.players[1].hp = 0;

    const afterBattleRun = await c1.waitFor(
      'run_state',
      (m) => m.run?.phase === 'reward',
      3000
    );
    expect(afterBattleRun.run!.hp).toBe(77);
    expect(afterBattleRun.run!.rewardOptions.length).toBeGreaterThan(0);

    // 3. Выбор награды переводит на 2-й этаж
    const pickId = afterBattleRun.run!.rewardOptions[0].id;
    c1.messages.length = 0;
    c1.send({ type: 'choose_run_reward', rewardId: pickId });
    const floor2Run = await c1.waitFor('run_state', (m) => m.run?.floor === 2, 3000);
    expect(floor2Run.run!.phase).toBe('map');
    expect(floor2Run.run!.nodeChoices.length).toBe(2);

    c1.close();
  });

  it('Регрессия Roguelike: порядок пакетов match_end -> run_state (без room finished), воскрешение revive_run_ad и удвоение монет double_run_reward_ad', async () => {
    server = createDualTetrisServer();
    const port = await server.listen(0, '127.0.0.1');
    const c1 = await TestWsClient.connect(port);

    c1.send({ type: 'auth_profile', playerId: 'rl_revive_test', name: 'Тестер' });
    await c1.waitFor('profile');

    c1.send({ type: 'start_run' });
    const runStart = await c1.waitFor('run_state', (m) => m.run !== null);
    const battleNode = runStart.run!.nodeChoices.find((n) => n.type === 'battle')!;

    // 1. Победа на 1-м этаже: проверяем, что match_end приходит ДО run_state(reward), и нет room(finished)
    c1.messages.length = 0;
    c1.send({ type: 'choose_run_node', nodeId: battleNode.id });
    const roomMsg1 = await c1.waitFor('room');
    await c1.waitFor('match_start');
    c1.messages.length = 0;

    const r1 = server.rooms.get(roomMsg1.code)!;
    r1.match!.players[0].hp = 80;
    r1.match!.players[1].hp = 0;

    const rewardRun = await c1.waitFor('run_state', (m) => m.run?.phase === 'reward', 3000);
    const typesOrder = c1.messages.map((m) => m.type);
    expect(typesOrder.indexOf('match_end')).toBeGreaterThanOrEqual(0);
    expect(typesOrder.indexOf('match_end')).toBeLessThan(typesOrder.lastIndexOf('run_state'));
    expect(c1.messages.some((m) => m.type === 'room' && m.state === 'finished')).toBe(false);

    // Выбираем награду -> этаж 2
    c1.messages.length = 0;
    c1.send({ type: 'choose_run_reward', rewardId: rewardRun.run!.rewardOptions[0].id });
    const floor2 = await c1.waitFor('run_state', (m) => m.run?.floor === 2, 3000);
    const f2Battle = floor2.run!.nodeChoices.find(
      (n) => n.type === 'battle' || n.type === 'elite'
    )!;

    // 2. Поражение на 2-м этаже -> phase === 'defeat' -> воскрешение revive_run_ad
    c1.messages.length = 0;
    c1.send({ type: 'choose_run_node', nodeId: f2Battle.id });
    const roomMsg2 = await c1.waitFor('room');
    await c1.waitFor('match_start');

    const r2 = server.rooms.get(roomMsg2.code)!;
    r2.match!.players[0].hp = 0;

    const defeatRun = await c1.waitFor('run_state', (m) => m.run?.phase === 'defeat', 3000);
    expect(defeatRun.run!.reviveUsed).toBeFalsy();

    // Воскрешаем за рекламу
    c1.messages.length = 0;
    c1.send({ type: 'revive_run_ad' });
    const revived = await c1.waitFor('run_state', (m) => m.run?.phase === 'map', 3000);
    expect(revived.run!.floor).toBe(2);
    expect(revived.run!.hp).toBe(Math.round(revived.run!.maxHp * 0.5));
    expect(revived.run!.reviveUsed).toBe(true);
    expect(revived.run!.nodeChoices.length).toBeGreaterThan(0);

    // 3. Повторное поражение -> удвоение монет double_run_reward_ad
    const f2BattleAgain = revived.run!.nodeChoices.find(
      (n) => n.type === 'battle' || n.type === 'elite'
    )!;
    c1.messages.length = 0;
    c1.send({ type: 'choose_run_node', nodeId: f2BattleAgain.id });
    const roomMsg3 = await c1.waitFor('room');
    await c1.waitFor('match_start');
    server.rooms.get(roomMsg3.code)!.match!.players[0].hp = 0;

    const defeat2 = await c1.waitFor('run_state', (m) => m.run?.phase === 'defeat', 3000);
    const coinsBeforeDouble = defeat2.run!.lastSummary!.metaCoinsEarned;
    expect(coinsBeforeDouble).toBeGreaterThan(0);

    c1.messages.length = 0;
    c1.send({ type: 'double_run_reward_ad' });
    const doubled = await c1.waitFor('run_state', (m) => m.run?.rewardDoubled === true, 3000);
    expect(doubled.run!.lastSummary!.metaCoinsEarned).toBe(coinsBeforeDouble * 2);

    c1.close();
  });
});
