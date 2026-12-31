import type { SpeechLang } from "../types";

export function stripMarkdownForSpeech(raw: string, maxChars = 1400): string {
  const cleaned = raw
    .replace(/```[\s\(\S\)]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*•+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/^\|?[-:\s|]+\|$/gm, "")
    .replace(/\|/g, ", ")
    .replace(/\$\$/g, " ")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxChars) return cleaned;
  const sliced = cleaned.slice(0, maxChars);
  const lastPeriod = Math.max(
    sliced.lastIndexOf(". "),
    sliced.lastIndexOf("! "),
    sliced.lastIndexOf("? ")
  );
  if (lastPeriod > maxChars * 0.6) {
    return sliced.slice(0, lastPeriod + 1).trim();
  }
  return sliced.trim();
}

export function stopBrowserSpeech(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function getFemaleVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const maleKeywords = [
    "male", "david", "mark", "george", "daniel", "thomas", "paul",
    "maged", "tarik", "naayf", "hamed", "guy", "james", "richard",
    "alex", "henri", "remy", "claude", "antoine", "mehdi", "youssef"
  ];
  return window.speechSynthesis.getVoices().filter((v) => {
    const lower = v.name.toLowerCase();
    return !maleKeywords.some((m) => lower.includes(m));
  });
}

export interface BrowserSpeechOptions {
  voiceName?: string;
  rate?: number;
  pitch?: number;
  lang?: SpeechLang;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
}

export function speakWithBrowserFallback(
  text: string,
  options: BrowserSpeechOptions
): boolean {
  const spokenText = stripMarkdownForSpeech(text, 2200);
  if (!spokenText || typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onEnd?.();
    return false;
  }

  stopBrowserSpeech();

  const utterance = new SpeechSynthesisUtterance(spokenText);

  // Auto-detect Arabic, French, or English from the text itself
  const isArabic = /[\u0600-\u06FF]/.test(spokenText);
  const isFrench = /[éèêëàâùûüôîïç]/i.test(spokenText);
  const detectedLang = isArabic ? "ar-SA" : isFrench ? "fr-FR" : options.lang || "en-US";

  utterance.lang = detectedLang;
  utterance.rate = Math.min(1.5, Math.max(0.7, options.rate ?? 1.0));
  utterance.pitch = Math.min(1.3, Math.max(0.7, options.pitch ?? 1.06));

  const femaleVoices = getFemaleVoices();
  if (options.voiceName && options.voiceName !== "auto") {
    const chosen = femaleVoices.find((v) => v.name === options.voiceName || v.voiceURI === options.voiceName);
    if (chosen) utterance.voice = chosen;
  } else {
    const langPrefix = detectedLang.slice(0, 2).toLowerCase();
    const preferredFemaleRegex = /female|zira|aria|jenny|samantha|google|salma|laila|amira|hortense|denise|julie|elise|natural/i;
    const matchingVoice =
      femaleVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix) && preferredFemaleRegex.test(v.name)) ||
      femaleVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchingVoice) utterance.voice = matchingVoice;
  }

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = (e) => {
    options.onEnd?.();
    if (e.error !== "interrupted" && e.error !== "canceled") {
      options.onError?.(`Speech error: ${e.error}`);
    }
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

export async function synthesizeSpeechWithClone(
  _text: string,
  _audioBlobOrUrl?: unknown,
  _signal?: AbortSignal
): Promise<{ ok: boolean; audioDataUrl?: string; fallback?: boolean }> {
  return { ok: false, fallback: true };
}


