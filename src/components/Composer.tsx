import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  Clapperboard,
  FileText,
  Gamepad2,
  HeadphoneOff,
  Headphones,
  ImagePlus,
  Mic,
  Plus,
  Presentation,
  Square,
  X,
} from "lucide-react";
import type { MessageImage, Season, SpecialEventId, SpeechLang } from "../types";
import { EVENT_ISLAMIC_SET } from "../lib/events";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const LANG_LABEL: Record<SpeechLang, string> = {
  "en-US": "EN",
  "fr-FR": "FR",
  "ar-MA": "عربي",
};

type CreationMode = "pdf" | "pptx" | "video" | "artifact";

const CREATION_MODES: Array<{
  id: CreationMode;
  label: string;
  subtitle: string;
  placeholder: string;
  prefix: string;
  icon: typeof FileText;
  accent: string;
}> = [
  {
    id: "pdf",
    label: "PDF Document",
    subtitle: "With generated photos",
    placeholder: "Describe the PDF report or guide you want with generated photos…",
    prefix: "Create an illustrated PDF report with generated photos about:",
    icon: FileText,
    accent: "text-[#C85A32]",
  },
  {
    id: "pptx",
    label: "PowerPoint Project",
    subtitle: "Slide deck with photos",
    placeholder: "Describe the PowerPoint presentation topic you want to build…",
    prefix: "Create a PowerPoint presentation with generated photos about:",
    icon: Presentation,
    accent: "text-[#0F3D68]",
  },
  {
    id: "video",
    label: "Video / YouTube Short",
    subtitle: "9:16 Short or 16:9 animated video",
    placeholder: "Describe the YouTube Short or video story you want Najma to create…",
    prefix: "Create an animated YouTube Short or video with synced captions and voiceover about:",
    icon: Clapperboard,
    accent: "text-[#0B6E4F]",
  },
  {
    id: "artifact",
    label: "Interactive App / Game",
    subtitle: "Live playable HTML/CSS/JS",
    placeholder: "Describe the game or interactive app you want Najma to build…",
    prefix: "Build an interactive game or app:",
    icon: Gamepad2,
    accent: "text-[#6050DC]",
  },
];

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  image: MessageImage | null;
  onImageChange: (image: MessageImage | null) => void;
  onSend: () => void;
  onVoiceSend: (spokenText: string, fromVoice?: boolean) => void;
  onStop: () => void;
  isStreaming: boolean;
  speechLang: SpeechLang;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  voiceChatActive?: boolean;
  isSpeaking?: boolean;
  listenTrigger?: number;
  onEndVoiceChat?: () => void;
  onInterruptSpeech?: () => void;
  onUnlockAudio?: () => void;
  centered?: boolean;
  autoFocus?: boolean;
  season?: Season | null;
  event?: SpecialEventId | null;
}

