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
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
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
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s+([,.!?؟،;:])/g, "$1")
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

export function isStartVoiceChatCommand(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 120) return false;
  return (
    /\b(start|begin|open|enable|turn on|activate|launch|let'?s do|enter|switch to)\s+(the\s+)?(a\s+)?(live\s+)?(voice\s*(chat|mode|conversation|call)|hands[- ]free(\s*mode)?|speaking\s*mode|audio\s*chat)\b/i.test(t) ||
    /^(voice\s*chat|voice\s*mode|talk\s*to\s*me|speak\s*to\s*me|start\s*talking|let'?s\s*talk|let'?s\s*chat\s*by\s*voice|hands[- ]free)[.!?\s]*$/i.test(t) ||
    /\b(commence|active|lance|ouvre|d[ée]marre)\s+(le\s+|la\s+)?(chat\s+vocal|mode\s+vocal|voix|conversation\s+vocale)\b/i.test(t) ||
    /^(parle[- ]?moi|on\s+parle)[.!?\s]*$/i.test(t) ||
    /\b(inicia|activa|empieza)\s+(el\s+)?(chat\s+de\s+voz|modo\s+de\s+voz|voz)\b/i.test(t) ||
    /(شغل|فعل|بدا|ابدأ|افتح|نبدأ|نبدا)\s*(لي\s*)?(الصوت|المحادثة\s*الصوتية|الشات\s*الصوتي|وضع\s*الصوت|الوضع\s*الصوتي|الكلام)/i.test(t) ||
    /^(كلمني|تحدث\s*معي|هضر\s*معايا|تكلم\s*معايا|hder\s*m3aya|hdar\s*m3aya|dir\s*voice)[.!?\s؟]*$/i.test(t)
  );
}

export function isStopVoiceChatCommand(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 100) return false;
  return (
    /\b(stop|end|exit|close|disable|turn off|mute|leave|quit)\s+(the\s+)?(live\s+)?(voice\s*(chat|mode|conversation|call)|hands[- ]free(\s*mode)?|speaking|talking|voice)\b/i.test(t) ||
    /^(stop\s*talking|mute|quiet|silence|be\s*quiet|end\s*voice)[.!?\s]*$/i.test(t) ||
    /\b(arr[êe]te|coupe|d[ée]sactive|ferme)\s+(le\s+|la\s+)?(chat\s+vocal|mode\s+vocal|voix)\b/i.test(t) ||
    /(وقف|أوقف|اغلق|أغلق|عطل|اطفئ|طفي)\s*(الصوت|المحادثة\s*الصوتية|الشات\s*الصوتي|وضع\s*الصوت)/i.test(t) ||
    /^(سكت|اسكت|صافي\s*سكت|باراكا)[.!?\s؟]*$/i.test(t)
  );
}

export function extractSpeakableSentences(
  buffer: string,
  flushAll = false
): { sentences: string[]; remainder: string } {
  const sentences: string[] = [];
  let working = buffer;

  // Match sentence-ending punctuation followed by whitespace or newline
  const sentenceEnd = /([.!?؟。！？\n])(?:\s+|$)/;
  while (working.length > 0) {
    const match = sentenceEnd.exec(working);
    if (!match || match.index === undefined) break;
    const endIdx = match.index + match[1].length;
    const candidate = working.slice(0, endIdx).trim();
    // Avoid splitting on tiny abbreviations like "e.g." or "Mr." or "1."
    const isShort = candidate.length < 18 && !/[!?؟。！？\n]$/.test(candidate);
    const isAbbrev = /\b(?:mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e|\d)\.$/i.test(candidate);
    if (isShort || isAbbrev) {
      const nextSlice = working.slice(endIdx);
      const nextMatch = sentenceEnd.exec(nextSlice);
      if (!nextMatch || nextMatch.index === undefined) break;
      const combinedEnd = endIdx + nextMatch.index + nextMatch[1].length;
      const combined = working.slice(0, combinedEnd).trim();
      const cleaned = stripMarkdownForSpeech(combined, 380);
      if (cleaned) sentences.push(cleaned);
      working = working.slice(combinedEnd).trimStart();
      continue;
    }

    const cleaned = stripMarkdownForSpeech(candidate, 380);
    if (cleaned) sentences.push(cleaned);
    working = working.slice(endIdx).trimStart();
  }

  // If the buffer grew long without punctuation, split cleanly on comma/space
  if (!flushAll && working.length > 210) {
    const slice = working.slice(0, 190);
    const breakAt = Math.max(
      slice.lastIndexOf(", "),
      slice.lastIndexOf("، "),
      slice.lastIndexOf("; "),
      slice.lastIndexOf(" ")
    );
    if (breakAt > 80) {
      const cleaned = stripMarkdownForSpeech(working.slice(0, breakAt + 1), 380);
      if (cleaned) sentences.push(cleaned);
      working = working.slice(breakAt + 1).trimStart();
    }
  }

  if (flushAll && working.trim()) {
    const cleaned = stripMarkdownForSpeech(working, 500);
    if (cleaned) sentences.push(cleaned);
    working = "";
  }

  return { sentences, remainder: working };
}

