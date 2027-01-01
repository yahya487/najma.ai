import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Music,
  PanelLeft,
  Plus,
  RotateCcw,
  Settings,
  Square,
  Volume2,
} from "lucide-react";
import {
  DEFAULT_SETTINGS,
  type AudioClipConfig,
  type ChatMessage,
  type CodeExecutionStep,
  type Conversation,
  type MessageImage,
  type NajmaSettings,
  type PdfDocument,
  type SlideItem,
  type VideoProject,
  type VoiceCloneConfig,
  type WebSource,
} from "./types";
import {
  clearAllSettingsStorage,
  clearConversationsStorage,
  createId,
  deriveTitle,
  exportConversationMarkdown,
  exportConversationsJson,
  loadBgMusicTrack,
  loadConversations,
  loadSettings,
  loadVideoMusicTrack,
  loadVoiceClone,
  saveBgMusicTrack,
  saveConversations,
  saveSettings,
  saveVideoMusicTrack,
  saveVoiceClone,
} from "./lib/storage";
import {
  extractSpeakableSentences,
  isStartVoiceChatCommand,
  isStopVoiceChatCommand,
  playCrystalClearVoice,
  speakWithBrowserFallback,
  stopBrowserSpeech,
  synthesizeGeminiSpeech,
  unlockVoiceAudio,
  type VoicePlaybackHandle,
} from "./lib/voice";
import { ambientMusic, birthdayMusic } from "./lib/ambientMusic";
import { resolveSeason } from "./lib/season";
import { resolveActiveEvent, type LiveMatchInfo } from "./lib/events";
import { ZelligeBackground } from "./components/ZelligeBackground";
import { NajmaMark } from "./components/NajmaMark";
import { MarkdownContent } from "./components/MarkdownContent";
import { Composer } from "./components/Composer";
import { ConversationDrawer } from "./components/ConversationDrawer";
import { SlideDeckPreview } from "./components/SlideDeckPreview";
import { PdfPreviewCard } from "./components/PdfPreviewCard";
import { VideoProjectCard } from "./components/VideoProjectCard";
import { ArtifactCard } from "./components/ArtifactCard";
import { SettingsModal } from "./components/SettingsModal";
import { SeasonalIdleOverlay } from "./components/SeasonalIdleOverlay";
import { BirthdayBanner, BirthdayConfetti } from "./components/BirthdayBanner";
import { ThinkingPanel } from "./components/ThinkingPanel";

