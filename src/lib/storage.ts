import {
  DEFAULT_SETTINGS,
  type AudioClipConfig,
  type Conversation,
  type NajmaSettings,
  type VoiceCloneConfig,
} from "../types";

const CONVERSATIONS_KEY = "najma.conversations.v1";
const VOICE_CLONE_KEY = "najma.voiceClone.v1";
const SETTINGS_KEY = "najma.settings.v1";
const BG_MUSIC_KEY = "najma.bgMusic.v1";
const VIDEO_MUSIC_KEY = "najma.videoMusic.v1";
const MAX_STORED_CONVERSATIONS = 40;

export function loadSettings(): NajmaSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<NajmaSettings>;
    return {
      userName: typeof parsed.userName === "string" ? parsed.userName : DEFAULT_SETTINGS.userName,
      userBirthday:
        parsed.userBirthday &&
        typeof parsed.userBirthday.month === "number" &&
        typeof parsed.userBirthday.day === "number" &&
        parsed.userBirthday.month >= 1 &&
        parsed.userBirthday.month <= 12 &&
        parsed.userBirthday.day >= 1 &&
        parsed.userBirthday.day <= 31
          ? {
              month: Math.round(parsed.userBirthday.month),
              day: Math.round(parsed.userBirthday.day),
            }
          : DEFAULT_SETTINGS.userBirthday,
      theme:
        parsed.theme === "fez" || parsed.theme === "emerald" || parsed.theme === "midnight"
          ? parsed.theme
          : DEFAULT_SETTINGS.theme,
      zelligeOpacity:
        typeof parsed.zelligeOpacity === "number" && Number.isFinite(parsed.zelligeOpacity)
          ? Math.min(1, Math.max(0.25, parsed.zelligeOpacity))
          : DEFAULT_SETTINGS.zelligeOpacity,
      seasonalAnimations:
        typeof parsed.seasonalAnimations === "boolean"
          ? parsed.seasonalAnimations
          : DEFAULT_SETTINGS.seasonalAnimations,
      seasonMode:
        parsed.seasonMode === "auto" ||
        parsed.seasonMode === "winter" ||
        parsed.seasonMode === "spring" ||
        parsed.seasonMode === "summer" ||
        parsed.seasonMode === "autumn"
          ? parsed.seasonMode
          : DEFAULT_SETTINGS.seasonMode,
      eventMode:
        parsed.eventMode === "auto" ||
        parsed.eventMode === "morocco-match" ||
        parsed.eventMode === "ramadan" ||
        parsed.eventMode === "eid-al-fitr" ||
        parsed.eventMode === "eid-al-adha" ||
        parsed.eventMode === "arafah" ||
        parsed.eventMode === "islamic-new-year" ||
        parsed.eventMode === "mawlid" ||
        parsed.eventMode === "morocco-national"
          ? parsed.eventMode
          : DEFAULT_SETTINGS.eventMode,
      customInstructions:
        typeof parsed.customInstructions === "string"
          ? parsed.customInstructions
          : DEFAULT_SETTINGS.customInstructions,
      personalityPreset:
        parsed.personalityPreset === "default" ||
        parsed.personalityPreset === "concise" ||
        parsed.personalityPreset === "teacher" ||
        parsed.personalityPreset === "creative" ||
        parsed.personalityPreset === "genius"
          ? parsed.personalityPreset
          : DEFAULT_SETTINGS.personalityPreset,
      responseStyle:
        parsed.responseStyle === "balanced" ||
        parsed.responseStyle === "concise" ||
        parsed.responseStyle === "teacher"
          ? parsed.responseStyle
          : DEFAULT_SETTINGS.responseStyle,
      deepThinking:
        typeof parsed.deepThinking === "boolean"
          ? parsed.deepThinking
          : DEFAULT_SETTINGS.deepThinking,
      voiceMode:
        parsed.voiceMode === "cloned" || parsed.voiceMode === "browser"
          ? parsed.voiceMode
          : DEFAULT_SETTINGS.voiceMode,
      browserVoiceName:
        typeof parsed.browserVoiceName === "string"
          ? parsed.browserVoiceName
          : DEFAULT_SETTINGS.browserVoiceName,
      speechRate:
        typeof parsed.speechRate === "number" && Number.isFinite(parsed.speechRate)
          ? Math.min(1.5, Math.max(0.7, parsed.speechRate))
          : DEFAULT_SETTINGS.speechRate,
      speechPitch:
        typeof parsed.speechPitch === "number" && Number.isFinite(parsed.speechPitch)
          ? Math.min(1.3, Math.max(0.7, parsed.speechPitch))
          : DEFAULT_SETTINGS.speechPitch,
      speechLang:
        parsed.speechLang === "en-US" ||
        parsed.speechLang === "fr-FR" ||
        parsed.speechLang === "ar-MA"
          ? parsed.speechLang
          : DEFAULT_SETTINGS.speechLang,
      geminiVoice:
        parsed.geminiVoice === "Kore" ||
        parsed.geminiVoice === "Zephyr" ||
        parsed.geminiVoice === "Puck" ||
        parsed.geminiVoice === "Charon" ||
        parsed.geminiVoice === "Fenrir"
          ? parsed.geminiVoice
          : DEFAULT_SETTINGS.geminiVoice,
      geminiAccent:
        parsed.geminiAccent === "auto" ||
        parsed.geminiAccent === "en-US" ||
        parsed.geminiAccent === "en-GB" ||
        parsed.geminiAccent === "fr-FR" ||
        parsed.geminiAccent === "ar-MA" ||
        parsed.geminiAccent === "ar-EG"
          ? parsed.geminiAccent
          : DEFAULT_SETTINGS.geminiAccent,
      geminiStyle:
        parsed.geminiStyle === "natural" ||
        parsed.geminiStyle === "warm" ||
        parsed.geminiStyle === "energetic" ||
        parsed.geminiStyle === "calm" ||
        parsed.geminiStyle === "teacher" ||
        parsed.geminiStyle === "storyteller"
          ? parsed.geminiStyle
          : DEFAULT_SETTINGS.geminiStyle,
      autoSpeak:
        typeof parsed.autoSpeak === "boolean"
          ? parsed.autoSpeak
          : DEFAULT_SETTINGS.autoSpeak,
      pptxTheme:
        parsed.pptxTheme === "royal-fez" ||
        parsed.pptxTheme === "emerald-gold" ||
        parsed.pptxTheme === "sandstone"
          ? parsed.pptxTheme
          : DEFAULT_SETTINGS.pptxTheme,
      imageStyle:
        parsed.imageStyle === "photo" ||
        parsed.imageStyle === "3d" ||
        parsed.imageStyle === "illustration"
          ? parsed.imageStyle
          : DEFAULT_SETTINGS.imageStyle,
      bgMusicVolume:
        typeof parsed.bgMusicVolume === "number" && Number.isFinite(parsed.bgMusicVolume)
          ? Math.min(1, Math.max(0, parsed.bgMusicVolume))
          : DEFAULT_SETTINGS.bgMusicVolume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: NajmaSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function loadAudioClip(key: string): AudioClipConfig | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AudioClipConfig>;
    if (
      typeof parsed?.name === "string" &&
      typeof parsed?.mimeType === "string" &&
      typeof parsed?.data === "string" &&
      parsed.data.length > 0
    ) {
      return { name: parsed.name, mimeType: parsed.mimeType, data: parsed.data };
    }
    return null;
  } catch {
    return null;
  }
}

