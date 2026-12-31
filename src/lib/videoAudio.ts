/**
 * Studio-grade voice effects (FFmpeg DSP filter chains + browser preview)
 * and zero-cost procedural stereo WAV background soundtracks for Video Studio.
 */

export type VoiceEffectId =
  | "clean"
  | "podcast"
  | "cinema"
  | "deep"
  | "bright"
  | "arena";

export type SoundtrackPresetId =
  | "ambient-hijaz"
  | "cinematic"
  | "uplifting"
  | "custom"
  | "none";

export interface VoiceEffectOption {
  id: VoiceEffectId;
  label: string;
  desc: string;
  ffmpegFilter: string;
}

export const VOICE_EFFECTS: VoiceEffectOption[] = [
  {
    id: "clean",
    label: "Studio Clean",
    desc: "Crisp clarity, balanced compression & loudness",
    ffmpegFilter:
      "aresample=44100,highpass=f=75,acompressor=threshold=-18dB:ratio=2.6:attack=8:release=120,volume=1.18,alimiter=limit=0.95",
  },
  {
    id: "podcast",
    label: "Warm Radio",
    desc: "Rich intimate broadcast warmth & punch",
    ffmpegFilter:
      "aresample=44100,highpass=f=80,equalizer=f=170:width_type=h:width=110:g=4,equalizer=f=3200:width_type=h:width=1200:g=3,acompressor=threshold=-20dB:ratio=4:attack=5:release=90,volume=1.25,alimiter=limit=0.95",
  },
  {
    id: "cinema",
    label: "Cinema Hall",
    desc: "Lush documentary depth with soft hall echo",
    ffmpegFilter:
      "aresample=44100,highpass=f=70,aecho=0.8:0.86:55|110:0.2|0.12,equalizer=f=220:width_type=h:width=140:g=2,volume=1.15,alimiter=limit=0.95",
  },
  {
    id: "deep",
    label: "Deep Narrator",
    desc: "Lower resonance for dramatic storytelling",
    ffmpegFilter:
      "aresample=44100,asetrate=44100*0.90,aresample=44100,atempo=1.111,equalizer=f=125:width_type=h:width=90:g=4.5,acompressor=threshold=-18dB:ratio=3,volume=1.22,alimiter=limit=0.95",
  },
  {
    id: "bright",
    label: "Bright & Crisp",
    desc: "Airy energetic tone with gentle lift",
    ffmpegFilter:
      "aresample=44100,asetrate=44100*1.06,aresample=44100,atempo=0.943,treble=g=3.5:f=4200,acompressor=threshold=-18dB:ratio=2.4,volume=1.14,alimiter=limit=0.95",
  },
  {
    id: "arena",
    label: "Stadium Echo",
    desc: "Wide epic atmosphere for sports & trailers",
    ffmpegFilter:
      "aresample=44100,aecho=0.8:0.88:135|270:0.32|0.18,equalizer=f=140:width_type=h:width=100:g=3.5,volume=1.15,alimiter=limit=0.95",
  },
];

export const SOUNDTRACK_PRESETS: Array<{
  id: SoundtrackPresetId;
  label: string;
  desc: string;
}> = [
  { id: "cinematic", label: "Cinematic Pad", desc: "Warm evolving documentary chords" },
  { id: "ambient-hijaz", label: "Moroccan Hijaz", desc: "Gentle desert-lute ambient atmosphere" },
  { id: "uplifting", label: "Inspiring Horizon", desc: "Bright soft major arpeggios" },
  { id: "none", label: "Voice Only", desc: "Clean narration without music" },
];

export function getVoiceEffectFilter(effectId: VoiceEffectId): string {
  return (
    VOICE_EFFECTS.find((e) => e.id === effectId)?.ffmpegFilter ||
    VOICE_EFFECTS[0].ffmpegFilter
  );
}

