/**
 * Pure Web Audio API Moroccan Hijaz-scale Oud & Qanun Ambient Synthesizer.
 * Works 100% offline with zero broken links or external network requests.
 */

const HIJAZ_FREQS = [
  293.66, // D4
  311.13, // Eb4
  369.99, // F#4
  392.00, // G4
  440.00, // A4
  466.16, // Bb4
  523.25, // C5
  587.33, // D5
];

const HIJAZ_PATTERNS = [
  [0, 2, 3, 4, 3, 2, 0],
  [4, 5, 6, 4, 3, 2, 0],
  [0, 1, 3, 4, 7, 6, 4, 3],
  [3, 4, 6, 7, 6, 4, 2, 0],
];

class MoroccanAmbientSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private playing = false;
  private volume = 0.28;
  private patternIdx = 0;
  private noteIdx = 0;

  private async getContext(): Promise<AudioContext | null> {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  private pluck(freq: number, time: number, duration = 2.4, amp = 0.18) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, time);
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.002, time + 0.05);

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq * 2, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, time);
    filter.frequency.exponentialRampToValueAtTime(350, time + duration);
    filter.Q.setValueAtTime(1.5, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.2, time);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.1);
    osc2.stop(time + duration + 0.1);
  }

  public setVolume(vol: number) {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.ctx && this.masterGain && this.playing) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.5, now + 0.15);
    }
  }

  public async start(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    const ctx = await this.getContext();
    if (!ctx || !this.masterGain) return;

    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.5, now + 0.8);

    if (this.timer === null) {
      const tick = () => {
        if (!this.playing || !this.ctx) return;
        const pattern = HIJAZ_PATTERNS[this.patternIdx % HIJAZ_PATTERNS.length];
        const note = pattern[this.noteIdx % pattern.length];
        const freq = HIJAZ_FREQS[note];
        const nowTime = this.ctx.currentTime;

        this.pluck(freq, nowTime, 2.6, 0.18);
        if (this.noteIdx % 2 === 0) {
          this.pluck(freq * 1.5, nowTime + 0.38, 1.8, 0.06);
        }

        this.noteIdx++;
        if (this.noteIdx >= pattern.length) {
          this.noteIdx = 0;
          this.patternIdx = (this.patternIdx + 1) % HIJAZ_PATTERNS.length;
        }

        const nextMs = this.noteIdx === 0 ? 1800 : 900 + Math.random() * 450;
        this.timer = window.setTimeout(tick, nextMs);
      };
      tick();
    }
  }

  public stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0, now + 0.35);
    }
  }

  public destroy() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }

  public async playVoiceTestChime() {
    const ctx = await this.getContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [293.66, 369.99, 440.00, 587.33];
    notes.forEach((freq, idx) => {
      this.pluck(freq, now + idx * 0.22, 2.2, 0.25);
    });
  }
}

export const ambientMusic = new MoroccanAmbientSynth();

// Classic Happy Birthday melody in F major (frequency in Hz, duration in beats)
const HAPPY_BIRTHDAY_NOTES: Array<[number, number]> = [
  // Happy birth-day to you
  [261.63, 0.75], [261.63, 0.25], [293.66, 1.0], [261.63, 1.0], [349.23, 1.0], [329.63, 2.0],
  // Happy birth-day to you
  [261.63, 0.75], [261.63, 0.25], [293.66, 1.0], [261.63, 1.0], [392.00, 1.0], [349.23, 2.0],
  // Happy birth-day dear friend
  [261.63, 0.75], [261.63, 0.25], [523.25, 1.0], [440.00, 1.0], [349.23, 1.0], [329.63, 1.0], [293.66, 2.0],
  // Happy birth-day to you!
  [466.16, 0.75], [466.16, 0.25], [440.00, 1.0], [349.23, 1.0], [392.00, 1.0], [349.23, 2.5],
];

class HappyBirthdaySynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private playing = false;
  private volume = 0.34;
  private noteIdx = 0;

  private async getContext(): Promise<AudioContext | null> {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private chime(freq: number, time: number, durSec: number) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtoneGain.gain.setValueAtTime(0.28, time);

    const release = Math.max(0.45, durSec * 1.45);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.26, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + release);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(master);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + release + 0.05);
    overtone.stop(time + release + 0.05);

    // Subtle warm bass note on phrase downbeats for a fuller music-box feel
    if (freq === 349.23 || freq === 392.0 || freq === 523.25) {
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = "sine";
      bass.frequency.setValueAtTime(freq / 2, time);
      bassGain.gain.setValueAtTime(0.0001, time);
      bassGain.gain.linearRampToValueAtTime(0.08, time + 0.04);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, time + release * 1.1);
      bass.connect(bassGain);
      bassGain.connect(master);
      bass.start(time);
      bass.stop(time + release * 1.15);
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.ctx && this.masterGain && this.playing) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.65, now + 0.12);
    }
  }

  public async start(volume: number): Promise<boolean> {
    this.volume = Math.min(1, Math.max(0, volume));
    const ctx = await this.getContext();
    if (!ctx || !this.masterGain || ctx.state !== "running") return false;

    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.65, now + 0.25);

    if (this.timer === null) {
      const beatMs = 460;
      const step = () => {
        if (!this.playing || !this.ctx) return;
        const [freq, beats] = HAPPY_BIRTHDAY_NOTES[this.noteIdx % HAPPY_BIRTHDAY_NOTES.length];
        this.chime(freq, this.ctx.currentTime, (beats * beatMs) / 1000);

        this.noteIdx += 1;
        let delayMs = beats * beatMs;
        if (this.noteIdx >= HAPPY_BIRTHDAY_NOTES.length) {
          this.noteIdx = 0;
          delayMs += 1300; // gentle pause before replaying
        }
        this.timer = window.setTimeout(step, delayMs);
      };
      step();
    }
    return true;
  }

  public stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.noteIdx = 0;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0, now + 0.22);
    }
  }

  public destroy() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const birthdayMusic = new HappyBirthdaySynth();
