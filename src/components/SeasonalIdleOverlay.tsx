import { useEffect, useRef, useState } from "react";
import type { Season, SpecialEventId } from "../types";
import { EVENT_ISLAMIC_SET } from "../lib/events";

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  rotation: number;
  vr: number;
  swayPhase: number;
  swayAmp: number;
  swaySpeed: number;
  opacity: number;
  kind: number;
  color: string;
}

type VisualMode = Season | "morocco" | "islamic" | "birthday";

function getVisualMode(season: Season, event?: SpecialEventId | null): VisualMode {
  if (!event) return season;
  if (event === "birthday") return "birthday";
  if (event === "morocco-match" || event === "morocco-national") return "morocco";
  if (EVENT_ISLAMIC_SET.has(event)) return "islamic";
  return season;
}

const SPRING_COLORS = [
  "#F9C8D9",
  "#F4A8C3",
  "#FFF7F9",
  "#FFE6EF",
  "#FFF2DC",
];

const AUTUMN_COLORS = [
  "#C85A32",
  "#D9772B",
  "#D4AF37",
  "#B44324",
  "#E39C3B",
];

const MOROCCO_COLORS = [
  "#C1272D", // Moroccan crimson
  "#006233", // Moroccan emerald green
  "#D4AF37", // Atlas gold
  "#E8CF72", // champagne gold
];

const ISLAMIC_COLORS = [
  "#E8CF72", // warm lantern gold
  "#D4AF37", // antique gold
  "#6EE7B7", // gentle emerald glint
  "#FDFBF7", // soft moonlight
];

function createParticle(mode: VisualMode, width: number, height: number, randomY = true): Particle {
  const swayPhase = Math.random() * Math.PI * 2;
  if (mode === "winter") {
    const roll = Math.random();
    const kind = roll < 0.2 ? 1 : roll < 0.52 ? 2 : 0;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -24,
      size: kind === 1 ? 3 + Math.random() * 4 : kind === 2 ? 1.8 + Math.random() * 2.8 : 4.5 + Math.random() * 7,
      vx: -0.22 + Math.random() * 0.44,
      vy: kind === 2 ? 0.55 + Math.random() * 0.95 : 0.38 + Math.random() * 0.72,
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.016,
      swayPhase,
      swayAmp: 0.35 + Math.random() * 0.9,
      swaySpeed: 0.009 + Math.random() * 0.013,
      opacity: kind === 1 ? 0.4 + Math.random() * 0.42 : kind === 2 ? 0.5 + Math.random() * 0.42 : 0.55 + Math.random() * 0.38,
      kind,
      color: kind === 1 ? "#E8CF72" : "#FFFFFF",
    };
  }

  if (mode === "spring") {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -20,
      size: 6 + Math.random() * 6,
      vx: 0.38 + Math.random() * 0.7,
      vy: 0.42 + Math.random() * 0.62,
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.025,
      swayPhase,
      swayAmp: 0.65 + Math.random() * 1.1,
      swaySpeed: 0.012 + Math.random() * 0.016,
      opacity: 0.48 + Math.random() * 0.38,
      kind: Math.random() < 0.5 ? 0 : 1,
      color: SPRING_COLORS[Math.floor(Math.random() * SPRING_COLORS.length)],
    };
  }

  if (mode === "summer" || mode === "birthday") {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 15,
      size: 2 + Math.random() * 3.8,
      vx: -0.15 + Math.random() * 0.3,
      vy: -(0.18 + Math.random() * 0.42),
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.015,
      swayPhase,
      swayAmp: 0.3 + Math.random() * 0.7,
      swaySpeed: 0.01 + Math.random() * 0.015,
      opacity: 0.25 + Math.random() * 0.48,
      kind: Math.random() < 0.45 ? 1 : 0,
      color: mode === "birthday"
        ? (Math.random() < 0.5 ? "#E8CF72" : "#0B6E4F")
        : (Math.random() < 0.5 ? "#D4AF37" : "#F6D97C"),
    };
  }

  if (mode === "morocco") {
    const isStar = Math.random() < 0.55;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -24,
      size: isStar ? 5 + Math.random() * 6 : 2.5 + Math.random() * 3.5,
      vx: -0.35 + Math.random() * 0.7,
      vy: 0.6 + Math.random() * 0.95,
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.03,
      swayPhase,
      swayAmp: 0.4 + Math.random() * 0.9,
      swaySpeed: 0.012 + Math.random() * 0.016,
      opacity: 0.48 + Math.random() * 0.4,
      kind: isStar ? 0 : 1,
      color: MOROCCO_COLORS[Math.floor(Math.random() * MOROCCO_COLORS.length)],
    };
  }

  if (mode === "islamic") {
    const roll = Math.random();
    const kind = roll < 0.28 ? 0 : roll < 0.62 ? 1 : 2; // 0 = crescent, 1 = 8-pt star, 2 = floating lantern spark
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 20,
      size: kind === 0 ? 7 + Math.random() * 5.5 : kind === 1 ? 3.5 + Math.random() * 4 : 2 + Math.random() * 2.5,
      vx: -0.14 + Math.random() * 0.28,
      vy: -(0.22 + Math.random() * 0.36),
      rotation: (Math.random() - 0.5) * 0.6,
      vr: (Math.random() - 0.5) * 0.008,
      swayPhase,
      swayAmp: 0.35 + Math.random() * 0.7,
      swaySpeed: 0.01 + Math.random() * 0.013,
      opacity: 0.42 + Math.random() * 0.44,
      kind,
      color: ISLAMIC_COLORS[Math.floor(Math.random() * ISLAMIC_COLORS.length)],
    };
  }

  // Autumn
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -24,
    size: 7.5 + Math.random() * 8,
    vx: 0.26 + Math.random() * 0.78,
    vy: 0.56 + Math.random() * 0.8,
    rotation: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.032,
    swayPhase,
    swayAmp: 0.85 + Math.random() * 1.35,
    swaySpeed: 0.013 + Math.random() * 0.018,
    opacity: 0.5 + Math.random() * 0.38,
    kind: Math.floor(Math.random() * 2),
    color: AUTUMN_COLORS[Math.floor(Math.random() * AUTUMN_COLORS.length)],
  };
}

function drawSnowCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    const branchR = r * 0.48;
    const bx = Math.cos(angle) * r * 0.58;
    const by = Math.sin(angle) * r * 0.58;
    ctx.moveTo(bx, by);
    ctx.lineTo(
      bx + Math.cos(angle + 0.65) * branchR * 0.52,
      by + Math.sin(angle + 0.65) * branchR * 0.52
    );
    ctx.moveTo(bx, by);
    ctx.lineTo(
      bx + Math.cos(angle - 0.65) * branchR * 0.52,
      by + Math.sin(angle - 0.65) * branchR * 0.52
    );
  }
  ctx.stroke();
}

function drawStarSparkle(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 4) * i;
    const rad = i % 2 === 0 ? r : r * 0.32;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFivePointStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outer = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
    const inner = outer + Math.PI / 5;
    const ox = Math.cos(outer) * r;
    const oy = Math.sin(outer) * r;
    const ix = Math.cos(inner) * r * 0.42;
    const iy = Math.sin(inner) * r * 0.42;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCrescent(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.35, Math.PI * 2 - 0.35, false);
  ctx.arc(r * 0.36, -r * 0.08, r * 0.78, Math.PI * 2 - 0.55, 0.55, true);
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number, round: boolean) {
  ctx.beginPath();
  if (round) {
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.8, r * 0.65, 0, r);
    ctx.bezierCurveTo(-r * 0.8, r * 0.65, -r * 0.9, -r * 0.6, 0, -r);
  } else {
    ctx.ellipse(0, 0, r * 0.56, r, 0, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.fill();
}

function drawLeaf(ctx: CanvasRenderingContext2D, r: number, wide: boolean) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  const w = wide ? r * 0.72 : r * 0.48;
  ctx.bezierCurveTo(w, -r * 0.45, w * 0.95, r * 0.45, 0, r * 0.9);
  ctx.bezierCurveTo(-w * 0.95, r * 0.45, -w, -r * 0.45, 0, -r);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = "rgba(253, 251, 247, 0.38)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.78);
  ctx.lineTo(0, r * 0.95);
  ctx.stroke();
  ctx.restore();
}

const IDLE_DELAY_MS = 4000;

interface SeasonalIdleOverlayProps {
  season: Season;
  event?: SpecialEventId | null;
}

/**
 * Full-screen pointer-events-none seasonal & special-event particle/atmosphere overlay.
 * Priority: active special event (Morocco match day, Islamic holiday, national day, birthday) -> season.
 */
