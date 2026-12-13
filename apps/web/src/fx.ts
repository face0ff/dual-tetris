/**
 * Лёгкая система визуальных эффектов (game feel): частицы, тряска экрана, всплывающие числа.
 * Рисуется поверх основной сцены на том же Canvas 2D.
 */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  grav: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
}

class FxSystem {
  public enabled = true;
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private shakeLeft = 0;
  private shakeTotal = 0;
  private shakeMag = 0;

  constructor() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.enabled = false;
      }
    } catch {
      // matchMedia недоступен — оставляем эффекты включёнными
    }
  }

  burst(x: number, y: number, color: string, count = 14, speed = 150, size = 3, grav = 220): void {
    if (!this.enabled) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.8);
      const life = 0.35 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.2,
        life,
        max: life,
        color,
        size: size * (0.6 + Math.random() * 0.9),
        grav,
      });
    }
    if (this.particles.length > 600) {
      this.particles.splice(0, this.particles.length - 600);
    }
  }

  /** Россыпь частиц вдоль горизонтальной линии (сгоревший ряд, удар волны) */
  lineBurst(x0: number, x1: number, y: number, color: string, count = 24): void {
    if (!this.enabled) return;
    for (let i = 0; i < count; i++) {
      const x = x0 + Math.random() * (x1 - x0);
      this.burst(x, y, color, 1, 110, 3, 180);
    }
  }

  float(x: number, y: number, text: string, color = '#fde68a', size = 18): void {
    if (!this.enabled || !text) return;
    this.floaters.push({ x, y, text, color, life: 0.9, max: 0.9, size });
    if (this.floaters.length > 20) this.floaters.shift();
  }

  shake(magnitude: number, durationSec: number): void {
    if (!this.enabled) return;
    if (magnitude >= this.shakeMag * (this.shakeLeft / Math.max(0.001, this.shakeTotal))) {
      this.shakeMag = magnitude;
      this.shakeLeft = durationSec;
      this.shakeTotal = durationSec;
    }
  }

  update(dt: number): void {
    if (this.shakeLeft > 0) this.shakeLeft = Math.max(0, this.shakeLeft - dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 38 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  offset(): { x: number; y: number } {
    if (this.shakeLeft <= 0 || this.shakeTotal <= 0) return { x: 0, y: 0 };
    const k = this.shakeLeft / this.shakeTotal;
    const m = this.shakeMag * k;
    return { x: (Math.random() * 2 - 1) * m, y: (Math.random() * 2 - 1) * m };
  }

  draw(g: CanvasRenderingContext2D): void {
    if (this.particles.length > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const p of this.particles) {
        g.globalAlpha = Math.max(0, p.life / p.max);
        g.fillStyle = p.color;
        g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      g.restore();
    }
    if (this.floaters.length > 0) {
      g.save();
      g.textAlign = 'center';
      for (const f of this.floaters) {
        const k = f.life / f.max;
        g.globalAlpha = Math.min(1, k * 1.6);
        g.font = `900 ${f.size}px system-ui`;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,0.65)';
        g.strokeText(f.text, f.x, f.y);
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
      }
      g.restore();
    }
    g.globalAlpha = 1;
  }
}

export const fx = new FxSystem();
