import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Brain,
  Check,
  Database,
  Download,
  Music,
  Palette,
  RotateCcw,
  Settings,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import type {
  AudioClipConfig,
  EventMode,
  ImageStyle,
  NajmaSettings,
  PersonalityPreset,
  PptxTheme,
  ResponseStyle,
  SeasonMode,
  SpeechLang,
  VoiceCloneConfig,
  ZelligeTheme,
} from "../types";
import { resolveSeason, SEASON_META } from "../lib/season";
import { EVENT_OPTIONS, getMonthNames } from "../lib/events";
import {
  GEMINI_ACCENTS,
  GEMINI_STYLES,
  GEMINI_VOICES,
  speakWithBrowserFallback,
  synthesizeGeminiSpeech,
} from "../lib/voice";
import { ambientMusic } from "../lib/ambientMusic";

type SettingsTab = "general" | "brain" | "voice" | "creations" | "data";

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  settings: NajmaSettings;
  onChangeSettings: (patch: Partial<NajmaSettings>) => void;
  voiceClone: VoiceCloneConfig | null;
  onChangeVoiceClone: (clip: VoiceCloneConfig | null) => void;
  bgMusicTrack: AudioClipConfig | null;
  onChangeBgMusicTrack: (clip: AudioClipConfig | null) => void;
  videoMusicTrack: AudioClipConfig | null;
  onChangeVideoMusicTrack: (clip: AudioClipConfig | null) => void;
  onExportChatsJson: () => void;
  onClearChatHistory: () => void;
  onResetAllSettings: () => void;
}

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const ALLOWED_AUDIO_EXT = /\.(wav|mp3|mpeg|m4a|ogg)$/i;

function readAudioFile(
  file: File,
  onSuccess: (clip: AudioClipConfig) => void,
  onError: (msg: string) => void
) {
  if (!file.type.startsWith("audio/") && !ALLOWED_AUDIO_EXT.test(file.name)) {
    onError("Please choose a .wav or .mp3 audio file.");
    return;
  }
  if (file.size > MAX_AUDIO_BYTES) {
    onError("Audio file must be smaller than 10 MB.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const res = typeof reader.result === "string" ? reader.result : "";
    const commaIdx = res.indexOf(",");
    if (commaIdx === -1) {
      onError("Could not read that audio file.");
      return;
    }
    const mimeType =
      file.type && file.type.startsWith("audio/")
        ? file.type
        : file.name.toLowerCase().endsWith(".mp3")
          ? "audio/mpeg"
          : "audio/wav";
    onSuccess({
      name: file.name,
      mimeType,
      data: res.slice(commaIdx + 1),
    });
  };
  reader.onerror = () => onError("Could not read that audio file.");
  reader.readAsDataURL(file);
}

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Settings }> = [
  { id: "general", label: "General", icon: Sliders },
  { id: "brain", label: "AI Brain", icon: Brain },
  { id: "voice", label: "Voice", icon: AudioLines },
  { id: "creations", label: "Creations", icon: Palette },
  { id: "data", label: "Data", icon: Database },
];

const THEMES: Array<{ id: ZelligeTheme; name: string; desc: string; swatch: string[] }> = [
  {
    id: "fez",
    name: "Royal Fez Blue",
    desc: "Warm ivory & sapphire glaze",
    swatch: ["#0F3D68", "#6050DC", "#D4AF37", "#FDFBF7"],
  },
  {
    id: "emerald",
    name: "Emerald Zellige",
    desc: "Garden mint & antique brass",
    swatch: ["#0B6E4F", "#0F3D68", "#D4AF37", "#F2F9F4"],
  },
  {
    id: "midnight",
    name: "Midnight Gold",
    desc: "Deep indigo night & gold leaf",
    swatch: ["#0A1B31", "#164E82", "#D4AF37", "#EAE6DC"],
  },
];

