import { useEffect, useRef, useState } from "react";

type Season = "winter" | "spring" | "summer" | "autumn";

function getCurrentSeason(date: Date): Season {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  if (month === 11 || month <= 1) return "winter"; // Dec - Feb
  if (month >= 2 && month <= 4) return "spring"; // Mar - May
  if (month >= 5 && month <= 7) return "summer"; // Jun - Aug
  return "autumn"; // Sep - Nov
}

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

const SPRING_COLORS = [
  "#F9C8D9", // soft cherry pink
  "#F4A8C3", // warm blossom pink
  "#FFF7F9", // crisp white blossom
  "#FFE6EF", // pale petal blush
  "#FFF2DC", // Moroccan orange blossom ivory
];

const AUTUMN_COLORS = [
  "#C85A32", // warm terracotta
  "#D9772B", // burnt amber
  "#D4AF37", // antique gold
  "#B44324", // deep spice rust
  "#E39C3B", // golden ochre
];

function createParticle(season: Season, width: number, height: number, randomY = true): Particle {
  const swayPhase = Math.random() * Math.PI * 2;
  if (season === "winter") {
    const isGoldSparkle = Math.random() < 0.28;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -20,
      size: isGoldSparkle ? 3 + Math.random() * 4.5 : 4 + Math.random() * 7.5,
      vx: -0.18 + Math.random() * 0.36,
      vy: isGoldSparkle ? 0.35 + Math.random() * 0.55 : 0.45 + Math.random() * 0.9,
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.015,
      swayPhase,
      swayAmp: 0.4 + Math.random() * 0.85,
      swaySpeed: 0.008 + Math.random() * 0.012,
      opacity: isGoldSparkle ? 0.45 + Math.random() * 0.45 : 0.48 + Math.random() * 0.42,
      kind: isGoldSparkle ? 1 : 0,
      color: isGoldSparkle ? "#D4AF37" : "#FFFFFF",
    };
  }

  if (season === "spring") {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -20,
      size: 6 + Math.random() * 6,
      vx: 0.4 + Math.random() * 0.75,
      vy: 0.45 + Math.random() * 0.65,
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.025,
      swayPhase,
      swayAmp: 0.7 + Math.random() * 1.1,
      swaySpeed: 0.012 + Math.random() * 0.016,
      opacity: 0.52 + Math.random() * 0.38,
      kind: Math.random() < 0.5 ? 0 : 1,
      color: SPRING_COLORS[Math.floor(Math.random() * SPRING_COLORS.length)],
    };
  }

  if (season === "summer") {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 15,
      size: 1.8 + Math.random() * 3.8,
      vx: -0.15 + Math.random() * 0.3,
      vy: -(0.2 + Math.random() * 0.45),
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.01,
      swayPhase,
      swayAmp: 0.3 + Math.random() * 0.7,
      swaySpeed: 0.01 + Math.random() * 0.015,
      opacity: 0.25 + Math.random() * 0.5,
      kind: Math.random() < 0.35 ? 1 : 0,
      color: Math.random() < 0.5 ? "#D4AF37" : "#F6D97C",
    };
  }

  // Autumn
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -24,
    size: 8 + Math.random() * 8,
    vx: 0.28 + Math.random() * 0.8,
    vy: 0.6 + Math.random() * 0.85,
    rotation: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.032,
    swayPhase,
    swayAmp: 0.9 + Math.random() * 1.4,
    swaySpeed: 0.013 + Math.random() * 0.018,
    opacity: 0.52 + Math.random() * 0.38,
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
    ctx.lineTo(bx + Math.cos(angle + 0.65) * branchR * 0.52, by + Math.sin(angle + 0.65) * branchR * 0.52);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle - 0.65) * branchR * 0.52, by + Math.sin(angle - 0.65) * branchR * 0.52);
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

/**
 * Full-screen pointer-events-none seasonal particle animation.
 * Awakens after 4 seconds of mouse inactivity and pauses immediately when moved.
 */
export function SeasonalIdleOverlay() {
  const [isIdle, setIsIdle] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seasonRef = useRef<Season>(getCurrentSeason(new Date()));

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let idleTimer: number | null = null;

    const scheduleIdle = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        seasonRef.current = getCurrentSeason(new Date());
        setIsIdle(true);
      }, IDLE_DELAY_MS);
    };

    const handleActivity = () => {
      setIsIdle(false);
      scheduleIdle();
    };

    // Start the 4-second countdown on mount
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
    if (!isIdle) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const season = seasonRef.current;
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

    const count =
      season === "summer" ? 56 : season === "winter" ? 52 : season === "spring" ? 42 : 34;
    const particles: Particle[] = Array.from({ length: count }, () =>
      createParticle(season, width, height, true)
    );

    let rafId = 0;
    let tick = 0;

    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Summer diagonal golden sunbeams softly pulsing across the sky
      if (season === "summer") {
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const pulse = 0.055 + 0.03 * Math.sin(tick * 0.012 + i * 1.4);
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

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.swayPhase += p.swaySpeed;
        p.x += p.vx + Math.sin(p.swayPhase) * p.swayAmp;
        p.y += p.vy;
        p.rotation += p.vr;

        if (season === "summer") {
          if (p.y < -20 || p.x < -30 || p.x > width + 30) {
            particles[i] = createParticle(season, width, height, false);
            continue;
          }
        } else if (p.y > height + 30 || p.x < -40 || p.x > width + 40) {
          particles[i] = createParticle(season, width, height, false);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (season === "winter") {
          if (p.kind === 1) {
            const twinkle = 0.55 + 0.45 * Math.sin(tick * 0.05 + p.swayPhase * 3);
            ctx.globalAlpha = p.opacity * twinkle;
            ctx.fillStyle = p.color;
            drawStarSparkle(ctx, p.size);
          } else {
            ctx.globalAlpha = p.opacity;
            ctx.strokeStyle = "#FFFFFF";
            ctx.shadowColor = "rgba(15, 61, 104, 0.32)";
            ctx.shadowBlur = 4;
            ctx.lineWidth = 1.25;
            ctx.lineCap = "round";
            drawSnowCrystal(ctx, p.size);
          }
        } else if (season === "spring") {
          ctx.globalAlpha = p.opacity;
          ctx.fillStyle = p.color;
          ctx.shadowColor = "rgba(200, 90, 50, 0.14)";
          ctx.shadowBlur = 3;
          drawPetal(ctx, p.size, p.kind === 0);
        } else if (season === "summer") {
          const shimmer = 0.45 + 0.55 * Math.sin(tick * 0.035 + p.swayPhase * 2);
          ctx.globalAlpha = p.opacity * shimmer;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = p.opacity;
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
  }, [isIdle]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 z-20 pointer-events-none transition-opacity ${
        isIdle ? "opacity-100 duration-500" : "opacity-0 duration-150"
      }`}
    />
  );
}
