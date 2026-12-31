export type MessageRole = "user" | "assistant";

export interface MessageImage {
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl: string;
  name: string;
}

export interface SlideItem {
  title: string;
  bullets: string[];
  imagePrompt: string;
  searchQuery?: string;
  imageUrl: string;
  imageSource?: "imagen" | "wikimedia" | "none";
}

export interface SlideDeck {
  topic: string;
  slides: SlideItem[];
}

export interface PdfSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  imagePrompt?: string;
  searchQuery?: string;
  imageUrl?: string;
  imageSource?: "imagen" | "wikimedia" | "none";
}

export interface PdfDocument {
  title: string;
  subtitle?: string;
  sections: PdfSection[];
}

export interface VideoScene {
  title: string;
  narration: string;
  imagePrompt?: string;
  searchQuery?: string;
  imageUrl?: string;
  imageSource?: "imagen" | "wikimedia" | "none";
  durationSec?: number;
}

export interface VideoProject {
  title: string;
  format?: "short" | "youtube";
  scenes: VideoScene[];
}

export interface VoiceCloneConfig {
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
  refText: string;
}

export interface AudioClipConfig {
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
}

export type PersonalityPreset = "default" | "concise" | "teacher" | "creative" | "genius";

export interface ArtifactDoc {
  title: string;
  code: string;
  introMessage?: string;
}

export type ZelligeTheme = "fez" | "emerald" | "midnight";
export type Season = "winter" | "spring" | "summer" | "autumn";
export type SeasonMode = "auto" | Season;
export type SpecialEventId =
  | "birthday"
  | "morocco-match"
  | "ramadan"
  | "eid-al-fitr"
  | "eid-al-adha"
  | "arafah"
  | "islamic-new-year"
  | "mawlid"
  | "morocco-national";
export type EventMode = "auto" | Exclude<SpecialEventId, "birthday">;
export interface UserBirthday {
  month: number; // 1 to 12
  day: number; // 1 to 31
}
export type ResponseStyle = "balanced" | "concise" | "teacher";
export type VoiceMode = "cloned" | "browser";
export type SpeechLang = "en-US" | "fr-FR" | "ar-MA";
export type GeminiVoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";
export type GeminiAccent = "auto" | "en-US" | "en-GB" | "fr-FR" | "ar-MA" | "ar-EG";
export type GeminiSpeechStyle = "natural" | "warm" | "energetic" | "calm" | "teacher" | "storyteller";
export type PptxTheme = "royal-fez" | "emerald-gold" | "sandstone";
export type ImageStyle = "photo" | "3d" | "illustration";

export interface NajmaSettings {
  userName: string;
  userBirthday: UserBirthday | null;
  theme: ZelligeTheme;
  zelligeOpacity: number; // 0.25 to 1.0
  seasonalAnimations: boolean;
  seasonMode: SeasonMode;
  eventMode: EventMode;
  customInstructions: string;
  personalityPreset: PersonalityPreset;
  responseStyle: ResponseStyle;
  deepThinking: boolean;
  voiceMode: VoiceMode;
  browserVoiceName: string;
  speechRate: number; // 0.7 to 1.5
  speechPitch: number; // 0.7 to 1.3
  speechLang: SpeechLang;
  geminiVoice: GeminiVoiceName;
  geminiAccent: GeminiAccent;
  geminiStyle: GeminiSpeechStyle;
  autoSpeak: boolean;
  pptxTheme: PptxTheme;
  imageStyle: ImageStyle;
  bgMusicVolume: number; // 0 to 1
}

export const DEFAULT_SETTINGS: NajmaSettings = {
  userName: "",
  userBirthday: null,
  theme: "fez",
  zelligeOpacity: 0.92,
  seasonalAnimations: true,
  seasonMode: "auto",
  eventMode: "auto",
  customInstructions: "",
  personalityPreset: "default",
  responseStyle: "balanced",
  deepThinking: false,
  voiceMode: "browser",
  browserVoiceName: "",
  speechRate: 1.0,
  speechPitch: 1.0,
  speechLang: "en-US",
  geminiVoice: "Kore",
  geminiAccent: "auto",
  geminiStyle: "natural",
  autoSpeak: false,
  pptxTheme: "royal-fez",
  imageStyle: "photo",
  bgMusicVolume: 0.28,
};

export interface CodeExecutionStep {
  id: string;
  language?: string;
  code: string;
  output?: string;
  isError?: boolean;
}

export interface WebSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: number;
  image?: MessageImage;
  slideDeck?: SlideDeck;
  pdfDoc?: PdfDocument;
  videoProject?: VideoProject;
  artifact?: ArtifactDoc;
  thinking?: string;
  codeSteps?: CodeExecutionStep[];
  sources?: WebSource[];
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}
