import type { EventMode, SpecialEventId, UserBirthday } from "../types";

export interface LiveMatchInfo {
  matchDay: boolean;
  title?: string;
  detail?: string;
}

export interface ActiveEventInfo {
  id: SpecialEventId;
  title: string;
  greeting: string;
  subtitle?: string;
  isUserBirthday?: boolean;
  isCreatorBirthday?: boolean;
}

interface HijriDate {
  month: number; // 1 = Muharram ... 9 = Ramadan, 10 = Shawwal, 12 = Dhu al-Hijjah
  day: number;
}

/**
 * Computes the current Islamic (Hijri) date using browser-native Intl calendar support.
 * Used exclusively to recognize Islamic occasions (no other religious holidays are included).
 */
export function getHijriDate(date: Date = new Date()): HijriDate | null {
  const locales = ["en-u-ca-islamic-umalqura", "en-u-ca-islamic"];
  for (const locale of locales) {
    try {
      const parts = new Intl.DateTimeFormat(locale, {
        month: "numeric",
        day: "numeric",
      }).formatToParts(date);
      const monthStr = parts.find((p) => p.type === "month")?.value;
      const dayStr = parts.find((p) => p.type === "day")?.value;
      const month = Number.parseInt(monthStr || "", 10);
      const day = Number.parseInt(dayStr || "", 10);
      if (Number.isFinite(month) && Number.isFinite(day) && month >= 1 && month <= 12 && day >= 1 && day <= 30) {
        return { month, day };
      }
    } catch {
      // Try fallback locale
    }
  }
  return null;
}

const MOROCCAN_NATIONAL_DAYS: Array<{
  month: number; // 1-12
  day: number;
  title: string;
  greeting: string;
  subtitle: string;
}> = [
  {
    month: 1,
    day: 14,
    title: "Amazigh New Year",
    greeting: "Assegas Amegaz! Happy Amazigh New Year (إيض يناير).",
    subtitle: "Celebrating Moroccan Amazigh heritage & renewal",
  },
  {
    month: 7,
    day: 30,
    title: "Throne Day",
    greeting: "Happy Throne Day! عيد عرش سعيد — Celebrating Morocco.",
    subtitle: "Moroccan National Celebration",
  },
  {
    month: 8,
    day: 14,
    title: "Oued Ed-Dahab Day",
    greeting: "Remembering Oued Ed-Dahab Day (ذكرى وادي الذهب).",
    subtitle: "Moroccan National Day",
  },
  {
    month: 8,
    day: 20,
    title: "Revolution of the King & People",
    greeting: "Commemorating the Revolution of the King & the People.",
    subtitle: "Moroccan National Day",
  },
  {
    month: 8,
    day: 21,
    title: "Youth Day",
    greeting: "Happy Youth Day (عيد الشباب) — Wishing Morocco's youth brilliance!",
    subtitle: "Moroccan National Celebration",
  },
  {
    month: 11,
    day: 6,
    title: "Green March Day",
    greeting: "Happy Green March Day (ذكرى المسيرة الخضراء) — Dima Maghrib!",
    subtitle: "Moroccan National Celebration",
  },
  {
    month: 11,
    day: 18,
    title: "Independence Day",
    greeting: "Happy Independence Day (عيد الاستقلال) — Dima Maghrib!",
    subtitle: "Moroccan National Celebration",
  },
];

export const EVENT_OPTIONS: Array<{
  id: EventMode;
  label: string;
  description: string;
}> = [
  {
    id: "auto",
    label: "Auto",
    description: "Follows today's real date, Islamic calendar, birthdays, and live Morocco match days.",
  },
  {
    id: "morocco-match",
    label: "Atlas Lions Match",
    description: "Crimson, emerald & gold stadium energy with Moroccan stars.",
  },
  {
    id: "ramadan",
    label: "Ramadan",
    description: "Serene moonlight emerald & gold with glowing crescents and lanterns.",
  },
  {
    id: "eid-al-fitr",
    label: "Eid al-Fitr",
    description: "Festive Eid Mubarak gold & emerald sparkles and lanterns.",
  },
  {
    id: "eid-al-adha",
    label: "Eid al-Adha",
    description: "Joyous Eid al-Adha emerald & antique-gold lantern atmosphere.",
  },
  {
    id: "islamic-new-year",
    label: "Islamic New Year",
    description: "Peaceful Hijri New Year night glow with crescent moons and stars.",
  },
  {
    id: "mawlid",
    label: "Mawlid al-Nabi",
    description: "Warm lantern shimmer & emerald blossoms honoring Mawlid.",
  },
  {
    id: "morocco-national",
    label: "Morocco Day",
    description: "Crimson, green & gold celebration for Moroccan national holidays.",
  },
];