export function SettingsModal({
  open,
  initialTab = "general",
  onClose,
  settings,
  onChangeSettings,
  voiceClone,
  onChangeVoiceClone,
  bgMusicTrack,
  onChangeBgMusicTrack,
  videoMusicTrack,
  onChangeVideoMusicTrack,
  onExportChatsJson,
  onClearChatHistory,
  onResetAllSettings,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [testingVoice, setTestingVoice] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [confirmClearChats, setConfirmClearChats] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dataNotice, setDataNotice] = useState<string | null>(null);

  const cloneInputRef = useRef<HTMLInputElement>(null);
  const bgMusicInputRef = useRef<HTMLInputElement>(null);
  const videoMusicInputRef = useRef<HTMLInputElement>(null);
  const testAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setAudioError(null);
      setTestNotice(null);
      setConfirmClearChats(false);
      setConfirmReset(false);
      setDataNotice(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      try {
        setVoices(window.speechSynthesis.getVoices());
      } catch {
        // Ignore
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (testAudioRef.current) {
        testAudioRef.current.pause();
        testAudioRef.current = null;
      }
    };
  }, []);

  if (!open) return null;

  const handleTestVoice = async () => {
    const accentMeta =
      GEMINI_ACCENTS.find((a) => a.id === settings.geminiAccent) || GEMINI_ACCENTS[0];
    const sample =
      settings.geminiAccent === "auto"
        ? settings.speechLang === "ar-MA"
          ? "سلام! أنا نجمة، صوتي طبيعي ودافئ، ومستعدة نمشي معاك لما بعد الحدود."
          : settings.speechLang === "fr-FR"
            ? "Salam ! Je suis Najma, toujours prête à aller au-delà des limites avec toi."
            : accentMeta.sample
        : accentMeta.sample;

    setTestNotice("Generating Najma voice sample…");
    setTestingVoice(true);

    if (testAudioRef.current) {
      testAudioRef.current.pause();
      testAudioRef.current.src = "";
      testAudioRef.current = null;
    }

    const res = await synthesizeGeminiSpeech(sample, {
      voice: settings.geminiVoice,
      accent: settings.geminiAccent,
      style: settings.geminiStyle,
      lang: settings.speechLang,
      personality: settings.personalityPreset,
    });

    if (res.ok && res.audioDataUrl) {
      const audio = new Audio(res.audioDataUrl);
      audio.playbackRate = Math.min(1.5, Math.max(0.7, settings.speechRate));
      testAudioRef.current = audio;
      setTestNotice(`Playing ${res.voice || settings.geminiVoice} (${res.language || settings.geminiAccent})`);
      audio.onended = () => {
        if (testAudioRef.current === audio) testAudioRef.current = null;
        setTestingVoice(false);
        setTestNotice(null);
      };
      audio.onerror = () => {
        if (testAudioRef.current === audio) testAudioRef.current = null;
        setTestingVoice(false);
        setTestNotice("Unable to play generated audio clip.");
      };
      try {
        await audio.play();
      } catch {
        setTestingVoice(false);
        setTestNotice("Browser blocked audio playback. Click again to play.");
      }
      return;
    }

    setTestNotice(
      res.error
        ? `${res.error} — trying browser fallback.`
        : "Najma voice unavailable — trying browser fallback."
    );
    speakWithBrowserFallback(sample, {
      voiceName: settings.browserVoiceName,
      rate: settings.speechRate,
      pitch: settings.speechPitch,
      lang: settings.speechLang,
      onEnd: () => setTestingVoice(false),
      onError: () => setTestingVoice(false),
    });
  };

  const previewCloneSrc = voiceClone
    ? `data:${voiceClone.mimeType};base64,${voiceClone.data}`
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#091829]/48 backdrop-blur-[3px] animate-najma-enter"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="najma-settings-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[660px] max-h-[88dvh] flex flex-col rounded-2xl bg-[#FDFBF7] border border-[#D4AF37]/58 shadow-[0_28px_72px_-20px_rgba(9,38,66,0.5)] overflow-hidden"
      >
        {/* Jewel accent bar */}
        <div
          className="h-[3px] w-full shrink-0"
          style={{
            background:
              "linear-gradient(90deg, #0F3D68 0%, #6050DC 30%, #D4AF37 55%, #0B6E4F 80%, #C85A32 100%)",
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#D4AF37]/28 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F3D68] border border-[#D4AF37]/55 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4 text-[#E8CF72]" />
            </div>
            <div>
              <h2
                id="najma-settings-title"
                className="font-display text-[1.18rem] font-medium text-[#0F3D68] leading-tight"
              >
                Settings
              </h2>
              <p className="text-[11.5px] text-[#607590]">
                Personalize Najma&apos;s look, mind, voice, and media.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#4B617A] hover:text-[#0F3D68] hover:bg-[#FAF4E0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 px-4 pt-3 pb-0 border-b border-[#D4AF37]/22 overflow-x-auto najma-scroll shrink-0"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setAudioError(null);
                  setDataNotice(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-[#D4AF37] text-[#0F3D68]"
                    : "border-transparent text-[#607590] hover:text-[#0F3D68]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? "text-[#A6831E]" : ""}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto najma-scroll p-5 space-y-5 text-[#1A2B3E]">
          {tab === "general" && (
            <>
              <div className="space-y-1.5">
                <label htmlFor="settings-username" className="block text-xs font-semibold text-[#0F3D68]">
                  Your name
                </label>
                <input
                  id="settings-username"
                  type="text"
                  value={settings.userName}
                  onChange={(e) => onChangeSettings({ userName: e.target.value })}
                  placeholder="How should Najma greet you?"
                  className="w-full h-10 rounded-xl border border-[#D4AF37]/42 bg-white px-3.5 text-sm text-[#12263A] placeholder:text-[#8697AA] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/35"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#0F3D68]">
                    Your birthday
                  </label>
                  {settings.userBirthday && (
                    <button
                      type="button"
                      onClick={() => onChangeSettings({ userBirthday: null })}
                      className="text-[11px] text-[#8E6F1A] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    aria-label="Birthday month"
                    value={settings.userBirthday?.month ?? ""}
                    onChange={(e) => {
                      const month = Number(e.target.value);
                      if (!month) {
                        onChangeSettings({ userBirthday: null });
                        return;
                      }
                      onChangeSettings({
                        userBirthday: {
                          month,
                          day: settings.userBirthday?.day ?? 1,
                        },
                      });
                    }}
                    className="h-10 rounded-xl border border-[#D4AF37]/42 bg-white px-3 text-sm text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/35"
                  >
                    <option value="">Month…</option>
                    {getMonthNames().map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Birthday day"
                    value={settings.userBirthday?.day ?? ""}
                    disabled={!settings.userBirthday?.month}
                    onChange={(e) => {
                      const day = Number(e.target.value);
                      if (!settings.userBirthday?.month || !day) return;
                      onChangeSettings({
                        userBirthday: {
                          month: settings.userBirthday.month,
                          day,
                        },
                      });
                    }}
                    className="h-10 rounded-xl border border-[#D4AF37]/42 bg-white px-3 text-sm text-[#12263A] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#6050DC]/35"
                  >
                    <option value="">Day…</option>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-[#607590]">
                  On your birthday each year, Najma wishes you Happy Birthday with festive visuals and birthday music.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">Personality Preset</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      ["default", "Default Najma", "Warm, balanced, articulate, and helpful."],
                      ["concise", "Concise & Direct", "Short answers, no fluff."],
                      ["teacher", "Patient Teacher", "Step-by-step explanations and analogies."],
                      ["creative", "Creative & Playful", "Imaginative and poetic tone."],
                      ["genius", "Strict Coder / Genius", "Rigorous math, code, and logical analysis."],
                    ] as Array<[PersonalityPreset, string, string]>
                  ).map(([id, label, desc]) => {
                    const active = (settings.personalityPreset || "default") === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeSettings({ personalityPreset: id })}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "border-[#D4AF37] bg-[#FAF4E0]/80 ring-2 ring-[#D4AF37]/30"
                            : "border-[#D4AF37]/30 bg-white hover:bg-[#FAF7EE]"
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F3D68]">{label}</p>
                        <p className="text-[11px] text-[#607590] mt-1">{desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">Zellige Theme</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {THEMES.map((t) => {
                    const active = settings.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onChangeSettings({ theme: t.id })}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "border-[#D4AF37] bg-[#FAF4E0]/75 ring-2 ring-[#D4AF37]/30"
                            : "border-[#D4AF37]/30 bg-white hover:bg-[#FAF7EE]"
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-2">
                          {t.swatch.map((hex, i) => (
                            <span
                              key={i}
                              className="w-4 h-4 rounded-full border border-black/10"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <p className="text-xs font-semibold text-[#0F3D68]">{t.name}</p>
                        <p className="text-[11px] text-[#607590] mt-0.5">{t.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="settings-zellige-opacity" className="font-semibold text-[#0F3D68]">
                    Zellige background opacity
                  </label>
                  <span className="tabular-nums text-[#607590]">
                    {Math.round(settings.zelligeOpacity * 100)}%
                  </span>
                </div>
                <input
                  id="settings-zellige-opacity"
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={settings.zelligeOpacity}
                  onChange={(e) =>
                    onChangeSettings({ zelligeOpacity: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[#0F3D68]"
                />
              </div>

              <div className="p-3.5 rounded-xl border border-[#D4AF37]/32 bg-white space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-semibold text-[#0F3D68]">
                      Seasonal &amp; Event Atmosphere
                    </p>
                    <p className="text-[11px] text-[#607590] mt-0.5">
                      {settings.seasonalAnimations
                        ? `${SEASON_META[resolveSeason(settings.seasonMode)].months} · ${SEASON_META[resolveSeason(settings.seasonMode)].description}`
                        : "Seasonal particles and event effects are turned off."}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.seasonalAnimations}
                    onChange={(e) =>
                      onChangeSettings({ seasonalAnimations: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0B6E4F] shrink-0"
                  />
                </label>

                {settings.seasonalAnimations && (
                  <>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#4B617A]">Season</p>
                      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F5F0E6]">
                        {(
                          [
                            ["auto", "Auto"],
                            ["winter", "Winter"],
                            ["spring", "Spring"],
                            ["summer", "Summer"],
                            ["autumn", "Autumn"],
                          ] as Array<[SeasonMode, string]>
                        ).map(([id, label]) => {
                          const active = (settings.seasonMode || "auto") === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onChangeSettings({ seasonMode: id })}
                              className={`flex-1 min-w-[54px] px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                                active
                                  ? "bg-white text-[#0F3D68] shadow-sm border border-[#D4AF37]/40"
                                  : "text-[#607590] hover:text-[#0F3D68]"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-[#D4AF37]/20">
                      <p className="text-[11px] font-medium text-[#4B617A]">
                        Special Events (Morocco Match Day, Islamic Holidays &amp; National Days)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {EVENT_OPTIONS.map((ev) => {
                          const active = (settings.eventMode || "auto") === ev.id;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() =>
                                onChangeSettings({ eventMode: ev.id as EventMode })
                              }
                              title={ev.description}
                              className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap truncate transition-colors cursor-pointer ${
                                active
                                  ? "bg-[#0F3D68] text-[#FDFBF7] border-[#D4AF37]"
                                  : "bg-[#FAF7EE] text-[#0F3D68] border-[#D4AF37]/28 hover:bg-[#FAF4E0]"
                              }`}
                            >
                              {ev.label}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10.5px] text-[#607590]">
                        {EVENT_OPTIONS.find((e) => e.id === (settings.eventMode || "auto"))?.description}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Ambient Moroccan Background Music settings */}
              <div className="p-4 rounded-xl border border-[#D4AF37]/38 bg-[#FAF6EC] space-y-3">
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-[#A6831E]" />
                  <p className="text-xs font-semibold text-[#0F3D68]">
                    Ambient Moroccan Background Music
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4B617A]">Background music volume</span>
                    <span className="tabular-nums text-[#0F3D68] font-medium">
                      {Math.round(settings.bgMusicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.bgMusicVolume}
                    onChange={(e) =>
                      onChangeSettings({ bgMusicVolume: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </div>

                <input
                  ref={bgMusicInputRef}
                  type="file"
                  accept=".mp3,.wav,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/m4a"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setAudioError(null);
                    readAudioFile(file, onChangeBgMusicTrack, setAudioError);
                  }}
                />

                {bgMusicTrack ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-[#D4AF37]/35 text-xs">
                    <span className="truncate font-medium text-[#0F3D68]">
                      Custom: {bgMusicTrack.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => bgMusicInputRef.current?.click()}
                        className="text-[#0F3D68] hover:underline cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeBgMusicTrack(null)}
                        aria-label="Remove custom background music"
                        className="p-1 text-[#C85A32] hover:bg-[#FAECE6] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#607590]">
                      Playing built-in Hijaz-scale Oud melody (offline)
                    </span>
                    <button
                      type="button"
                      onClick={() => bgMusicInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#FAF4E0] border border-[#D4AF37]/42 text-[#0F3D68] font-medium cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload custom .mp3</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "brain" && (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-custom-instructions"
                  className="block text-xs font-semibold text-[#0F3D68]"
                >
                  Custom Instructions
                </label>
                <p className="text-[11px] text-[#607590]">
                  Automatically added to Najma&apos;s instructions on every reply.
                </p>
                <textarea
                  id="settings-custom-instructions"
                  rows={4}
                  value={settings.customInstructions}
                  onChange={(e) =>
                    onChangeSettings({ customInstructions: e.target.value })
                  }
                  placeholder="Example: Always answer briefly in Moroccan Arabic or English, explain code carefully, and give practical examples."
                  className="w-full rounded-xl border border-[#D4AF37]/42 bg-white px-3.5 py-2.5 text-sm text-[#12263A] placeholder:text-[#8697AA] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/35 resize-none"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">Response Style</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      ["balanced", "Balanced", "Warm, thorough, and well-structured."],
                      ["concise", "Concise", "Direct, short, and straight to the point."],
                      ["teacher", "Step-by-Step Teacher", "Breaks ideas down gently with examples."],
                    ] as Array<[ResponseStyle, string, string]>
                  ).map(([id, label, desc]) => {
                    const active = settings.responseStyle === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeSettings({ responseStyle: id })}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "border-[#D4AF37] bg-[#FAF4E0]/80 ring-2 ring-[#D4AF37]/30"
                            : "border-[#D4AF37]/30 bg-white hover:bg-[#FAF7EE]"
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F3D68]">{label}</p>
                        <p className="text-[11px] text-[#607590] mt-1">{desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-[#D4AF37]/32 bg-[#FAF6EC]/70">
                <p className="text-xs font-semibold text-[#0F3D68]">
                  Instant Response Mode Active
                </p>
                <p className="text-[11px] text-[#607590] mt-0.5">
                  Deep-thinking delays are turned off so Najma replies right away with zero lag.
                </p>
              </div>
            </>
          )}

          {tab === "voice" && (
            <>
              {/* Najma Voice selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">
                  Najma Voice
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {GEMINI_VOICES.map((v) => {
                    const active = settings.geminiVoice === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => onChangeSettings({ geminiVoice: v.id })}
                        className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "border-[#D4AF37] bg-[#FAF4E0]/85 ring-2 ring-[#D4AF37]/30"
                            : "border-[#D4AF37]/30 bg-white hover:bg-[#FAF7EE]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#0F3D68]">{v.name}</span>
                          <span className="text-[10px] font-medium text-[#8E6F1A]">{v.tone}</span>
                        </div>
                        <p className="text-[11px] text-[#607590] mt-0.5">{v.vibe}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent / Dialect selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-gemini-accent"
                  className="block text-xs font-semibold text-[#0F3D68]"
                >
                  Accent & Dialect
                </label>
                <select
                  id="settings-gemini-accent"
                  value={settings.geminiAccent}
                  onChange={(e) => {
                    const nextAccent = e.target.value as NajmaSettings["geminiAccent"];
                    const langSync: Partial<NajmaSettings> =
                      nextAccent === "fr-FR"
                        ? { speechLang: "fr-FR" }
                        : nextAccent === "ar-MA" || nextAccent === "ar-EG"
                          ? { speechLang: "ar-MA" }
                          : nextAccent === "en-US" || nextAccent === "en-GB"
                            ? { speechLang: "en-US" }
                            : {};
                    onChangeSettings({ geminiAccent: nextAccent, ...langSync });
                  }}
                  className="w-full h-10 rounded-xl border border-[#D4AF37]/42 bg-white px-3 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/35"
                >
                  {GEMINI_ACCENTS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#607590]">
                  Shapes both how Najma pronounces words and the phrasing she uses when replying.
                </p>
              </div>

              {/* Speaking Style selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">
                  Speaking Style (Way to Talk)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {GEMINI_STYLES.map((s) => {
                    const active = settings.geminiStyle === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onChangeSettings({ geminiStyle: s.id })}
                        className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "border-[#D4AF37] bg-[#FAF4E0]/85 ring-2 ring-[#D4AF37]/30"
                            : "border-[#D4AF37]/30 bg-white hover:bg-[#FAF7EE]"
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F3D68]">{s.label}</p>
                        <p className="text-[11px] text-[#607590] mt-0.5">{s.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Speed slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="settings-speed" className="font-semibold text-[#0F3D68]">
                    Playback Speed
                  </label>
                  <span className="tabular-nums text-[#607590]">
                    {settings.speechRate.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="settings-speed"
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.1}
                  value={settings.speechRate}
                  onChange={(e) =>
                    onChangeSettings({ speechRate: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[#0F3D68]"
                />
              </div>

              {/* Microphone language selector */}
              <div className="space-y-1.5">
                <label htmlFor="settings-speech-lang" className="block text-xs font-semibold text-[#0F3D68]">
                  Microphone Input Language
                </label>
                <select
                  id="settings-speech-lang"
                  value={settings.speechLang}
                  onChange={(e) =>
                    onChangeSettings({ speechLang: e.target.value as SpeechLang })
                  }
                  className="w-full h-10 rounded-xl border border-[#D4AF37]/42 bg-white px-3 text-xs text-[#12263A] focus:outline-none focus:ring-2 focus:ring-[#6050DC]/35"
                >
                  <option value="en-US">English</option>
                  <option value="fr-FR">Français</option>
                  <option value="ar-MA">العربية (المغرب)</option>
                </select>
              </div>

              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#D4AF37]/32 bg-white cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#0F3D68]">
                    Auto-Speak Replies (Voice Conversation Mode)
                  </p>
                  <p className="text-[11px] text-[#607590] mt-0.5">
                    Najma automatically reads every finished reply out loud.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoSpeak}
                  onChange={(e) =>
                    onChangeSettings({ autoSpeak: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#0B6E4F] shrink-0"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleTestVoice()}
                  disabled={testingVoice}
                  className="najma-btn-glow inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#0D825D] border border-[#D4AF37]/50 text-[#FDFBF7] text-xs font-medium cursor-pointer disabled:opacity-70"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#E8CF72]" />
                  <span>{testingVoice ? "Speaking…" : "Test Najma's Voice"}</span>
                </button>
                {testNotice && (
                  <span className="text-[11px] text-[#8E6F1A]">{testNotice}</span>
                )}
              </div>
            </>
          )}

          {tab === "creations" && (
            <>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">
                  Default PowerPoint Theme
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      ["royal-fez", "Royal Fez Blue", "#0F3D68", "#D4AF37"],
                      ["emerald-gold", "Emerald & Gold", "#0B6E4F", "#D4AF37"],
                      ["sandstone", "Warm Sandstone", "#8A4528", "#D4AF37"],
                    ] as Array<[PptxTheme, string, string, string]>
                  ).map(([id, label, c1, c2]) => {
                    const active = settings.pptxTheme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeSettings({ pptxTheme: id })}
                        className={`text-left p-3 rounded-xl border cursor-pointer transition-all ${
                          active
                            ? "border-[#D4AF37] bg-[#FAF4E0]/80 ring-2 ring-[#D4AF37]/30"
                            : "border-[#D4AF37]/30 bg-white hover:bg-[#FAF7EE]"
                        }`}
                      >
                        <div className="flex gap-1 mb-2">
                          <span className="w-6 h-3 rounded-sm" style={{ backgroundColor: c1 }} />
                          <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: c2 }} />
                        </div>
                        <p className="text-xs font-semibold text-[#0F3D68]">{label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F3D68]">
                  Default Visual / Image Style
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      ["photo", "Photo"],
                      ["3d", "3D Render"],
                      ["illustration", "Illustration"],
                    ] as Array<[ImageStyle, string]>
                  ).map(([id, label]) => {
                    const active = settings.imageStyle === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeSettings({ imageStyle: id })}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                          active
                            ? "border-[#D4AF37] bg-[#0F3D68] text-[#FDFBF7]"
                            : "border-[#D4AF37]/30 bg-white text-[#0F3D68] hover:bg-[#FAF4E0]"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[#D4AF37]/38 bg-[#FAF6EC] space-y-2.5">
                <p className="text-xs font-semibold text-[#0F3D68]">
                  Video Background Music
                </p>
                <p className="text-[11px] text-[#607590]">
                  Automatically blended softly behind voiceover when stitching `.mp4` videos.
                </p>
                <input
                  ref={videoMusicInputRef}
                  type="file"
                  accept=".mp3,.wav,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/m4a"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setAudioError(null);
                    readAudioFile(file, onChangeVideoMusicTrack, setAudioError);
                  }}
                />
                {videoMusicTrack ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-[#D4AF37]/35 text-xs">
                    <span className="truncate font-medium text-[#0F3D68]">
                      {videoMusicTrack.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => videoMusicInputRef.current?.click()}
                        className="text-[#0F3D68] hover:underline cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeVideoMusicTrack(null)}
                        aria-label="Remove video background music"
                        className="p-1 text-[#C85A32] hover:bg-[#FAECE6] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => videoMusicInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#FAF4E0] border border-[#D4AF37]/42 text-xs font-medium text-[#0F3D68] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload video music (.mp3 / .wav)</span>
                  </button>
                )}
              </div>
            </>
          )}

          {tab === "data" && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-[#D4AF37]/32 bg-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F3D68]">
                    Export Chat History (JSON)
                  </p>
                  <p className="text-[11px] text-[#607590] mt-0.5">
                    Save a backup of all your Najma conversations to your device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onExportChatsJson();
                    setDataNotice("Chats exported as JSON.");
                  }}
                  className="najma-btn-glow-soft inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0F3D68] text-[#FDFBF7] text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#E8CF72]" />
                  <span>Export Chats (JSON)</span>
                </button>
              </div>

              <div className="p-4 rounded-xl border border-[#C85A32]/30 bg-[#FFF8F5] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#8F3A1B]">
                    Clear Chat History
                  </p>
                  <p className="text-[11px] text-[#7D5748] mt-0.5">
                    Permanently delete all saved conversations from this browser.
                  </p>
                </div>
                {confirmClearChats ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClearChats(false)}
                      className="px-2.5 h-8 rounded-lg text-xs text-[#607590] hover:bg-black/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearChatHistory();
                        setConfirmClearChats(false);
                        setDataNotice("Chat history cleared.");
                      }}
                      className="px-3 h-8 rounded-lg bg-[#C85A32] text-white text-xs font-medium cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChats(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#C85A32]/45 text-[#8F3A1B] hover:bg-[#FAECE6] text-xs font-medium cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Chat History</span>
                  </button>
                )}
              </div>

              <div className="p-4 rounded-xl border border-[#D4AF37]/32 bg-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F3D68]">
                    Reset All Settings
                  </p>
                  <p className="text-[11px] text-[#607590] mt-0.5">
                    Restore default theme, AI preferences, voice, and audio settings.
                  </p>
                </div>
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2.5 h-8 rounded-lg text-xs text-[#607590] hover:bg-black/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetAllSettings();
                        setConfirmReset(false);
                        setDataNotice("All settings reset to default.");
                      }}
                      className="px-3 h-8 rounded-lg bg-[#0F3D68] text-white text-xs font-medium cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#D4AF37]/45 text-[#0F3D68] hover:bg-[#FAF4E0] text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Settings</span>
                  </button>
                )}
              </div>

              {dataNotice && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B6E4F]">
                  <Check className="w-3.5 h-3.5" />
                  {dataNotice}
                </p>
              )}
            </div>
          )}

          {audioError && (
            <p className="text-xs text-[#C85A32]" role="alert">
              {audioError}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-[#D4AF37]/24 bg-[#FAF6EC]/65 shrink-0">
          <p className="text-[11px] text-[#607590]">
            All preferences save automatically in your browser.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="najma-btn-glow px-4 h-8 rounded-xl bg-[#0F3D68] hover:bg-[#164E82] border border-[#D4AF37]/45 text-[#FDFBF7] text-xs font-medium cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
