import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Loader2,
  Monitor,
  Music,
  Play,
  RefreshCw,
  Sliders,
  Smartphone,
  Square,
  Subtitles,
  Volume2,
} from "lucide-react";
import type {
  AudioClipConfig,
  GeminiAccent,
  GeminiSpeechStyle,
  GeminiVoiceName,
  NajmaSettings,
  VideoProject,
  VideoScene,
  VoiceCloneConfig,
} from "../types";
import {
  GEMINI_ACCENTS,
  GEMINI_STYLES,
  GEMINI_VOICES,
  synthesizeGeminiSpeech,
} from "../lib/voice";
import {
  SOUNDTRACK_PRESETS,
  VOICE_EFFECTS,
  applyVoiceEffectChain,
  generateSoundtrackWavBytes,
  previewAudioWithEffect,
  type SoundtrackPresetId,
  type VoiceEffectId,
} from "../lib/videoAudio";
import { fetchSectionImageFromServer } from "../lib/pdf";

type VideoFormat = "short" | "youtube";
type CaptionStyle = "shorts-bold" | "cinema" | "minimal" | "off";

interface PreparedScene {
  scene: VideoScene;
  img: HTMLImageElement | null;
  audioBuffer: AudioBuffer | null;
  durationSec: number;
  startSec: number;
  endSec: number;
  motionType: number;
  words: string[];
}

interface BokehParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

const CAPTION_OPTIONS: Array<{ id: CaptionStyle; label: string; desc: string }> = [
  { id: "shorts-bold", label: "Shorts Viral", desc: "Popped word-by-word highlight captions" },
  { id: "cinema", label: "Cinema Subtitles", desc: "Clean lower-third documentary bar" },
  { id: "minimal", label: "Minimal", desc: "Crisp editorial text with soft shadow" },
  { id: "off", label: "Off", desc: "Clean full-bleed motion footage" },
];

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function pickBestRecorderMime(): { mimeType: string; ext: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", ext: "webm" };
  }
  const candidates: Array<{ mimeType: string; ext: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "", ext: "webm" };
}

function createParticles(count: number, w: number, h: number): BokehParticle[] {
  const arr: BokehParticle[] = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 2 + Math.random() * 5.5,
      vx: (Math.random() - 0.5) * 18,
      vy: -12 - Math.random() * 24,
      alpha: 0.14 + Math.random() * 0.28,
    });
  }
  return arr;
}

