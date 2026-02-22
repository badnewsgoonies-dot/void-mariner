// ============================================================
// VOID MARINER — Simple Particle Effects for Combat
// ============================================================

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface ParticleSystem {
  /** Emit particles at position (x, y) with given color and count. */
  emit(x: number, y: number, color: string, count: number): void;
  /** Update all particles. dt is in seconds. */
  update(dt: number): void;
  /** Draw all active particles onto the canvas context. */
  draw(ctx: CanvasRenderingContext2D): void;
}

/**
 * Create a lightweight particle system for combat visual effects.
 */
export function createParticleSystem(): ParticleSystem {
  const particles: Particle[] = [];

  return {
    emit(x: number, y: number, color: string, count: number): void {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 80;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.3 + Math.random() * 0.3,
          maxLife: 0.5,
          color,
        });
      }
    },

    update(dt: number): void {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
        }
      }
    },

    draw(ctx: CanvasRenderingContext2D): void {
      for (const p of particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}
