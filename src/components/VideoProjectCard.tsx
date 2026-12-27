import { useEffect, useRef, useState } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Loader2,
  Play,
  RefreshCw,
} from "lucide-react";
import type { AudioClipConfig, VideoProject, VideoScene, VoiceCloneConfig } from "../types";
import { synthesizeSpeechWithClone } from "../lib/voice";
import { fetchSectionImageFromServer } from "../lib/pdf";

const VIDEO_W = 1280;
const VIDEO_H = 720;
const CORE_BASE_URL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm";

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function parseDataUrl(dataUrl: string): { mimeType: string; bytes: Uint8Array } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    mimeType: match[1],
    bytes: base64ToUint8Array(match[2]),
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?]*$/, "")}…`;
  }
  return lines;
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

function measureAudioDuration(dataUrl: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = "metadata";
    const timer = window.setTimeout(() => resolve(null), 5000);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      if (Number.isFinite(audio.duration) && audio.duration > 0.5) {
        resolve(audio.duration);
      } else {
        resolve(null);
      }
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    audio.src = dataUrl;
  });
}

async function renderSceneFrameJpeg(
  scene: VideoScene,
  sceneIndex: number,
  totalScenes: number,
  projectTitle: string,
  imageDataUrl: string | null
): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = VIDEO_W;
  canvas.height = VIDEO_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Rich Fez-blue Moroccan gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, VIDEO_W, VIDEO_H);
  bg.addColorStop(0, "#0A2A48");
  bg.addColorStop(0.55, "#0F3D68");
  bg.addColorStop(1, "#092138");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);

  // Subtle geometric frame accent
  ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, VIDEO_W - 48, VIDEO_H - 48);

  // Draw full-bleed photo behind caption overlay (or framed side visual)
  if (imageDataUrl) {
    const img = await loadImage(imageDataUrl);
    if (img) {
      const iw = img.naturalWidth || 800;
      const ih = img.naturalHeight || 600;
      const scale = Math.max(VIDEO_W / iw, VIDEO_H / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (VIDEO_W - dw) / 2;
      const dy = (VIDEO_H - dh) / 2;
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }
  } else {
    // Decorative 8-pointed star watermark when no photo exists
    ctx.save();
    ctx.translate(VIDEO_W / 2, VIDEO_H / 2 - 40);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
    ctx.lineWidth = 3;
    ctx.strokeRect(-90, -90, 180, 180);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-90, -90, 180, 180);
    ctx.restore();
  }

  // Top dark gradient scrim for title & brand
  const topScrim = ctx.createLinearGradient(0, 0, 0, 185);
  topScrim.addColorStop(0, "rgba(8, 28, 48, 0.88)");
  topScrim.addColorStop(1, "rgba(8, 28, 48, 0)");
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, VIDEO_W, 185);

  // Bottom dark gradient scrim for narration captions
  const botScrim = ctx.createLinearGradient(0, VIDEO_H - 270, 0, VIDEO_H);
  botScrim.addColorStop(0, "rgba(8, 28, 48, 0)");
  botScrim.addColorStop(0.32, "rgba(8, 28, 48, 0.84)");
  botScrim.addColorStop(1, "rgba(8, 28, 48, 0.95)");
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, VIDEO_H - 270, VIDEO_W, 270);

  // Top Moroccan jewel hairline
  ctx.fillStyle = "#D4AF37";
  ctx.fillRect(0, 0, 260, 6);
  ctx.fillStyle = "#0B6E4F";
  ctx.fillRect(260, 0, 120, 6);
  ctx.fillStyle = "#C85A32";
  ctx.fillRect(380, 0, 75, 6);
  ctx.fillStyle = "#6050DC";
  ctx.fillRect(455, 0, 825, 6);

  // Header metadata
  ctx.font = "600 19px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#E8CF72";
  ctx.fillText(
    `SCENE ${String(sceneIndex + 1).padStart(2, "0")} / ${String(totalScenes).padStart(2, "0")}`,
    54,
    58
  );

  ctx.font = "500 18px Georgia, serif";
  ctx.fillStyle = "rgba(253, 251, 247, 0.86)";
  const rightLabel = "Najma · Beyond the Limits";
  const rightW = ctx.measureText(rightLabel).width;
  ctx.fillText(rightLabel, VIDEO_W - 54 - rightW, 58);

  // Scene Title (upper left)
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillStyle = "#FDFBF7";
  const titleLines = wrapCanvasText(ctx, scene.title || projectTitle, VIDEO_W - 140, 2);
  let titleY = 112;
  for (const line of titleLines) {
    ctx.fillText(line, 54, titleY);
    titleY += 48;
  }

  // Gold accent bar above narration caption
  ctx.fillStyle = "#D4AF37";
  ctx.fillRect(54, VIDEO_H - 188, 68, 4);

  // Narration subtitle text
  ctx.font = "400 28px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#FDFBF7";
  const captionLines = wrapCanvasText(ctx, scene.narration, VIDEO_W - 116, 3);
  let capY = VIDEO_H - 140;
  for (const line of captionLines) {
    ctx.fillText(line, 54, capY);
    capY += 40;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Frame encoding failed"))),
      "image/jpeg",
      0.9
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

function makeVideoFileName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${slug || "najma-video"}.mp4`;
}