function drawCoverImageWithMotion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  w: number,
  h: number,
  progress: number,
  motionType: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  if (!img) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#082036");
    bg.addColorStop(0.5, "#0F3D68");
    bg.addColorStop(1, "#0B4D3E");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Slowly rotating golden Moroccan star motif
    const angle = progress * 0.25;
    const size = Math.min(w, h) * (0.28 + easeInOutQuad(progress) * 0.06);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(angle);
    ctx.strokeStyle = "rgba(232, 207, 114, 0.35)";
    ctx.lineWidth = 4;
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  const iw = img.naturalWidth || 1280;
  const ih = img.naturalHeight || 720;
  const baseScale = Math.max(w / iw, h / ih);
  const p = easeInOutQuad(progress);

  let zoom = 1.04 + p * 0.14;
  let panX = 0;
  let panY = 0;

  switch (motionType % 6) {
    case 0: // Slow dramatic zoom-in
      zoom = 1.03 + p * 0.16;
      break;
    case 1: // Slow pull-back reveal
      zoom = 1.2 - p * 0.15;
      break;
    case 2: // Pan left to right
      zoom = 1.15;
      panX = (0.5 - p) * w * 0.09;
      break;
    case 3: // Pan right to left
      zoom = 1.15;
      panX = (p - 0.5) * w * 0.09;
      break;
    case 4: // Diagonal drift upward
      zoom = 1.12 + p * 0.09;
      panX = (0.5 - p) * w * 0.05;
      panY = (0.5 - p) * h * 0.06;
      break;
    default: // Tilt reveal downward
      zoom = 1.14 + (1 - p) * 0.06;
      panY = (p - 0.5) * h * 0.07;
      break;
  }

  const dw = iw * baseScale * zoom;
  const dh = ih * baseScale * zoom;
  const dx = (w - dw) / 2 + panX;
  const dy = (h - dh) / 2 + panY;

  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawCaptions(
  ctx: CanvasRenderingContext2D,
  item: PreparedScene,
  localTime: number,
  w: number,
  h: number,
  isShort: boolean,
  style: CaptionStyle
) {
  if (style === "off" || item.words.length === 0) return;

  const speechWindow = Math.max(1.2, item.durationSec - 0.35);
  const wordProgress = Math.max(0, Math.min(0.999, localTime / speechWindow));
  const activeWordIdx = Math.floor(wordProgress * item.words.length);

  if (style === "shorts-bold") {
    const chunkSize = isShort ? 3 : 5;
    const chunkIdx = Math.floor(activeWordIdx / chunkSize);
    const chunkStart = chunkIdx * chunkSize;
    const chunkWords = item.words.slice(chunkStart, chunkStart + chunkSize);
    const fontSize = isShort ? 56 : 50;
    const lineY = isShort ? h * 0.67 : h * 0.78;
    const gap = isShort ? 18 : 16;

    ctx.save();
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Measure chunk total width and split into two lines if wide
    const displayWords = chunkWords.map((word) => word.toUpperCase());
    const maxLineW = w * 0.84;
    const rows: Array<Array<{ text: string; globalIdx: number; width: number }>> = [[]];
    let currentRowW = 0;

    displayWords.forEach((word, i) => {
      const ww = ctx.measureText(word).width;
      const needed = rows[rows.length - 1].length > 0 ? ww + gap : ww;
      if (currentRowW + needed > maxLineW && rows[rows.length - 1].length > 0) {
        rows.push([{ text: word, globalIdx: chunkStart + i, width: ww }]);
        currentRowW = ww;
      } else {
        rows[rows.length - 1].push({ text: word, globalIdx: chunkStart + i, width: ww });
        currentRowW += needed;
      }
    });

    const rowHeight = fontSize * 1.32;
    const startY = lineY - ((rows.length - 1) * rowHeight) / 2;

    rows.forEach((row, rIdx) => {
      const totalRowW = row.reduce((acc, wObj, idx) => acc + wObj.width + (idx > 0 ? gap : 0), 0);
      let cursorX = (w - totalRowW) / 2;
      const y = startY + rIdx * rowHeight;

      row.forEach((wObj) => {
        const isActive = wObj.globalIdx === activeWordIdx;
        if (isActive) {
          ctx.save();
          ctx.fillStyle = "#D4AF37";
          drawRoundedRect(
            ctx,
            cursorX - 10,
            y - fontSize * 0.62,
            wObj.width + 20,
            fontSize * 1.24,
            12
          );
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = "#091829";
          ctx.fillText(wObj.text, cursorX, y + 2);
        } else {
          ctx.lineWidth = 10;
          ctx.strokeStyle = "rgba(6, 18, 32, 0.92)";
          ctx.lineJoin = "round";
          ctx.strokeText(wObj.text, cursorX, y + 2);
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(wObj.text, cursorX, y + 2);
        }
        cursorX += wObj.width + gap;
      });
    });

    ctx.restore();
    return;
  }

  if (style === "cinema") {
    const fontSize = isShort ? 34 : 30;
    ctx.save();
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const maxW = w * 0.82;
    const lines = wrapTextLines(ctx, item.scene.narration, maxW, isShort ? 4 : 2);
    const padX = 26;
    const padY = 16;
    const lh = fontSize * 1.32;
    const boxW = Math.min(w * 0.9, Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2);
    const boxH = lines.length * lh + padY * 2;
    const bx = (w - boxW) / 2;
    const by = isShort ? h * 0.72 - boxH / 2 : h - 72 - boxH;

    ctx.fillStyle = "rgba(7, 20, 36, 0.76)";
    drawRoundedRect(ctx, bx, by, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#FDFBF7";
    lines.forEach((line, i) => {
      ctx.fillText(line, w / 2, by + padY + i * lh);
    });
    ctx.restore();
    return;
  }

  // Minimal clean subtitle style
  const fontSize = isShort ? 34 : 28;
  ctx.save();
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const lines = wrapTextLines(ctx, item.scene.narration, w * 0.84, isShort ? 4 : 2);
  const lh = fontSize * 1.32;
  const baseY = isShort ? h * 0.78 : h - 54;
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#FFFFFF";
  lines.forEach((line, i) => {
    const y = baseY - (lines.length - 1 - i) * lh;
    ctx.fillText(line, w / 2, y);
  });
  ctx.restore();
}

function makeVideoFileName(title: string, ext: "mp4" | "webm", format: VideoFormat): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 44);
  return `${slug || "najma-video"}-${format === "short" ? "short" : "hd"}.${ext}`;
}

interface VideoProjectCardProps {
  project: VideoProject;
  voiceClone?: VoiceCloneConfig | null;
  videoMusicTrack?: AudioClipConfig | null;
  settings?: NajmaSettings;
}

