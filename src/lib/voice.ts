import type { SpeechLang } from "../types";

export function stripMarkdownForSpeech(raw: string, maxChars = 1400): string {
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, " ")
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

const MALE_VOICE_REGEX = /david|mark|maged|tarik|george|james|richard|mohamed|ahmed|male|zira|brian|ryan|tom|oliver|nathan|daniel|alex|fred|ralph|lee|edward|arthur|bruce|charles|herman|kevin|paul|peter|robert|steven|thomas|william|moe|rashid|naayf|hamed/i;

export function getFemaleVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.filter((v) => {
    const name = v.name || "";
    const lang = v.lang || "";
    if (MALE_VOICE_REGEX.test(name)) return false;
    const isSupportedLang = lang.startsWith("en") || lang.startsWith("fr") || lang.startsWith("ar");
    if (!isSupportedLang) return false;
    return true;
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
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onError?.("Browser speech synthesis is not supported here.");
    return false;
  }

  const spokenText = stripMarkdownForSpeech(text, 2200);
  if (!spokenText) {
    options.onEnd?.();
    return false;
  }

  stopBrowserSpeech();

  const utterance = new SpeechSynthesisUtterance(spokenText);
  const isArabic = /[\u0600-\u06FF]/.test(spokenText) || options.lang === "ar-MA";
  const isFrench = /[éàèêçâîôùûëïù]/.test(spokenText) || options.lang === "fr-FR";

  utterance.rate = Math.min(1.5, Math.max(0.7, options.rate ?? 1.0));
  utterance.pitch = Math.min(1.3, Math.max(0.7, options.pitch ?? 1.0));

  if (isArabic) {
    utterance.lang = "ar-MA";
  } else if (isFrench) {
    utterance.lang = "fr-FR";
  } else {
    utterance.lang = options.lang || "en-US";
  }

  try {
    const femaleVoices = getFemaleVoices();
    const langPrefix = utterance.lang.split("-")[0];

    const chosen = options.voiceName
      ? femaleVoices.find((v) => v.name === options.voiceName)
      : undefined;

    const bestFemale =
      chosen ||
      femaleVoices.find((v) => v.lang.startsWith(langPrefix) && /natural|samantha|aria|google|zira|hazel|catherine|amelie|fatima|laila|salma|yasmine|victoria|karen/i.test(v.name)) ||
      femaleVoices.find((v) => v.lang.startsWith(langPrefix)) ||
      femaleVoices.find((v) => v.lang.startsWith("en")) ||
      femaleVoices[0];

    if (bestFemale) {
      utterance.voice = bestFemale;
    }
  } catch {
    // Ignore voice selection errors
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    options.onEnd?.();
  };

  utterance.onstart = () => options.onStart?.();
  utterance.onend = finish;
  utterance.onerror = finish;

  window.setTimeout(finish, Math.max(4000, spokenText.length * 130));

  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    finish();
    options.onError?.(String(err));
    return false;
  }

  return true;
}

export async function synthesizeSpeechWithClone(
  _text: string,
  _audioBlobOrUrl?: any,
  _signal?: AbortSignal
): Promise<{ ok: boolean; audioDataUrl?: string; fallback?: boolean }> {
  return { ok: false, fallback: true };
}

