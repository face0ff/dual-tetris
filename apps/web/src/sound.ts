/**
 * Звук и тактильный отклик.
 *
 * Приоритет: готовые аудиофайлы из /audio/<имя>.ogg|mp3 (см. apps/web/AUDIO.md).
 * Если файла нет — используется встроенный синтез через Web Audio, поэтому игра никогда не молчит.
 * Музыка: файл /audio/music.ogg|mp3 или встроенный фоновый арпеджио-луп.
 */
const AUDIO_BASE = '/audio/';

const SFX_NAMES = [
  'move',
  'rotate',
  'drop',
  'line_clear',
  'impact',
  'collide',
  'heal',
  'freeze',
  'meteor',
  'ability',
  'chest',
  'win',
  'lose',
  'coin',
] as const;
type SfxName = (typeof SFX_NAMES)[number];
type BufferName = SfxName | 'music';

class SoundAndHaptics {
  public enabled = true;
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private buffers: Partial<Record<BufferName, AudioBuffer>> = {};
  private loadStarted = false;
  private musicWanted = false;
  private musicSource: AudioBufferSourceNode | null = null;
  private synthTimer: ReturnType<typeof setInterval> | null = null;
  private synthStep = 0;
  private adMuted = false;

  constructor() {
    const saved = localStorage.getItem('dual_tetris_sound');
    if (saved === '0') this.enabled = false;
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    localStorage.setItem('dual_tetris_sound', this.enabled ? '1' : '0');
    if (!this.enabled) {
      this.haltMusic();
    } else if (this.musicWanted) {
      this.beginMusic();
    }
    return this.enabled;
  }

