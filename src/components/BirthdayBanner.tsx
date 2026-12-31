import { useEffect, useRef } from "react";
import { Music, Pause, X } from "lucide-react";
import type { ActiveEventInfo } from "../lib/events";

const CONFETTI_COLORS = [
  "#D4AF37", // antique gold
  "#E8CF72", // champagne gold
  "#0B6E4F", // emerald zellige green
  "#6050DC", // Majorelle blue
  "#C85A32", // warm terracotta
  "#FDFBF7", // ivory sparkle
];

interface ConfettiPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  sway: number;
  color: string;
  opacity: number;
  isStar: boolean;
}

/**
 * Gentle celebratory confetti sparkles overlay shown while the birthday banner is active.
 */
export function BirthdayConfetti({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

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

    const makePiece = (randomY: boolean): ConfettiPiece => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -18 - Math.random() * 40,
      w: 5 + Math.random() * 5.5,
      h: 3 + Math.random() * 3.5,
      vx: -0.35 + Math.random() * 0.7,
      vy: 0.7 + Math.random() * 1.15,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.06,
      sway: Math.random() * Math.PI * 2,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      opacity: 0.55 + Math.random() * 0.35,
      isStar: Math.random() < 0.32,
    });

    const pieces: ConfettiPiece[] = Array.from({ length: 48 }, () => makePiece(true));
    let rafId = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.sway += 0.025;
        p.x += p.vx + Math.sin(p.sway) * 0.55;
        p.y += p.vy;
        p.rot += p.vr;

        if (p.y > height + 24 || p.x < -30 || p.x > width + 30) {
          pieces[i] = makePiece(false);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;

        if (p.isStar) {
          const r = p.w * 0.9;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI / 4) * k;
            const rad = k % 2 === 0 ? r : r * 0.34;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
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
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-25 pointer-events-none"
    />
  );
}

interface BirthdayBannerProps {
  event: ActiveEventInfo | null;
  visible: boolean;
  onDismiss?: () => void;
  birthdayMusicPlaying?: boolean;
  onToggleBirthdayMusic?: () => void;
}

function getBannerGradient(eventId: ActiveEventInfo["id"]): string {
  if (eventId === "morocco-match" || eventId === "morocco-national") {
    return "linear-gradient(100deg, #9C1D24 0%, #C1272D 45%, #006233 100%)";
  }
  if (eventId === "ramadan" || eventId === "islamic-new-year" || eventId === "arafah") {
    return "linear-gradient(100deg, #0B253A 0%, #0A4A3E 52%, #07382B 100%)";
  }
  // Birthday, Eid al-Fitr, Eid al-Adha, Mawlid
  return "linear-gradient(100deg, #074E38 0%, #0B6E4F 48%, #095C42 100%)";
}

function BannerEmblem({ eventId }: { eventId: ActiveEventInfo["id"] }) {
  if (eventId === "morocco-match" || eventId === "morocco-national") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2.5L14.9 9.2L22 9.8L16.5 14.4L18.2 21.5L12 17.7L5.8 21.5L7.5 14.4L2 9.8L9.1 9.2L12 2.5Z"
          stroke="#E8CF72"
          strokeWidth="1.9"
          strokeLinejoin="round"
          fill="#006233"
          fillOpacity="0.6"
        />
      </svg>
    );
  }
  if (
    eventId === "ramadan" ||
    eventId === "eid-al-fitr" ||
    eventId === "eid-al-adha" ||
    eventId === "arafah" ||
    eventId === "islamic-new-year" ||
    eventId === "mawlid"
  ) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M15.5 3.5a8.5 8.5 0 1 0 5 15.2A7 7 0 0 1 15.5 3.5Z"
          fill="#E8CF72"
        />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" fill="#D4AF37" fillOpacity="0.92" />
      <rect
        x="6"
        y="6"
        width="12"
        height="12"
        transform="rotate(45 12 12)"
        fill="#E8CF72"
        fillOpacity="0.92"
      />
      <circle cx="12" cy="12" r="2.5" fill="#0B6E4F" />
    </svg>
  );
}

/**
 * Festive banner for birthdays (any user's saved birthday or Dec 18),
 * Morocco National Team match days, Moroccan national holidays, and Islamic occasions only.
 */
export function BirthdayBanner({
  event,
  visible,
  onDismiss,
  birthdayMusicPlaying = false,
  onToggleBirthdayMusic,
}: BirthdayBannerProps) {
  if (!visible || !event) return null;

  const isBirthday = event.id === "birthday";

  return (
    <div
      role="status"
      className="relative overflow-hidden shrink-0 border-b border-[#D4AF37]/75 px-4 sm:px-6 py-2.5 animate-najma-banner"
      style={{ background: getBannerGradient(event.id) }}
    >
      {/* Subtle traveling gold sheen */}
      <div
        className="najma-birthday-shimmer absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(105deg, transparent 35%, rgba(212, 175, 55, 0.24) 50%, transparent 65%)",
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-center gap-2.5 sm:gap-3 text-center pr-8 pl-2 sm:px-10">
        <span className="hidden sm:inline-block shrink-0">
          <BannerEmblem eventId={event.id} />
        </span>

        <p className="font-display text-[0.86rem] sm:text-[0.94rem] font-medium tracking-[0.005em] text-[#FDFBF7] leading-snug">
          {event.greeting}
        </p>

        {isBirthday && onToggleBirthdayMusic && (
          <button
            type="button"
            onClick={onToggleBirthdayMusic}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D4AF37]/25 hover:bg-[#D4AF37]/40 border border-[#E8CF72]/60 text-[11px] font-medium text-[#FDFBF7] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title={birthdayMusicPlaying ? "Pause Happy Birthday music" : "Play Happy Birthday music"}
          >
            {birthdayMusicPlaying ? (
              <>
                <Pause className="w-3 h-3 text-[#E8CF72]" />
                <span>Pause Song</span>
              </>
            ) : (
              <>
                <Music className="w-3 h-3 text-[#E8CF72]" />
                <span>Play Song</span>
              </>
            )}
          </button>
        )}

        <span className="hidden sm:inline-block shrink-0">
          <BannerEmblem eventId={event.id} />
        </span>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide event banner"
            className="absolute right-0 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#F4E6B0] hover:text-white hover:bg-white/12 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