function getPresetEventInfo(
  id: Exclude<SpecialEventId, "birthday">,
  liveMatch?: LiveMatchInfo | null
): ActiveEventInfo {
  switch (id) {
    case "morocco-match":
      return {
        id: "morocco-match",
        title: liveMatch?.title || "Morocco Match Day",
        greeting: liveMatch?.title
          ? `${liveMatch.title} — Dima Maghrib! Go Atlas Lions!`
          : "Dima Maghrib! Go Atlas Lions — Morocco Match Day!",
        subtitle: liveMatch?.detail || "Supporting the Morocco National Football Team",
      };
    case "ramadan":
      return {
        id: "ramadan",
        title: "Ramadan Mubarak",
        greeting: "Ramadan Mubarak! رمضان مبارك كريم — Wishing you peace, light & barakah.",
        subtitle: "Blessed month of Ramadan",
      };
    case "eid-al-fitr":
      return {
        id: "eid-al-fitr",
        title: "Eid al-Fitr",
        greeting: "Eid Mubarak! عيد فطر سعيد — May your days be filled with joy and blessings.",
        subtitle: "Islamic Holiday · Shawwal",
      };
    case "eid-al-adha":
      return {
        id: "eid-al-adha",
        title: "Eid al-Adha",
        greeting: "Eid al-Adha Mubarak! عيد أضحى مبارك — Wishing you warmth, peace & joy.",
        subtitle: "Islamic Holiday · Dhu al-Hijjah",
      };
    case "arafah":
      return {
        id: "arafah",
        title: "Day of Arafah",
        greeting: "Blessed Day of Arafah — يوم عرفة مبارك. Wishing you accepted prayers & peace.",
        subtitle: "Islamic Occasion · 9 Dhu al-Hijjah",
      };
    case "islamic-new-year":
      return {
        id: "islamic-new-year",
        title: "Islamic New Year",
        greeting: "Happy Hijri New Year! عام هجري سعيد — May this year bring peace & prosperity.",
        subtitle: "1 Muharram",
      };
    case "mawlid":
      return {
        id: "mawlid",
        title: "Mawlid al-Nabi",
        greeting: "Eid Mawlid Mubarak! ذكرى مولد نبوي شريف مبارك.",
        subtitle: "12 Rabi' al-Awwal",
      };
    case "morocco-national":
      return {
        id: "morocco-national",
        title: "Moroccan National Day",
        greeting: "Dima Maghrib! Celebrating Morocco's proud heritage and unity.",
        subtitle: "Moroccan National Celebration",
      };
  }
}

export function resolveActiveEvent(
  eventMode: EventMode,
  userBirthday: UserBirthday | null,
  userName: string,
  liveMatch: LiveMatchInfo | null = null,
  date: Date = new Date()
): ActiveEventInfo | null {
  if (eventMode !== "auto") {
    return getPresetEventInfo(eventMode, liveMatch);
  }

  const month = date.getMonth() + 1; // 1-12
  const day = date.getDate(); // 1-31
  const trimmedName = userName.trim();

  // 1. Personal User Birthday or Creator's Birthday (Dec 18)
  const matchesUserBirthday =
    Boolean(userBirthday) &&
    userBirthday!.month === month &&
    userBirthday!.day === day;
  const matchesCreatorBirthday = month === 12 && day === 18;

  if (matchesCreatorBirthday) {
    return {
      id: "birthday",
      title: "Happy Birthday to my creator Yahya the G.O.A.T!",
      greeting: "Happy Birthday to my creator Yahya the G.O.A.T!",
      subtitle: "December 18 · Creator's Birthday",
      isUserBirthday: matchesUserBirthday,
      isCreatorBirthday: true,
    };
  }

  if (matchesUserBirthday) {
    const greeting = trimmedName
      ? `Happy Birthday, ${trimmedName}! Wishing you a brilliant, joyful year ahead!`
      : "Happy Birthday! Wishing you a brilliant, joyful year ahead!";
    return {
      id: "birthday",
      title: trimmedName ? `Happy Birthday, ${trimmedName}` : "Happy Birthday",
      greeting,
      subtitle: "Your special day",
      isUserBirthday: true,
      isCreatorBirthday: false,
    };
  }

  // 2. Live Morocco National Team Match Day
  if (liveMatch?.matchDay) {
    return getPresetEventInfo("morocco-match", liveMatch);
  }

  // 3. Islamic Holidays ONLY (explicitly excludes all non-Islamic religious holidays)
  const hijri = getHijriDate(date);
  if (hijri) {
    if (hijri.month === 1 && hijri.day === 1) {
      return getPresetEventInfo("islamic-new-year");
    }
    if (hijri.month === 3 && hijri.day === 12) {
      return getPresetEventInfo("mawlid");
    }
    if (hijri.month === 10 && hijri.day >= 1 && hijri.day <= 3) {
      return getPresetEventInfo("eid-al-fitr");
    }
    if (hijri.month === 12 && hijri.day === 9) {
      return getPresetEventInfo("arafah");
    }
    if (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 13) {
      return getPresetEventInfo("eid-al-adha");
    }
    if (hijri.month === 9) {
      return getPresetEventInfo("ramadan");
    }
  }

  // 4. Moroccan National Holidays
  const national = MOROCCAN_NATIONAL_DAYS.find(
    (h) => h.month === month && h.day === day
  );
  if (national) {
    return {
      id: "morocco-national",
      title: national.title,
      greeting: national.greeting,
      subtitle: national.subtitle,
    };
  }

  return null;
}

export const EVENT_ISLAMIC_SET = new Set<SpecialEventId>([
  "ramadan",
  "eid-al-fitr",
  "eid-al-adha",
  "arafah",
  "islamic-new-year",
  "mawlid",
]);

export function getMonthNames(): string[] {
  return [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
}