/**
 * Generates a short loopable 44.1kHz stereo WAV soundtrack right in the browser.
 * Pure math synthesis — instant, zero external URLs, 100% free offline quality.
 */
export function generateSoundtrackWavBytes(
  preset: Exclude<SoundtrackPresetId, "none" | "custom">,
  durationSec = 16
): Uint8Array {
  const sampleRate = 22050; // light memory footprint, clean warm bed mixed up to 44.1kHz by FFmpeg
  const numChannels = 2;
  const totalSamples = Math.max(sampleRate * 4, Math.round(sampleRate * durationSec));
  const dataBytes = totalSamples * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // Standard RIFF/WAVE PCM header
  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataBytes, true);

  // Musical chords per preset
  const chords =
    preset === "ambient-hijaz"
      ? [
          [146.83, 185.0, 220.0, 293.66], // D Hijaz (D-F#-A-D)
          [155.56, 220.0, 233.08, 311.13], // Eb tension
          [146.83, 185.0, 220.0, 293.66],
          [130.81, 164.81, 196.0, 293.66],
        ]
      : preset === "uplifting"
        ? [
            [196.0, 246.94, 293.66, 392.0], // G major
            [164.81, 196.0, 246.94, 329.63], // Em
            [130.81, 196.0, 246.94, 329.63], // Cmaj7
            [146.83, 220.0, 293.66, 369.99], // D
          ]
        : [
            [130.81, 196.0, 233.08, 293.66], // Cm9-ish warm cinematic
            [116.54, 174.61, 220.0, 261.63], // Bb
            [103.83, 155.56, 196.0, 246.94], // Ab
            [110.0, 164.81, 220.0, 261.63], // Am
          ];

  const chordLen = totalSamples / chords.length;

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordFloat = i / chordLen;
    const chordIdx = Math.min(chords.length - 1, Math.floor(chordFloat));
    const localT = (i % chordLen) / chordLen;
    // Smooth crossfade envelope per chord
    const env = Math.sin(Math.PI * Math.min(1, localT)) * 0.85 + 0.15;

    const chord = chords[chordIdx];
    let left = 0;
    let right = 0;

    for (let k = 0; k < chord.length; k++) {
      const f = chord[k];
      const shimmer = 1 + 0.0025 * Math.sin(2 * Math.PI * (0.18 + k * 0.07) * t);
      const tone =
        Math.sin(2 * Math.PI * f * shimmer * t) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.12;
      const pan = k % 2 === 0 ? 0.62 : 0.38;
      left += tone * pan;
      right += tone * (1 - pan);
    }

    // Gentle plucked sparkle note for Moroccan Hijaz & Uplifting presets
    if (preset === "ambient-hijaz" || preset === "uplifting") {
      const beatSec = preset === "ambient-hijaz" ? 1.0 : 0.66;
      const beatPhase = t % beatSec;
      const beatIdx = Math.floor(t / beatSec) % chord.length;
      const noteFreq = chord[beatIdx] * 2;
      const pluckEnv = Math.exp(-beatPhase * 4.5);
      const pluck = Math.sin(2 * Math.PI * noteFreq * t) * pluckEnv * 0.28;
      left += pluck * 0.58;
      right += pluck * 0.42;
    }

    // Overall gentle fade-in / fade-out so loop seam is seamless
    const loopEdge = Math.min(i / (sampleRate * 0.6), (totalSamples - i) / (sampleRate * 0.6), 1);
    const gain = 0.22 * env * Math.max(0, loopEdge);

    const sampleL = Math.max(-1, Math.min(1, left * gain));
    const sampleR = Math.max(-1, Math.min(1, right * gain));
    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  return new Uint8Array(buffer);
}

/**
 * Connects a decoded AudioBufferSourceNode through the selected studio DSP voice effect
 * into any AudioNode destination (speakers for preview, or MediaStreamDestination for recording).
 */