const STARTER_PROMPTS = [
  "Explain the geometry behind 8-fold Moroccan Zellige stars",
  "Create an illustrated PDF guide about Moroccan mint tea",
  "Make me a presentation about space exploration",
  "Create a short video about the solar system",
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [draft, setDraft] = useState("");
  const [pendingImage, setPendingImage] = useState<MessageImage | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [todayTick, setTodayTick] = useState(() => new Date().toDateString());
  const [liveMatch, setLiveMatch] = useState<LiveMatchInfo | null>(null);
  const [eventDismissedKey, setEventDismissedKey] = useState<string | null>(null);
  const [birthdayMusicPlaying, setBirthdayMusicPlaying] = useState(false);
  const birthdayMusicOptedOutRef = useRef(false);

  const [settings, setSettings] = useState<NajmaSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceClone, setVoiceClone] = useState<VoiceCloneConfig | null>(() =>
    loadVoiceClone()
  );
  const [bgMusicTrack, setBgMusicTrack] = useState<AudioClipConfig | null>(() =>
    loadBgMusicTrack()
  );
  const [videoMusicTrack, setVideoMusicTrack] = useState<AudioClipConfig | null>(() =>
    loadVideoMusicTrack()
  );
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speechLoadingMsgId, setSpeechLoadingMsgId] = useState<string | null>(null);
  const [voiceChatActive, setVoiceChatActive] = useState(false);
  const [listenTrigger, setListenTrigger] = useState(0);
  const [speechNotice, setSpeechNotice] = useState<{
    msgId: string;
    text: string;
  } | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const voiceChatActiveRef = useRef(voiceChatActive);
  voiceChatActiveRef.current = voiceChatActive;
  const speakMessageRef = useRef<((msg: ChatMessage) => Promise<void>) | null>(null);

  const activeEvent = useMemo(() => {
    const resolved = resolveActiveEvent(
      settings.eventMode,
      settings.userBirthday,
      settings.userName,
      liveMatch,
      new Date()
    );
    if (!resolved) return null;
    if (!settings.seasonalAnimations && resolved.id !== "birthday") return null;
    return resolved;
    // todayTick refreshes date-based events cleanly at midnight
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.eventMode, settings.userBirthday, settings.userName, settings.seasonalAnimations, liveMatch, todayTick]);

  const isBirthdayToday = activeEvent?.id === "birthday";
  const showEventBanner = Boolean(activeEvent) && eventDismissedKey !== `${activeEvent?.id}-${todayTick}`;

  useEffect(() => {
    saveSettings(settings);
    ambientMusic.setVolume(settings.bgMusicVolume);
    birthdayMusic.setVolume(settings.bgMusicVolume);
  }, [settings]);

  useEffect(() => {
    saveVoiceClone(voiceClone);
  }, [voiceClone]);

  useEffect(() => {
    saveBgMusicTrack(bgMusicTrack);
    if (musicPlaying) {
      ambientMusic.start(settingsRef.current.bgMusicVolume);
    }
  }, [bgMusicTrack, musicPlaying]);

  useEffect(() => {
    saveVideoMusicTrack(videoMusicTrack);
  }, [videoMusicTrack]);

  // Check for live Morocco National Team match day on mount and every 3 hours
  useEffect(() => {
    let cancelled = false;
    const checkLiveMatch = async () => {
      try {
        const res = await fetch("/api/live-event");
        if (!res.ok) return;
        const data = (await res.json()) as LiveMatchInfo;
        if (!cancelled && data && typeof data.matchDay === "boolean") {
          setLiveMatch(data);
        }
      } catch {
        // Offline or unreachable — fall back quietly to calendar/season
      }
    };
    void checkLiveMatch();
    const interval = window.setInterval(checkLiveMatch, 3 * 60 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  // Gentle Happy Birthday music auto-start on user's first gesture when it's a birthday
  useEffect(() => {
    if (!isBirthdayToday) {
      birthdayMusic.stop();
      setBirthdayMusicPlaying(false);
      return;
    }
    const tryAutoPlay = async () => {
      if (birthdayMusicOptedOutRef.current) return;
      const started = await birthdayMusic.start(settingsRef.current.bgMusicVolume);
      if (started) {
        setBirthdayMusicPlaying(true);
        window.removeEventListener("pointerdown", tryAutoPlay);
        window.removeEventListener("keydown", tryAutoPlay);
      }
    };
    void tryAutoPlay();
    window.addEventListener("pointerdown", tryAutoPlay, { passive: true });
    window.addEventListener("keydown", tryAutoPlay, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", tryAutoPlay);
      window.removeEventListener("keydown", tryAutoPlay);
    };
  }, [isBirthdayToday]);

  useEffect(() => {
    return () => {
      ambientMusic.destroy();
      birthdayMusic.destroy();
    };
  }, []);

  const handleToggleBirthdayMusic = useCallback(() => {
    setBirthdayMusicPlaying((prev) => {
      const next = !prev;
      if (next) {
        birthdayMusicOptedOutRef.current = false;
        ambientMusic.stop();
        setMusicPlaying(false);
        void birthdayMusic.start(settingsRef.current.bgMusicVolume);
      } else {
        birthdayMusicOptedOutRef.current = true;
        birthdayMusic.stop();
      }
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    if (isBirthdayToday) {
      handleToggleBirthdayMusic();
      return;
    }
    setMusicPlaying((prev) => {
      const next = !prev;
      if (next) {
        ambientMusic.start(settingsRef.current.bgMusicVolume);
      } else {
        ambientMusic.stop();
      }
      return next;
    });
  }, [isBirthdayToday, handleToggleBirthdayMusic]);

  const handleUpdateSettings = useCallback((patch: Partial<NajmaSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    const checkDate = () => {
      const nextKey = new Date().toDateString();
      setTodayTick((prev) => (prev !== nextKey ? nextKey : prev));
    };
    const interval = window.setInterval(checkDate, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voicePlaybackRef = useRef<VoicePlaybackHandle | null>(null);
  const speechQueueStopRef = useRef<(() => void) | null>(null);
  const speechAbortRef = useRef<AbortController | null>(null);
  const ttsCooldownUntilRef = useRef<number>(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shouldStickToBottomRef = useRef(true);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages ?? [];

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const stopRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const handleStopSpeech = useCallback(() => {
    speechQueueStopRef.current?.();
    speechQueueStopRef.current = null;
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    if (voicePlaybackRef.current) {
      voicePlaybackRef.current.stop();
      voicePlaybackRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    stopBrowserSpeech();
    setSpeakingMsgId(null);
    setSpeechLoadingMsgId(null);
  }, []);

  useEffect(() => {
    return () => {
      stopRevealTimer();
      handleStopSpeech();
    };
  }, [stopRevealTimer, handleStopSpeech]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldStickToBottomRef.current = distanceFromBottom < 120;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !shouldStickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, isStreaming]);

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopRevealTimer();
    handleStopSpeech();
    setIsStreaming(false);
    setStreamingMessageId(null);
    setStatusMessage(null);
    setActiveId(null);
    setDraft("");
    setPendingImage(null);
    setErrorBanner(null);
    setSpeechNotice(null);
  }, [stopRevealTimer, handleStopSpeech]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleNewChat();
      } else if (e.key === "Escape" && drawerOpen) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, handleNewChat]);

  const handleSelectConversation = useCallback((id: string) => {
    abortRef.current?.abort();
    abortRef.current = null;
    handleStopSpeech();
    setIsStreaming(false);
    setStreamingMessageId(null);
    setStatusMessage(null);
    setErrorBanner(null);
    setSpeechNotice(null);
    setActiveId(id);
    shouldStickToBottomRef.current = true;
  }, [handleStopSpeech]);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setErrorBanner(null);
      }
    },
    [activeId]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopRevealTimer();
    setIsStreaming(false);
    setStreamingMessageId(null);
    setStatusMessage(null);
  }, [stopRevealTimer]);

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      historyForApi: ChatMessage[],
      options?: { speakLive?: boolean; autoListenAfter?: boolean }
    ) => {
      stopRevealTimer();
      const speakLive = Boolean(
        options?.speakLive ||
          settingsRef.current.autoSpeak ||
          voiceChatActiveRef.current
      );
      const autoListenAfter = Boolean(
        options?.autoListenAfter || voiceChatActiveRef.current
      );

      if (speakLive) {
        handleStopSpeech();
      }

      const assistantMsgId = createId();
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        text: "",
        createdAt: Date.now(),
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: [...c.messages, assistantPlaceholder],
                updatedAt: Date.now(),
              }
            : c
        )
      );

      setIsStreaming(true);
      setStreamingMessageId(assistantMsgId);
      setStatusMessage(null);
      setErrorBanner(null);
      shouldStickToBottomRef.current = true;

      const controller = new AbortController();
      abortRef.current = controller;

      // Instant sentence-by-sentence streaming TTS queue for low-latency live voice chat
      let speechBuffer = "";
      let speechCancelled = false;
      let speechStreamDone = false;
      let speechPlaying = false;
      let hasStartedAnyAudio = false;
      let activeQueueHandle: VoicePlaybackHandle | null = null;
      const speechQueueAbort = new AbortController();
      const queuedAudio: Array<{
        text: string;
        promise: Promise<Awaited<ReturnType<typeof synthesizeGeminiSpeech>>>;
      }> = [];

      const finalizeLiveSpeech = () => {
        speechPlaying = false;
        activeQueueHandle = null;
        if (voicePlaybackRef.current) {
          voicePlaybackRef.current = null;
        }
        setSpeakingMsgId(null);
        setSpeechLoadingMsgId(null);
        if (!speechCancelled && autoListenAfter && voiceChatActiveRef.current) {
          setListenTrigger((n) => n + 1);
        }
      };

      const pumpSpeechQueue = () => {
        if (speechCancelled || speechPlaying) return;
        const nextItem = queuedAudio.shift();
        if (!nextItem) {
          if (speechStreamDone && !hasStartedAnyAudio) {
            finalizeLiveSpeech();
          } else if (speechStreamDone) {
            finalizeLiveSpeech();
          }
          return;
        }

        speechPlaying = true;
        if (!hasStartedAnyAudio) {
          setSpeechLoadingMsgId(assistantMsgId);
        }

        void (async () => {
          const result = await nextItem.promise;
          if (speechCancelled) return;

          if (!result.ok || !result.audioDataUrl) {
            if (result.timedOut) {
              ttsCooldownUntilRef.current = Date.now() + 45_000;
            }
            setSpeechLoadingMsgId(null);
            hasStartedAnyAudio = true;
            setSpeakingMsgId(assistantMsgId);
            await new Promise<void>((resolve) => {
              const ok = speakWithBrowserFallback(nextItem.text, {
                voiceName: settingsRef.current.browserVoiceName,
                rate: settingsRef.current.speechRate,
                pitch: settingsRef.current.speechPitch,
                lang: settingsRef.current.speechLang,
                onStart: () => setSpeakingMsgId(assistantMsgId),
                onEnd: () => resolve(),
                onError: () => resolve(),
              });
              if (!ok) resolve();
            });
            speechPlaying = false;
            pumpSpeechQueue();
            return;
          }

          setSpeechLoadingMsgId(null);
          hasStartedAnyAudio = true;
          setSpeakingMsgId(assistantMsgId);
          await new Promise<void>((resolve) => {
            const handle = playCrystalClearVoice(result.audioDataUrl!, {
              playbackRate: settingsRef.current.speechRate,
              onEnded: () => resolve(),
              onError: () => resolve(),
            });
            activeQueueHandle = handle;
            voicePlaybackRef.current = handle;
          });
          activeQueueHandle = null;
          speechPlaying = false;
          if (!speechCancelled) {
            pumpSpeechQueue();
          }
        })();
      };

      const enqueueSpeechSentence = (sentence: string) => {
        if (!speakLive || speechCancelled || !sentence.trim()) return;
        const promise =
          Date.now() < ttsCooldownUntilRef.current
            ? Promise.resolve({ ok: false, timedOut: false } as Awaited<
                ReturnType<typeof synthesizeGeminiSpeech>
              >)
            : synthesizeGeminiSpeech(sentence, {
                voice: settingsRef.current.geminiVoice,
                accent: settingsRef.current.geminiAccent,
                style: settingsRef.current.geminiStyle,
                lang: settingsRef.current.speechLang,
                personality: settingsRef.current.personalityPreset,
                fast: true,
                signal: speechQueueAbort.signal,
              });
        queuedAudio.push({ text: sentence, promise });
        pumpSpeechQueue();
      };

      if (speakLive) {
        speechQueueStopRef.current = () => {
          speechCancelled = true;
          queuedAudio.length = 0;
          speechQueueAbort.abort();
          activeQueueHandle?.stop();
          activeQueueHandle = null;
        };
      }

      // Word-by-word reveal buffer for smooth streaming cadence
      const wordQueue: string[] = [];
      let revealedText = "";
      let networkDone = false;
      let stoppedByUser = false;

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      const commitText = (nextText: string) => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, text: nextText } : m
                  ),
                  updatedAt: Date.now(),
                }
              : c
          )
        );
      };

      const finishStreaming = () => {
        stopRevealTimer();
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
        setStreamingMessageId(null);
        setStatusMessage(null);
      };

      let resolveDrain: (() => void) | null = null;
      const drainDone = new Promise<void>((resolve) => {
        resolveDrain = resolve;
      });

      const scheduleNextWord = () => {
        if (stoppedByUser || revealTimerRef.current !== null) return;
        if (wordQueue.length === 0) {
          if (networkDone) {
            resolveDrain?.();
          }
          return;
        }

        // Reveal one word at a time (speed up gently if queue gets long)
        const backlog = wordQueue.length;
        const delayMs = prefersReducedMotion
          ? 0
          : backlog > 40
            ? 8
            : backlog > 18
              ? 13
              : 20;

        revealTimerRef.current = window.setTimeout(() => {
          revealTimerRef.current = null;
          if (stoppedByUser) {
            resolveDrain?.();
            return;
          }
          const wordsPerTick = prefersReducedMotion
            ? wordQueue.length
            : backlog > 80
              ? 3
              : 1;
          for (let i = 0; i < wordsPerTick && wordQueue.length > 0; i++) {
            revealedText += wordQueue.shift()!;
          }
          commitText(revealedText);
          if (wordQueue.length > 0) {
            scheduleNextWord();
          } else if (networkDone) {
            resolveDrain?.();
          }
        }, delayMs);
      };

      const enqueueChunk = (chunkText: string) => {
        const tokens = chunkText.match(/\S+\s*|\s+/g);
        if (!tokens || tokens.length === 0) return;
        wordQueue.push(...tokens);
        scheduleNextWord();
      };

      try {
        const requestBody = JSON.stringify({
          messages: historyForApi
            .filter((m) => !m.isError)
            .map((m) => ({
              role: m.role,
              text: m.text,
              ...(m.image
                ? {
                    image: {
                      mimeType: m.image.mimeType,
                      data: m.image.data,
                    },
                  }
                : {}),
            })),
          settings: {
            userName: settingsRef.current.userName,
            customInstructions: settingsRef.current.customInstructions,
            personalityPreset: settingsRef.current.personalityPreset,
            responseStyle: settingsRef.current.responseStyle,
            deepThinking: false,
            imageStyle: settingsRef.current.imageStyle,
            geminiAccent: settingsRef.current.geminiAccent,
            geminiStyle: settingsRef.current.geminiStyle,
            voiceChatMode: speakLive,
          },
        });

        let response: Response | null = null;
        let lastErrMessage = "";
        for (let attempt = 0; attempt < 3; attempt++) {
          response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: requestBody,
          });

          if (response.ok) {
            break;
          }

          let parsedError: string | undefined;
          try {
            const payload = (await response.json()) as { error?: string };
            if (payload?.error) parsedError = payload.error;
          } catch {
            // Non-JSON proxy/gateway response (e.g. cold start or server restart)
          }

          lastErrMessage =
            parsedError ||
            `Unable to reach Najma right now (HTTP ${response.status}). Please try again.`;

          const isTransientGateway =
            !parsedError &&
            (response.status === 502 ||
              response.status === 503 ||
              response.status === 504);

          if (isTransientGateway && attempt < 2) {
            setStatusMessage("Reconnecting to Najma…");
            await new Promise<void>((resolve, reject) => {
              const timer = window.setTimeout(resolve, 1200 * (attempt + 1));
              const onAbort = () => {
                window.clearTimeout(timer);
                reject(new DOMException("Aborted", "AbortError"));
              };
              if (controller.signal.aborted) {
                onAbort();
                return;
              }
              controller.signal.addEventListener("abort", onAbort, { once: true });
            });
            setStatusMessage(null);
            continue;
          }

          throw new Error(lastErrMessage);
        }

        if (!response || !response.ok) {
          throw new Error(
            lastErrMessage || "Unable to reach Najma right now. Please try again."
          );
        }
        setStatusMessage(null);

        if (!response.body) {
          throw new Error("The server returned an empty stream.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let receivedAnyOutput = false;
        let receivedSlides = false;

        const processChunk = (part: string) => {
          const line = part
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) return;

          const rawJson = line.slice(6).trim();
          if (!rawJson) return;

          let event: {
            type?: string;
            text?: string;
            message?: string;
            topic?: string;
            slides?: SlideItem[];
            pdf?: PdfDocument;
            video?: VideoProject;
            title?: string;
            introMessage?: string;
            id?: string;
            language?: string;
            code?: string;
            output?: string;
            isError?: boolean;
            sources?: WebSource[];
          };
          try {
            event = JSON.parse(rawJson) as typeof event;
          } catch {
            return;
          }

          if (event.type === "status" && event.message) {
            setStatusMessage(event.message);
          } else if (event.type === "thought" && event.text) {
            const thoughtChunk = event.text;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, thinking: `${m.thinking || ""}${thoughtChunk}` }
                          : m
                      ),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (event.type === "code_call" && event.code) {
            const newStep: CodeExecutionStep = {
              id: event.id || `code-${Date.now()}`,
              language: event.language || "python",
              code: event.code,
            };
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, codeSteps: [...(m.codeSteps || []), newStep] }
                          : m
                      ),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (event.type === "code_result" && event.output !== undefined) {
            const callId = event.id;
            const output = event.output;
            const isError = Boolean(event.isError);
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) => {
                        if (m.id !== assistantMsgId || !m.codeSteps?.length) return m;
                        const steps = [...m.codeSteps];
                        let targetIdx = callId
                          ? steps.findIndex((s) => s.id === callId)
                          : -1;
                        if (targetIdx === -1) {
                          targetIdx = steps.length - 1;
                        }
                        steps[targetIdx] = {
                          ...steps[targetIdx],
                          output,
                          isError,
                        };
                        return { ...m, codeSteps: steps };
                      }),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (
            event.type === "sources" &&
            Array.isArray(event.sources) &&
            event.sources.length > 0
          ) {
            const safeSources = event.sources.filter(
              (s) =>
                s &&
                typeof s.url === "string" &&
                (s.url.startsWith("http://") || s.url.startsWith("https://"))
            );
            if (safeSources.length > 0) {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, sources: safeSources }
                            : m
                        ),
                        updatedAt: Date.now(),
                      }
                    : c
                )
              );
            }
          } else if (event.type === "delta" && event.text) {
            receivedAnyOutput = true;
            setStatusMessage(null);
            enqueueChunk(event.text);
            if (speakLive && !speechCancelled) {
              speechBuffer += event.text;
              const { sentences, remainder } = extractSpeakableSentences(speechBuffer, false);
              speechBuffer = remainder;
              for (const sentence of sentences) {
                enqueueSpeechSentence(sentence);
              }
            }
          } else if (
            event.type === "slides" &&
            Array.isArray(event.slides) &&
            event.slides.length > 0
          ) {
            receivedAnyOutput = true;
            receivedSlides = true;
            setStatusMessage(null);
            const topic =
              typeof event.topic === "string" && event.topic.trim()
                ? event.topic.trim()
                : "Presentation";
            const slides = event.slides;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, slideDeck: { topic, slides } }
                          : m
                      ),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (
            event.type === "pdf" &&
            event.pdf &&
            Array.isArray(event.pdf.sections) &&
            event.pdf.sections.length > 0
          ) {
            receivedAnyOutput = true;
            setStatusMessage(null);
            const pdfDoc = event.pdf;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, pdfDoc } : m
                      ),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (
            event.type === "video" &&
            event.video &&
            Array.isArray(event.video.scenes) &&
            event.video.scenes.length > 0
          ) {
            receivedAnyOutput = true;
            setStatusMessage(null);
            const videoProject = event.video;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, videoProject } : m
                      ),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (event.type === "artifact" && event.code) {
            receivedAnyOutput = true;
            setStatusMessage(null);
            const artifact = {
              title: event.title || "Interactive Artifact",
              code: event.code,
              introMessage: event.introMessage,
            };
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, artifact } : m
                      ),
                      updatedAt: Date.now(),
                    }
                  : c
              )
            );
          } else if (event.type === "error") {
            throw new Error(
              event.message || "Something went wrong while generating a reply."
            );
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";

          for (const part of parts) {
            processChunk(part);
          }
        }

        if (buffer.trim()) {
          processChunk(buffer);
        }

        if (!receivedAnyOutput && !stoppedByUser) {
          throw new Error("No response was received from Najma. Please try again.");
        }

        networkDone = true;
        // Flush any remaining spoken text immediately (don't wait for typewriter drain!)
        if (speakLive && !stoppedByUser && !speechCancelled) {
          if (speechBuffer.trim()) {
            const { sentences } = extractSpeakableSentences(speechBuffer, true);
            speechBuffer = "";
            for (const sentence of sentences) {
              enqueueSpeechSentence(sentence);
            }
          }
          speechStreamDone = true;
          if (!speechPlaying && queuedAudio.length === 0) {
            finalizeLiveSpeech();
          } else {
            pumpSpeechQueue();
          }
        }
        if (wordQueue.length > 0 && !stoppedByUser) {
          scheduleNextWord();
          await drainDone;
        }
        if (receivedSlides) {
          setStatusMessage(null);
        }
      } catch (err) {
        stoppedByUser = true;
        stopRevealTimer();
        if (speakLive) {
          speechQueueStopRef.current?.();
          speechQueueStopRef.current = null;
          setSpeakingMsgId(null);
          setSpeechLoadingMsgId(null);
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c;
              return {
                ...c,
                messages: c.messages.filter(
                  (m) =>
                    !(
                      m.id === assistantMsgId &&
                      m.text.trim() === "" &&
                      !m.slideDeck &&
                      !m.pdfDoc &&
                      !m.videoProject
                    )
                ),
              };
            })
          );
          return;
        }

        const msg =
          err instanceof Error
            ? err.message
            : "Something went wrong while generating a reply.";
        const showBanner = revealedText.trim().length > 0;
        if (showBanner) {
          setErrorBanner(msg);
        }
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId &&
                m.text.trim() === "" &&
                !m.slideDeck &&
                !m.pdfDoc &&
                !m.videoProject
                  ? { ...m, text: msg, isError: true }
                  : m
              ),
            };
          })
        );
      } finally {
        finishStreaming();
      }
    },
    [handleStopSpeech, stopRevealTimer]
  );

  const sendMessage = useCallback(
    async (overrideText?: string, fromVoice = false) => {
      const textToSend = (overrideText ?? draft).trim();
      const imageToSend = overrideText !== undefined ? null : pendingImage;
      if ((!textToSend && !imageToSend) || (isStreaming && !fromVoice)) return;

      const wantsStopVoice = isStopVoiceChatCommand(textToSend);
      const wantsStartVoice = isStartVoiceChatCommand(textToSend);

      if (wantsStartVoice || fromVoice) {
        unlockVoiceAudio();
      }

      if (wantsStopVoice) {
        handleStopSpeech();
        setVoiceChatActive(false);
        voiceChatActiveRef.current = false;
        handleUpdateSettings({ autoSpeak: false });
      } else if (wantsStartVoice) {
        setVoiceChatActive(true);
        voiceChatActiveRef.current = true;
        if (!settingsRef.current.autoSpeak) {
          handleUpdateSettings({ autoSpeak: true });
        }
      } else if (fromVoice && !voiceChatActiveRef.current) {
        setVoiceChatActive(true);
        voiceChatActiveRef.current = true;
      }

      const userMessage: ChatMessage = {
        id: createId(),
        role: "user",
        text: textToSend,
        createdAt: Date.now(),
        ...(imageToSend ? { image: imageToSend } : {}),
      };

      let targetConvId = activeId;
      let nextHistory: ChatMessage[] = [];

      if (!targetConvId || !activeConversation) {
        const newId = createId();
        const title = deriveTitle(textToSend || imageToSend?.name || "New chat");
        const newConversation: Conversation = {
          id: newId,
          title,
          messages: [userMessage],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveId(newId);
        targetConvId = newId;
        nextHistory = [userMessage];
      } else {
        nextHistory = [
          ...activeConversation.messages.filter(
            (m) => !m.isError && (m.text.trim() !== "" || Boolean(m.image))
          ),
          userMessage,
        ];
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  messages: [...c.messages, userMessage],
                  updatedAt: Date.now(),
                }
              : c
          )
        );
      }

      if (overrideText === undefined) {
        setDraft("");
        setPendingImage(null);
      }

      if (wantsStopVoice) {
        const byeMsg: ChatMessage = {
          id: createId(),
          role: "assistant",
          text: "Voice chat ended. Tap the mic anytime you want to talk again.",
          createdAt: Date.now(),
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? { ...c, messages: [...c.messages, byeMsg], updatedAt: Date.now() }
              : c
          )
        );
        return;
      }

      const shouldSpeakLive =
        wantsStartVoice ||
        fromVoice ||
        voiceChatActiveRef.current ||
        settingsRef.current.autoSpeak;

      await streamAssistantReply(targetConvId, nextHistory, {
        speakLive: shouldSpeakLive,
        autoListenAfter: wantsStartVoice || fromVoice || voiceChatActiveRef.current,
      });
    },
    [
      activeConversation,
      activeId,
      draft,
      handleStopSpeech,
      handleUpdateSettings,
      isStreaming,
      pendingImage,
      streamAssistantReply,
    ]
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isStreaming) return;
    const msgs = [...activeConversation.messages];
    const lastUserIndex = [...msgs]
      .map((m) => m.role)
      .lastIndexOf("user");
    if (lastUserIndex === -1) return;

    const historyUpToUser = msgs
      .slice(0, lastUserIndex + 1)
      .filter((m) => !m.isError && (m.text.trim() !== "" || Boolean(m.image)));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: msgs.slice(0, lastUserIndex + 1), updatedAt: Date.now() }
          : c
      )
    );

    await streamAssistantReply(activeConversation.id, historyUpToUser);
  }, [activeConversation, isStreaming, streamAssistantReply]);

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSpeakMessage = useCallback(
    async (msg: ChatMessage) => {
      if (speakingMsgId === msg.id || speechLoadingMsgId === msg.id) {
        handleStopSpeech();
        return;
      }

      handleStopSpeech();
      setSpeechNotice(null);

      const spokenSource =
        msg.text.trim() ||
        (msg.slideDeck ? `Presentation: ${msg.slideDeck.topic}.` : "") ||
        (msg.pdfDoc ? `PDF report: ${msg.pdfDoc.title}.` : "") ||
        (msg.videoProject ? `Video storyboard: ${msg.videoProject.title}.` : "");

      if (!spokenSource) return;

      const startBrowserVoice = (notice?: string) => {
        if (notice) {
          setSpeechNotice({ msgId: msg.id, text: notice });
        }
        setSpeechLoadingMsgId(null);
        const started = speakWithBrowserFallback(spokenSource, {
          voiceName: settingsRef.current.browserVoiceName,
          rate: settingsRef.current.speechRate,
          pitch: settingsRef.current.speechPitch,
          lang: settingsRef.current.speechLang,
          onStart: () => setSpeakingMsgId(msg.id),
          onEnd: () => setSpeakingMsgId(null),
          onError: (errText) => {
            setSpeakingMsgId(null);
            setSpeechNotice({ msgId: msg.id, text: errText });
          },
        });
        if (started) {
          setSpeakingMsgId(msg.id);
        }
      };

      setSpeechLoadingMsgId(msg.id);
      const controller = new AbortController();
      speechAbortRef.current = controller;

      const result = await synthesizeGeminiSpeech(spokenSource, {
        voice: settingsRef.current.geminiVoice,
        accent: settingsRef.current.geminiAccent,
        style: settingsRef.current.geminiStyle,
        lang: settingsRef.current.speechLang,
        personality: settingsRef.current.personalityPreset,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      if (!result.ok || !result.audioDataUrl) {
        startBrowserVoice(
          result.error
            ? `${result.error} — playing browser fallback.`
            : "Najma voice unavailable — playing browser fallback."
        );
        return;
      }

      setSpeechLoadingMsgId(null);
      setSpeakingMsgId(msg.id);
      const handle = playCrystalClearVoice(result.audioDataUrl, {
        playbackRate: settingsRef.current.speechRate,
        onEnded: () => {
          if (voicePlaybackRef.current === handle) voicePlaybackRef.current = null;
          setSpeakingMsgId(null);
        },
        onError: () => {
          if (voicePlaybackRef.current === handle) voicePlaybackRef.current = null;
          startBrowserVoice("Could not play Najma audio — using browser voice.");
        },
      });
      voicePlaybackRef.current = handle;
    },
    [handleStopSpeech, speakingMsgId, speechLoadingMsgId]
  );

  speakMessageRef.current = handleSpeakMessage;

  const handleClearChatHistory = useCallback(() => {
    abortRef.current?.abort();
    handleStopSpeech();
    setConversations([]);
    setActiveId(null);
    clearConversationsStorage();
  }, [handleStopSpeech]);

  const handleResetAllSettings = useCallback(() => {
    ambientMusic.stop();
    setMusicPlaying(false);
    setSettings({ ...DEFAULT_SETTINGS });
    setVoiceClone(null);
    setBgMusicTrack(null);
    setVideoMusicTrack(null);
    clearAllSettingsStorage();
  }, []);

  const isEmptyView = !activeConversation || messages.length === 0;
  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === "assistant")?.id;

  const activeSeason = settings.seasonalAnimations
    ? resolveSeason(settings.seasonMode)
    : null;

  return (
    <div
      data-theme={settings.theme}
      data-season={activeSeason ?? "none"}
      data-event={activeEvent?.id ?? "none"}
      className="relative isolate h-dvh w-full overflow-hidden flex items-center justify-center p-0 sm:p-4 md:p-6 lg:p-8"
    >
      <ZelligeBackground theme={settings.theme} opacity={settings.zelligeOpacity} />
      {(activeSeason || activeEvent) && (
        <SeasonalIdleOverlay
          season={activeSeason ?? resolveSeason(settings.seasonMode)}
          event={activeEvent?.id ?? null}
        />
      )}
      <BirthdayConfetti active={isBirthdayToday && showEventBanner} />

      {/* Centered frosted-glass chat shell framed in antique gold */}
      <main
        className="najma-glass-shell backdrop-blur-md relative z-10 w-full max-w-[980px] h-full sm:h-[calc(100dvh-2rem)] md:h-[calc(100dvh-3rem)] lg:h-[calc(100dvh-4rem)] sm:rounded-[28px] flex flex-col overflow-hidden"
        style={{ color: "var(--najma-body-text)" }}
      >
        {/* Festive banner for Birthdays, Morocco Match Day, Islamic Holidays & National Days */}
        <BirthdayBanner
          event={activeEvent}
          visible={showEventBanner}
          onDismiss={() => {
            if (activeEvent) {
              setEventDismissedKey(`${activeEvent.id}-${todayTick}`);
            }
          }}
          birthdayMusicPlaying={birthdayMusicPlaying}
          onToggleBirthdayMusic={handleToggleBirthdayMusic}
        />

        {/* Delicate Moroccan jewel hairline accent bar inside top frame */}
        <div
          className="h-[2.5px] w-full shrink-0"
          style={{ background: "var(--najma-accent-bar)" }}
        />

        {/* Minimal single-row header */}
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 h-16 border-b border-[#D4AF37]/28 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open conversations"
              title="Conversations"
              className="najma-btn-glow-soft w-9 h-9 inline-flex items-center justify-center rounded-xl text-[#0F3D68]/80 hover:text-[#0F3D68] hover:bg-[#FAF4E0] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
            >
              <PanelLeft className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-2.5 rounded-lg pr-1 py-1 cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
            >
              <NajmaMark size={26} />
              <span className="flex flex-col items-start">
                <span className="font-display text-[1.28rem] font-medium tracking-[-0.02em] text-[#0F3D68] leading-none">
                  Najma
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-[9.5px] font-medium tracking-[0.06em] text-[#A6831E] leading-none whitespace-nowrap">
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" fill="#D4AF37" />
                    <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" fill="#D4AF37" />
                  </svg>
                  Beyond the Limits
                </span>
              </span>
            </button>
          </div>

          <div className="hidden sm:block flex-1 min-w-0 text-center">
            {activeConversation && (
              <p className="text-sm text-[#4B617A] truncate max-w-[360px] mx-auto">
                {activeConversation.title}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Moroccan Ambient Background Music Toggle */}
            <button
              type="button"
              onClick={handleToggleMusic}
              title={
                isBirthdayToday
                  ? birthdayMusicPlaying
                    ? "Pause Happy Birthday music"
                    : "Play Happy Birthday music"
                  : musicPlaying
                    ? "Mute Moroccan ambient music"
                    : bgMusicTrack
                      ? `Play ${bgMusicTrack.name}`
                      : "Play Moroccan Hijaz Oud ambient music"
              }
              aria-label={
                isBirthdayToday
                  ? birthdayMusicPlaying ? "Pause Happy Birthday music" : "Play Happy Birthday music"
                  : musicPlaying ? "Pause background music" : "Play background music"
              }
              className={`najma-btn-glow-soft w-9 h-9 inline-flex items-center justify-center rounded-xl cursor-pointer shrink-0 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                (isBirthdayToday ? birthdayMusicPlaying : musicPlaying)
                  ? "bg-[#FAF4E0]/90 border-[#D4AF37]/75 text-[#A6831E] shadow-[0_0_12px_-2px_rgba(212,175,55,0.45)]"
                  : "border-transparent text-[#A6831E] hover:bg-[#FAF4E0]/70"
              }`}
            >
              {(isBirthdayToday ? birthdayMusicPlaying : musicPlaying) ? (
                <span className="inline-flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
                  <span className="najma-wave-bar w-[2.5px] h-2.5 rounded-full bg-[#D4AF37]" style={{ animationDelay: "0ms" }} />
                  <span className="najma-wave-bar w-[2.5px] h-3.5 rounded-full bg-[#0B6E4F]" style={{ animationDelay: "220ms" }} />
                  <span className="najma-wave-bar w-[2.5px] h-3 rounded-full bg-[#D4AF37]" style={{ animationDelay: "400ms" }} />
                </span>
              ) : (
                <Music className="w-4 h-4" />
              )}
            </button>

            {/* Settings Gear button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Settings (General, AI Brain, Voice, Creations, Data)"
              aria-label="Open Settings"
              style={{ color: "var(--najma-header-text)" }}
              className="najma-btn-glow-soft relative w-9 h-9 inline-flex items-center justify-center rounded-xl hover:bg-[#FAF4E0]/60 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
            >
              <Settings className="w-4 h-4" />
              {settings.voiceMode === "cloned" && voiceClone && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0B6E4F] ring-1 ring-[#FDFBF7]"
                />
              )}
            </button>

            {activeConversation && messages.length > 0 && (
              <button
                type="button"
                onClick={() => exportConversationMarkdown(activeConversation)}
                title="Export chat as Markdown"
                aria-label="Export conversation"
                style={{ color: "var(--najma-header-text)" }}
                className="najma-btn-glow-soft w-9 h-9 inline-flex items-center justify-center rounded-xl hover:text-[#0B6E4F] hover:bg-[#E3F3ED]/60 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleNewChat}
              className="najma-btn-glow inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0F3D68] hover:bg-[#164E82] border border-[#D4AF37]/45 text-[#FDFBF7] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <Plus className="w-3.5 h-3.5 text-[#E8CF72]" />
              <span>New chat</span>
            </button>
          </div>
        </header>

        {/* Main chat body */}
        {isEmptyView ? (
          <div className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 py-8 overflow-y-auto najma-scroll">
            <div className="w-full max-w-[680px] flex flex-col items-center animate-najma-enter">
              <div className="mb-4">
                <NajmaMark size={50} />
              </div>

              <h1
                className="font-display text-[clamp(2rem,4.5vw,2.85rem)] font-normal tracking-[-0.025em] text-center leading-[1.15]"
                style={{ textWrap: "balance", color: "var(--najma-header-text)" }}
              >
                {activeEvent?.id === "birthday" && activeEvent.isCreatorBirthday
                  ? "Happy Birthday to my creator Yahya the G.O.A.T!"
                  : isBirthdayToday
                    ? `Happy Birthday${settings.userName.trim() ? `, ${settings.userName.trim()}` : ""}!`
                    : `${getGreeting()}${settings.userName.trim() ? `, ${settings.userName.trim()}` : ""}`}
              </h1>

              <div className="mt-2.5 inline-flex items-center gap-2 text-xs font-medium tracking-[0.08em] text-[#A6831E]">
                <span className="w-6 h-px bg-[#D4AF37]/55" aria-hidden="true" />
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="6" y="6" width="12" height="12" fill="#D4AF37" />
                  <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" fill="#E8CF72" />
                  <circle cx="12" cy="12" r="2.5" fill="#0B6E4F" />
                </svg>
                <span>Beyond the Limits</span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="6" y="6" width="12" height="12" fill="#D4AF37" />
                  <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" fill="#E8CF72" />
                  <circle cx="12" cy="12" r="2.5" fill="#0B6E4F" />
                </svg>
                <span className="w-6 h-px bg-[#D4AF37]/55" aria-hidden="true" />
              </div>

              <p className="mt-2.5 text-[0.98rem] text-[#465E79] text-center max-w-[46ch]">
                Thoughtful reasoning, verified answers, and quiet clarity.
              </p>

              <div className="w-full mt-8">
                <Composer
                  value={draft}
                  onChange={setDraft}
                  image={pendingImage}
                  onImageChange={setPendingImage}
                  onSend={() => void sendMessage()}
                  onVoiceSend={(spoken, fromVoice) => void sendMessage(spoken, fromVoice)}
                  onStop={handleStop}
                  isStreaming={isStreaming}
                  speechLang={settings.speechLang}
                  autoSpeak={settings.autoSpeak}
                  onToggleAutoSpeak={() => {
                    const next = !settings.autoSpeak;
                    handleUpdateSettings({ autoSpeak: next });
                    setVoiceChatActive(next);
                    voiceChatActiveRef.current = next;
                  }}
                  voiceChatActive={voiceChatActive}
                  isSpeaking={Boolean(speakingMsgId)}
                  listenTrigger={listenTrigger}
                  onEndVoiceChat={() => {
                    handleStopSpeech();
                    setVoiceChatActive(false);
                    voiceChatActiveRef.current = false;
                    handleUpdateSettings({ autoSpeak: false });
                  }}
                  onInterruptSpeech={handleStopSpeech}
                  onUnlockAudio={unlockVoiceAudio}
                  centered
                  autoFocus
                  season={activeSeason}
                  event={activeEvent?.id ?? null}
                />
              </div>

              <div className="w-full mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="najma-card-hover text-left px-4 py-3 rounded-xl bg-[#FDFBF7]/82 hover:bg-[#FDFBF7] border border-[#D4AF37]/34 text-[0.86rem] leading-snug text-[#1F354D] hover:text-[#0F3D68] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto najma-scroll px-4 sm:px-8 pt-6 pb-8"
            >
              <div className="max-w-[720px] mx-auto space-y-7">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const isThisStreaming =
                    isStreaming && streamingMessageId === msg.id;
                  const isLastAssistant = msg.id === lastAssistantId;

                  if (isUser) {
                    return (
                      <div
                        key={msg.id}
                        className="flex justify-end animate-najma-enter"
                      >
                        <div className="max-w-[82%] sm:max-w-[75%] rounded-2xl rounded-tr-md bg-[#E8F0F7]/92 border border-[#D4AF37]/38 px-4 py-3 text-[#12263A] shadow-[0_4px_14px_-8px_rgba(15,61,104,0.18)]">
                          {msg.image && (
                            <img
                              src={msg.image.previewUrl}
                              alt={msg.image.name}
                              referrerPolicy="no-referrer"
                              className="mb-2.5 max-h-64 w-auto rounded-xl border border-[#D4AF37]/30 object-contain"
                            />
                          )}
                          {msg.text && (
                            <p className="text-[0.96875rem] leading-[1.6] whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-3.5 animate-najma-enter"
                    >
                      <div className="mt-1 shrink-0">
                        <NajmaMark size={22} spinning={isThisStreaming} />
                      </div>

                      <div className="flex-1 min-w-0">
                        {!msg.isError && (msg.thinking || (msg.codeSteps && msg.codeSteps.length > 0)) && (
                          <ThinkingPanel
                            thinking={msg.thinking}
                            codeSteps={msg.codeSteps}
                            isStreaming={isThisStreaming}
                            liveStatus={isThisStreaming ? statusMessage : null}
                          />
                        )}

                        {msg.isError ? (
                          <div
                            className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#FAECE6] border border-[#C85A32]/30 text-sm text-[#8F3A1B]"
                            role="alert"
                          >
                            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                            <span>{msg.text}</span>
                          </div>
                        ) : msg.text || msg.slideDeck || msg.pdfDoc || msg.videoProject || msg.artifact ? (
                          <div className="space-y-4">
                            {msg.text && (
                              <MarkdownContent
                                content={msg.text}
                                isStreaming={isThisStreaming}
                              />
                            )}
                            {msg.artifact && (
                              <ArtifactCard artifact={msg.artifact} />
                            )}
                            {msg.slideDeck && (
                              <SlideDeckPreview
                                deck={msg.slideDeck}
                                pptxTheme={settings.pptxTheme}
                              />
                            )}
                            {msg.pdfDoc && (
                              <PdfPreviewCard doc={msg.pdfDoc} />
                            )}
                            {msg.videoProject && (
                              <VideoProjectCard
                                project={msg.videoProject}
                                voiceClone={voiceClone}
                                videoMusicTrack={videoMusicTrack}
                                settings={settings}
                              />
                            )}
                            {msg.sources && msg.sources.length > 0 && (
                              <div className="pt-2 border-t border-[#D4AF37]/25">
                                <p className="text-[11px] font-medium text-[#68798C] mb-1.5">
                                  Verified sources
                                </p>
                                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                                  {msg.sources.map((src, sIdx) => {
                                    let host = src.url;
                                    try {
                                      host = new URL(src.url).hostname.replace(/^www\./, "");
                                    } catch {
                                      // Keep original URL label
                                    }
                                    return (
                                      <a
                                        key={`${src.url}-${sIdx}`}
                                        href={src.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-xs text-[#0B6E4F] hover:text-[#0F3D68] underline decoration-[#D4AF37]/70 underline-offset-2 transition-colors max-w-[260px] truncate"
                                      >
                                        <span className="truncate">{src.title || host}</span>
                                        <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                                      </a>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="py-1.5 flex items-center gap-2 text-sm text-[#4B617A]">
                            <span>
                              {(isThisStreaming && statusMessage) || "Replying…"}
                            </span>
                          </div>
                        )}

                        {!isThisStreaming && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1">
                            {!msg.isError &&
                              (msg.text || msg.slideDeck || msg.pdfDoc || msg.videoProject) && (
                                <button
                                  type="button"
                                  onClick={() => void handleSpeakMessage(msg)}
                                  aria-label={
                                    speakingMsgId === msg.id
                                      ? "Stop speaking"
                                      : "Speak response"
                                  }
                                  title="Speak response"
                                  className={`najma-btn-glow-soft inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC] ${
                                    speakingMsgId === msg.id || speechLoadingMsgId === msg.id
                                      ? "bg-[#FAF4E0] text-[#0F3D68] border border-[#D4AF37]/45"
                                      : "text-[#4B617A] hover:text-[#0F3D68] hover:bg-[#FAF4E0]"
                                  }`}
                                >
                                  {speechLoadingMsgId === msg.id ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A6831E]" />
                                      <span>Cloning…</span>
                                    </>
                                  ) : speakingMsgId === msg.id ? (
                                    <>
                                      <Square className="w-3 h-3 fill-[#C85A32] text-[#C85A32]" />
                                      <span>Stop</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5" />
                                      <span>Speak</span>
                                    </>
                                  )}
                                </button>
                              )}

                            {msg.text && !msg.isError && (
                              <button
                                type="button"
                                onClick={() => void handleCopyMessage(msg)}
                                aria-label="Copy response"
                                className="najma-btn-glow-soft inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#4B617A] hover:text-[#0F3D68] hover:bg-[#FAF4E0] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-[#0B6E4F]" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            )}

                            {isLastAssistant && (
                              <button
                                type="button"
                                onClick={() => void handleRegenerate()}
                                aria-label="Regenerate response"
                                className="najma-btn-glow-soft inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#4B617A] hover:text-[#0F3D68] hover:bg-[#FAF4E0] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Retry</span>
                              </button>
                            )}

                            {speechNotice && speechNotice.msgId === msg.id && (
                              <span className="ml-1.5 text-[11px] text-[#8E6F1A]">
                                {speechNotice.text}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {errorBanner && (
              <div className="px-4 sm:px-8 pb-2 shrink-0">
                <div className="max-w-[720px] mx-auto flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#FAECE6] border border-[#C85A32]/28 text-xs text-[#8F3A1B]">
                  <span className="truncate">{errorBanner}</span>
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    className="font-medium underline cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <div className="px-4 sm:px-8 pt-2 pb-3 sm:pb-3.5 shrink-0">
              <div className="max-w-[720px] mx-auto">
                <Composer
                  value={draft}
                  onChange={setDraft}
                  image={pendingImage}
                  onImageChange={setPendingImage}
                  onSend={() => void sendMessage()}
                  onVoiceSend={(spoken, fromVoice) => void sendMessage(spoken, fromVoice)}
                  onStop={handleStop}
                  isStreaming={isStreaming}
                  speechLang={settings.speechLang}
                  autoSpeak={settings.autoSpeak}
                  onToggleAutoSpeak={() => {
                    const next = !settings.autoSpeak;
                    handleUpdateSettings({ autoSpeak: next });
                    setVoiceChatActive(next);
                    voiceChatActiveRef.current = next;
                  }}
                  voiceChatActive={voiceChatActive}
                  isSpeaking={Boolean(speakingMsgId)}
                  listenTrigger={listenTrigger}
                  onEndVoiceChat={() => {
                    handleStopSpeech();
                    setVoiceChatActive(false);
                    voiceChatActiveRef.current = false;
                    handleUpdateSettings({ autoSpeak: false });
                  }}
                  onInterruptSpeech={handleStopSpeech}
                  onUnlockAudio={unlockVoiceAudio}
                  season={activeSeason}
                  event={activeEvent?.id ?? null}
                />
              </div>
            </div>
          </>
        )}

        <footer className="px-4 pb-2.5 pt-2 text-center shrink-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-[#8E6F1A]/85">
            <span className="w-4 h-px bg-[#D4AF37]/45" aria-hidden="true" />
            <span>Made by Yahya the G.O.A.T</span>
            <span className="w-4 h-px bg-[#D4AF37]/45" aria-hidden="true" />
          </p>
        </footer>
      </main>

      <ConversationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConversation}
        onExport={exportConversationMarkdown}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChangeSettings={handleUpdateSettings}
        voiceClone={voiceClone}
        onChangeVoiceClone={setVoiceClone}
        bgMusicTrack={bgMusicTrack}
        onChangeBgMusicTrack={setBgMusicTrack}
        videoMusicTrack={videoMusicTrack}
        onChangeVideoMusicTrack={setVideoMusicTrack}
        onExportChatsJson={() => exportConversationsJson(conversations)}
        onClearChatHistory={handleClearChatHistory}
        onResetAllSettings={handleResetAllSettings}
      />
    </div>
  );
}