  /** Временное глушение всех звуков и музыки на время показа рекламы (требование порталов). */
  setAdMuted(muted: boolean): void {
    if (this.adMuted === muted) return;
    this.adMuted = muted;
    if (muted) {
      this.haltMusic();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.enabled) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.musicWanted) {
        this.beginMusic();
      }
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || this.adMuted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1;
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.ctx.destination);
      void this.loadAll();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Подгружаем все файлы, которые реально существуют. Отсутствующие тихо пропускаем. */
  private async loadAll(): Promise<void> {
    if (this.loadStarted || !this.ctx) return;
    this.loadStarted = true;
    const names: BufferName[] = [...SFX_NAMES, 'music'];
    await Promise.all(names.map((n) => this.loadOne(n)));
    if (this.musicWanted && this.buffers.music && !this.musicSource) {
      this.haltMusic();
      this.beginMusic();
    }
  }

  private async loadOne(name: BufferName): Promise<void> {
    if (!this.ctx) return;
    for (const ext of ['ogg', 'mp3']) {
      try {
        const res = await fetch(`${AUDIO_BASE}${name}.${ext}`);
        const type = res.headers.get('content-type') ?? '';
        if (!res.ok || type.includes('text/html')) continue;
        const data = await res.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(data);
        return;
      } catch {
        // Файла нет или он не декодируется — пробуем следующий формат / синтез
      }
    }
  }

  vibrate(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Игнорируем на iOS/десктопе
      }
    }
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    toFreq?: number,
    music = false
  ): void {
    const ctx = this.getCtx();
    const dest = music ? this.musicGain : this.sfxGain;
    if (!ctx || !dest) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, t0 + dur);
      gain.gain.setValueAtTime(gainVal, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur);
    } catch {
      // Игнорируем ошибки автовоспроизведения
    }
  }

  /** Проиграть файл, если он загружен. Возвращает true, если звук воспроизведён из файла. */
  private playFile(name: SfxName, rate = 1, gainVal = 1): boolean {
    const ctx = this.getCtx();
    const buf = this.buffers[name];
    if (!ctx || !this.sfxGain || !buf) return false;
    try {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = rate;
      g.gain.value = gainVal;
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  move(): void {
    if (this.playFile('move', 1, 0.5)) return;
    this.tone(260, 0.03, 'triangle', 0.04);
  }

  rotate(): void {
    this.vibrate(8);
    if (this.playFile('rotate', 1, 0.6)) return;
    this.tone(390, 0.045, 'triangle', 0.05);
  }

  drop(): void {
    this.vibrate(15);
    if (this.playFile('drop', 1, 0.8)) return;
    this.tone(150, 0.07, 'square', 0.05);
  }

  lineClear(count: number): void {
    this.vibrate([20, 30, 35]);
    if (this.playFile('line_clear', 1 + (count - 1) * 0.1)) return;
    this.tone(440 + count * 90, 0.16, 'sawtooth', 0.08);
    this.tone(660 + count * 90, 0.12, 'triangle', 0.05, 0.06);
  }

  impact(): void {
    this.vibrate([40, 20, 40]);
    if (this.playFile('impact')) return;
    this.tone(160, 0.25, 'sawtooth', 0.11, 0, 55);
  }

  collide(): void {
    this.vibrate(20);
    if (this.playFile('collide')) return;
    this.tone(580, 0.12, 'triangle', 0.07, 0, 900);
  }

  heal(): void {
    if (this.playFile('heal')) return;
    this.tone(520, 0.14, 'sine', 0.07);
    this.tone(780, 0.2, 'sine', 0.07, 0.1);
  }

  freeze(): void {
    if (this.playFile('freeze')) return;
    this.tone(1400, 0.3, 'triangle', 0.06, 0, 500);
    this.tone(900, 0.25, 'sine', 0.05, 0.08, 300);
  }

  meteor(): void {
    this.vibrate([30, 20, 30]);
    if (this.playFile('meteor')) return;
    this.tone(220, 0.3, 'sawtooth', 0.09, 0, 60);
    this.tone(120, 0.25, 'square', 0.07, 0.12, 50);
  }

  ability(): void {
    this.vibrate(12);
    if (this.playFile('ability')) return;
    this.tone(660, 0.1, 'triangle', 0.07);
    this.tone(990, 0.16, 'triangle', 0.07, 0.07);
  }

  chest(): void {
    this.vibrate([20, 40, 60]);
    if (this.playFile('chest')) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.07, i * 0.09));
  }

  coin(): void {
    if (this.playFile('coin')) return;
    this.tone(1180, 0.07, 'square', 0.05);
    this.tone(1570, 0.12, 'square', 0.05, 0.07);
  }

  win(): void {
    this.vibrate([60, 40, 60, 40, 120]);
    if (this.playFile('win')) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.08, i * 0.11));
  }

  lose(): void {
    this.vibrate([120, 60, 200]);
    if (this.playFile('lose')) return;
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.28, 'sawtooth', 0.06, i * 0.15));
  }

  startMusic(): void {
    this.musicWanted = true;
    if (!this.enabled) return;
    this.beginMusic();
  }

  stopMusic(): void {
    this.musicWanted = false;
    this.haltMusic();
  }

  private beginMusic(): void {
    const ctx = this.getCtx();
    if (!ctx || !this.musicGain) return;
    if (this.musicSource || this.synthTimer) return;
    const buf = this.buffers.music;
    if (buf) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(this.musicGain);
        src.start();
        this.musicSource = src;
        return;
      } catch {
        // падаем на синтез
      }
    }
    // Запасной вариант: тихий неоновый арпеджио-луп (Am – F – C – G)
    const arp = [
      220, 261.6, 329.6, 261.6, 174.6, 220, 261.6, 220, 261.6, 329.6, 392, 329.6, 196, 246.9,
      293.7, 246.9,
    ];
    this.synthStep = 0;
    this.synthTimer = setInterval(() => {
      const i = this.synthStep % arp.length;
      this.tone(arp[i], 0.22, 'triangle', 0.035, 0, undefined, true);
      if (i % 4 === 0) this.tone(arp[i] / 2, 0.5, 'sine', 0.05, 0, undefined, true);
      this.synthStep++;
    }, 230);
  }

  private haltMusic(): void {
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        // уже остановлен
      }
      this.musicSource = null;
    }
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }
}

export const sfx = new SoundAndHaptics();
