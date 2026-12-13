import { PROTOCOL_VERSION } from '@dual-tetris/core';
import { setLang, type Lang } from './i18n.js';

export type PlatformKind = 'yandex' | 'crazygames' | 'standalone';

interface YandexSdk {
  environment?: { i18n?: { lang?: string } };
  features?: {
    LoadingAPI?: { ready?: () => void };
    GameplayAPI?: { start?: () => void; stop?: () => void };
  };
  adv?: {
    showRewardedVideo?: (opts: {
      callbacks: {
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
   * Показывает реальную Rewarded-рекламу на Яндекс Играх / CrazyGames,
   * а в автономной версии запускает встроенный 5-секундный коллбэк.
   */
  showRewardedAd(onReward: () => void, onFallbackStandalone: () => void): void {
    if (this.kind === 'yandex' && this.yandexSdk?.adv?.showRewardedVideo) {
      let rewarded = false;
      this.yandexSdk.adv.showRewardedVideo({
        callbacks: {
          onRewarded: () => {
            rewarded = true;
          },
          onClose: () => {
            if (rewarded) onReward();
          },
          onError: () => {
            onFallbackStandalone();
          },
        },
      });
      return;
    }

    if (this.kind === 'crazygames' && this.crazySdk?.ad?.requestAd) {
      this.crazySdk.ad.requestAd('rewarded', {
        adFinished: () => onReward(),
        adError: () => onFallbackStandalone(),
      });
      return;
    }

    onFallbackStandalone();
  }
}

export const platform = new PlatformAdapter();