export function VideoProjectCard({
  project,
  videoMusicTrack = null,
  settings,
}: VideoProjectCardProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [building, setBuilding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [outputExt, setOutputExt] = useState<"mp4" | "webm">("mp4");
  const [embeddedSummary, setEmbeddedSummary] = useState<string | null>(null);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);

  // Format & visual studio controls
  const [format, setFormat] = useState<VideoFormat>(project.format || "short");
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>("shorts-bold");

  // Studio Audio Settings (initialized from user's global Najma voice settings)
  const [showStudioControls, setShowStudioControls] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState<GeminiVoiceName>(
    settings?.geminiVoice || "Kore"
  );
  const [selectedAccent, setSelectedAccent] = useState<GeminiAccent>(
    settings?.geminiAccent || "auto"
  );
  const [selectedStyle, setSelectedStyle] = useState<GeminiSpeechStyle>(
    settings?.geminiStyle || "storyteller"
  );
  const [selectedEffect, setSelectedEffect] = useState<VoiceEffectId>("cinema");
  const [soundtrack, setSoundtrack] = useState<SoundtrackPresetId>(
    videoMusicTrack ? "custom" : "cinematic"
  );
  const [musicVolume, setMusicVolume] = useState(0.2);

  // Live scene voice preview
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewStopRef = useRef<(() => void) | null>(null);
  const cancelBuildRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelBuildRef.current = true;
      previewStopRef.current?.();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const scenes = project.scenes;
  const total = scenes.length;
  const safeIdx = Math.min(sceneIdx, Math.max(0, total - 1));
  const current = scenes[safeIdx];

  const stopPreview = () => {
    previewStopRef.current?.();
    previewStopRef.current = null;
    setPreviewPlaying(false);
    setPreviewLoading(false);
  };

  const handlePreviewScene = async () => {
    if (previewPlaying || previewLoading) {
      stopPreview();
      return;
    }
    setError(null);
    setPreviewLoading(true);
    try {
      const tts = await synthesizeGeminiSpeech(current.narration, {
        voice: selectedVoice,
        accent: selectedAccent,
        style: selectedStyle,
        lang: settings?.speechLang || "en-US",
        personality: settings?.personalityPreset || "default",
      });
      if (!tts.ok || !tts.audioDataUrl) {
        setError(tts.error || "Could not preview voice for this scene.");
        setPreviewLoading(false);
        return;
      }
      setPreviewLoading(false);
      setPreviewPlaying(true);
      const handle = await previewAudioWithEffect(tts.audioDataUrl, selectedEffect);
      previewStopRef.current = handle.stop;
      await handle.ended;
      if (previewStopRef.current === handle.stop) {
        previewStopRef.current = null;
        setPreviewPlaying(false);
      }
    } catch {
      stopPreview();
      setError("Could not play voice preview.");
    }
  };

  const handleCancelBuild = () => {
    cancelBuildRef.current = true;
    setStatusLabel("Stopping render…");
  };

  const handleBuildVideo = async () => {
    if (building || total === 0) return;
    stopPreview();
    cancelBuildRef.current = false;
    setBuilding(true);
    setError(null);
    setVoiceWarning(null);
    setEmbeddedSummary(null);
    setProgress(3);
    setStatusLabel("Setting up 30fps motion studio…");

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx || typeof MediaRecorder === "undefined") {
      setError("Your browser does not support in-browser video recording.");
      setBuilding(false);
      return;
    }

    const isShort = format === "short";
    const W = isShort ? 720 : 1280;
    const H = isShort ? 1280 : 720;
    const FPS = 30;
    const TRANSITION_SEC = 0.5;

    let audioCtx: AudioContext | null = null;
    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let nextVideoUrl: string | null = null;

    try {
      audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume().catch(() => {});
      }

      const prepared: PreparedScene[] = [];
      let cursorSec = 0;
      let voicedCount = 0;

      // Step 1: Load visuals & synthesize real Gemini voiceovers for every scene
      for (let i = 0; i < total; i++) {
        if (cancelBuildRef.current) throw new Error("Render cancelled.");
        const scene = scenes[i];
        setProgress(5 + Math.round((i / total) * 38));
        setStatusLabel(`Fetching HD visual for scene ${i + 1} of ${total}…`);

        const imageDataUrl =
          scene.imageUrl && scene.imageUrl.startsWith("data:image/")
            ? scene.imageUrl
            : await fetchSectionImageFromServer({
                searchQuery: scene.searchQuery,
                heading: scene.title,
                imagePrompt: scene.imagePrompt,
              });
        const img = imageDataUrl ? await loadImage(imageDataUrl) : null;

        setStatusLabel(`Recording ${selectedVoice} voiceover for scene ${i + 1} of ${total}…`);
        // Pace requests gently between scenes to avoid rate limits
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 550));
        }

        let audioBuffer: AudioBuffer | null = null;
        let durationSec = Math.max(
          3.8,
          Math.min(
            10,
            scene.durationSec || Math.ceil((scene.narration.split(/\s+/).length || 12) / 2.4)
          )
        );

        let tts = await synthesizeGeminiSpeech(scene.narration, {
          voice: selectedVoice,
          accent: selectedAccent,
          style: selectedStyle,
          lang: settings?.speechLang || "en-US",
          personality: settings?.personalityPreset || "default",
        });

        // Automatic client-side retry with backoff if voice service is momentarily busy
        for (let retry = 0; retry < 2 && (!tts.ok || !tts.audioDataUrl); retry++) {
          if (cancelBuildRef.current) throw new Error("Render cancelled.");
          setStatusLabel(
            `Retrying ${selectedVoice} voice for scene ${i + 1} (${retry + 1}/2)…`
          );
          await new Promise((r) => setTimeout(r, 1400 * (retry + 1)));
          tts = await synthesizeGeminiSpeech(scene.narration, {
            voice: selectedVoice,
            accent: selectedAccent,
            style: selectedStyle,
            lang: settings?.speechLang || "en-US",
            personality: settings?.personalityPreset || "default",
          });
        }

        if (tts.ok && tts.audioDataUrl) {
          try {
            const resp = await fetch(tts.audioDataUrl);
            const arrBuf = await resp.arrayBuffer();
            audioBuffer = await audioCtx.decodeAudioData(arrBuf);
            const rate =
              selectedEffect === "deep" ? 0.9 : selectedEffect === "bright" ? 1.06 : 1.0;
            const effectiveDur = audioBuffer.duration / rate;
            durationSec = Math.max(3.2, effectiveDur + 0.45);
            voicedCount++;
          } catch {
            // Leave silent timing if decoding fails
          }
        } else {
          setVoiceWarning(
            "One or more scenes could not finish voiceover after retrying. Click Rebuild to try again."
          );
        }

        const startSec = cursorSec;
        const endSec = startSec + durationSec;
        cursorSec = endSec;

        prepared.push({
          scene,
          img,
          audioBuffer,
          durationSec,
          startSec,
          endSec,
          motionType: i,
          words: scene.narration.trim().split(/\s+/).filter(Boolean),
        });
      }

      if (cancelBuildRef.current) throw new Error("Render cancelled.");

      const totalDurationSec = cursorSec;

      // Step 2: Prepare background soundtrack AudioBuffer
      let bgmBuffer: AudioBuffer | null = null;
      if (soundtrack !== "none" && musicVolume > 0.01) {
        try {
          let musicBytes: Uint8Array | null = null;
          if (soundtrack === "custom" && videoMusicTrack) {
            musicBytes = base64ToUint8Array(videoMusicTrack.data);
          } else if (
            soundtrack === "ambient-hijaz" ||
            soundtrack === "cinematic" ||
            soundtrack === "uplifting"
          ) {
            musicBytes = generateSoundtrackWavBytes(soundtrack, 16);
          }
          if (musicBytes) {
            const copy = musicBytes.slice().buffer;
            bgmBuffer = await audioCtx.decodeAudioData(copy);
          }
        } catch {
          bgmBuffer = null;
        }
      }

      // Step 3: Set up live 30fps Canvas + Web Audio mix destination + MediaRecorder
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      const dest = audioCtx.createMediaStreamDestination();
      const canvasStream = canvas.captureStream(FPS);
      const combinedTracks = [
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ];
      stream = new MediaStream(combinedTracks);

      const { mimeType, ext } = pickBestRecorderMime();
      recorder = mimeType
        ? new MediaRecorder(stream, {
            mimeType,
            videoBitsPerSecond: isShort ? 4_500_000 : 5_000_000,
            audioBitsPerSecond: 128_000,
          })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve, reject) => {
        recorder!.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
        };
        recorder!.onerror = () => reject(new Error("Recording failed during export."));
      });

      const particles = createParticles(isShort ? 26 : 32, W, H);
      const startTimeMs = performance.now();
      const audioStart = audioCtx.currentTime + 0.08;

      // Schedule background music loop with gentle auto-ducking & fade out
      if (bgmBuffer) {
        const bgmSource = audioCtx.createBufferSource();
        bgmSource.buffer = bgmBuffer;
        bgmSource.loop = true;
        const bgmGain = audioCtx.createGain();
        const duckVol = Math.max(0.03, musicVolume * 0.65);
        bgmGain.gain.setValueAtTime(0.001, audioStart);
        bgmGain.gain.linearRampToValueAtTime(duckVol, audioStart + 0.8);
        bgmGain.gain.setValueAtTime(duckVol, Math.max(audioStart + 1, audioStart + totalDurationSec - 1.1));
        bgmGain.gain.linearRampToValueAtTime(0.001, audioStart + totalDurationSec);
        bgmSource.connect(bgmGain);
        bgmGain.connect(dest);
        bgmSource.start(audioStart);
        bgmSource.stop(audioStart + totalDurationSec + 0.25);
      }

      // Schedule every scene's Gemini voiceover through the chosen DSP effect chain
      for (const item of prepared) {
        if (!item.audioBuffer) continue;
        const src = audioCtx.createBufferSource();
        src.buffer = item.audioBuffer;
        applyVoiceEffectChain(audioCtx, src, selectedEffect, dest);
        src.start(audioStart + item.startSec + 0.08);
      }

      recorder.start(150);

      // Step 4: Render real 30fps animated frames synced to the audio clock
      await new Promise<void>((resolve, reject) => {
        let lastFrameMs = performance.now();

        const renderLoop = () => {
          if (cancelBuildRef.current) {
            try {
              recorder?.stop();
            } catch {
              // Ignore
            }
            reject(new Error("Render cancelled."));
            return;
          }

          const nowMs = performance.now();
          const dt = Math.min(0.08, (nowMs - lastFrameMs) / 1000);
          lastFrameMs = nowMs;

          const elapsed = (nowMs - startTimeMs) / 1000;
          const pct = Math.min(99, 45 + Math.round((elapsed / Math.max(1, totalDurationSec)) * 54));
          setProgress(pct);
          setStatusLabel(
            `Rendering ${isShort ? "9:16 Short" : "16:9 HD"} · ${Math.min(
              totalDurationSec,
              elapsed
            ).toFixed(1)}s / ${totalDurationSec.toFixed(1)}s`
          );

          // Find current scene index
          let currentIdx = prepared.length - 1;
          for (let i = 0; i < prepared.length; i++) {
            if (elapsed < prepared[i].endSec) {
              currentIdx = i;
              break;
            }
          }
          const item = prepared[currentIdx];
          const localTime = Math.max(0, elapsed - item.startSec);
          const localProgress = Math.max(0, Math.min(1, localTime / Math.max(0.1, item.durationSec)));

          // Clear frame
          ctx.fillStyle = "#061422";
          ctx.fillRect(0, 0, W, H);

          // Draw outgoing scene underneath during crossfade transition
          if (currentIdx > 0 && localTime < TRANSITION_SEC) {
            const prevItem = prepared[currentIdx - 1];
            drawCoverImageWithMotion(ctx, prevItem.img, W, H, 1, prevItem.motionType, 1);
            const fadeAlpha = easeInOutQuad(localTime / TRANSITION_SEC);
            drawCoverImageWithMotion(ctx, item.img, W, H, localProgress, item.motionType, fadeAlpha);
          } else {
            drawCoverImageWithMotion(ctx, item.img, W, H, localProgress, item.motionType, 1);
          }

          // Subtle cinematic top/bottom contrast scrims
          const topScrim = ctx.createLinearGradient(0, 0, 0, isShort ? 260 : 165);
          topScrim.addColorStop(0, "rgba(5, 16, 28, 0.78)");
          topScrim.addColorStop(1, "rgba(5, 16, 28, 0)");
          ctx.fillStyle = topScrim;
          ctx.fillRect(0, 0, W, isShort ? 260 : 165);

          const botScrim = ctx.createLinearGradient(0, H * (isShort ? 0.48 : 0.56), 0, H);
          botScrim.addColorStop(0, "rgba(5, 16, 28, 0)");
          botScrim.addColorStop(0.65, "rgba(5, 16, 28, 0.72)");
          botScrim.addColorStop(1, "rgba(5, 16, 28, 0.92)");
          ctx.fillStyle = botScrim;
          ctx.fillRect(0, H * (isShort ? 0.48 : 0.56), W, H * (isShort ? 0.52 : 0.44));

          // Animated golden atmospheric bokeh dust particles
          ctx.save();
          for (const pt of particles) {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            if (pt.y < -12) {
              pt.y = H + 10;
              pt.x = Math.random() * W;
            }
            if (pt.x < -12) pt.x = W + 10;
            if (pt.x > W + 12) pt.x = -10;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(246, 224, 146, ${pt.alpha})`;
            ctx.fill();
          }
          ctx.restore();

          // Subtle top story progress bar
          const overallProgress = Math.min(1, elapsed / Math.max(0.1, totalDurationSec));
          ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
          ctx.fillRect(0, 0, W, isShort ? 8 : 6);
          const barGrad = ctx.createLinearGradient(0, 0, W, 0);
          barGrad.addColorStop(0, "#D4AF37");
          barGrad.addColorStop(0.55, "#E8CF72");
          barGrad.addColorStop(1, "#0B6E4F");
          ctx.fillStyle = barGrad;
          ctx.fillRect(0, 0, W * overallProgress, isShort ? 8 : 6);

          // Subtle corner branding tag
          ctx.save();
          ctx.font = `700 ${isShort ? 20 : 18}px system-ui, -apple-system, sans-serif`;
          ctx.fillStyle = "#E8CF72";
          ctx.textBaseline = "top";
          ctx.textAlign = "left";
          ctx.fillText(
            `${String(currentIdx + 1).padStart(2, "0")}/${String(total).padStart(2, "0")}`,
            isShort ? 34 : 44,
            isShort ? 32 : 26
          );
          ctx.textAlign = "right";
          ctx.fillStyle = "rgba(253, 251, 247, 0.78)";
          ctx.fillText("Najma", W - (isShort ? 34 : 44), isShort ? 32 : 26);
          ctx.restore();

          // Animated Hook Title Pop on Scene 1 (first 2.3s) & clean chapter heading on other scenes
          const titleAnim = easeOutCubic(Math.min(1, localTime / 0.45));
          const titleAlpha =
            currentIdx === 0 && localTime > 2.4
              ? Math.max(0, 1 - (localTime - 2.4) / 0.5)
              : currentIdx === 0
                ? titleAnim
                : localTime < 0.35
                  ? titleAnim
                  : localTime > item.durationSec - 0.35
                    ? Math.max(0, (item.durationSec - localTime) / 0.35)
                    : 0.92;

          if (titleAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = titleAlpha;
            const yOffset = (1 - titleAnim) * 24;
            ctx.font = `bold ${isShort ? 44 : 38}px Georgia, serif`;
            ctx.textAlign = isShort ? "center" : "left";
            ctx.textBaseline = "top";
            ctx.shadowColor = "rgba(0,0,0,0.85)";
            ctx.shadowBlur = 14;
            ctx.fillStyle = "#FDFBF7";
            const heading =
              currentIdx === 0 ? project.title : item.scene.title;
            const headingLines = wrapTextLines(ctx, heading, W * (isShort ? 0.84 : 0.76), 2);
            const headingStartY = (isShort ? 92 : 68) + yOffset;
            headingLines.forEach((line, li) => {
              ctx.fillText(
                line,
                isShort ? W / 2 : 44,
                headingStartY + li * (isShort ? 54 : 46)
              );
            });
            ctx.restore();
          }

          // Viral word-by-word synced captions
          drawCaptions(ctx, item, localTime, W, H, isShort, captionStyle);

          if (elapsed >= totalDurationSec) {
            try {
              recorder?.stop();
            } catch {
              // Ignore
            }
            resolve();
            return;
          }

          window.setTimeout(renderLoop, 1000 / FPS);
        };

        renderLoop();
      });

      const blob = await recordingDone;
      nextVideoUrl = URL.createObjectURL(blob);

      setVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextVideoUrl;
      });
      setOutputExt(ext);
      const effectLabel =
        VOICE_EFFECTS.find((e) => e.id === selectedEffect)?.label || "Studio Clean";
      const soundtrackLabel =
        soundtrack === "custom"
          ? "Custom Music"
          : SOUNDTRACK_PRESETS.find((p) => p.id === soundtrack)?.label || "Voice Only";
      setEmbeddedSummary(
        voicedCount > 0
          ? `${isShort ? "9:16 Short" : "16:9 HD"} · ${selectedVoice} · ${effectLabel}${soundtrack !== "none" ? ` · ${soundtrackLabel}` : ""}`
          : `${isShort ? "9:16 Short" : "16:9 HD"} · ${soundtrackLabel}`
      );
      setProgress(100);
      setStatusLabel("");
    } catch (err) {
      if (nextVideoUrl) URL.revokeObjectURL(nextVideoUrl);
      const msg = err instanceof Error ? err.message : "Could not generate video. Please try again.";
      if (msg !== "Render cancelled.") {
        setError(msg);
      }
      setStatusLabel("");
    } finally {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
      setBuilding(false);
    }
  };

  const handleDownload = () => {
    if (!videoUrl) return;
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = makeVideoFileName(project.title, outputExt, format);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!current) return null;

  return (
    <div className="w-full space-y-3.5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Film className="w-4 h-4 text-[#C85A32] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-[1.05rem] font-medium text-[#11243f] truncate leading-snug">
              {project.title}
            </h3>
            <p className="text-xs text-[#607590] tabular-nums">
              {format === "short" ? "YouTube Short (9:16)" : "YouTube Video (16:9)"}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {total} scenes
              <span aria-hidden="true" className="mx-1.5">·</span>
              {selectedVoice}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowStudioControls((v) => !v)}
            title="Format, captions, voice & soundtrack controls"
            className={`najma-btn-glow-soft inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
              showStudioControls
                ? "bg-[#FAF4E0] border-[#D4AF37]/55 text-[#0F3D68]"
                : "bg-[#FDFBF7] border-[#D4AF37]/32 text-[#4B617A] hover:text-[#0F3D68]"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Studio Controls</span>
          </button>

          {videoUrl && !building ? (
            <>
              <button
                type="button"
                onClick={() => void handleBuildVideo()}
                title="Rebuild video with current settings"
                className="najma-btn-glow-soft inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#FDFBF7] hover:bg-[#FAF4E0] border border-[#D4AF37]/40 text-[#0F3D68] text-xs font-medium cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Rebuild</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="najma-btn-glow inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#C85A32] hover:bg-[#B24C27] border border-[#D4AF37]/50 text-[#FDFBF7] text-xs font-medium cursor-pointer whitespace-nowrap shadow-[0_4px_12px_-4px_rgba(200,90,50,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <Download className="w-3.5 h-3.5 text-[#F6E2A2]" />
                <span>Download .{outputExt}</span>
              </button>
            </>
          ) : building ? (
            <button
              type="button"
              onClick={handleCancelBuild}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#1F354D] hover:bg-[#0F3D68] border border-[#D4AF37]/40 text-[#FDFBF7] text-xs font-medium cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Cancel</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleBuildVideo()}
              className="najma-btn-glow inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#C85A32] hover:bg-[#B24C27] border border-[#D4AF37]/50 text-[#FDFBF7] text-xs font-medium cursor-pointer whitespace-nowrap shadow-[0_4px_12px_-4px_rgba(200,90,50,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <Play className="w-3.5 h-3.5 text-[#F6E2A2]" />
              <span>Generate {format === "short" ? "Short" : "Video"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Studio Format, Captions, Voice & Soundtrack Controls */}
      {showStudioControls && (
        <div className="rounded-2xl border border-[#D4AF37]/38 bg-[#FAF7EE] p-3.5 sm:p-4 space-y-3">
          {/* Format & Captions row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68]">Video Format</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFormat("short")}
                  className={`h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    format === "short"
                      ? "bg-[#0F3D68] text-[#FDFBF7] border-[#D4AF37]/60"
                      : "bg-white text-[#4B617A] border-[#D4AF37]/35 hover:bg-[#FAF4E0]"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Short (9:16)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat("youtube")}
                  className={`h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    format === "youtube"
                      ? "bg-[#0F3D68] text-[#FDFBF7] border-[#D4AF37]/60"
                      : "bg-white text-[#4B617A] border-[#D4AF37]/35 hover:bg-[#FAF4E0]"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>YouTube (16:9)</span>
                </button>
              </div>
            </div>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68] inline-flex items-center gap-1">
                <Subtitles className="w-3 h-3 text-[#A6831E]" />
                Animated Captions
              </span>
              <select
                value={captionStyle}
                onChange={(e) => setCaptionStyle(e.target.value as CaptionStyle)}
                className="w-full h-9 rounded-lg border border-[#D4AF37]/38 bg-white px-2.5 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/30"
              >
                {CAPTION_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} — {c.desc}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Voice selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68]">Narrator Voice</span>
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value as GeminiVoiceName)}
                className="w-full h-9 rounded-lg border border-[#D4AF37]/38 bg-white px-2.5 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/30"
              >
                {GEMINI_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.vibe}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68]">Accent &amp; Language</span>
              <select
                value={selectedAccent}
                onChange={(e) => setSelectedAccent(e.target.value as GeminiAccent)}
                className="w-full h-9 rounded-lg border border-[#D4AF37]/38 bg-white px-2.5 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/30"
              >
                {GEMINI_ACCENTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68]">Delivery Style</span>
              <select
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value as GeminiSpeechStyle)}
                className="w-full h-9 rounded-lg border border-[#D4AF37]/38 bg-white px-2.5 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/30"
              >
                {GEMINI_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Voice effect & soundtrack */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68]">Voice Effect</span>
              <select
                value={selectedEffect}
                onChange={(e) => setSelectedEffect(e.target.value as VoiceEffectId)}
                className="w-full h-9 rounded-lg border border-[#D4AF37]/38 bg-white px-2.5 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/30"
              >
                {VOICE_EFFECTS.map((ef) => (
                  <option key={ef.id} value={ef.id}>
                    {ef.label} — {ef.desc}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0F3D68] inline-flex items-center gap-1">
                <Music className="w-3 h-3 text-[#A6831E]" />
                Background Soundtrack
              </span>
              <select
                value={soundtrack}
                onChange={(e) => setSoundtrack(e.target.value as SoundtrackPresetId)}
                className="w-full h-9 rounded-lg border border-[#D4AF37]/38 bg-white px-2.5 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/30"
              >
                {SOUNDTRACK_PRESETS.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label} — {st.desc}
                  </option>
                ))}
                {videoMusicTrack && (
                  <option value="custom">Custom: {videoMusicTrack.name}</option>
                )}
              </select>
            </label>
          </div>

          {soundtrack !== "none" && (
            <div className="flex items-center gap-3 text-xs pt-0.5">
              <span className="text-[#4B617A] whitespace-nowrap">Music mix level</span>
              <input
                type="range"
                min={0.05}
                max={0.45}
                step={0.05}
                value={musicVolume}
                onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
                className="flex-1 accent-[#D4AF37]"
              />
              <span className="tabular-nums text-[#0F3D68] font-medium w-9 text-right">
                {Math.round(musicVolume * 100)}%
              </span>
            </div>
          )}

          <p className="text-[10.5px] text-[#607590]">
            100% free — renders smooth 30fps animated motion, synced viral captions, Najma studio voice effects &amp; auto-ducked music right in your browser.
          </p>
        </div>
      )}

      {building && (
        <div className="rounded-xl bg-[#FAF6EC] border border-[#D4AF37]/38 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#0F3D68]">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C85A32]" />
              {statusLabel || "Rendering animated video…"}
            </span>
            <span className="tabular-nums font-medium">{progress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#E6DEC8] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${progress}%`,
                background:
                  "linear-gradient(90deg, #0F3D68 0%, #6050DC 45%, #D4AF37 80%, #0B6E4F 100%)",
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-[#C85A32]" role="alert">
          {error}
        </p>
      )}

      {voiceWarning && <p className="text-xs text-[#8E6F1A]">{voiceWarning}</p>}

      {videoUrl && (
        <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/60 bg-[#0A2238] shadow-[0_14px_34px_-18px_rgba(9,38,66,0.4)]">
          <div className={format === "short" ? "flex justify-center bg-[#061422] py-3" : ""}>
            <video
              src={videoUrl}
              controls
              playsInline
              className={
                format === "short"
                  ? "h-[460px] aspect-[9/16] rounded-xl bg-black shadow-lg"
                  : "w-full aspect-video bg-black"
              }
            />
          </div>
          <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#E6EBF2] bg-[#0F3D68]">
            <span className="font-display text-[#E8CF72]">{project.title}</span>
            <span>{embeddedSummary || "HD Video Ready"}</span>
          </div>
        </div>
      )}

      {/* Scene storyboard preview with format aspect-ratio + live voice audition */}
      <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/42 bg-[#FDFBF7] shadow-[0_10px_26px_-18px_rgba(9,38,66,0.22)]">
        <div className="h-[3px] w-full bg-[#0F3D68] flex">
          <div className="h-full w-24 bg-[#C85A32]" />
          <div className="h-full w-16 bg-[#D4AF37]" />
          <div className="h-full w-10 bg-[#0B6E4F]" />
        </div>

        <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-center">
          <div className={format === "short" ? "w-28 sm:w-32 shrink-0" : "w-full sm:w-52 shrink-0"}>
            <div
              className={`rounded-xl overflow-hidden border border-[#D4AF37]/38 bg-[#0F3D68] relative ${
                format === "short" ? "aspect-[9/16]" : "aspect-video"
              }`}
            >
              {current.imageUrl && current.imageUrl.startsWith("data:image/") ? (
                <img
                  src={current.imageUrl}
                  alt={current.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 hover:scale-110"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#E8CF72]/80 text-xs text-center px-2">
                  Scene {safeIdx + 1}
                </div>
              )}
              {captionStyle === "shorts-bold" && (
                <div className="pointer-events-none absolute inset-x-1.5 bottom-3 text-center">
                  <span className="inline-block px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#091829] text-[9px] font-black uppercase tracking-tight shadow">
                    {current.narration.trim().split(/\s+/)[0] || current.title.split(" ")[0]}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="flex-1 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] font-semibold tracking-[0.1em] uppercase text-[#C85A32] tabular-nums">
                Scene {safeIdx + 1} of {total}
              </p>
              <button
                type="button"
                onClick={() => void handlePreviewScene()}
                disabled={building}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#FAF4E0] hover:bg-[#F5E9C4] border border-[#D4AF37]/45 text-[#0F3D68] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {previewLoading ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Loading…</span>
                  </>
                ) : previewPlaying ? (
                  <>
                    <Square className="w-3 h-3 fill-[#C85A32] text-[#C85A32]" />
                    <span>Stop Preview</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3 h-3 text-[#A6831E]" />
                    <span>Preview Voice &amp; Effect</span>
                  </>
                )}
              </button>
            </div>
            <h4 className="font-display text-[1.12rem] font-medium text-[#0F3D68] leading-snug">
              {current.title}
            </h4>
            <p className="text-[0.85rem] leading-relaxed text-[#2D425B]">
              {current.narration}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto najma-scroll pb-0.5 min-w-0">
          {scenes.map((s, idx) => {
            const active = idx === safeIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  stopPreview();
                  setSceneIdx(idx);
                }}
                title={s.title}
                className={`najma-btn-glow-soft px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC] ${
                  active
                    ? "bg-[#C85A32] border border-[#D4AF37]/50 text-[#FDFBF7]"
                    : "bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] text-[#4B617A] border border-[#D4AF37]/28"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopPreview();
              setSceneIdx((i) => Math.max(0, i - 1));
            }}
            disabled={safeIdx === 0}
            aria-label="Previous scene"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              setSceneIdx((i) => Math.min(total - 1, i + 1));
            }}
            disabled={safeIdx === total - 1}
            aria-label="Next scene"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