function saveAudioClip(key: string, clip: AudioClipConfig | null): void {
  try {
    if (!clip) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(clip));
  } catch {
    // Ignore quota errors for large tracks (remains active in session memory)
  }
}

export const loadBgMusicTrack = () => loadAudioClip(BG_MUSIC_KEY);
export const saveBgMusicTrack = (clip: AudioClipConfig | null) =>
  saveAudioClip(BG_MUSIC_KEY, clip);
export const loadVideoMusicTrack = () => loadAudioClip(VIDEO_MUSIC_KEY);
export const saveVideoMusicTrack = (clip: AudioClipConfig | null) =>
  saveAudioClip(VIDEO_MUSIC_KEY, clip);

export function loadVoiceClone(): VoiceCloneConfig | null {
  try {
    const raw = window.localStorage.getItem(VOICE_CLONE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VoiceCloneConfig>;
    if (
      typeof parsed?.name === "string" &&
      typeof parsed?.mimeType === "string" &&
      typeof parsed?.data === "string" &&
      parsed.data.length > 0
    ) {
      return {
        name: parsed.name,
        mimeType: parsed.mimeType,
        data: parsed.data,
        refText: typeof parsed.refText === "string" ? parsed.refText : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveVoiceClone(config: VoiceCloneConfig | null): void {
  try {
    if (!config) {
      window.localStorage.removeItem(VOICE_CLONE_KEY);
      return;
    }
    window.localStorage.setItem(VOICE_CLONE_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota errors if clip is large (stays active in memory)
  }
}

export function clearAllSettingsStorage(): void {
  try {
    window.localStorage.removeItem(SETTINGS_KEY);
    window.localStorage.removeItem(VOICE_CLONE_KEY);
    window.localStorage.removeItem(BG_MUSIC_KEY);
    window.localStorage.removeItem(VIDEO_MUSIC_KEY);
  } catch {
    // Ignore
  }
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New conversation";
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 42).trimEnd()}…`;
}

export function loadConversations(): Conversation[] {
  try {
    const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Conversation =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        Array.isArray(item.messages) &&
        typeof item.createdAt === "number" &&
        typeof item.updatedAt === "number"
    );
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    const trimmed = conversations.slice(0, MAX_STORED_CONVERSATIONS);
    window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(trimmed));
  } catch {
    try {
      const textOnly = conversations.slice(0, MAX_STORED_CONVERSATIONS).map((conv) => ({
        ...conv,
        messages: conv.messages.map((m) => {
          const next = { ...m };
          if (next.image) {
            next.image = undefined;
            next.text = next.text || "[Attached image]";
          }
          if (next.slideDeck) {
            next.slideDeck = {
              ...next.slideDeck,
              slides: next.slideDeck.slides.map((s) => ({
                ...s,
                imageUrl: "",
              })),
            };
          }
          if (next.pdfDoc) {
            next.pdfDoc = {
              ...next.pdfDoc,
              sections: next.pdfDoc.sections.map((s) => ({
                ...s,
                imageUrl: "",
              })),
            };
          }
          if (next.videoProject) {
            next.videoProject = {
              ...next.videoProject,
              scenes: next.videoProject.scenes.map((s) => ({
                ...s,
                imageUrl: "",
              })),
            };
          }
          return next;
        }),
      }));
      window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(textOnly));
    } catch {
      // Ignore quota errors silently
    }
  }
}

export function clearConversationsStorage(): void {
  try {
    window.localStorage.removeItem(CONVERSATIONS_KEY);
  } catch {
    // Ignore
  }
}

export function formatRelativeDate(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function exportConversationsJson(conversations: Conversation[]): void {
  const blob = new Blob([JSON.stringify(conversations, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `najma-chats-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportConversationMarkdown(conversation: Conversation): void {
  const lines: string[] = [`# ${conversation.title}`, ""];
  for (const msg of conversation.messages) {
    const speaker = msg.role === "user" ? "You" : "Najma";
    lines.push(`## ${speaker}`, "");
    if (msg.image) {
      lines.push(`*[Image attached: ${msg.image.name}]*`, "");
    }
    if (msg.text) {
      lines.push(msg.text, "");
    }
    if (msg.slideDeck) {
      msg.slideDeck.slides.forEach((slide, idx) => {
        lines.push(`### Slide ${idx + 1}: ${slide.title}`, "");
        slide.bullets.forEach((bullet) => {
          lines.push(`- ${bullet}`);
        });
        lines.push("");
      });
    }
    if (msg.pdfDoc) {
      lines.push(`### PDF Report: ${msg.pdfDoc.title}`, "");
      msg.pdfDoc.sections.forEach((sec) => {
        lines.push(`#### ${sec.heading}`, "");
        sec.paragraphs.forEach((p) => lines.push(p, ""));
        sec.bullets?.forEach((b) => lines.push(`- ${b}`));
        if (sec.bullets?.length) lines.push("");
      });
    }
    if (msg.videoProject) {
      lines.push(`### Video Script: ${msg.videoProject.title}`, "");
      msg.videoProject.scenes.forEach((scene, idx) => {
        lines.push(`#### Scene ${idx + 1}: ${scene.title}`, "");
        lines.push(scene.narration, "");
      });
    }
  }
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName =
    conversation.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "najma-chat";
  a.href = url;
  a.download = `${safeName}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