interface VideoProjectCardProps {
  project: VideoProject;
  voiceClone: VoiceCloneConfig | null;
  videoMusicTrack?: AudioClipConfig | null;
}

export function VideoProjectCard({
  project,
  voiceClone,
  videoMusicTrack = null,
}: VideoProjectCardProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [building, setBuilding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [usedCloneVoice, setUsedCloneVoice] = useState(false);
  const [voiceFallbackNote, setVoiceFallbackNote] = useState<string | null>(null);

  const ffmpegRef = useRef<FFmpeg | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const scenes = project.scenes;
  const total = scenes.length;
  const safeIdx = Math.min(sceneIdx, Math.max(0, total - 1));
  const current = scenes[safeIdx];

  const handleBuildVideo = async () => {
    if (building || total === 0) return;
    setBuilding(true);
    setError(null);
    setVoiceFallbackNote(null);
    setUsedCloneVoice(false);
    setProgress(5);
    setStatusLabel("Loading video engine…");

    let nextVideoUrl: string | null = null;
    try {
      // Load single-threaded FFmpeg.wasm core (no COOP/COEP headers required)
      if (!ffmpegRef.current) {
        const ffmpeg = new FFmpeg();
        await ffmpeg.load({
          coreURL: await toBlobURL(
            `${CORE_BASE_URL}/ffmpeg-core.js`,
            "text/javascript"
          ),
          wasmURL: await toBlobURL(
            `${CORE_BASE_URL}/ffmpeg-core.wasm`,
            "application/wasm"
          ),
        });
        ffmpegRef.current = ffmpeg;
      }
      const ffmpeg = ffmpegRef.current;

      const segmentNames: string[] = [];
      let cloneSucceededCount = 0;
      let cloneFailedOnce = false;

      for (let i = 0; i < total; i++) {
        const scene = scenes[i];
        const baseProgress = 10 + Math.round((i / total) * 75);
        setProgress(baseProgress);
        setStatusLabel(`Preparing scene ${i + 1} of ${total}…`);

        // Ensure photo is available
        const imageDataUrl =
          scene.imageUrl && scene.imageUrl.startsWith("data:image/")
            ? scene.imageUrl
            : await fetchSectionImageFromServer({
                searchQuery: scene.searchQuery,
                heading: scene.title,
                imagePrompt: scene.imagePrompt,
              });

        const frameBytes = await renderSceneFrameJpeg(
          scene,
          i,
          total,
          project.title,
          imageDataUrl
        );
        const frameFile = `frame_${i}.jpg`;
        await ffmpeg.writeFile(frameFile, frameBytes);

        // Try generating voiceover with user's cloned voice if uploaded
        let audioDataUrl: string | null = null;
        let durationSec = Math.max(
          4,
          Math.min(
            14,
            scene.durationSec || Math.ceil((scene.narration.split(/\s+/).length || 12) / 2.4)
          )
        );

        if (voiceClone && !cloneFailedOnce) {
          setStatusLabel(`Recording voiceover for scene ${i + 1} of ${total}…`);
          const tts = await synthesizeSpeechWithClone(scene.narration, voiceClone);
          if (tts.ok && tts.audioDataUrl) {
            audioDataUrl = tts.audioDataUrl;
            cloneSucceededCount++;
            const measured = await measureAudioDuration(tts.audioDataUrl);
            if (measured) {
              durationSec = Math.max(3, measured + 0.45);
            }
          } else {
            cloneFailedOnce = true;
            setVoiceFallbackNote(
              "The free voice cloning space was busy, so silent timed audio was used."
            );
          }
        }

        const segName = `seg_${i}.mp4`;
        setStatusLabel(`Rendering scene ${i + 1} of ${total}…`);

        if (audioDataUrl) {
          const parsed = parseDataUrl(audioDataUrl);
          if (parsed) {
            const ext = parsed.mimeType.includes("mpeg")
              ? "mp3"
              : parsed.mimeType.includes("ogg")
                ? "ogg"
                : "wav";
            const audioFile = `audio_${i}.${ext}`;
            await ffmpeg.writeFile(audioFile, parsed.bytes);

            await ffmpeg.exec([
              "-loop",
              "1",
              "-framerate",
              "24",
              "-i",
              frameFile,
              "-i",
              audioFile,
              "-t",
              durationSec.toFixed(2),
              "-c:v",
              "libx264",
              "-tune",
              "stillimage",
              "-preset",
              "ultrafast",
              "-pix_fmt",
              "yuv420p",
              "-vf",
              "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2",
              "-c:a",
              "aac",
              "-ar",
              "44100",
              "-ac",
              "2",
              "-shortest",
              segName,
            ]);
            await ffmpeg.deleteFile(audioFile).catch(() => {});
          } else {
            audioDataUrl = null;
          }
        }

        if (!audioDataUrl) {
          await ffmpeg.exec([
            "-loop",
            "1",
            "-framerate",
            "24",
            "-i",
            frameFile,
            "-f",
            "lavfi",
            "-i",
            "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-t",
            durationSec.toFixed(2),
            "-c:v",
            "libx264",
            "-tune",
            "stillimage",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            "-vf",
            "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2",
            "-c:a",
            "aac",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-shortest",
            segName,
          ]);
        }

        await ffmpeg.deleteFile(frameFile).catch(() => {});
        segmentNames.push(segName);
      }

      setProgress(90);
      setStatusLabel("Stitching final .mp4 video…");

      const concatList = segmentNames.map((n) => `file '${n}'`).join("\n");
      await ffmpeg.writeFile("list.txt", new TextEncoder().encode(concatList));
      await ffmpeg.exec([
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        "list.txt",
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        "output_raw.mp4",
      ]);

      let finalFile = "output_raw.mp4";
      if (videoMusicTrack) {
        try {
          setStatusLabel("Mixing background music…");
          const musicExt = videoMusicTrack.mimeType.includes("mpeg")
            ? "mp3"
            : videoMusicTrack.mimeType.includes("ogg")
              ? "ogg"
              : "wav";
          const musicFile = `bgm.${musicExt}`;
          await ffmpeg.writeFile(musicFile, base64ToUint8Array(videoMusicTrack.data));
          await ffmpeg.exec([
            "-i",
            "output_raw.mp4",
            "-stream_loop",
            "-1",
            "-i",
            musicFile,
            "-filter_complex",
            "[1:a]volume=0.22[bg];[0:a][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]",
            "-map",
            "0:v",
            "-map",
            "[aout]",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            "output.mp4",
          ]);
          await ffmpeg.deleteFile(musicFile).catch(() => {});
          await ffmpeg.deleteFile("output_raw.mp4").catch(() => {});
          finalFile = "output.mp4";
        } catch {
          // Keep unmixed video if background audio mixing fails
          finalFile = "output_raw.mp4";
        }
      }

      const data = await ffmpeg.readFile(finalFile);
      const rawBytes =
        data instanceof Uint8Array
          ? new Uint8Array(data)
          : new TextEncoder().encode(String(data));
      const blob = new Blob([rawBytes], { type: "video/mp4" });
      nextVideoUrl = URL.createObjectURL(blob);

      // Clean temporary files
      for (const seg of segmentNames) {
        await ffmpeg.deleteFile(seg).catch(() => {});
      }
      await ffmpeg.deleteFile("list.txt").catch(() => {});
      await ffmpeg.deleteFile(finalFile).catch(() => {});

      setVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextVideoUrl;
      });
      setUsedCloneVoice(cloneSucceededCount > 0);
      setProgress(100);
      setStatusLabel("");
    } catch (err) {
      if (nextVideoUrl) URL.revokeObjectURL(nextVideoUrl);
      setError(
        err instanceof Error
          ? err.message
          : "Could not assemble the video in your browser. Please try again."
      );
      setStatusLabel("");
    } finally {
      setBuilding(false);
    }
  };

  const handleDownload = () => {
    if (!videoUrl) return;
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = makeVideoFileName(project.title);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!current) return null;

  return (
    <div className="w-full space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Film className="w-4 h-4 text-[#C85A32] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-[1.05rem] font-medium text-[#11243f] truncate leading-snug">
              {project.title}
            </h3>
            <p className="text-xs text-[#607590] tabular-nums">
              {total} scenes
              <span aria-hidden="true" className="mx-1.5">·</span>
              {voiceClone ? "Cloned voiceover ready" : "16:9 HD slideshow"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {videoUrl ? (
            <>
              <button
                type="button"
                onClick={() => void handleBuildVideo()}
                disabled={building}
                title="Rebuild video"
                className="najma-btn-glow-soft inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#FDFBF7] hover:bg-[#FAF4E0] border border-[#D4AF37]/40 text-[#0F3D68] text-xs font-medium cursor-pointer disabled:opacity-60"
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
                <span>Download .mp4</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void handleBuildVideo()}
              disabled={building}
              className="najma-btn-glow inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#C85A32] hover:bg-[#B24C27] border border-[#D4AF37]/50 disabled:opacity-70 text-[#FDFBF7] text-xs font-medium cursor-pointer whitespace-nowrap shadow-[0_4px_12px_-4px_rgba(200,90,50,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              {building ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Rendering…</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[#F6E2A2]" />
                  <span>Build .mp4 Video</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {building && (
        <div className="rounded-xl bg-[#FAF6EC] border border-[#D4AF37]/38 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#0F3D68]">
            <span>{statusLabel || "Assembling video…"}</span>
            <span className="tabular-nums font-medium">{progress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#E6DEC8] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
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

      {voiceFallbackNote && (
        <p className="text-xs text-[#8E6F1A]">{voiceFallbackNote}</p>
      )}

      {videoUrl && (
        <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/60 bg-[#0A2238] shadow-[0_14px_34px_-18px_rgba(9,38,66,0.4)]">
          <video
            src={videoUrl}
            controls
            playsInline
            className="w-full aspect-video bg-black"
          />
          <div className="px-4 py-2 flex items-center justify-between text-[11px] text-[#E6EBF2] bg-[#0F3D68]">
            <span className="font-display text-[#E8CF72]">
              {project.title}
            </span>
            <span>
              {usedCloneVoice ? "Cloned voiceover embedded" : "Ready to download"}
            </span>
          </div>
        </div>
      )}

      {/* Scene storyboard preview */}
      <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/42 bg-[#FDFBF7] shadow-[0_10px_26px_-18px_rgba(9,38,66,0.22)]">
        <div className="h-[3px] w-full bg-[#0F3D68] flex">
          <div className="h-full w-24 bg-[#C85A32]" />
          <div className="h-full w-16 bg-[#D4AF37]" />
          <div className="h-full w-10 bg-[#0B6E4F]" />
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5">
            <div className="aspect-video rounded-xl overflow-hidden border border-[#D4AF37]/38 bg-[#0F3D68] relative">
              {current.imageUrl && current.imageUrl.startsWith("data:image/") ? (
                <img
                  src={current.imageUrl}
                  alt={current.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#E8CF72]/80 text-xs">
                  Scene {safeIdx + 1} visual
                </div>
              )}
            </div>
          </div>
          <div className="md:col-span-7 space-y-2 min-w-0">
            <p className="text-[10.5px] font-semibold tracking-[0.1em] uppercase text-[#C85A32] tabular-nums">
              Scene {safeIdx + 1} of {total}
            </p>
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
                onClick={() => setSceneIdx(idx)}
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
            onClick={() => setSceneIdx((i) => Math.max(0, i - 1))}
            disabled={safeIdx === 0}
            aria-label="Previous scene"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSceneIdx((i) => Math.min(total - 1, i + 1))}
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