export function applyVoiceEffectChain(
  ctx: AudioContext,
  source: AudioBufferSourceNode,
  effectId: VoiceEffectId,
  destination: AudioNode
): { playbackRate: number } {
  let playbackRate = 1.0;
  if (effectId === "deep") {
    playbackRate = 0.9;
  } else if (effectId === "bright") {
    playbackRate = 1.06;
  }
  source.playbackRate.value = playbackRate;

  let tailNode: AudioNode = source;

  // High-pass rumble cleanup for every effect
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = effectId === "deep" ? 60 : 75;
  tailNode.connect(hp);
  tailNode = hp;

  // Warm EQ for podcast / deep / bright / cinema
  if (effectId === "podcast" || effectId === "deep" || effectId === "cinema") {
    const bass = ctx.createBiquadFilter();
    bass.type = "lowshelf";
    bass.frequency.value = effectId === "deep" ? 150 : 190;
    bass.gain.value = effectId === "deep" ? 5 : effectId === "podcast" ? 4 : 2.2;
    tailNode.connect(bass);
    tailNode = bass;
  }
  if (effectId === "podcast" || effectId === "bright" || effectId === "clean") {
    const treble = ctx.createBiquadFilter();
    treble.type = "highshelf";
    treble.frequency.value = 3400;
    treble.gain.value = effectId === "bright" ? 4.5 : effectId === "podcast" ? 3 : 1.5;
    tailNode.connect(treble);
    tailNode = treble;
  }

  // Gentle broadcast dynamics compressor so voice punches cleanly over music
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = effectId === "podcast" ? -22 : -18;
  compressor.knee.value = 18;
  compressor.ratio.value = effectId === "podcast" ? 4 : 2.6;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.14;
  tailNode.connect(compressor);
  tailNode = compressor;

  const master = ctx.createGain();
  master.gain.value = effectId === "podcast" ? 1.18 : 1.08;

  if (effectId === "cinema" || effectId === "arena") {
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = effectId === "arena" ? 0.14 : 0.068;
    const feedback = ctx.createGain();
    feedback.gain.value = effectId === "arena" ? 0.32 : 0.19;
    const wet = ctx.createGain();
    wet.gain.value = effectId === "arena" ? 0.34 : 0.22;

    tailNode.connect(master);
    tailNode.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);
  } else {
    tailNode.connect(master);
  }

  master.connect(destination);
  return { playbackRate };
}

/**
 * Plays a synthesized audio data URL in the browser with a live DSP preview of the selected voice effect.
 */
export async function previewAudioWithEffect(
  audioDataUrl: string,
  effectId: VoiceEffectId
): Promise<{ stop: () => void; ended: Promise<void> }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  const response = await fetch(audioDataUrl);
  const arrayBuf = await response.arrayBuffer();

  if (!AudioCtx) {
    const el = new Audio(audioDataUrl);
    const ended = new Promise<void>((resolve) => {
      el.onended = () => resolve();
      el.onerror = () => resolve();
    });
    void el.play().catch(() => {});
    return {
      stop: () => {
        el.pause();
        el.src = "";
      },
      ended,
    };
  }

  const ctx = new AudioCtx();
  if (ctx.state === "suspended") {
    await ctx.resume().catch(() => {});
  }
  const decoded = await ctx.decodeAudioData(arrayBuf);
  const source = ctx.createBufferSource();
  source.buffer = decoded;
  applyVoiceEffectChain(ctx, source, effectId, ctx.destination);

  let stopped = false;
  const ended = new Promise<void>((resolve) => {
    source.onended = () => {
      if (!stopped) {
        stopped = true;
        void ctx.close().catch(() => {});
      }
      resolve();
    };
  });

  source.start();

  return {
    stop: () => {
      if (!stopped) {
        stopped = true;
        try {
          source.stop();
        } catch {
          // Ignore
        }
        void ctx.close().catch(() => {});
      }
    },
    ended,
  };
}
