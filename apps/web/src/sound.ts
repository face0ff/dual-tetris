/**
 * Киберпанк-звук, процедурный Darksynth-саундтрек (124 BPM) и тактильный отклик.
 *
 * Приоритет: если в /audio/<имя>.ogg|mp3 есть файлы — используются они;
 * иначе работает встроенный Web Audio киберпанк-движок (бочка, снейр, хэты,
 * резонансный sawtooth-бас, неоновый арпеджиатор/лид с дилеем и сочные SFX).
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

// Частоты нот для Darksynth-прогрессии (D minor: Dm -> Bb -> C -> A7)
const BASS_SEQ = [
  // Такт 1: D2 (73.42 Hz)
  73.42, 73.42, 146.83, 73.42, 73.42, 73.42, 146.83, 73.42,
  73.42, 73.42, 146.83, 73.42, 87.31, 73.42, 110.0, 73.42,
  // Такт 2: Bb1 (58.27 Hz)
  58.27, 58.27, 116.54, 58.27, 58.27, 58.27, 116.54, 58.27,
  58.27, 58.27, 116.54, 58.27, 73.42, 58.27, 87.31, 58.27,
  // Такт 3: C2 (65.41 Hz)
  65.41, 65.41, 130.81, 65.41, 65.41, 65.41, 130.81, 65.41,
  65.41, 65.41, 130.81, 65.41, 82.41, 65.41, 98.0, 65.41,
  // Такт 4: A1 (55.00 Hz) -> C#2 / E2 напряжение
  55.0, 55.0, 110.0, 55.0, 55.0, 55.0, 110.0, 55.0,
  55.0, 69.3, 82.41, 110.0, 82.41, 69.3, 65.41, 61.74,
];

const ARP_SEQ = [
  // Такт 1 (Dm)
  293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 293.66, 440.0,
  293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 293.66,
  // Такт 2 (Bb)
  233.08, 293.66, 349.23, 466.16, 349.23, 293.66, 233.08, 349.23,
  233.08, 293.66, 349.23, 523.25, 466.16, 349.23, 293.66, 233.08,
  // Такт 3 (C)
  261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63, 392.0,
  261.63, 329.63, 392.0, 587.33, 523.25, 392.0, 329.63, 261.63,
  // Такт 4 (A7)
  220.0, 277.18, 329.63, 440.0, 329.63, 277.18, 220.0, 329.63,
  277.18, 329.63, 440.0, 554.37, 440.0, 329.63, 277.18, 220.0,
];

// Главная киберпанк-мелодия (играет поверх во 2-й половине 8-тактового цикла)
const LEAD_SEQ: (number | 0)[] = [
  587.33, 0, 0, 523.25, 440.0, 0, 349.23, 0, 440.0, 0, 523.25, 0, 587.33, 0, 659.25, 0,
  466.16, 0, 0, 440.0, 349.23, 0, 293.66, 0, 349.23, 0, 440.0, 0, 466.16, 0, 523.25, 0,
  523.25, 0, 0, 440.0, 392.0, 0, 329.63, 0, 392.0, 0, 440.0, 0, 523.25, 0, 587.33, 0,
  554.37, 0, 440.0, 0, 659.25, 0, 554.37, 0, 440.0, 0, 554.37, 0, 659.25, 0, 880.0, 0,
];

class SoundAndHaptics {
  public enabled = true;
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private buffers: Partial<Record<BufferName, AudioBuffer>> = {};
  private loadStarted = false;
  private musicWanted = false;
  private musicSource: AudioBufferSourceNode | null = null;
  private synthTimer: ReturnType<typeof setInterval> | null = null;
  private synthStep = 0;
  private adMuted = false;
  private rageMode = false;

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

  /** Интенсивность саундтрека (в режиме Rage фильтр баса и хэты становятся агрессивнее) */
  setRage(active: boolean): void {
    this.rageMode = active;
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
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.34;
      this.musicGain.connect(this.ctx.destination);

      // Лёгкий стерео-дилей для неонового синтезатора
      this.delayNode = this.ctx.createDelay(0.5);
      this.delayNode.delayTime.value = 0.242; // 8-я нота при 124 BPM
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.28;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;
      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.musicGain);

      // Предгенерированный буфер белого шума для ударных и взрывов
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 0.5, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      void this.loadAll();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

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
        // Нет файла — используем процедурный киберпанк-синтез
      }
    }
  }

  vibrate(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Игнорируем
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
    music = false,
    filterHz?: number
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
      if (toFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t0 + dur);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(gainVal, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      if (filterHz) {
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(filterHz, t0);
        flt.frequency.exponentialRampToValueAtTime(Math.max(120, filterHz * 0.25), t0 + dur);
        flt.Q.value = 3.2;
        osc.connect(flt);
        flt.connect(gain);
      } else {
        osc.connect(gain);
      }
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // ignore
    }
  }

  private noiseBurst(
    dur: number,
    gainVal: number,
    filterType: BiquadFilterType,
    freq: number,
    music = false,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    const dest = music ? this.musicGain : this.sfxGain;
    if (!ctx || !dest || !this.noiseBuffer) return;
    try {
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(dest);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch {
      // ignore
    }
  }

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

  // --- Сочные Киберпанк SFX ---

  move(): void {
    if (this.playFile('move', 1, 0.5)) return;
    this.tone(320, 0.03, 'triangle', 0.045, 0, 220);
  }

  rotate(): void {
    this.vibrate(8);
    if (this.playFile('rotate', 1, 0.6)) return;
    this.tone(420, 0.055, 'triangle', 0.06, 0, 620);
  }

  drop(): void {
    this.vibrate(18);
    if (this.playFile('drop', 1, 0.8)) return;
    this.tone(155, 0.09, 'sine', 0.14, 0, 42);
    this.noiseBurst(0.04, 0.045, 'bandpass', 900);
  }

  lineClear(count: number): void {
    this.vibrate([20, 25, 40]);
    if (this.playFile('line_clear', 1 + (count - 1) * 0.1)) return;
    const base = 440 + count * 85;
    this.tone(base, 0.2, 'sawtooth', 0.085, 0, base * 1.25, false, 2800);
    this.tone(base * 1.5, 0.18, 'triangle', 0.07, 0.05);
    if (count >= 2) {
      this.tone(base * 2, 0.24, 'sine', 0.075, 0.1);
    }
  }

  impact(): void {
    this.vibrate([45, 20, 45]);
    if (this.playFile('impact')) return;
    this.tone(150, 0.28, 'sawtooth', 0.14, 0, 38, false, 900);
    this.noiseBurst(0.18, 0.11, 'lowpass', 750);
  }

  collide(): void {
    this.vibrate(22);
    if (this.playFile('collide')) return;
    this.tone(540, 0.14, 'sawtooth', 0.08, 0, 1180, false, 3200);
    this.noiseBurst(0.08, 0.05, 'highpass', 3000);
  }

  heal(): void {
    if (this.playFile('heal')) return;
    this.tone(523.25, 0.16, 'sine', 0.08);
    this.tone(659.25, 0.18, 'sine', 0.08, 0.07);
    this.tone(1046.5, 0.24, 'triangle', 0.07, 0.14);
  }

  freeze(): void {
    if (this.playFile('freeze')) return;
    this.tone(1760, 0.32, 'triangle', 0.075, 0, 620);
    this.tone(1180, 0.28, 'sine', 0.06, 0.06, 440);
    this.noiseBurst(0.22, 0.06, 'highpass', 5500);
  }

  meteor(): void {
    this.vibrate([35, 20, 35]);
    if (this.playFile('meteor')) return;
    this.tone(280, 0.32, 'sawtooth', 0.11, 0, 48, false, 1400);
    this.noiseBurst(0.25, 0.1, 'bandpass', 500, false, 0.05);
  }

  ability(): void {
    this.vibrate(14);
    if (this.playFile('ability')) return;
    this.tone(587.33, 0.12, 'sawtooth', 0.075, 0, 880, false, 2600);
    this.tone(1174.66, 0.18, 'triangle', 0.075, 0.06);
  }

  chest(): void {
    this.vibrate([20, 40, 60]);
    if (this.playFile('chest')) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone(f, 0.2, 'triangle', 0.08, i * 0.08)
    );
  }

  coin(): void {
    if (this.playFile('coin')) return;
    this.tone(1174.66, 0.07, 'triangle', 0.065);
    this.tone(1760, 0.13, 'triangle', 0.065, 0.06);
  }

  win(): void {
    this.vibrate([60, 40, 60, 40, 120]);
    if (this.playFile('win')) return;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) =>
      this.tone(f, 0.26, 'sawtooth', 0.075, i * 0.1, undefined, false, 3200)
    );
  }

  lose(): void {
    this.vibrate([120, 60, 200]);
    if (this.playFile('lose')) return;
    [392, 349.23, 293.66, 220].forEach((f, i) =>
      this.tone(f, 0.3, 'sawtooth', 0.07, i * 0.14, undefined, false, 1100)
    );
  }

  // --- Киберпанк Darksynth Саундтрек (124 BPM) ---

  startMusic(): void {
    this.musicWanted = true;
    if (!this.enabled || this.adMuted) return;
    this.beginMusic();
  }

  stopMusic(): void {
    this.musicWanted = false;
    this.rageMode = false;
    this.haltMusic();
  }

  private playSynthLead(freq: number, dur: number, gainVal: number): void {
    const ctx = this.getCtx();
    if (!ctx || !this.musicGain) return;
    try {
      const t0 = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 1.006, t0); // жирный детюн

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(this.rageMode ? 3200 : 2100, t0);
      flt.frequency.exponentialRampToValueAtTime(650, t0 + dur);
      flt.Q.value = 2.5;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(gainVal, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc1.connect(flt);
      osc2.connect(flt);
      flt.connect(gain);
      gain.connect(this.musicGain);
      if (this.delayNode) gain.connect(this.delayNode);

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + dur + 0.03);
      osc2.stop(t0 + dur + 0.03);
    } catch {
      // ignore
    }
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
        // падаем на процедурный саундтрек
      }
    }

    // 124 BPM -> 16-я нота = 121 ms
    this.synthStep = 0;
    this.synthTimer = setInterval(() => {
      if (!this.enabled || this.adMuted) return;
      const step = this.synthStep;
      const i64 = step % 64;
      const bar = Math.floor(step / 16) % 8;

      // 1. Киберпанк-бочка (4-on-the-floor)
      if (i64 % 4 === 0) {
        this.tone(142, 0.13, 'sine', 0.34, 0, 38, true);
        this.noiseBurst(0.018, 0.05, 'bandpass', 1800, true);
      }

      // 2. Снейр / Клэп на 2-ю и 4-ю доли
      if (i64 % 8 === 4) {
        this.noiseBurst(0.13, 0.14, 'bandpass', 1600, true);
        this.tone(185, 0.08, 'triangle', 0.11, 0, 95, true);
      }

      // 3. Хэты (на 8-е, а в режиме Rage — энергичные 16-е)
      if (i64 % 2 === 1) {
        this.noiseBurst(0.035, i64 % 4 === 2 ? 0.07 : 0.045, 'highpass', 7800, true);
      } else if (this.rageMode) {
        this.noiseBurst(0.02, 0.03, 'highpass', 9200, true);
      }

      // 4. Rolling Darksynth Sawtooth Bass (16-е ноты с резонансным фильтром)
      const bassFreq = BASS_SEQ[i64];
      const bassCutoff = this.rageMode ? 1250 : i64 % 4 === 2 ? 980 : 620;
      this.tone(bassFreq, 0.115, 'sawtooth', 0.145, 0, undefined, true, bassCutoff);

      // 5. Неоновый арпеджиатор (тихий, но создающий атмосферу киберпанка)
      const arpFreq = ARP_SEQ[i64];
      if (i64 % 2 === 0 || this.rageMode) {
        this.tone(arpFreq, 0.13, 'triangle', 0.045, 0, undefined, true, 2400);
      }

      // 6. Главный киберпанк-лид (вступает во 2-й половине 8-тактового цикла или в Rage)
      if (bar >= 4 || this.rageMode) {
        const leadFreq = LEAD_SEQ[i64];
        if (leadFreq > 0) {
          this.playSynthLead(leadFreq, 0.26, 0.06);
        }
      }

      this.synthStep++;
    }, 121);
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
