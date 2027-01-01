import type {
  GeminiAccent,
  GeminiSpeechStyle,
  GeminiVoiceName,
  PersonalityPreset,
  SpeechLang,
} from "../types";

export const GEMINI_VOICES: Array<{
  id: GeminiVoiceName;
  name: string;
  vibe: string;
  tone: string;
}> = [
  { id: "Kore", name: "Kore", vibe: "Warm & articulate", tone: "Female · Default" },
  { id: "Zephyr", name: "Zephyr", vibe: "Bright & airy", tone: "Female" },
  { id: "Puck", name: "Puck", vibe: "Lively & upbeat", tone: "Expressive" },
  { id: "Charon", name: "Charon", vibe: "Calm & deep", tone: "Grounded" },
  { id: "Fenrir", name: "Fenrir", vibe: "Bold & dynamic", tone: "Strong" },
];

export const GEMINI_ACCENTS: Array<{
  id: GeminiAccent;
  label: string;
  sample: string;
}> = [
  {
    id: "auto",
    label: "Auto-Detect (All Languages & Accents)",
    sample: "Salam! I'm Najma, speaking every language and accent naturally — going beyond the limits.",
  },
  {
    id: "en-US",
    label: "English (American)",
    sample: "Hey there! I'm Najma, here and ready to go beyond the limits with you.",
  },
  {
    id: "en-GB",
    label: "English (British)",
    sample: "Lovely to hear from you! I'm Najma — shall we go beyond the limits today?",
  },
  {
    id: "fr-FR",
    label: "Français (France)",
    sample: "Salam ! Je suis Najma, toujours prête à aller au-delà des limites avec toi.",
  },
  {
    id: "ar-MA",
    label: "العربية (المغرب / Darija)",
    sample: "سلام! أنا نجمة، صوتي طبيعي ودافئ، ومستعدة نمشي معاك لما بعد الحدود.",
  },
  {
    id: "ar-EG",
    label: "العربية (مصر / Egyptian)",
    sample: "أهلاً بيك! أنا نجمة، جاهزة أساعدك ونوصل سوا لما بعد الحدود.",
  },
];

export const GEMINI_STYLES: Array<{
  id: GeminiSpeechStyle;
  label: string;
  desc: string;
}> = [
  { id: "natural", label: "Natural Conversational", desc: "Balanced, human-like pacing" },
  { id: "warm", label: "Warm & Friendly", desc: "Kind, inviting, gentle tone" },
  { id: "energetic", label: "Energetic & Playful", desc: "Upbeat, lively, smiling voice" },
  { id: "calm", label: "Calm & Soothing", desc: "Soft, relaxed, thoughtful pace" },
  { id: "teacher", label: "Clear Teacher", desc: "Articulate, reassuring, steady" },
  { id: "storyteller", label: "Expressive Storyteller", desc: "Rich emotion and natural pauses" },
];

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
    sliced.lastIndexOf("? "),
    sliced.lastIndexOf("؟ "),
    sliced.lastIndexOf("، ")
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

export interface GeminiSpeechRequest {
  voice?: GeminiVoiceName;
  accent?: GeminiAccent;
  style?: GeminiSpeechStyle;
  lang?: SpeechLang;
  personality?: PersonalityPreset;
  signal?: AbortSignal;
}

export interface GeminiSpeechResult {
  ok: boolean;
  audioDataUrl?: string;
  mimeType?: string;
  voice?: string;
  language?: string;
  error?: string;
}

export async function synthesizeGeminiSpeech(
  text: string,
  options: GeminiSpeechRequest = {}
): Promise<GeminiSpeechResult> {
  const spokenText = stripMarkdownForSpeech(text, 1600);
  if (!spokenText) {
    return { ok: false, error: "Nothing to speak." };
  }

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: spokenText,
        voice: options.voice || "Kore",
        accent: options.accent || "auto",
        style: options.style || "natural",
        lang: options.lang || "en-US",
        personality: options.personality || "default",
      }),
      signal: options.signal,
    });

    const data = (await res.json().catch(() => ({}))) as GeminiSpeechResult;
    if (!res.ok || !data.ok || !data.audioDataUrl) {
      return {
        ok: false,
        error: data.error || "Unable to generate Najma voice right now.",
      };
    }

    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, error: "Cancelled" };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error generating speech.",
    };
  }
}

const MALE_VOICE_REGEX =
  /david|mark|maged|tarik|george|james|richard|mohamed|ahmed|male|brian|ryan|tom|oliver|nathan|daniel|alex|fred|ralph|lee|edward|arthur|bruce|charles|herman|kevin|paul|peter|robert|steven|thomas|william|moe|rashid|naayf|hamed/i;

export function getFemaleVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.filter((v) => {
    const name = v.name || "";
    const lang = v.lang || "";
    if (MALE_VOICE_REGEX.test(name)) return false;
    return lang.startsWith("en") || lang.startsWith("fr") || lang.startsWith("ar");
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

  if (/[\u3040-\u30FF]/.test(spokenText)) {
    utterance.lang = "ja-JP";
  } else if (/[\uAC00-\uD7AF]/.test(spokenText)) {
    utterance.lang = "ko-KR";
  } else if (/[\u4E00-\u9FFF]/.test(spokenText)) {
    utterance.lang = "zh-CN";
  } else if (/[\u0900-\u097F]/.test(spokenText)) {
    utterance.lang = "hi-IN";
  } else if (/[\u0400-\u04FF]/.test(spokenText)) {
    utterance.lang = "ru-RU";
  } else if (isArabic) {
    utterance.lang = "ar-MA";
  } else if (/[ñ¿¡]|\b(hola|gracias|buenos|cómo|estás)\b/i.test(spokenText)) {
    utterance.lang = "es-ES";
  } else if (/[ãõ]|\b(não|você|obrigado|olá)\b/i.test(spokenText)) {
    utterance.lang = "pt-BR";
  } else if (/[ßäöüÄÖÜ]|\b(und|ist|ich|nicht|hallo|danke)\b/i.test(spokenText)) {
    utterance.lang = "de-DE";
  } else if (/\b(ciao|grazie|buongiorno)\b/i.test(spokenText)) {
    utterance.lang = "it-IT";
  } else if (/[ğüşöçıİĞÜŞÖÇ]|\b(merhaba|teşekkür)\b/i.test(spokenText)) {
    utterance.lang = "tr-TR";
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
      femaleVoices.find(
        (v) =>
          v.lang.startsWith(langPrefix) &&
          /natural|samantha|aria|google|zira|hazel|catherine|amelie|fatima|laila|salma|yasmine|victoria|karen/i.test(
            v.name
          )
      ) ||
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
  text: string,
  _audioBlobOrUrl?: unknown,
  signal?: AbortSignal
): Promise<{ ok: boolean; audioDataUrl?: string; fallback?: boolean }> {
  const res = await synthesizeGeminiSpeech(text, { signal });
  if (res.ok && res.audioDataUrl) {
    return { ok: true, audioDataUrl: res.audioDataUrl };
  }
  return { ok: false, fallback: true };
}