export function Composer({
  value,
  onChange,
  image,
  onImageChange,
  onSend,
  onVoiceSend,
  onStop,
  isStreaming,
  speechLang,
  autoSpeak,
  onToggleAutoSpeak,
  voiceChatActive = false,
  isSpeaking = false,
  listenTrigger = 0,
  onEndVoiceChat,
  onInterruptSpeech,
  onUnlockAudio,
  centered = false,
  autoFocus = false,
  season = null,
  event = null,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const menuPortalRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const autoListenTimerRef = useRef<number | null>(null);
  const sentFromSessionRef = useRef(false);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const onVoiceSendRef = useRef(onVoiceSend);
  onVoiceSendRef.current = onVoiceSend;
  const isStreamingRef = useRef(isStreaming);
  isStreamingRef.current = isStreaming;
  const isSpeakingRef = useRef(isSpeaking);
  isSpeakingRef.current = isSpeaking;

  const [fileError, setFileError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    maxHeight: number;
  } | null>(null);
  const [creationMode, setCreationMode] = useState<CreationMode | null>(null);
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const updateMenuPosition = useCallback(() => {
    const trigger = createMenuRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const MENU_WIDTH = 264;
    const IDEAL_HEIGHT = 330;
    const GAP = 8;
    const MARGIN = 12;

    const spaceAbove = rect.top - MARGIN - GAP;
    const spaceBelow = window.innerHeight - rect.bottom - MARGIN - GAP;

    const openBelow = centered
      ? spaceBelow >= 260 || spaceBelow >= spaceAbove
      : spaceAbove < IDEAL_HEIGHT && spaceBelow > spaceAbove;

    const left = Math.max(
      MARGIN,
      Math.min(rect.left, window.innerWidth - MENU_WIDTH - MARGIN)
    );

    if (openBelow) {
      setMenuPos({
        top: rect.bottom + GAP,
        left,
        maxHeight: Math.max(180, spaceBelow),
      });
    } else {
      setMenuPos({
        bottom: window.innerHeight - rect.top + GAP,
        left,
        maxHeight: Math.max(180, spaceAbove),
      });
    }
  }, [centered]);

  useLayoutEffect(() => {
    if (!createMenuOpen) {
      setMenuPos(null);
      return;
    }
    updateMenuPosition();
  }, [createMenuOpen, updateMenuPosition]);

  useEffect(() => {
    if (!createMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        createMenuRef.current?.contains(target) ||
        menuPortalRef.current?.contains(target)
      ) {
        return;
      }
      setCreateMenuOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCreateMenuOpen(false);
    };
    const handleViewportChange = () => updateMenuPosition();

    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [createMenuOpen, updateMenuPosition]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = centered ? 180 : 200;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [value, centered]);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  const clearSilenceTimer = () => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (autoListenTimerRef.current !== null) {
        window.clearTimeout(autoListenTimerRef.current);
        autoListenTimerRef.current = null;
      }
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = () => {
    clearSilenceTimer();
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
  };

  const startListening = useCallback(() => {
    if (recognitionRef.current) return;

    setVoiceError(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError("Voice input isn't supported in this browser. Try Chrome or Edge.");
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = speechLang;
      recognition.interimResults = true;
      recognition.continuous = false;
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      sentFromSessionRef.current = false;
      setInterimText("");

      const finalizeAndSend = () => {
        clearSilenceTimer();
        if (sentFromSessionRef.current) return;
        const spoken = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
        if (!spoken) return;
        sentFromSessionRef.current = true;
        finalTranscriptRef.current = "";
        interimTranscriptRef.current = "";
        setInterimText("");
        setIsListening(false);
        const rec = recognitionRef.current;
        recognitionRef.current = null;
        try {
          rec?.stop();
        } catch {
          // Ignore
        }
        onVoiceSendRef.current(spoken, true);
      };

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || "";
          if (res.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalChunk}`.trim();
        }
        interimTranscriptRef.current = interimChunk.trim();
        const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
        setInterimText(combined);

        // Faster turn-taking: submit shortly after user finishes speaking
        clearSilenceTimer();
        if (combined) {
          const hasFinal = Boolean(finalChunk.trim());
          silenceTimerRef.current = window.setTimeout(
            finalizeAndSend,
            hasFinal ? 700 : 1250
          );
        }
      };

      recognition.onerror = (event) => {
        clearSilenceTimer();
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceError("Microphone access denied. Please allow mic permission.");
        } else if (event.error !== "aborted" && event.error !== "no-speech") {
          setVoiceError("Could not hear clearly. Please try again.");
        }
        setIsListening(false);
        setInterimText("");
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        clearSilenceTimer();
        setIsListening(false);
        const spoken = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
        finalTranscriptRef.current = "";
        interimTranscriptRef.current = "";
        setInterimText("");
        recognitionRef.current = null;
        if (!sentFromSessionRef.current && spoken && !isStreamingRef.current) {
          sentFromSessionRef.current = true;
          onVoiceSendRef.current(spoken, true);
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      setVoiceMenuOpen(true);
      recognition.start();
    } catch {
      setVoiceError("Unable to start microphone right now.");
      setIsListening(false);
    }
  }, [speechLang]);

  const toggleListening = () => {
    onUnlockAudio?.();
    if (isListening) {
      stopListening();
      return;
    }
    // Barge-in: interrupt Najma immediately if she's speaking or streaming
    if (isSpeakingRef.current || isStreamingRef.current) {
      onInterruptSpeech?.();
      if (isStreamingRef.current) {
        onStop();
      }
    }
    startListening();
  };

  // Automatically re-open mic after Najma finishes speaking in live Voice Chat mode
  useEffect(() => {
    if (!listenTrigger || !voiceChatActive) return;
    if (autoListenTimerRef.current !== null) {
      window.clearTimeout(autoListenTimerRef.current);
    }
    autoListenTimerRef.current = window.setTimeout(() => {
      autoListenTimerRef.current = null;
      if (!recognitionRef.current && !isStreamingRef.current && !isSpeakingRef.current) {
        startListening();
      }
    }, 280);
    return () => {
      if (autoListenTimerRef.current !== null) {
        window.clearTimeout(autoListenTimerRef.current);
        autoListenTimerRef.current = null;
      }
    };
  }, [listenTrigger, voiceChatActive, startListening]);

  const submitMessage = () => {
    if (isStreaming || (value.trim().length === 0 && !image)) return;
    if (creationMode && value.trim().length > 0) {
      const modeMeta = CREATION_MODES.find((m) => m.id === creationMode);
      if (modeMeta) {
        const wrappedPrompt = `${modeMeta.prefix} ${value.trim()}`;
        setCreationMode(null);
        onChange("");
        onVoiceSend(wrappedPrompt);
        return;
      }
    }
    onSend();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFileError("Please attach a PNG, JPEG, WebP, or GIF image.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setFileError("Please choose an image smaller than 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        setFileError("Unable to read that image file.");
        return;
      }
      const data = result.slice(commaIdx + 1);
      onImageChange({
        mimeType: file.type,
        data,
        previewUrl: result,
        name: file.name,
      });
    };
    reader.onerror = () => {
      setFileError("Unable to read that image file.");
    };
    reader.readAsDataURL(file);
  };

  const canSend = (value.trim().length > 0 || Boolean(image)) && !isStreaming;
  const activeModeMeta = creationMode
    ? CREATION_MODES.find((m) => m.id === creationMode) ?? null
    : null;
  const visualMode =
    event === "morocco-match" || event === "morocco-national"
      ? "morocco"
      : event && EVENT_ISLAMIC_SET.has(event)
        ? "islamic"
        : event === "birthday"
          ? "birthday"
          : season;
  const isDormant = Boolean(visualMode) && !isPointerInside && !isFocused && !isListening;
  const activeSurfaceClass =
    visualMode && isDormant
      ? visualMode === "morocco" || visualMode === "islamic" || visualMode === "birthday"
        ? `composer-event-${visualMode}`
        : `composer-season-${visualMode}`
      : "";

  return (
    <div className="w-full relative">
      {/* Live Voice Listening & Hands-Free Conversation Bar */}
      {(isListening || voiceMenuOpen || voiceChatActive) && (
        <div className="mb-2.5 px-3.5 py-2 rounded-2xl border border-[#D4AF37]/50 bg-[#FDFBF7]/95 shadow-[0_8px_22px_-12px_rgba(15,61,104,0.28)] flex flex-wrap items-center justify-between gap-2 animate-najma-enter">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {isListening || isSpeaking ? (
              <>
                <span className="inline-flex items-end gap-[3px] h-4 shrink-0" aria-hidden="true">
                  <span className={`najma-wave-bar w-[3px] h-3 rounded-full ${isSpeaking ? "bg-[#0F3D68]" : "bg-[#0B6E4F]"}`} style={{ animationDelay: "0ms" }} />
                  <span className="najma-wave-bar w-[3px] h-4 rounded-full bg-[#D4AF37]" style={{ animationDelay: "160ms" }} />
                  <span className={`najma-wave-bar w-[3px] h-3.5 rounded-full ${isSpeaking ? "bg-[#0F3D68]" : "bg-[#0B6E4F]"}`} style={{ animationDelay: "300ms" }} />
                  <span className="najma-wave-bar w-[3px] h-4 rounded-full bg-[#D4AF37]" style={{ animationDelay: "460ms" }} />
                </span>
                <p className="text-xs font-medium text-[#0F3D68] truncate">
                  {isListening
                    ? interimText || `Listening (${LANG_LABEL[speechLang]})… speak naturally`
                    : "Najma is speaking… tap mic to interrupt"}
                </p>
              </>
            ) : isStreaming && voiceChatActive ? (
              <p className="text-xs font-medium text-[#0F3D68]">
                Thinking &amp; preparing voice…
              </p>
            ) : (
              <p className="text-xs text-[#4B617A]">
                {voiceChatActive
                  ? `Live Voice Chat active (${LANG_LABEL[speechLang]})`
                  : `Voice Chat ready (${LANG_LABEL[speechLang]})`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onUnlockAudio?.();
                onToggleAutoSpeak();
              }}
              className={`najma-btn-glow-soft inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer border transition-colors ${
                autoSpeak || voiceChatActive
                  ? "bg-[#0B6E4F] text-[#FDFBF7] border-[#D4AF37]/60"
                  : "bg-white/80 text-[#0F3D68] border-[#D4AF37]/40 hover:bg-[#FAF4E0]"
              }`}
              title="Automatically speak Najma's replies out loud"
            >
              {autoSpeak || voiceChatActive ? (
                <Headphones className="w-3 h-3 text-[#E8CF72]" />
              ) : (
                <HeadphoneOff className="w-3 h-3 opacity-70" />
              )}
              <span>Voice Chat {autoSpeak || voiceChatActive ? "On" : "Off"}</span>
            </button>

            {voiceChatActive && onEndVoiceChat && (
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  setVoiceMenuOpen(false);
                  onEndVoiceChat();
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#C85A32]/12 text-[#8F3A1B] border border-[#C85A32]/30 hover:bg-[#C85A32]/20 cursor-pointer"
              >
                End
              </button>
            )}

            {!isListening && !voiceChatActive && (
              <button
                type="button"
                onClick={() => setVoiceMenuOpen(false)}
                aria-label="Hide voice bar"
                className="w-6 h-6 inline-flex items-center justify-center rounded-md text-[#607590] hover:text-[#0F3D68] hover:bg-[#FAF4E0] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        onMouseEnter={() => setIsPointerInside(true)}
        onMouseLeave={() => setIsPointerInside(false)}
        onFocus={() => setIsFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocused(false);
          }
        }}
        className={`relative rounded-2xl border transition-all ${
          isDormant ? "duration-700 ease-out" : "duration-300 ease-out"
        } focus-within:border-[#D4AF37]/85 focus-within:ring-4 focus-within:ring-[#6050DC]/12 ${
          centered
            ? "shadow-[0_14px_36px_-14px_rgba(9,38,66,0.2),0_2px_10px_-2px_rgba(212,175,55,0.16)]"
            : "shadow-[0_8px_26px_-12px_rgba(9,38,66,0.18),0_1px_6px_-2px_rgba(212,175,55,0.12)]"
        } ${
          visualMode && isDormant
            ? activeSurfaceClass
            : "border-[#D4AF37]/42"
        }`}
        style={{ backgroundColor: "var(--najma-composer-bg)" }}
      >
        {/* Seasonal / Event living border overlay (activates when mouse leaves & input is unfocused) */}
        {visualMode && (
          <div
            aria-hidden="true"
            className={`pointer-events-none select-none absolute inset-0 z-10 rounded-2xl transition-opacity ${
              isDormant ? "opacity-100 duration-700 ease-out" : "opacity-0 duration-300 ease-out"
            }`}
          >
            {visualMode === "morocco" && (
              <>
                <div className="composer-morocco-sheen absolute inset-0 rounded-2xl overflow-hidden" />
                {/* Atlas Lions / Moroccan five-pointed emerald & gold stars at corners */}
                <svg
                  className="absolute -top-2.5 right-6 w-6 h-6 drop-shadow-[0_2px_6px_rgba(0,98,51,0.4)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 2L14.9 8.9L22.3 9.5L16.7 14.3L18.4 21.6L12 17.7L5.6 21.6L7.3 14.3L1.7 9.5L9.1 8.9L12 2Z"
                    fill="#006233"
                    stroke="#E8CF72"
                    strokeWidth="1.4"
                  />
                </svg>
                <svg
                  className="absolute -bottom-2 left-7 w-5 h-5 drop-shadow-[0_2px_6px_rgba(193,39,45,0.4)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 2L14.9 8.9L22.3 9.5L16.7 14.3L18.4 21.6L12 17.7L5.6 21.6L7.3 14.3L1.7 9.5L9.1 8.9L12 2Z"
                    fill="#C1272D"
                    stroke="#E8CF72"
                    strokeWidth="1.3"
                  />
                </svg>
              </>
            )}

            {visualMode === "islamic" && (
              <>
                <div className="composer-islamic-sheen absolute inset-0 rounded-2xl overflow-hidden" />
                {/* Hanging golden crescent moon */}
                <svg
                  className="absolute -top-3 left-6 w-6 h-6 drop-shadow-[0_2px_8px_rgba(212,175,55,0.55)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M16 3.5a8.5 8.5 0 1 0 4.8 15.1A7 7 0 0 1 16 3.5Z"
                    fill="#E8CF72"
                    stroke="#A6831E"
                    strokeWidth="0.8"
                  />
                </svg>
                {/* Delicate golden Islamic lantern (Fanous) silhouette */}
                <svg
                  className="absolute -top-2.5 right-6 w-5 h-7 drop-shadow-[0_2px_8px_rgba(212,175,55,0.55)]"
                  viewBox="0 0 20 28"
                  fill="none"
                >
                  <line x1="10" y1="0" x2="10" y2="5" stroke="#D4AF37" strokeWidth="1.4" />
                  <path d="M6 9 L10 5 L14 9 L15 20 L10 24 L5 20 Z" fill="#0B6E4F" stroke="#E8CF72" strokeWidth="1.3" />
                  <circle cx="10" cy="14.5" r="2.6" fill="#FCE89D" opacity="0.9" />
                </svg>
              </>
            )}

            {visualMode === "birthday" && (
              <>
                <div className="composer-summer-sheen absolute inset-0 rounded-2xl overflow-hidden" />
                <svg
                  className="absolute -top-2.5 right-6 w-5 h-5 drop-shadow-[0_0_8px_rgba(212,175,55,0.65)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 1l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 1z"
                    fill="#E8CF72"
                  />
                </svg>
                <svg
                  className="absolute -bottom-2 left-8 w-4 h-4 drop-shadow-[0_0_6px_rgba(11,110,79,0.45)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 2l2 7.2L22 12l-8 2.8L12 22l-2-7.2L2 12l8-2.8L12 2z"
                    fill="#0B6E4F"
                  />
                </svg>
              </>
            )}

            {visualMode === "winter" && (
              <>
                {/* Frosted glass crystalline inner rim + diagonal ice sheen */}
                <div className="composer-frost-sheen absolute inset-0 rounded-2xl overflow-hidden" />

                {/* Top snow cap settling softly across the upper frame */}
                <svg
                  className="absolute -top-[5px] left-3 right-3 w-[calc(100%-1.5rem)] h-3 overflow-visible"
                  viewBox="0 0 600 14"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="najma-snow-cap" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                      <stop offset="65%" stopColor="#E6F4FE" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#BFE3FC" stopOpacity="0.4" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0,10 Q28,1 62,6 T135,4 T215,7 T295,2 T385,6 T465,3 T540,7 Q575,2 600,10 L600,12 Q520,14 430,11 T260,12 T90,11 Q40,13 0,11 Z"
                    fill="url(#najma-snow-cap)"
                  />
                </svg>

                {/* Four crystalline frost ferns creeping inward from the corners */}
                <svg
                  className={`composer-frost-corner absolute -top-[1px] -left-[1px] w-14 h-14 text-sky-200 transition-transform duration-700 ${
                    isDormant ? "scale-100" : "scale-75"
                  }`}
                  viewBox="0 0 60 60"
                  fill="none"
                >
                  <path
                    d="M2,2 L26,2 M2,2 L2,26 M2,2 L22,22 M12,2 L16,7 M2,12 L7,16 M12,12 L19,10 M12,12 L10,19 M22,2 L29,9 M2,22 L9,29 M17,17 L26,15 M17,17 L15,26"
                    stroke="rgba(186,230,253,0.95)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M3,3 L14,14 M8,3 L10,6 M3,8 L6,10"
                    stroke="#FFFFFF"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    opacity="0.92"
                  />
                </svg>

                <svg
                  className={`composer-frost-corner absolute -top-[1px] -right-[1px] w-14 h-14 -scale-x-100 transition-transform duration-700 ${
                    isDormant ? "scale-x-[-1] scale-y-100" : "scale-x-[-0.75] scale-y-75"
                  }`}
                  viewBox="0 0 60 60"
                  fill="none"
                >
                  <path
                    d="M2,2 L26,2 M2,2 L2,26 M2,2 L22,22 M12,2 L16,7 M2,12 L7,16 M12,12 L19,10 M12,12 L10,19 M22,2 L29,9 M2,22 L9,29 M17,17 L26,15 M17,17 L15,26"
                    stroke="rgba(186,230,253,0.95)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M3,3 L14,14 M8,3 L10,6 M3,8 L6,10"
                    stroke="#FFFFFF"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    opacity="0.92"
                  />
                </svg>

                <svg
                  className={`composer-frost-corner absolute -bottom-[1px] -left-[1px] w-12 h-12 -scale-y-100 transition-transform duration-700 ${
                    isDormant ? "scale-x-100 scale-y-[-1]" : "scale-x-75 scale-y-[-0.75]"
                  }`}
                  viewBox="0 0 60 60"
                  fill="none"
                >
                  <path
                    d="M2,2 L24,2 M2,2 L2,24 M2,2 L19,19 M11,2 L15,7 M2,11 L7,15 M11,11 L17,9 M11,11 L9,17"
                    stroke="rgba(186,230,253,0.92)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path d="M3,3 L13,13" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.9" />
                </svg>

                <svg
                  className={`composer-frost-corner absolute -bottom-[1px] -right-[1px] w-12 h-12 transition-transform duration-700 ${
                    isDormant ? "scale-x-[-1] scale-y-[-1]" : "scale-x-[-0.75] scale-y-[-0.75]"
                  }`}
                  viewBox="0 0 60 60"
                  fill="none"
                >
                  <path
                    d="M2,2 L24,2 M2,2 L2,24 M2,2 L19,19 M11,2 L15,7 M2,11 L7,15 M11,11 L17,9 M11,11 L9,17"
                    stroke="rgba(186,230,253,0.92)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path d="M3,3 L13,13" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.9" />
                </svg>

                {/* Delicate translucent icicles forming beneath the composer edge */}
                <svg
                  className={`absolute -bottom-[15px] left-6 right-6 w-[calc(100%-3rem)] h-4 overflow-visible origin-top transition-transform duration-700 ${
                    isDormant ? "scale-y-100" : "scale-y-0"
                  }`}
                  viewBox="0 0 600 18"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="najma-icicle-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                      <stop offset="45%" stopColor="#D3EEFD" stopOpacity="0.82" />
                      <stop offset="100%" stopColor="#7CC4FA" stopOpacity="0.45" />
                    </linearGradient>
                  </defs>
                  <polygon points="16,0 24,0 20,13" fill="url(#najma-icicle-grad)" />
                  <polygon points="48,0 53,0 50.5,8" fill="url(#najma-icicle-grad)" />
                  <polygon points="94,0 103,0 98.5,16" fill="url(#najma-icicle-grad)" />
                  <polygon points="148,0 155,0 151.5,10" fill="url(#najma-icicle-grad)" />
                  <polygon points="212,0 220,0 216,14" fill="url(#najma-icicle-grad)" />
                  <polygon points="274,0 279,0 276.5,9" fill="url(#najma-icicle-grad)" />
                  <polygon points="342,0 351,0 346.5,17" fill="url(#najma-icicle-grad)" />
                  <polygon points="410,0 416,0 413,10" fill="url(#najma-icicle-grad)" />
                  <polygon points="476,0 485,0 480.5,15" fill="url(#najma-icicle-grad)" />
                  <polygon points="534,0 540,0 537,9" fill="url(#najma-icicle-grad)" />
                  <polygon points="572,0 580,0 576,12" fill="url(#najma-icicle-grad)" />
                </svg>

                {/* Crisp quiet frost snowflake glint in top-right rim */}
                <svg
                  className="absolute -top-2 right-5 w-4 h-4 drop-shadow-[0_1px_3px_rgba(56,145,214,0.45)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <circle cx="12" cy="12" r="2.2" fill="#BAE6FD" />
                </svg>
              </>
            )}

            {visualMode === "spring" && (
              <>
                <div className="composer-spring-sheen absolute inset-0 rounded-2xl overflow-hidden" />
                {/* Blossom clusters blooming at top-left and bottom-right corners */}
                <svg
                  className="absolute -top-2.5 -left-2 w-14 h-12 overflow-visible drop-shadow-[0_2px_4px_rgba(200,90,115,0.2)]"
                  viewBox="0 0 60 48"
                  fill="none"
                >
                  <path d="M4,20 Q16,12 28,10" stroke="#6E9E76" strokeWidth="1.5" strokeLinecap="round" />
                  <ellipse cx="22" cy="8" rx="6" ry="3" transform="rotate(-24 22 8)" fill="#85B68D" opacity="0.9" />
                  <g transform="translate(10,12)">
                    <circle cx="0" cy="-5" r="4" fill="#FAD1E0" />
                    <circle cx="4.8" cy="-1.5" r="4" fill="#F6B8CF" />
                    <circle cx="3" cy="4.2" r="4" fill="#FFE6EF" />
                    <circle cx="-3" cy="4.2" r="4" fill="#F9C8D9" />
                    <circle cx="-4.8" cy="-1.5" r="4" fill="#FFF7F9" />
                    <circle cx="0" cy="0" r="2" fill="#E8CF72" />
                  </g>
                  <g transform="translate(27,10) scale(0.72)">
                    <circle cx="0" cy="-5" r="4" fill="#FFF7F9" />
                    <circle cx="4.8" cy="-1.5" r="4" fill="#FAD1E0" />
                    <circle cx="3" cy="4.2" r="4" fill="#F6B8CF" />
                    <circle cx="-3" cy="4.2" r="4" fill="#FFE6EF" />
                    <circle cx="-4.8" cy="-1.5" r="4" fill="#FAD1E0" />
                    <circle cx="0" cy="0" r="1.8" fill="#D4AF37" />
                  </g>
                </svg>
                <svg
                  className="absolute -bottom-2 -right-1.5 w-11 h-10 overflow-visible drop-shadow-[0_2px_4px_rgba(200,90,115,0.18)]"
                  viewBox="0 0 48 40"
                  fill="none"
                >
                  <ellipse cx="14" cy="24" rx="5.5" ry="2.8" transform="rotate(20 14 24)" fill="#85B68D" opacity="0.88" />
                  <g transform="translate(28,22) scale(0.85)">
                    <circle cx="0" cy="-5" r="4" fill="#F9C8D9" />
                    <circle cx="4.8" cy="-1.5" r="4" fill="#FFF7F9" />
                    <circle cx="3" cy="4.2" r="4" fill="#FAD1E0" />
                    <circle cx="-3" cy="4.2" r="4" fill="#FFE6EF" />
                    <circle cx="-4.8" cy="-1.5" r="4" fill="#F6B8CF" />
                    <circle cx="0" cy="0" r="2" fill="#E8CF72" />
                  </g>
                </svg>
              </>
            )}

            {visualMode === "summer" && (
              <>
                <div className="composer-summer-sheen absolute inset-0 rounded-2xl overflow-hidden" />
                <svg
                  className="absolute -top-2 right-6 w-5 h-5 drop-shadow-[0_0_6px_rgba(212,175,55,0.65)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 1l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 1z"
                    fill="#F6D97C"
                  />
                </svg>
                <svg
                  className="absolute -bottom-1.5 left-10 w-3.5 h-3.5 drop-shadow-[0_0_5px_rgba(212,175,55,0.55)]"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 2l2 7.2L22 12l-8 2.8L12 22l-2-7.2L2 12l8-2.8L12 2z"
                    fill="#D4AF37"
                  />
                </svg>
              </>
            )}

            {visualMode === "autumn" && (
              <>
                <div className="composer-autumn-sheen absolute inset-0 rounded-2xl overflow-hidden" />
                {/* Resting autumn leaves along top-right and bottom-left edges */}
                <svg
                  className="absolute -top-2.5 right-6 w-7 h-7 rotate-[18deg] drop-shadow-[0_2px_4px_rgba(120,48,18,0.28)]"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M14,2 C22,7 24,16 14,26 C4,16 6,7 14,2 Z"
                    fill="#C85A32"
                  />
                  <path d="M14,5 L14,25" stroke="#FAF4E0" strokeWidth="1" opacity="0.55" />
                </svg>
                <svg
                  className="absolute -bottom-2.5 left-7 w-6 h-6 -rotate-[32deg] drop-shadow-[0_2px_4px_rgba(120,48,18,0.24)]"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M14,2 C23,8 23,17 14,26 C5,17 5,8 14,2 Z"
                    fill="#D9772B"
                  />
                  <path d="M14,5 L14,24" stroke="#FAF4E0" strokeWidth="1" opacity="0.5" />
                </svg>
                <svg
                  className="absolute -bottom-2 right-10 w-5 h-5 rotate-[48deg] drop-shadow-[0_2px_4px_rgba(120,48,18,0.2)]"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M14,3 C22,8 22,17 14,25 C6,17 6,8 14,3 Z"
                    fill="#D4AF37"
                  />
                  <path d="M14,6 L14,23" stroke="#FFFDF7" strokeWidth="0.9" opacity="0.5" />
                </svg>
              </>
            )}
          </div>
        )}

        {image && (
          <div className="px-4 pt-3.5 pb-1 flex items-start gap-2">
            <div className="relative group inline-flex items-center gap-2.5 p-1.5 pr-3 rounded-xl border border-[#D4AF37]/38 bg-[#FAF4E0]/60">
              <img
                src={image.previewUrl}
                alt={image.name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-lg object-cover border border-[#D4AF37]/30"
              />
              <span className="text-xs text-[#0F3D68] max-w-[180px] truncate">
                {image.name}
              </span>
              <button
                type="button"
                onClick={() => onImageChange(null)}
                aria-label="Remove attached image"
                className="ml-1 w-6 h-6 inline-flex items-center justify-center rounded-md text-[#475F7A] hover:text-[#C85A32] hover:bg-[#FAECE6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeModeMeta && (
          <div className="px-4 pt-3 pb-0.5 flex items-center gap-2">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#FAF4E0]/90 border border-[#D4AF37]/50 text-xs font-medium text-[#0F3D68]">
              <activeModeMeta.icon className={`w-3.5 h-3.5 shrink-0 ${activeModeMeta.accent}`} />
              <span>{activeModeMeta.label}</span>
              <span className="text-[11px] font-normal text-[#607590]">· {activeModeMeta.subtitle}</span>
              <button
                type="button"
                onClick={() => setCreationMode(null)}
                aria-label="Cancel creation mode"
                className="ml-0.5 w-4 h-4 inline-flex items-center justify-center rounded text-[#475F7A] hover:text-[#C85A32] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={isListening && interimText ? interimText : value}
          onChange={(e) => {
            if (!isListening) onChange(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          rows={centered ? 2 : 1}
          placeholder={
            isListening
              ? "Listening… speak naturally"
              : activeModeMeta
                ? activeModeMeta.placeholder
                : centered
                  ? "How can I help you today?"
                  : "Reply to Najma…"
          }
          aria-label="Message Najma"
          style={{ color: "var(--najma-body-text)" }}
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[0.96875rem] leading-relaxed placeholder:text-[#7D8FA3] focus:outline-none najma-scroll"
        />

        <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_TYPES.join(",")}
              onChange={handleFilePick}
              className="hidden"
            />
            <div ref={createMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setCreateMenuOpen((prev) => !prev)}
                title="Create PDF, PowerPoint, video, app, or attach image"
                aria-label="Create or attach"
                aria-expanded={createMenuOpen}
                style={{ color: createMenuOpen || creationMode ? "#0F3D68" : "var(--najma-muted-text)" }}
                className={`najma-btn-glow-soft w-9 h-9 inline-flex items-center justify-center rounded-xl border cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC] ${
                  createMenuOpen || creationMode
                    ? "bg-[#FAF4E0] border-[#D4AF37]/65"
                    : "border-transparent hover:bg-[#FAF4E0]/60"
                }`}
              >
                <Plus
                  className={`w-4 h-4 transition-transform duration-200 ${
                    createMenuOpen ? "rotate-45" : ""
                  }`}
                />
              </button>

              {createMenuOpen &&
                menuPos &&
                createPortal(
                  <div
                    ref={menuPortalRef}
                    role="menu"
                    aria-label="Create files or attach image"
                    style={{
                      position: "fixed",
                      top: menuPos.top,
                      bottom: menuPos.bottom,
                      left: menuPos.left,
                      maxHeight: menuPos.maxHeight,
                    }}
                    className="w-[264px] overflow-y-auto najma-scroll rounded-2xl border border-[#D4AF37]/55 bg-[#FDFBF7] shadow-[0_20px_48px_-12px_rgba(9,38,66,0.34)] p-1.5 z-[80] animate-najma-enter"
                  >
                    <p className="px-2.5 pt-1.5 pb-1 text-[10.5px] font-semibold tracking-[0.04em] text-[#8E6F1A]">
                      Create with Najma
                    </p>
                    {CREATION_MODES.map((mode) => {
                      const Icon = mode.icon;
                      const active = creationMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCreationMode(mode.id);
                            setCreateMenuOpen(false);
                            window.setTimeout(() => textareaRef.current?.focus(), 0);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                            active
                              ? "bg-[#FAF4E0] text-[#0F3D68]"
                              : "text-[#1A2B3E] hover:bg-[#FAF4E0]/85"
                          }`}
                        >
                          <span className="w-8 h-8 rounded-lg bg-white border border-[#D4AF37]/30 inline-flex items-center justify-center shrink-0">
                            <Icon className={`w-4 h-4 ${mode.accent}`} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-[#0F3D68] leading-tight">
                              {mode.label}
                            </span>
                            <span className="block text-[10.5px] text-[#607590] truncate mt-0.5">
                              {mode.subtitle}
                            </span>
                          </span>
                        </button>
                      );
                    })}

                    <div className="my-1 border-t border-[#D4AF37]/25" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-[#1A2B3E] hover:bg-[#FAF4E0]/85 transition-colors cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-white border border-[#D4AF37]/30 inline-flex items-center justify-center shrink-0">
                        <ImagePlus className="w-4 h-4 text-[#0F3D68]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-[#0F3D68] leading-tight">
                          Attach Image
                        </span>
                        <span className="block text-[10.5px] text-[#607590] truncate mt-0.5">
                          Upload PNG, JPEG, WebP, or GIF
                        </span>
                      </span>
                    </button>
                  </div>,
                  document.body
                )}
            </div>
            {autoSpeak && !isListening && !voiceMenuOpen && (
              <button
                type="button"
                onClick={() => setVoiceMenuOpen(true)}
                title="Voice Conversation Mode is active"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-medium bg-[#0B6E4F]/12 text-[#0B6E4F] border border-[#0B6E4F]/25 cursor-pointer"
              >
                <Headphones className="w-3 h-3" />
                <span>Hands-free</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Voice Chat Microphone button (supports barge-in while Najma talks) */}
            <button
              type="button"
              onClick={toggleListening}
              title={
                isListening
                  ? "Stop listening & send"
                  : isSpeaking
                    ? "Interrupt & speak"
                    : "Voice Chat (speak to Najma)"
              }
              aria-label={isListening ? "Stop voice input" : "Start voice input"}
              className={`najma-btn-glow-soft relative w-9 h-9 inline-flex items-center justify-center rounded-xl border cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                isListening
                  ? "najma-mic-active bg-[#0B6E4F] text-[#FDFBF7] border-[#D4AF37]"
                  : voiceChatActive
                    ? "bg-[#0F3D68]/10 border-[#0B6E4F]/55 text-[#0B6E4F] hover:bg-[#0B6E4F]/15"
                    : "border-[#D4AF37]/42 text-[#A6831E] hover:bg-[#FAF4E0]"
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="najma-btn-glow inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#C85A32] hover:bg-[#A64623] text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={submitMessage}
                disabled={!canSend}
                aria-label="Send message"
                className={`najma-btn-glow w-9 h-9 inline-flex items-center justify-center rounded-xl shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  canSend
                    ? "bg-[#0F3D68] hover:bg-[#164E82] border border-[#D4AF37]/45 text-[#FDFBF7] shadow-[0_4px_12px_-3px_rgba(15,61,104,0.48)] cursor-pointer"
                    : "bg-[#EAE3D5] text-[#9A9386] cursor-not-allowed"
                }`}
              >
                <ArrowUp className="w-4 h-4 stroke-[2.25]" />
              </button>
            )}
          </div>
        </div>
      </div>

      {(fileError || voiceError) && (
        <p className="mt-2 px-1 text-xs text-[#C85A32]" role="alert">
          {fileError || voiceError}
        </p>
      )}
    </div>
  );
}
