import { useEffect, useRef, useState } from "react";
import { ArrowUp, HeadphoneOff, Headphones, Mic, Paperclip, Square, X } from "lucide-react";
import type { MessageImage, SpeechLang } from "../types";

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

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  image: MessageImage | null;
  onImageChange: (image: MessageImage | null) => void;
  onSend: () => void;
  onVoiceSend: (spokenText: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  speechLang: SpeechLang;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  centered?: boolean;
  autoFocus?: boolean;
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
  centered = false,
  autoFocus = false,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const onVoiceSendRef = useRef(onVoiceSend);
  onVoiceSendRef.current = onVoiceSend;

  const [fileError, setFileError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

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

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
      return;
    }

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
      setInterimText("");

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
        setInterimText(
          `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim()
        );
      };

      recognition.onerror = (event) => {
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
        setIsListening(false);
        const spoken = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
        finalTranscriptRef.current = "";
        interimTranscriptRef.current = "";
        setInterimText("");
        recognitionRef.current = null;
        if (spoken && !isStreaming) {
          onVoiceSendRef.current(spoken);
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
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && (value.trim().length > 0 || image)) {
        onSend();
      }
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

  return (
    <div className="w-full relative">
      {/* Live Voice Listening & Hands-Free Conversation Bar */}
      {(isListening || voiceMenuOpen) && (
        <div className="mb-2.5 px-3.5 py-2 rounded-2xl border border-[#D4AF37]/50 bg-[#FDFBF7]/95 shadow-[0_8px_22px_-12px_rgba(15,61,104,0.28)] flex flex-wrap items-center justify-between gap-2 animate-najma-enter">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {isListening ? (
              <>
                <span className="inline-flex items-end gap-[3px] h-4 shrink-0" aria-hidden="true">
                  <span className="najma-wave-bar w-[3px] h-3 rounded-full bg-[#0B6E4F]" style={{ animationDelay: "0ms" }} />
                  <span className="najma-wave-bar w-[3px] h-4 rounded-full bg-[#D4AF37]" style={{ animationDelay: "180ms" }} />
                  <span className="najma-wave-bar w-[3px] h-3.5 rounded-full bg-[#0B6E4F]" style={{ animationDelay: "340ms" }} />
                  <span className="najma-wave-bar w-[3px] h-4 rounded-full bg-[#D4AF37]" style={{ animationDelay: "520ms" }} />
                </span>
                <p className="text-xs font-medium text-[#0F3D68] truncate">
                  {interimText || `Listening (${LANG_LABEL[speechLang]})… speak naturally`}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#4B617A]">
                Voice Chat ready ({LANG_LABEL[speechLang]})
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              className={`najma-btn-glow-soft inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer border transition-colors ${
                autoSpeak
                  ? "bg-[#0B6E4F] text-[#FDFBF7] border-[#D4AF37]/60"
                  : "bg-white/80 text-[#0F3D68] border-[#D4AF37]/40 hover:bg-[#FAF4E0]"
              }`}
              title="Automatically speak Najma's replies out loud"
            >
              {autoSpeak ? (
                <Headphones className="w-3 h-3 text-[#E8CF72]" />
              ) : (
                <HeadphoneOff className="w-3 h-3 opacity-70" />
              )}
              <span>Voice Conversation {autoSpeak ? "On" : "Off"}</span>
            </button>

            {!isListening && (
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
        className={`relative rounded-2xl border border-[#D4AF37]/42 transition-all duration-200 focus-within:border-[#D4AF37]/85 focus-within:ring-4 focus-within:ring-[#6050DC]/12 ${
          centered
            ? "shadow-[0_14px_36px_-14px_rgba(9,38,66,0.2),0_2px_10px_-2px_rgba(212,175,55,0.16)]"
            : "shadow-[0_8px_26px_-12px_rgba(9,38,66,0.18),0_1px_6px_-2px_rgba(212,175,55,0.12)]"
        }`}
        style={{ backgroundColor: "var(--najma-composer-bg)" }}
      >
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
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image"
              aria-label="Attach image"
              style={{ color: "var(--najma-muted-text)" }}
              className="najma-btn-glow-soft w-9 h-9 inline-flex items-center justify-center rounded-xl hover:bg-[#FAF4E0]/60 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
            >
              <Paperclip className="w-4 h-4" />
            </button>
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
            {/* Live Voice Chat Microphone button */}
            <button
              type="button"
              onClick={toggleListening}
              disabled={isStreaming}
              title={isListening ? "Stop listening & send" : "Voice Chat (speak to Najma)"}
              aria-label={isListening ? "Stop voice input" : "Start voice input"}
              className={`najma-btn-glow-soft relative w-9 h-9 inline-flex items-center justify-center rounded-xl border cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                isListening
                  ? "najma-mic-active bg-[#0B6E4F] text-[#FDFBF7] border-[#D4AF37]"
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
                onClick={onSend}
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