let sharedVoiceCtx: AudioContext | null = null;

function getSharedVoiceContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedVoiceCtx || sharedVoiceCtx.state === "closed") {
    sharedVoiceCtx = new Ctx();
  }
  return sharedVoiceCtx;
}

export function unlockVoiceAudio(): void {
  try {
    const ctx = getSharedVoiceContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // Ignore autoplay unlock errors
  }
}

export interface VoicePlaybackHandle {
  stop: () => void;
}

export function playCrystalClearVoice(
  audioDataUrl: string,
  options: {
    playbackRate?: number;
    onEnded?: () => void;
    onError?: () => void;
  }
): VoicePlaybackHandle {
  const rate = Math.min(1.5, Math.max(0.7, options.playbackRate ?? 1.0));
  let stopped = false;
  let activeSource: AudioBufferSourceNode | null = null;
  let fallbackAudio: HTMLAudioElement | null = null;

  const finish = (cb?: () => void) => {
    if (stopped) return;
    stopped = true;
    cb?.();
  };

  const playWithHtmlAudio = () => {
    if (stopped) return;
    const audio = new Audio(audioDataUrl);
    audio.playbackRate = rate;
    (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    fallbackAudio = audio;
    audio.onended = () => finish(options.onEnded);
    audio.onerror = () => finish(options.onError);
    void audio.play().catch(() => finish(options.onError));
  };

  const ctx = getSharedVoiceContext();
  if (ctx) {
    void (async () => {
      try {
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
        const res = await fetch(audioDataUrl);
        const raw = await res.arrayBuffer();
        if (stopped) return;
        const decoded = await ctx.decodeAudioData(raw.slice(0));
        if (stopped) return;

        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.playbackRate.value = rate;

        // Clean studio speech clarity chain: rumble cut + vocal presence + gentle limiter
        const highPass = ctx.createBiquadFilter();
        highPass.type = "highpass";
        highPass.frequency.value = 85;
        highPass.Q.value = 0.7;

        const presence = ctx.createBiquadFilter();
        presence.type = "peaking";
        presence.frequency.value = 3200;
        presence.Q.value = 0.9;
        presence.gain.value = 2.6;

        const warmth = ctx.createBiquadFilter();
        warmth.type = "lowshelf";
        warmth.frequency.value = 220;
        warmth.gain.value = 1.1;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.14;

        const makeupGain = ctx.createGain();
        makeupGain.gain.value = 1.12;

        source.connect(highPass);
        highPass.connect(warmth);
        warmth.connect(presence);
        presence.connect(compressor);
        compressor.connect(makeupGain);
        makeupGain.connect(ctx.destination);

        activeSource = source;
        source.onended = () => finish(options.onEnded);
        source.start(0);
      } catch {
        playWithHtmlAudio();
      }
    })();
  } else {
    playWithHtmlAudio();
  }

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      try {
        activeSource?.stop();
        activeSource?.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      activeSource = null;
      if (fallbackAudio) {
        fallbackAudio.pause();
        fallbackAudio.src = "";
        fallbackAudio = null;
      }
    },
  };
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
  fast?: boolean;
  signal?: AbortSignal;
}

export interface GeminiSpeechResult {
  ok: boolean;
  audioDataUrl?: string;
  mimeType?: string;
  voice?: string;
  language?: string;
  timedOut?: boolean;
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

  const timeoutMs = options.fast ? 13000 : 25000;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      return { ok: false, error: "Cancelled" };
    }
    options.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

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
        fast: Boolean(options.fast),
      }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as GeminiSpeechResult;
    if (!res.ok || !data.ok || !data.audioDataUrl) {
      return {
        ok: false,
        timedOut: res.status === 504,
        error: data.error || "Unable to generate Najma voice right now.",
      };
    }

    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      if (timedOut) {
        return { ok: false, timedOut: true, error: "Najma Voice is busy right now." };
      }
      return { ok: false, error: "Cancelled" };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error generating speech.",
    };
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener("abort", onExternalAbort);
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
          /online.*natural|natural.*online|enhanced|neural/i.test(v.name)
      ) ||
      femaleVoices.find(
        (v) =>
          v.lang.startsWith(langPrefix) &&
          /natural|samantha|aria|jenny|sonia|google|zira|hazel|catherine|amelie|denise|fatima|laila|salma|yasmine|victoria|karen|siri/i.test(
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
