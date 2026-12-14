import { PROTOCOL_VERSION } from '@dual-tetris/core';
import { setLang, type Lang } from './i18n.js';
import { sfx } from './sound.js';

export type PlatformKind = 'yandex' | 'crazygames' | 'standalone';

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
  private lastInterstitialAt = 0;
  private readonly interstitialCooldownMs = 90_000;

  async init(): Promise<void> {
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
        return;
      } catch {
        // Фолбэк на standalone
      }
    }

    this.kind = 'standalone';
  }

  /** Адрес WebSocket-сервера (для порталов задаётся через VITE_WS_URL при сборке) */
  getWsUrl(): string {
    const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WS_URL;
    if (envUrl && envUrl.trim()) {
      const sep = envUrl.includes('?') ? '&' : '?';
      return `${envUrl.trim()}${sep}v=${PROTOCOL_VERSION}`;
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

  /**
   * Показывает межстраничную рекламу (Interstitial / Midgame) в паузах между матчами
   * с защитой от спама (не чаще раза в 90 сек) и авто-мьютом звука.
   */
  showInterstitialAd(onDone?: () => void): void {
    const now = Date.now();
    if (now - this.lastInterstitialAt < this.interstitialCooldownMs) {
      onDone?.();
      return;
    }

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

    onFallbackStandalone();
  }
}

export const platform = new PlatformAdapter();
