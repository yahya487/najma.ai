import type { Season, SeasonMode } from "../types";

export function getCurrentSeason(date: Date = new Date()): Season {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  if (month === 11 || month <= 1) return "winter"; // Dec - Feb
  if (month >= 2 && month <= 4) return "spring"; // Mar - May
  if (month >= 5 && month <= 7) return "summer"; // Jun - Aug
  return "autumn"; // Sep - Nov
}

export function resolveSeason(mode: SeasonMode, date: Date = new Date()): Season {
  if (mode === "auto") return getCurrentSeason(date);
  return mode;
}

export interface SeasonMeta {
  id: Season;
  label: string;
  months: string;
  description: string;
}

export const SEASON_META: Record<Season, SeasonMeta> = {
  winter: {
    id: "winter",
    label: "Winter",
    months: "Dec – Feb",
    description: "Falling snowflakes and a frosted reply box that freezes when your mouse moves away.",
  },
  spring: {
    id: "spring",
    label: "Spring",
    months: "Mar – May",
    description: "Drifting blossom petals and soft corner flowers on the reply box when idle.",
  },
  summer: {
    id: "summer",
    label: "Summer",
    months: "Jun – Aug",
    description: "Warm golden dust motes and sunlit rays sweeping across the reply box when idle.",
  },
  autumn: {
    id: "autumn",
    label: "Autumn",
    months: "Sep – Nov",
    description: "Tumbling amber leaves and cozy spiced-gold leaves resting on the reply box when idle.",
  },
};
