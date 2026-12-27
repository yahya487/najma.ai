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

export function pcmBase64ToWavUrl(base64Data: string): string {
  const binaryString = atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const sampleRate = 24000;
  const channels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = bytes.length;
  const chunkSize = 36 + dataSize;

  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  // "RIFF"
  view.setUint8(0, 0x52); view.setUint8(1, 0x49); view.setUint8(2, 0x46); view.setUint8(3, 0x46);
  view.setUint32(4, chunkSize, true);
  // "WAVE"
  view.setUint8(8, 0x57); view.setUint8(9, 0x41); view.setUint8(10, 0x56); view.setUint8(11, 0x45);
  // "fmt "
  view.setUint8(12, 0x66); view.setUint8(13, 0x6d); view.setUint8(14, 0x74); view.setUint8(15, 0x20);
  view.setUint32(16, 16, true); // SubChunk1Size (16 for PCM)
  view.setUint16(20, 1, true);  // AudioFormat (1 for PCM)
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  // "data"
  view.setUint8(36, 0x64); view.setUint8(37, 0x61); view.setUint8(38, 0x74); view.setUint8(39, 0x61);
  view.setUint32(40, dataSize, true);

  const wavBlob = new Blob([header, bytes], { type: "audio/wav" });
  return URL.createObjectURL(wavBlob);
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
  if (!spokenText) {
    options.onEnd?.();
    return false;
  }

  stopBrowserSpeech();
  options.onStart?.();

  fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: spokenText,
      lang: options.lang || "en-US",
    }),
    signal: AbortSignal.timeout(35000),
  })
    .then(async (res) => {
      const data = (await res.json()) as { ok?: boolean; audioDataUrl?: string; error?: string };
      if (!res.ok || !data.ok || !data.audioDataUrl) {
        throw new Error(data.error || "Failed to generate spoken audio via Gemini.");
      }

      let audioUrl = data.audioDataUrl;
      if (audioUrl.startsWith("data:")) {
        const commaIdx = audioUrl.indexOf(",");
        if (commaIdx !== -1) {
          const mimePart = audioUrl.slice(5, commaIdx);
          const base64Part = audioUrl.slice(commaIdx + 1);
          if (!mimePart.includes("wav") && !mimePart.includes("mp3")) {
            audioUrl = pcmBase64ToWavUrl(base64Part);
          }
        }
      }

      const audio = new Audio(audioUrl);
      audio.playbackRate = Math.min(1.5, Math.max(0.7, options.rate ?? 1.0));
      audio.onended = () => options.onEnd?.();
      audio.onerror = () => {
        options.onEnd?.();
        options.onError?.("Error playing generated audio.");
      };
      await audio.play();
    })
    .catch((err) => {
      options.onEnd?.();
      options.onError?.(err instanceof Error ? err.message : String(err));
    });

  return true;
}

export async function synthesizeSpeechWithClone(
  _text: string,
  _audioBlobOrUrl?: any,
  _signal?: AbortSignal
): Promise<{ ok: boolean; audioDataUrl?: string; fallback?: boolean }> {
  return { ok: false, fallback: true };
}
