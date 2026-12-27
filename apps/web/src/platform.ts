import { PROTOCOL_VERSION } from '@dual-tetris/core';
import { Capacitor } from '@capacitor/core';
import { AdMob, InterstitialAdPluginEvents, RewardAdPluginEvents } from '@capacitor-community/admob';
import { setLang, type Lang } from './i18n.js';
import { sfx } from './sound.js';

export type PlatformKind = 'yandex' | 'crazygames' | 'android' | 'standalone';

// Боевые ID Google AdMob для Neon Wave Duel (Android)
const PROD_INTERSTITIAL_ID = 'ca-app-pub-4617738566095194/2563889351';
const PROD_REWARDED_ID = 'ca-app-pub-4617738566095194/1112729397';
const TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

interface YandexSdk {
  environment?: { i18n?: { lang?: string } };
  features?: {
    LoadingAPI?: { ready?: () => void };
    GameplayAPI?: { start?: () => void; stop?: () => void };
  };
  adv?: {
    showFullscreenAdv?: (opts: {
      callbacks: {
        onOpen?: () => void;
        onClose?: (wasShown?: boolean) => void;
        onError?: (err: unknown) => void;
      };
    }) => void;
    showRewardedVideo?: (opts: {
      callbacks: {
        onOpen?: () => void;
        onRewarded?: () => void;
        onClose?: () => void;
        onError?: (err: unknown) => void;
      };
    }) => void;
  };
}

interface CrazyGamesSdk {
  init?: () => Promise<void>;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    isInstantMultiplayer?: boolean;
    settings?: { muteAudio?: boolean };
    addSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean }) => void) => void;
    inviteLink?: (params: Record<string, string>) => string;
    showInviteButton?: (params: Record<string, string>) => void;
    hideInviteButton?: () => void;
    getInviteParam?: (key: string) => string | null;
  };
  ad?: {
    requestAd?: (
      type: 'rewarded' | 'midgame',
      callbacks: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (err: unknown) => void;
      }
    ) => void;
  };
}

declare global {
  interface Window {
    YaGames?: { init: () => Promise<YandexSdk> };
    CrazyGames?: { SDK?: CrazyGamesSdk };
  }
}

class PlatformAdapter {
  public kind: PlatformKind = 'standalone';
  private yandexSdk: YandexSdk | null = null;
  private crazySdk: CrazyGamesSdk | null = null;
  private admobReady = false;
  private lastInterstitialAt = 0;
  private matchesSinceInterstitial = 0;
  private readonly interstitialEveryMatches = 3;
  private readonly interstitialCooldownMs = 180_000;

  private getEnv(key: string): string | undefined {
    return (import.meta as unknown as { env?: Record<string, string> }).env?.[key];
  }

  private isAdMobTesting(): boolean {
    return this.getEnv('VITE_ADMOB_TESTING') === '1';
  }

  async init(): Promise<void> {
    // 0. Нативное Android-приложение (Capacitor + Google AdMob)
    if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
      this.kind = 'android';
      try {
        await AdMob.initialize({
          initializeForTesting: this.isAdMobTesting(),
        });
        this.admobReady = true;
      } catch {
        this.admobReady = false;
      }
      return;
    }

    // 1. Яндекс Игры SDK (если подключён скрипт /sdk.js на портале)
    if (typeof window !== 'undefined' && window.YaGames?.init) {
      try {
        this.yandexSdk = await window.YaGames.init();
        this.kind = 'yandex';
        const yaLang = this.yandexSdk.environment?.i18n?.lang?.toLowerCase();
        if (yaLang && !localStorage.getItem('nwd_lang')) {
          setLang(yaLang.startsWith('ru') ? 'ru' : ('en' as Lang));
        }
        this.yandexSdk.features?.LoadingAPI?.ready?.();
        return;
      } catch {
        // Фолбэк на standalone
      }
    }