export function SeasonalIdleOverlay({ season, event = null }: SeasonalIdleOverlayProps) {
  const [isIdle, setIsIdle] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isIdleRef = useRef(false);
  isIdleRef.current = isIdle;

  const mode = getVisualMode(season, event);

  useEffect(() => {
    const mq =
      typeof window !== "undefined"
        ? window.matchMedia?.("(prefers-reduced-motion: reduce)")
        : null;
    if (mq?.matches) {
      setReducedMotion(true);
      return;
    }

    let idleTimer: number | null = null;

    const scheduleIdle = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setIsIdle(true);
      }, IDLE_DELAY_MS);
    };

    const handleActivity = () => {
      setIsIdle(false);
      scheduleIdle();
    };

    scheduleIdle();

    window.addEventListener("mousemove", handleActivity, { passive: true });
    window.addEventListener("pointermove", handleActivity, { passive: true });
    window.addEventListener("touchstart", handleActivity, { passive: true });

    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("pointermove", handleActivity);
      window.removeEventListener("touchstart", handleActivity);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const maxCount =
      mode === "winter"
        ? 64
        : mode === "morocco"
          ? 52
          : mode === "islamic"
            ? 46
            : mode === "summer" || mode === "birthday"
              ? 48
              : mode === "spring"
                ? 44
                : 36;
    const particles: Particle[] = Array.from({ length: maxCount }, () =>
      createParticle(mode, width, height, true)
    );

    let rafId = 0;
    let tick = 0;
    let intensity = 0.65;

    const render = () => {
      tick += 1;
      const targetIntensity = isIdleRef.current ? 1.0 : 0.65;
      intensity += (targetIntensity - intensity) * 0.03;

      ctx.clearRect(0, 0, width, height);

      if (mode === "summer") {
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const pulse = (0.04 + 0.025 * Math.sin(tick * 0.012 + i * 1.4)) * intensity;
          const beamX = width * (0.14 + i * 0.24);
          const grad = ctx.createLinearGradient(beamX, 0, beamX + 260, height);
          grad.addColorStop(0, `rgba(212, 175, 55, ${pulse * 1.5})`);
          grad.addColorStop(0.55, `rgba(246, 217, 124, ${pulse * 0.8})`);
          grad.addColorStop(1, "rgba(246, 217, 124, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(beamX - 65, 0);
          ctx.lineTo(beamX + 115, 0);
          ctx.lineTo(beamX + 360, height);
          ctx.lineTo(beamX + 130, height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      const activeCount = Math.round(maxCount * (0.58 + 0.42 * intensity));

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.swayPhase += p.swaySpeed;
        p.x += p.vx + Math.sin(p.swayPhase) * p.swayAmp;
        p.y += p.vy;
        p.rotation += p.vr;

        if (mode === "summer" || mode === "islamic" || mode === "birthday") {
          if (p.y < -25 || p.x < -30 || p.x > width + 30) {
            particles[i] = createParticle(mode, width, height, false);
            continue;
          }
        } else if (p.y > height + 30 || p.x < -40 || p.x > width + 40) {
          particles[i] = createParticle(mode, width, height, false);
          continue;
        }

        if (i >= activeCount) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        const alphaScale = 0.68 + 0.32 * intensity;

        if (mode === "winter") {
          if (p.kind === 1) {
            const twinkle = 0.55 + 0.45 * Math.sin(tick * 0.05 + p.swayPhase * 3);
            ctx.globalAlpha = p.opacity * twinkle * alphaScale;
            ctx.fillStyle = p.color;
            drawStarSparkle(ctx, p.size);
          } else if (p.kind === 2) {
            ctx.globalAlpha = p.opacity * alphaScale;
            ctx.fillStyle = "#FFFFFF";
            ctx.shadowColor = "rgba(125, 185, 232, 0.55)";
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.globalAlpha = p.opacity * alphaScale;
            ctx.strokeStyle = "#FFFFFF";
            ctx.shadowColor = "rgba(15, 61, 104, 0.35)";
            ctx.shadowBlur = 4;
            ctx.lineWidth = 1.25;
            ctx.lineCap = "round";
            drawSnowCrystal(ctx, p.size);
          }
        } else if (mode === "spring") {
          ctx.globalAlpha = p.opacity * alphaScale;
          ctx.fillStyle = p.color;
          ctx.shadowColor = "rgba(200, 90, 50, 0.14)";
          ctx.shadowBlur = 3;
          drawPetal(ctx, p.size, p.kind === 0);
        } else if (mode === "summer" || mode === "birthday") {
          const shimmer = 0.45 + 0.55 * Math.sin(tick * 0.035 + p.swayPhase * 2);
          ctx.globalAlpha = p.opacity * shimmer * alphaScale;
          ctx.fillStyle = p.color;
          if (p.kind === 1) {
            drawStarSparkle(ctx, p.size * 1.4);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (mode === "morocco") {
          ctx.globalAlpha = p.opacity * alphaScale;
          ctx.fillStyle = p.color;
          ctx.shadowColor = "rgba(0, 0, 0, 0.16)";
          ctx.shadowBlur = 3;
          if (p.kind === 0) {
            drawFivePointStar(ctx, p.size);
          } else {
            ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
          }
        } else if (mode === "islamic") {
          const glow = 0.65 + 0.35 * Math.sin(tick * 0.03 + p.swayPhase * 2);
          ctx.globalAlpha = p.opacity * glow * alphaScale;
          ctx.fillStyle = p.color;
          ctx.shadowColor = "rgba(232, 207, 114, 0.5)";
          ctx.shadowBlur = 6;
          if (p.kind === 0) {
            drawCrescent(ctx, p.size);
          } else if (p.kind === 1) {
            drawStarSparkle(ctx, p.size);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.globalAlpha = p.opacity * alphaScale;
          ctx.fillStyle = p.color;
          ctx.shadowColor = "rgba(9, 38, 66, 0.16)";
          ctx.shadowBlur = 3;
          drawLeaf(ctx, p.size, p.kind === 0);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    window.addEventListener("resize", resize);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [mode, reducedMotion]);

  if (reducedMotion) return null;

  const atmosphereClass =
    mode === "morocco"
      ? "event-atmosphere-morocco"
      : mode === "islamic"
        ? "event-atmosphere-islamic"
        : mode === "birthday"
          ? "event-atmosphere-birthday"
          : `season-atmosphere-${season}`;

  return (
    <>
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[5] pointer-events-none transition-all duration-700 ${atmosphereClass}`}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-20 pointer-events-none"
      />
    </>
  );
}