    // 2. CrazyGames SDK v3 (если подключён скрипт crazygames-sdk-v3.js на портале)
    if (typeof window !== 'undefined' && window.CrazyGames?.SDK) {
      try {
        this.crazySdk = window.CrazyGames.SDK;
        if (this.crazySdk.init) {
          await this.crazySdk.init();
        }
        this.kind = 'crazygames';
        if (!localStorage.getItem('nwd_lang')) {
          setLang('en');
        }
        // Поддержка системного мьюта звука CrazyGames (SDK.game.settings.muteAudio)
        if (this.crazySdk.game?.settings?.muteAudio) {
          sfx.setAdMuted(true);
        }
        this.crazySdk.game?.addSettingsChangeListener?.((settings) => {
          if (typeof settings?.muteAudio === 'boolean') {
            sfx.setAdMuted(settings.muteAudio);
          }
        });
        return;
      } catch {
        // Фолбэк на standalone
      }
    }

    this.kind = 'standalone';
  }

  /** Адрес WebSocket-сервера (для порталов/Android задаётся через VITE_WS_URL при сборке) */
  getWsUrl(): string {
    const envUrl = this.getEnv('VITE_WS_URL');
    if (envUrl && envUrl.trim()) {
      const sep = envUrl.includes('?') ? '&' : '?';
      return `${envUrl.trim()}${sep}v=${PROTOCOL_VERSION}`;
    }
    if (this.kind === 'android' || Capacitor.isNativePlatform()) {
      return `wss://sonicvamp.win/ws?v=${PROTOCOL_VERSION}`;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws?v=${PROTOCOL_VERSION}`;
  }

  gameplayStart(): void {
    try {
      this.yandexSdk?.features?.GameplayAPI?.start?.();
      this.crazySdk?.game?.gameplayStart?.();
    } catch {
      // ignore
    }
  }

  gameplayStop(): void {
    try {
      this.yandexSdk?.features?.GameplayAPI?.stop?.();
      this.crazySdk?.game?.gameplayStop?.();
    } catch {
      // ignore
    }
  }

  /** CrazyGames Instant Multiplayer: true, если игрок зашёл через «Play with friends» */
  isInstantMultiplayer(): boolean {
    try {
      return Boolean(this.crazySdk?.game?.isInstantMultiplayer);
    } catch {
      return false;
    }
  }

  /** Возвращает код комнаты из CrazyGames invite-ссылки (если есть) */
  getInviteRoomCode(): string | null {
    try {
      const code = this.crazySdk?.game?.getInviteParam?.('roomId');
      return code && code.trim().length >= 4 ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  }

  /** Генерирует официальную CrazyGames invite-ссылку или обычный URL */
  getInviteLink(roomCode: string, fallbackUrl: string): string {
    try {
      if (this.kind === 'crazygames' && this.crazySdk?.game?.inviteLink) {
        return this.crazySdk.game.inviteLink({ roomId: roomCode });
      }
    } catch {
      // fallback
    }
    return fallbackUrl;
  }

  showInviteButton(roomCode: string): void {
    try {
      this.crazySdk?.game?.showInviteButton?.({ roomId: roomCode });
    } catch {
      // ignore
    }
  }

  hideInviteButton(): void {
    try {
      this.crazySdk?.game?.hideInviteButton?.();
    } catch {
      // ignore
    }
  }

  /**
   * Показывает межстраничную рекламу (Interstitial / Midgame) в паузах между матчами:
   * только каждый 3-й матч и не чаще раза в 3 минуты, с авто-мьютом звука.
   */
  showInterstitialAd(onDone?: () => void): void {
    this.matchesSinceInterstitial += 1;
    const now = Date.now();
    if (
      this.matchesSinceInterstitial < this.interstitialEveryMatches ||
      now - this.lastInterstitialAt < this.interstitialCooldownMs
    ) {
      onDone?.();
      return;
    }
    this.matchesSinceInterstitial = 0;

    if (this.kind === 'yandex' && this.yandexSdk?.adv?.showFullscreenAdv) {
      this.lastInterstitialAt = now;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        sfx.setAdMuted(false);
        onDone?.();
      };
      sfx.setAdMuted(true);
      try {
        this.yandexSdk.adv.showFullscreenAdv({
          callbacks: {
            onOpen: () => sfx.setAdMuted(true),
            onClose: () => done(),
            onError: () => done(),
          },
        });
      } catch {
        done();
      }
      return;
    }

    if (this.kind === 'crazygames' && this.crazySdk?.ad?.requestAd) {
      this.lastInterstitialAt = now;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        sfx.setAdMuted(false);
        onDone?.();
      };
      sfx.setAdMuted(true);
      try {
        this.crazySdk.ad.requestAd('midgame', {
          adStarted: () => sfx.setAdMuted(true),
          adFinished: () => done(),
          adError: () => done(),
        });
      } catch {
        done();
      }
      return;
    }

    if (this.kind === 'android' && this.admobReady) {
      this.lastInterstitialAt = now;
      const adId =
        this.getEnv('VITE_ADMOB_INTERSTITIAL_ID') ||
        (this.isAdMobTesting() ? TEST_INTERSTITIAL_ID : PROD_INTERSTITIAL_ID);
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        sfx.setAdMuted(false);
        onDone?.();
      };
      sfx.setAdMuted(true);
      void (async () => {
        const subDismiss = await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
          subDismiss.remove().catch(() => {});
          done();
        });
        const subFail = await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
          subFail.remove().catch(() => {});
          done();
        });
        try {
          await AdMob.prepareInterstitial({ adId, isTesting: this.isAdMobTesting() });
          await AdMob.showInterstitial();
        } catch {
          subDismiss.remove().catch(() => {});
          subFail.remove().catch(() => {});
          done();
        }
      })();
      return;
    }

    // В автономной версии не мешаем игроку лишними попапами
    onDone?.();
  }

  /**
   * Показывает реальную Rewarded-рекламу на Яндекс Играх / CrazyGames с авто-мьютом звука,
   * а в автономной версии запускает встроенный 5-секундный коллбэк.
   */
  showRewardedAd(onReward: () => void, onFallbackStandalone: () => void): void {
    if (this.kind === 'yandex' && this.yandexSdk?.adv?.showRewardedVideo) {
      let rewarded = false;
      sfx.setAdMuted(true);
      try {
        this.yandexSdk.adv.showRewardedVideo({
          callbacks: {
            onOpen: () => sfx.setAdMuted(true),
            onRewarded: () => {
              rewarded = true;
            },
            onClose: () => {
              sfx.setAdMuted(false);
              if (rewarded) onReward();
            },
            onError: () => {
              sfx.setAdMuted(false);
              onFallbackStandalone();
            },
          },
        });
      } catch {
        sfx.setAdMuted(false);
        onFallbackStandalone();
      }
      return;
    }

    if (this.kind === 'crazygames' && this.crazySdk?.ad?.requestAd) {
      sfx.setAdMuted(true);
      try {
        this.crazySdk.ad.requestAd('rewarded', {
          adStarted: () => sfx.setAdMuted(true),
          adFinished: () => {
            sfx.setAdMuted(false);
            onReward();
          },
          adError: () => {
            sfx.setAdMuted(false);
            onFallbackStandalone();
          },
        });
      } catch {
        sfx.setAdMuted(false);
        onFallbackStandalone();
      }
      return;
    }

    if (this.kind === 'android' && this.admobReady) {
      const adId =
        this.getEnv('VITE_ADMOB_REWARDED_ID') ||
        (this.isAdMobTesting() ? TEST_REWARDED_ID : PROD_REWARDED_ID);
      let rewarded = false;
      let granted = false;
      const tryGrant = () => {
        if (rewarded && !granted) {
          granted = true;
          onReward();
        }
      };
      sfx.setAdMuted(true);
      void (async () => {
        const subReward = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
          rewarded = true;
        });
        const subDismiss = await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
          subReward.remove().catch(() => {});
          subDismiss.remove().catch(() => {});
          sfx.setAdMuted(false);
          tryGrant();
        });
        try {
          await AdMob.prepareRewardVideoAd({ adId, isTesting: this.isAdMobTesting() });
          const rewardItem = await AdMob.showRewardVideoAd();
          if (rewardItem) {
            rewarded = true;
          }
          // Подстраховка: если Dismissed уже отработал до резолва showRewardVideoAd
          setTimeout(() => {
            sfx.setAdMuted(false);
            tryGrant();
          }, 300);
        } catch {
          subReward.remove().catch(() => {});
          subDismiss.remove().catch(() => {});
          sfx.setAdMuted(false);
          onFallbackStandalone();
        }
      })();
      return;
    }

    onFallbackStandalone();
  }
}

export const platform = new PlatformAdapter();
