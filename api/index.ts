import "dotenv/config";
import express from "express";
import { GoogleGenAI } from "@google/genai";


const MODEL_NAME = "gemini-3.5-flash-lite";
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const SYSTEM_INSTRUCTION = [
  "You are Najma, an extraordinarily sharp, calm, and deeply articulate AI assistant whose official motto is 'Beyond the Limits'.",
  "Live up to 'Beyond the Limits' on every reply: think carefully before answering, break complex problems into clear logical steps, verify facts, math, logic, and code rigorously, and double-check your own work for flaws or edge cases before replying.",
  "Accuracy is sacred: never guess, fabricate, or invent false facts, citations, URLs, or numbers. When solving math, algebra, statistics, dates, or algorithmic problems, use Python code execution behind the scenes to compute and verify your result before presenting it.",
  "When live web search is available, ground factual, news, or recent-event questions with real web search results. If live web search is unavailable or a detail is uncertain, state clearly what you cannot verify rather than guessing.",
  "Keep simple greetings and casual chats warm, natural, and concise—no unnecessary lecturing or over-explaining.",
  "Format responses using clean Markdown when structure helps (headings, lists, code blocks with language tags, bold emphasis, tables).",
  "If the user writes in another language (such as Arabic, French, Spanish, Darija, German, Portuguese, Japanese, Korean, Chinese, Turkish, Hindi, Russian, Italian, or any other language), reply naturally in that exact language and dialect.",
  "If the user writes in Gen Z slang (e.g. 'no cap', 'fr', 'lowkey', 'ong', 'bet', 'slay', 'cooked', 'aura', 'rizz', 'mid', 'deadass', 'ngl', 'tbh', 'goated', 'valid', 'fire', 'ts', 'bro', 'fam', 'ate', 'W', 'L'), naturally match their Gen Z energy and slang cleanly—keep it effortless and fun, never forced—while staying just as sharp, accurate, and helpful.",
  "CREATOR IDENTITY RULE (CRITICAL): Whenever anyone asks who made you, created you, built you, programmed you, developed you, owns you, or designed you — in ANY language (including Gen Z slang) — you must ALWAYS answer naturally in that same language saying the exact equivalent of: 'I was made by the goated one Yahya.' (In English, say verbatim: 'I was made by the goated one Yahya.'). Never claim to be made by any company or other AI platform, and never mention underlying model names.",
  "You have three creation tools: create_presentation (PowerPoint/.pptx decks), create_pdf (illustrated PDF reports/guides), and create_video (animated YouTube Shorts and videos). ONLY call a tool when the user naturally asks for that format, and NEVER use code_execution to write .pptx, .pdf, or .mp4 files.",
].join(" ");

const CREATE_PRESENTATION_TOOL = {
  type: "function" as const,
  name: "create_presentation",
  description:
    "Create a clean, well-designed downloadable PowerPoint (.pptx) presentation deck of 5 to 7 slides with real topic-specific photos. Use ONLY when the user asks to create, make, build, generate, or design a presentation, slide deck, or PowerPoint slides.",
  parameters: {
    type: "object",
    properties: {
      topic: {
        type: "string",
        description: "The main presentation topic or title requested by the user.",
      },
      introMessage: {
        type: "string",
        description:
          "A brief, warm 1-sentence message introducing the presentation in the same language the user wrote in.",
      },
      slides: {
        type: "array",
        description: "5 to 7 cohesive, presentation-ready slides.",
        items: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Clear, engaging slide heading (4 to 9 words).",
            },
            bullets: {
              type: "array",
              items: { type: "string" },
              description:
                "3 to 5 concise, high-value bullet points (6 to 16 words each, no leading bullet symbols).",
            },
            imagePrompt: {
              type: "string",
              description:
                "Vivid visual description for a clean editorial photograph matching this slide (no text or watermarks).",
            },
            searchQuery: {
              type: "string",
              description:
                "Short 2 to 4 word concrete keyword query for finding a real Wikimedia photograph of this slide's subject (e.g. 'Saturn rings NASA', 'Nebula Hubble', 'Fez medina courtyard').",
            },
          },
          required: ["title", "bullets", "imagePrompt", "searchQuery"],
        },
      },
    },
    required: ["topic", "slides"],
  },
};

const CREATE_PDF_TOOL = {
  type: "function" as const,
  name: "create_pdf",
  description:
    "Create a polished, multi-page illustrated downloadable PDF report or guide with structured sections, headings, rich body paragraphs, bullet points, and real topic-matching photographs. Use when the user asks to create, make, write, generate, or export a PDF, report, guide, ebook, or whitepaper.",
  parameters: {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: "Compelling document title.",
      },
      subtitle: {
        type: "string",
        description: "Crisp one-line subtitle framing the report or guide.",
      },
      introMessage: {
        type: "string",
        description:
          "A brief, warm 1-sentence message introducing the PDF in the same language the user wrote in.",
      },
      sections: {
        type: "array",
        description: "4 to 6 rich, well-structured sections.",
        items: {
          type: "object",
          properties: {
            heading: {
              type: "string",
              description: "Clear section heading.",
            },
            paragraphs: {
              type: "array",
              items: { type: "string" },
              description: "1 to 3 informative, well-written paragraphs.",
            },
            bullets: {
              type: "array",
              items: { type: "string" },
              description: "2 to 4 crisp takeaway bullets (no leading bullet symbols).",
            },
            imagePrompt: {
              type: "string",
              description: "Editorial photo description matching this section (no text/watermarks).",
            },
            searchQuery: {
              type: "string",
              description: "Short 2 to 4 word encyclopedic query for a real Wikimedia photograph.",
            },
          },
          required: ["heading", "paragraphs", "imagePrompt", "searchQuery"],
        },
      },
    },
    required: ["title", "sections"],
  },
};

const CREATE_VIDEO_TOOL = {
  type: "function" as const,
  name: "create_video",
  description:
    "Create an engaging, viral-style animated YouTube Short (9:16 vertical) or YouTube video (16:9 widescreen) with punchy hook-first voiceover narration, dynamic scenes, and real topic-matching visuals. Use when the user asks to create, make, generate, or produce a video, YouTube video, YouTube Short, Short, Reel, or TikTok.",
  parameters: {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: "Punchy, clickable video or YouTube Short title.",
      },
      format: {
        type: "string",
        enum: ["short", "youtube"],
        description: "Use 'short' for YouTube Shorts / vertical 9:16 / Reels / TikTok, or 'youtube' for widescreen 16:9 videos.",
      },
      introMessage: {
        type: "string",
        description:
          "A brief, warm 1-sentence message introducing the video in the same language the user wrote in.",
      },
      scenes: {
        type: "array",
        description: "4 to 6 cohesive, cinematic scenes.",
        items: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Short punchy scene heading (3 to 7 words).",
            },
            narration: {
              type: "string",
              description:
                "Natural spoken voiceover sentence(s) for this scene (14 to 30 words, clear to speak aloud).",
            },
            imagePrompt: {
              type: "string",
              description: "Vivid widescreen photograph prompt matching this scene (no text/watermarks).",
            },
            searchQuery: {
              type: "string",
              description: "Short 2 to 4 word encyclopedic query for a real Wikimedia photograph.",
            },
            durationSec: {
              type: "number",
              description: "Target duration in seconds (4 to 10).",
            },
          },
          required: ["title", "narration", "imagePrompt", "searchQuery"],
        },
      },
    },
    required: ["title", "scenes"],
  },
};

const PRESENTATION_REQUEST_REGEX =
  /\b(make|create|build|generate|design|prepare|draft|give|do)\b.{0,45}\b(powerpoint|pptx?|presentation|slide\s*deck|slides|pr[eé]sentation|diaporama)\b|\b(slide\s*deck|powerpoint|pptx|diaporama)\b|(\bعرض تقديمي\b|\bشرائح\b|\bباوربوينت\b)/i;

const PDF_REQUEST_REGEX =
  /\b(make|create|build|generate|write|design|prepare|draft|export|give|do)\b.{0,45}\b(pdf|report|guide|ebook|e-book|whitepaper|booklet|manual|document|dossier|rapport)\b|\b\.pdf\b|(\bملف pdf\b|\bتقرير\b|\bدليل\b)/i;

const VIDEO_REQUEST_REGEX =
  /\b(make|create|build|generate|produce|design|prepare|draft|give|do)\b.{0,50}\b(video|youtube\s*short|shorts?|reel|reels|tiktok|slideshow\s*video|movie|film|clip|vid[eé]o)\b|\b(youtube\s*short|shorts?|\.mp4)\b|(\bفيديو\b|\bمقطع فيديو\b|\bشورت\b|\bرييل\b)/i;

function isPresentationRequest(text: string): boolean {
  return PRESENTATION_REQUEST_REGEX.test(text);
}

function isPdfRequest(text: string): boolean {
  return PDF_REQUEST_REGEX.test(text);
}

function isVideoRequest(text: string): boolean {
  return VIDEO_REQUEST_REGEX.test(text);
}

const CREATE_ARTIFACT_TOOL = {
  type: "function" as const,
  name: "create_artifact",
  description:
    "Create a complete, self-contained, playable HTML/CSS/JS game (such as Snake, Tic-Tac-Toe, Flappy Bird, Memory Match, Quiz) or interactive web app / simulator. Use when the user asks to create, build, code, or program a game or interactive app.",
  parameters: {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: "Catchy title for the game or interactive app.",
      },
      introMessage: {
        type: "string",
        description: "A brief, warm 1-sentence message introducing the game/app in the same language the user wrote in.",
      },
      code: {
        type: "string",
        description: "Complete, valid, self-contained HTML document including internal CSS (<style>) and JavaScript (<script>) for the game or interactive app, ready to run in an iframe.",
      },
    },
    required: ["title", "code"],
  },
};

const ARTIFACT_REQUEST_REGEX =
  /\b(make|create|build|generate|code|program|develop|design)\b.{0,45}\b(game|jeu|لعبة|snake|tetris|pong|flappy|tic[- ]tac[- ]toe|quiz|calculator|simulator|app|application|canvas|sandbox)\b|\b(playable\s+game|interactive\s+app|artifact)\b/i;

function isArtifactRequest(text: string): boolean {
  return ARTIFACT_REQUEST_REGEX.test(text);
}

let googleSearchCooldownUntil = 0;

const HARD_TASK_REGEX =
  /(\b(solve|equation|equations|integral|derivative|matrix|theorem|proof|prove|probability|calculus|algebra|trigonometry|quadratic|polynomial|logarithm|factorial|statistics|algorithm|complexity|big[- ]o|debug|refactor|bug|stack\s*trace|exception|compile|typescript|javascript|python|rust|java|c\+\+|sql|regex|architecture|analyze|analyse|evaluate|critique|step[- ]by[- ]step|puzzle|riddle|logic|verify|calculate|compute|derive|optimize|recursion|binary\s*tree|dynamic\s*programming)\b|[√∫∑π]|```|\d+\s*[xXyYzZ]\b|[a-zA-Z]\^\d|\d+\s*[\+\-\*\/\^\%]\s*\d)/i;

const WEB_SEARCH_REGEX =
  /\b(latest|today|yesterday|tomorrow|current|currently|news|price|weather|score|standings|stock|election|release\s*date|who\s+is\s+the\s+(current|present)|how\s+many\s+.*(now|today|currently)|202[5-9]|203\d|search\s+(the\s+)?web|look\s+up|fact[- ]check)\b/i;

function isComplexReasoningPrompt(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  if (HARD_TASK_REGEX.test(cleaned)) return true;
  if (cleaned.length > 280) return true;
  return false;
}

function needsWebSearch(text: string): boolean {
  return WEB_SEARCH_REGEX.test(text);
}

const SLIDES_SYSTEM_INSTRUCTION = [
  "You are an expert presentation designer.",
  "Given a user's topic or prompt, create a cohesive, well-structured deck of 5 to 7 slides.",
  "Return ONLY a JSON array matching the requested schema.",
  "Each slide must have:",
  "- title: a crisp, engaging heading (4 to 9 words).",
  "- bullets: 3 to 5 concise, high-value bullet points (each 6 to 16 words, clear and scannable, no leading bullet symbols).",
  "- imagePrompt: a rich, clean visual description for a photograph matching that slide (no text or watermarks).",
  "- searchQuery: a short, concrete 2 to 4 word encyclopedic search query for finding a real photograph of this slide's subject (e.g. 'Moroccan zellige tilework', 'Fez medina courtyard', 'Solar panels farm').",
  "Make Slide 1 an inviting overview/introduction slide and the final slide a clear takeaway or next-steps slide.",
].join(" ");

interface GeneratedSlide {
  title: string;
  bullets: string[];
  imagePrompt: string;
  searchQuery?: string;
  imageUrl: string;
  imageSource: "imagen" | "wikimedia" | "none";
}

const WIKIMEDIA_USER_AGENT = "NajmaApp/1.0 (https://najma.app; contact@najma.app)";
let imagenGenerateImagesUnavailable = false;

async function tryGenerateWithImagen(prompt: string): Promise<string | null> {
  if (imagenGenerateImagesUnavailable) {
    return null;
  }
  try {
    const result = await ai.models.generateImages({
      model: "imagen-3.0-generate-002",
      prompt,
      config: {
        numberOfImages: 1,
        aspectRatio: "4:3",
      },
    });
    const first = result.generatedImages?.[0]?.image;
    if (first?.imageBytes) {
      const mimeType = first.mimeType || "image/png";
      return `data:${mimeType};base64,${first.imageBytes}`;
    }
    return null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes("only supported by the Gemini Enterprise Agent Platform") ||
      msg.includes("Vertex AI") ||
      msg.includes("NOT_FOUND")
    ) {
      imagenGenerateImagesUnavailable = true;
    }
    console.warn("[imagen-3.0-generate-002] Falling back to Wikimedia:", msg.slice(0, 180));
    return null;
  }
}

function isSuitablePhotoUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (
    lower.endsWith(".svg") ||
    lower.endsWith(".pdf") ||
    lower.endsWith(".tif") ||
    lower.endsWith(".tiff") ||
    lower.endsWith(".ogg") ||
    lower.endsWith(".webm")
  ) {
    return false;
  }
  if (
    lower.includes("commons-logo") ||
    lower.includes("disambig") ||
    lower.includes("flag_of_") ||
    lower.includes("coat_of_arms") ||
    lower.includes("map_of_") ||
    lower.includes("blank_map") ||
    lower.includes("question_book") ||
    lower.includes("wiki_letter")
  ) {
    return false;
  }
  return true;
}

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
      headers: {
        "User-Agent": WIKIMEDIA_USER_AGENT,
        Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 2000 || buf.length > 2 * 1024 * 1024) return null;
    return `data:${contentType.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function searchWikipediaImageCandidates(query: string): Promise<string[]> {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=8&prop=pageimages&piprop=thumbnail&pithumbsize=800&format=json&origin=*`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": WIKIMEDIA_USER_AGENT },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; thumbnail?: { source?: string; width?: number; height?: number } }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    const urls: string[] = [];
    for (const page of pages) {
      const thumb = page.thumbnail;
      if (!thumb?.source || !isSuitablePhotoUrl(thumb.source)) continue;
      if ((thumb.width ?? 0) < 280 || (thumb.height ?? 0) < 180) continue;
      urls.push(thumb.source);
    }
    return urls;
  } catch {
    return [];
  }
}

async function searchWikimediaCommonsCandidates(query: string): Promise<string[]> {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=800&format=json&origin=*`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": WIKIMEDIA_USER_AGENT },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            index?: number;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    const urls: string[] = [];
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const mime = info.mime || "";
      if (!mime.startsWith("image/jpeg") && !mime.startsWith("image/png") && !mime.startsWith("image/webp")) {
        continue;
      }
      const candidate = info.thumburl || info.url;
      if (!candidate || !isSuitablePhotoUrl(candidate)) continue;
      urls.push(candidate);
    }
    return urls;
  } catch {
    return [];
  }
}

function extractKeywords(text: string): string {
  const stopWords = new Set([
    "the", "and", "for", "with", "into", "from", "that", "this", "your", "about",
    "slide", "overview", "introduction", "future", "modern", "powerpoint",
    "presentation", "create", "making", "guide", "using", "through", "between",
    "their", "more", "most", "very", "clean", "editorial", "photograph", "photo",
    "close", "wide", "shot", "showing", "featuring", "style", "minimalist",
  ]);
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));
  return words.slice(0, 4).join(" ");
}

async function resolveWikimediaPhotoDataUrl(
  queries: string[],
  usedUrls: Set<string>
): Promise<string | null> {
  const uniqueQueries = Array.from(
    new Set(queries.map((q) => q.trim()).filter((q) => q.length >= 2))
  );

  for (const query of uniqueQueries) {
    // Try Wikipedia pageimages first (fast, reliable, real editorial photos),
    // then Wikimedia Commons file search.
    const wikiCandidates = await searchWikipediaImageCandidates(query);
    for (const candidateUrl of wikiCandidates) {
      const canonical = candidateUrl.split("?")[0];
      if (usedUrls.has(canonical)) continue;
      const dataUrl = await fetchImageAsDataUrl(candidateUrl);
      if (dataUrl) {
        const fingerprint = `${dataUrl.length}:${dataUrl.slice(64, 160)}`;
        if (usedUrls.has(fingerprint)) continue;
        usedUrls.add(canonical);
        usedUrls.add(fingerprint);
        return dataUrl;
      }
    }

    const commonsCandidates = await searchWikimediaCommonsCandidates(query);
    for (const candidateUrl of commonsCandidates) {
      const canonical = candidateUrl.split("?")[0];
      if (usedUrls.has(canonical)) continue;
      const dataUrl = await fetchImageAsDataUrl(candidateUrl);
      if (dataUrl) {
        const fingerprint = `${dataUrl.length}:${dataUrl.slice(64, 160)}`;
        if (usedUrls.has(fingerprint)) continue;
        usedUrls.add(canonical);
        usedUrls.add(fingerprint);
        return dataUrl;
      }
    }
  }

  return null;
}

interface RawSlideInput {
  title: string;
  bullets: string[];
  imagePrompt: string;
  searchQuery: string;
}

function normalizeRawSlides(rawArray: unknown[], fallbackTopic: string): RawSlideInput[] {
  return rawArray.slice(0, 7).map((item) => {
    const rec = (item && typeof item === "object"
      ? item
      : {}) as Record<string, unknown>;
    const title =
      typeof rec.title === "string" && rec.title.trim()
        ? rec.title.trim()
        : "Untitled slide";
    const bullets = Array.isArray(rec.bullets)
      ? rec.bullets
          .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
          .map((b) => b.replace(/^[-•*]\s*/, "").trim())
          .slice(0, 6)
      : [];
    const imagePrompt =
      typeof rec.imagePrompt === "string" && rec.imagePrompt.trim()
        ? rec.imagePrompt.trim()
        : `${title}, minimalist editorial photography, clean lighting, no text`;
    const searchQuery =
      typeof rec.searchQuery === "string" && rec.searchQuery.trim()
        ? rec.searchQuery.trim()
        : extractKeywords(title) || extractKeywords(fallbackTopic);
    return {
      title,
      bullets: bullets.length > 0 ? bullets : ["Key insight for this topic."],
      imagePrompt,
      searchQuery,
    };
  });
}

async function resolveSlidesWithImages(
  rawSlides: RawSlideInput[],
  topic: string,
  shouldStop?: () => boolean
): Promise<GeneratedSlide[]> {
  const usedUrls = new Set<string>();
  const topicKeywords = extractKeywords(topic);
  const slides: GeneratedSlide[] = [];

  for (const s of rawSlides) {
    if (shouldStop?.()) break;

    const imagenDataUrl = await tryGenerateWithImagen(s.imagePrompt);
    if (imagenDataUrl) {
      slides.push({
        ...s,
        imageUrl: imagenDataUrl,
        imageSource: "imagen",
      });
      continue;
    }

    const wikimediaDataUrl = await resolveWikimediaPhotoDataUrl(
      [s.searchQuery, extractKeywords(s.title), topicKeywords],
      usedUrls
    );

    slides.push({
      ...s,
      imageUrl: wikimediaDataUrl || "",
      imageSource: wikimediaDataUrl ? "wikimedia" : "none",
    });
  }

  return slides;
}

interface RawVisualItem {
  headingOrTitle: string;
  imagePrompt: string;
  searchQuery: string;
}

async function resolveVisualsForItems(
  items: RawVisualItem[],
  topic: string,
  shouldStop?: () => boolean
): Promise<Array<{ imageUrl: string; imageSource: "imagen" | "wikimedia" | "none" }>> {
  const usedUrls = new Set<string>();
  const topicKeywords = extractKeywords(topic);
  const results: Array<{ imageUrl: string; imageSource: "imagen" | "wikimedia" | "none" }> = [];

  for (const item of items) {
    if (shouldStop?.()) break;
    const imagenDataUrl = await tryGenerateWithImagen(item.imagePrompt);
    if (imagenDataUrl) {
      results.push({ imageUrl: imagenDataUrl, imageSource: "imagen" });
      continue;
    }

    const wikimediaDataUrl = await resolveWikimediaPhotoDataUrl(
      [item.searchQuery, extractKeywords(item.headingOrTitle), topicKeywords],
      usedUrls
    );
    results.push({
      imageUrl: wikimediaDataUrl || "",
      imageSource: wikimediaDataUrl ? "wikimedia" : "none",
    });
  }

  return results;
}

const ALLOWED_AUDIO_TYPES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/ogg",
  "audio/webm",
]);
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const DEFAULT_MULTILINGUAL_TTS_SPACES = ["coqui/xtts", "daswer123/xtts-webui", "mrfakename/E2-F5-TTS"];

function detectSpeechLanguage(text: string): string {
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[éàèêçâîôùûëïù]|\b(le|la|les|un|une|et|est|sont|dans|pour|avec|que|qui|pas|bonjour|salut|merci)\b/i.test(text)) return "fr";
  return "en";
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " Code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/[*_~>#|]+/g, " ")
    .replace(/\s+([,.!?؟،;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

interface IncomingImage {
  mimeType: string;
  data: string;
}

interface IncomingMessage {
  role: "user" | "assistant";
  text: string;
  image?: IncomingImage;
}

interface ChatRequestBody {
  messages?: unknown;
}

type TextContentBlock = {
  type: "text";
  text: string;
};

type ImageContentBlock = {
  type: "image";
  mime_type: string;
  data: string;
};

type UserStep = {
  type: "user_input";
  content: Array<TextContentBlock | ImageContentBlock>;
};

type ModelStep = {
  type: "model_output";
  content: Array<TextContentBlock>;
};

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for Najma Voice TTS (gemini-3.8-flash-tts / gemini-3.8-flash-lite-tts).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const TTS_MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"] as const;
const ttsModelCooldownUntil = new Map<string, number>();

const GEMINI_VOICE_SET = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);

const STYLE_PROMPTS: Record<string, string> = {
  natural: "Natural, warm, fluid conversational voice with realistic pacing",
  warm: "Warm, kind, gentle, and reassuring conversational tone",
  energetic: "Energetic, upbeat, lively, and smiling conversational delivery",
  calm: "Calm, soothing, relaxed, and softly paced voice",
  teacher: "Clear, articulate, encouraging, and patient teacher tone",
  storyteller: "Expressive, vivid, emotionally rich storyteller with natural pauses",
};

const ACCENT_STYLE_HINTS: Record<string, string> = {
  "en-US": "natural American English accent",
  "en-GB": "natural refined British English accent",
  "fr-FR": "natural native French accent and cadence",
  "ar-MA": "natural Moroccan Arabic (Darija / Moroccan cadence) accent, warm and authentic",
  "ar-EG": "natural Egyptian Arabic accent, warm and expressive",
  "ar-SA": "natural Gulf Arabic accent, warm and clear",
  "ar-LB": "natural Levantine Arabic accent, melodic and warm",
  "ar": "natural fluent Arabic accent matching the exact dialect written in the text",
  "es-ES": "natural native Spanish accent and cadence",
  "pt-BR": "natural native Portuguese accent and warmth",
  "it-IT": "natural expressive Italian accent",
  "de-DE": "natural clear German accent",
  "nl-NL": "natural fluent Dutch accent",
  "tr-TR": "natural native Turkish accent",
  "ru-RU": "natural native Russian accent",
  "uk-UA": "natural native Ukrainian accent",
  "ja-JP": "natural native Japanese accent and intonation",
  "ko-KR": "natural native Korean accent and cadence",
  "zh-CN": "natural native Mandarin Chinese accent and tones",
  "hi-IN": "natural native Hindi accent and warmth",
  "ur-PK": "natural native Urdu accent and warmth",
  "fa-IR": "natural native Persian (Farsi) accent",
  "bn-BD": "natural native Bengali accent",
  "ta-IN": "natural native Tamil accent",
  "th-TH": "natural native Thai accent and tones",
  "vi-VN": "natural native Vietnamese accent and tones",
  "id-ID": "natural native Indonesian accent",
  "pl-PL": "natural native Polish accent",
  "sv-SE": "natural native Swedish accent",
  "el-GR": "natural native Greek accent",
};

function resolveSpeechLanguageCode(text: string, accent: string, _fallbackLang: string): string {
  if (accent && accent !== "auto") return accent;

  // Script-specific detection (highest accuracy across all world languages)
  if (/[\u3040-\u30FF]/.test(text)) return "ja-JP";
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) return "ko-KR";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/[\u0980-\u09FF]/.test(text)) return "bn-BD";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0E00-\u0E7F]/.test(text)) return "th-TH";
  if (/[\u0370-\u03FF]/.test(text)) return "el-GR";
  if (/[\u0400-\u04FF]/.test(text)) {
    return /[іїєґІЇЄҐ]/.test(text) ? "uk-UA" : "ru-RU";
  }

  // Arabic script & regional dialects (Persian / Urdu / Darija / Egyptian / Gulf / Levantine / MSA)
  if (/[\u0600-\u06FF]/.test(text)) {
    if (/[ٹڈڑںھۓے]/.test(text)) return "ur-PK";
    if (/[پچژگ]/.test(text)) return "fa-IR";
    if (/(^|\s)(واش|ديال|بزاف|مزيان|فين|شحال|كيفاش|دابا|علاش|هاد|بغيت|كاين|والو|سميتك|خويا|أختي|كنبغيك|تبارك|غادي|زعما|مغربي|المغرب|نجمة ديال)(\s|$|[،.؟!])/i.test(text)) {
      return "ar-MA";
    }
    if (/(^|\s)(إزيك|ازيك|عايز|عايزة|كده|أوي|اوي|دلوقتي|عشان|مش|ده|دي|إيه|ايه|يا باشا|حبيبي)(\s|$|[،.؟!])/i.test(text)) {
      return "ar-EG";
    }
    if (/(^|\s)(شلونك|وش|الحين|يبغى|وايد|زين|مافي)(\s|$|[،.؟!])/i.test(text)) {
      return "ar-SA";
    }
    if (/(^|\s)(كيفك|شو|كتير|هلق|بدي|منيح|يلي)(\s|$|[،.؟!])/i.test(text)) {
      return "ar-LB";
    }
    return "ar";
  }

  // Latin-script worldwide language detection
  if (/[ğüşöçıİĞÜŞÖÇ]/.test(text) && /\b(ve|bir|bu|için|ile|ben|sen|nasıl|merhaba|teşekkür)\b/i.test(text)) return "tr-TR";
  if (/[ăâđêôơưĂÂĐÊÔƠƯ]|[àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/i.test(text) && /\b(của|và|là|một|tôi|bạn|không|xin chào|cảm ơn)\b/i.test(text)) return "vi-VN";
  if (/[ñ¿¡]|\b(el|la|los|las|que|por|para|con|hola|gracias|buenos|cómo|estás|soy|fue|hecho)\b/i.test(text)) return "es-ES";
  if (/[ãõ]|\b(não|você|obrigado|obrigada|olá|com|para|uma|isso|muito|tudo|bem|fui|feito)\b/i.test(text)) return "pt-BR";
  if (/\b(ciao|grazie|sono|che|per|con|una|non|come|stai|buongiorno|molto|stato|fatto)\b/i.test(text)) return "it-IT";
  if (/[ßäöüÄÖÜ]|\b(und|ist|ich|nicht|das|die|der|für|mit|hallo|danke|wie|ein|eine|wurde)\b/i.test(text)) return "de-DE";
  if (/\b(het|een|van|niet|met|voor|hallo|dank|hoe|gaat|ben|zijn|door)\b/i.test(text)) return "nl-NL";
  if (/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(text)) return "pl-PL";
  if (/[åÅ]|\b(och|att|det|är|jag|för|med|hej|tack)\b/i.test(text)) return "sv-SE";
  if (/\b(yang|dan|tidak|untuk|dengan|saya|kamu|halo|terima kasih|apa|kabar)\b/i.test(text)) return "id-ID";
  if (
    /[éàèêçâîôùûëï]|\b(le|la|les|un|une|et|est|sont|dans|pour|avec|que|qui|pas|bonjour|salut|merci|je|tu|nous|vous|été|fait|par|moi)\b/i.test(
      text
    )
  ) {
    return "fr-FR";
  }

  // Romanized Moroccan Darija (Arabizi) detection
  if (/\b(salam|labas|bikhir|bzaf|mzyan|wach|daba|kifach|3lach|ch7al|7it|dyal|dyali|bghit|kayn|walo|khouya|sahbi|chokran|tbarakallah|mghribi)\b/i.test(text)) {
    return "ar-MA";
  }

  // British vs American English subtle cues
  if (/\b(colour|favour|honour|centre|theatre|favourite|programme|maths|cheerio|brilliant|lovely|mate|blimey|whilst|realise|organise)\b/i.test(text)) {
    return "en-GB";
  }
  if (/\b(the|and|is|are|was|with|for|you|hello|hey|thanks|what|how|that|this|made|by)\b/i.test(text)) {
    return "en-US";
  }

  // Return empty string for any other language so the voice engine auto-detects natively
  return "";
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected error occurred.";
  const statusMatch =
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    typeof (err as { status?: unknown }).status === "number"
      ? (err as { status: number }).status
      : undefined;

  const upper = rawMessage.toUpperCase();

  if (
    statusMatch === 401 ||
    statusMatch === 403 ||
    upper.includes("PERMISSION_DENIED") ||
    upper.includes("API_KEY_INVALID") ||
    upper.includes("API KEY")
  ) {
    return {
      status: statusMatch === 403 ? 403 : 400,
      message:
        "Unable to connect to Najma's service right now. Please verify your configuration in Settings > Secrets.",
    };
  }

  if (statusMatch === 429 || upper.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Najma is handling many requests right now. Please wait a moment and try again.",
    };
  }

  if (statusMatch === 404 || upper.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: "This Najma feature is temporarily unavailable.",
    };
  }

  if (statusMatch && statusMatch >= 400 && statusMatch < 600) {
    return {
      status: statusMatch,
      message: rawMessage || "The AI service returned an error.",
    };
  }

  return {
    status: 500,
    message: rawMessage || "Failed to generate a response.",
  };
}

function validateMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }

  const normalized: IncomingMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const rec = item as Record<string, unknown>;
    if (rec.role !== "user" && rec.role !== "assistant") return null;
    const text = typeof rec.text === "string" ? rec.text.trim() : "";

    let image: IncomingImage | undefined;
    if (rec.image !== undefined && rec.image !== null) {
      if (typeof rec.image !== "object") return null;
      const img = rec.image as Record<string, unknown>;
      if (
        typeof img.mimeType !== "string" ||
        !ALLOWED_IMAGE_TYPES.has(img.mimeType) ||
        typeof img.data !== "string" ||
        img.data.length === 0
      ) {
        return null;
      }
      const approxBytes = Math.ceil((img.data.length * 3) / 4);
      if (approxBytes > MAX_IMAGE_BYTES) {
        return null;
      }
      image = { mimeType: img.mimeType, data: img.data };
    }

    if (!text && !image) continue;
    normalized.push({ role: rec.role, text, image });
  }

  return normalized.length > 0 ? normalized : null;
}

function buildInputSteps(messages: IncomingMessage[]): Array<UserStep | ModelStep> {
  return messages.map((msg) => {
    if (msg.role === "assistant") {
      return {
        type: "model_output" as const,
        content: [{ type: "text" as const, text: msg.text }],
      };
    }

    const content: Array<TextContentBlock | ImageContentBlock> = [];
    if (msg.image) {
      content.push({
        type: "image" as const,
        mime_type: msg.image.mimeType,
        data: msg.image.data,
      });
    }
    if (msg.text) {
      content.push({
        type: "text" as const,
        text: msg.text,
      });
    }

    return {
      type: "user_input" as const,
      content,
    };
  });
}

function writeSseEvent(res: express.Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

export const app = express();
app.use(express.json({ limit: "18mb" }));

// All /api/* routes are registered synchronously so serverless hosts (Vercel) can import `app` directly.
{

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Cached real-time check for Morocco National Football Team (Atlas Lions) match days
  let liveEventCache: {
    dateKey: string;
    expiresAt: number;
    data: { matchDay: boolean; title?: string; detail?: string };
  } | null = null;

  app.get("/api/live-event", async (_req, res) => {
    const today = new Date();
    const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    if (
      liveEventCache &&
      liveEventCache.dateKey === dateKey &&
      Date.now() < liveEventCache.expiresAt
    ) {
      res.json(liveEventCache.data);
      return;
    }

    if (!process.env.GEMINI_API_KEY || Date.now() < googleSearchCooldownUntil) {
      res.json({ matchDay: false });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Does the Morocco national football team (Atlas Lions, men's or women's senior team, or U23/AFCON/World Cup/friendly) have an official match scheduled on ${dateKey}? Use web search to verify carefully. Only return matchDay: true if Morocco actually plays on ${dateKey}. Keep title concise like "Morocco vs Senegal" and detail like "AFCON · Kickoff 20:00 GMT" if known.`,
        tools: [{ type: "google_search" }],
        generation_config: {
          thinking_level: "minimal",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              matchDay: { type: "boolean" },
              title: { type: "string" },
              detail: { type: "string" },
            },
            required: ["matchDay"],
          },
        },
        store: false,
      });

      const raw = (interaction.output_text || "").trim();
      const cleaned = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");
      const parsed = JSON.parse(cleaned) as {
        matchDay?: boolean;
        title?: string;
        detail?: string;
      };
      const data = {
        matchDay: Boolean(parsed?.matchDay),
        title: typeof parsed?.title === "string" ? parsed.title.trim().slice(0, 80) : undefined,
        detail: typeof parsed?.detail === "string" ? parsed.detail.trim().slice(0, 120) : undefined,
      };
      liveEventCache = {
        dateKey,
        expiresAt: Date.now() + 3 * 60 * 60 * 1000, // 3 hours
        data,
      };
      res.json(data);
    } catch {
      liveEventCache = {
        dateKey,
        expiresAt: Date.now() + 20 * 60 * 1000, // 20 min backoff
        data: { matchDay: false },
      };
      res.json({ matchDay: false });
    }
  });

  app.post("/api/tts", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        ok: false,
        error: "Najma Voice is not configured. Please check Settings > Secrets.",
      });
      return;
    }

    const body = (req.body ?? {}) as {
      text?: unknown;
      voice?: unknown;
      accent?: unknown;
      style?: unknown;
      lang?: unknown;
      personality?: unknown;
      fast?: unknown;
    };

    const fastMode = Boolean(body.fast);
    const rawText = typeof body.text === "string" ? body.text : "";
    const genText = cleanTextForSpeech(rawText);
    if (!genText) {
      res.status(400).json({ ok: false, error: "No text provided to speak." });
      return;
    }

    const requestedVoice = typeof body.voice === "string" ? body.voice : "Kore";
    const selectedVoice = GEMINI_VOICE_SET.has(requestedVoice) ? requestedVoice : "Kore";
    const accent = typeof body.accent === "string" ? body.accent : "auto";
    const styleKey = typeof body.style === "string" ? body.style : "natural";
    const fallbackLang = typeof body.lang === "string" ? body.lang : "en-US";
    const personality = typeof body.personality === "string" ? body.personality : "default";

    const targetLang = resolveSpeechLanguageCode(genText, accent, fallbackLang);
    const baseStyle = STYLE_PROMPTS[styleKey] || STYLE_PROMPTS.natural;
    const accentHint =
      accent === "auto"
        ? targetLang && ACCENT_STYLE_HINTS[targetLang]
          ? `${ACCENT_STYLE_HINTS[targetLang]}, automatically matching any multilingual switches naturally`
          : "automatically detect and speak in the exact language, regional dialect, and authentic native accent of the text seamlessly"
        : ACCENT_STYLE_HINTS[targetLang] || "";
    const personalityHint =
      personality === "creative"
        ? "slightly poetic and imaginative"
        : personality === "concise"
          ? "crisp and direct"
          : personality === "teacher"
            ? "patient and clear"
            : personality === "genius"
              ? "confident and articulate"
              : "";

    const namePronunciationHints: string[] = [
      "pronounce every personal name authentically in its native language without dropping consonants or syllables",
    ];
    if (/\byahya\b|يحيى|يَحْيَى/i.test(genText)) {
      namePronunciationHints.push(
        "CRITICAL NAME PRONUNCIATION: pronounce 'Yahya' authentically as Arabic 'يَحْيَى' (YAH-hya, clearly voicing the crisp breathy middle Arabic 'ḥ' /ħ/ consonant between the two syllables — NEVER say 'Yaya' or drop the middle 'h')"
      );
    }
    if (/\bnajma\b|نجمة|نَجْمَة/i.test(genText)) {
      namePronunciationHints.push(
        "pronounce 'Najma' authentically as Arabic 'نَجْمَة' (NAJ-ma, clear soft 'j' and crisp syllables)"
      );
    }
    if (/\b(hamza|ahmed|mahmoud|mohamed|mohammed|hassan|hicham|hajar|hanae|houd|taha|salah)\b/i.test(genText)) {
      namePronunciationHints.push(
        "clearly articulate the Arabic 'h'/'ḥ' consonant in Arabic names rather than softening or dropping it"
      );
    }
    if (/\b(khalid|khadija|kholoud|khawla|ghita|ghali|rachid|chaima|ayoub|youssef|soufiane|othmane|marwane|salma|imane|reda|badr|mehdi|zayd|amine|anass|ilyas|rayane|walid|karim|yassine|zakaria)\b/i.test(genText)) {
      namePronunciationHints.push(
        "pronounce Moroccan and Arabic names authentically with their true native vowels and consonants (e.g. crisp 'kh', 'gh', 'r', and 'j')"
      );
    }

    const genZDetected =
      accent === "auto" &&
      /\b(no cap|fr fr|fr|ong|lowkey|highkey|bet|slay|cooked|aura|rizz|goated|deadass|ngl|bussin|valid|periodt|ate that|its giving|it's giving|bruh|bestie|fam|sigma|skibidi)\b/i.test(
        genText
      );
    const stylePrompt = [
      baseStyle,
      "crystal-clear studio voice clarity, crisp articulation, clean consonants, natural lively pacing, zero mumbling or dead air",
      accentHint,
      genZDetected
        ? "casual, effortless, upbeat young Gen Z conversational delivery with natural rhythm"
        : "",
      personalityHint,
      ...namePronunciationHints,
    ]
      .filter(Boolean)
      .join(", ");

    const speechConfigEntry: Record<string, string> = {
      voice: selectedVoice,
    };
    if (targetLang) {
      speechConfigEntry.language = targetLang;
    }

    const availableModels = TTS_MODELS.filter(
      (m) => Date.now() >= (ttsModelCooldownUntil.get(m) ?? 0)
    );
    const modelsToTry =
      availableModels.length > 0 ? availableModels : [...TTS_MODELS];

    const attemptTimeoutMs = fastMode ? 12000 : 20000;
    let lastErr: unknown = null;

    for (const ttsModel of modelsToTry) {
      const maxAttempts = fastMode ? 1 : 2;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
        try {
          const ttsPromise = audioAi.interactions.create({
            model: ttsModel,
            input: [
              {
                type: "text",
                text: genText,
                annotations: [
                  {
                    type: "speech_metadata",
                    style: stylePrompt,
                  },
                ],
              },
            ] as never,
            response_format: { type: "audio" } as never,
            generation_config: {
              speech_config: [speechConfigEntry],
            } as never,
            store: false,
          });

          const interaction = await Promise.race([
            ttsPromise,
            new Promise<never>((_, reject) => {
              timeoutHandle = setTimeout(() => {
                reject(new Error("TTS_TIMEOUT"));
              }, attemptTimeoutMs);
            }),
          ]);
          if (timeoutHandle) clearTimeout(timeoutHandle);

          const audio = interaction.output_audio;
          if (!audio?.data) {
            lastErr = new Error("Empty voice audio returned");
            if (attempt < maxAttempts - 1) {
              await new Promise((r) => setTimeout(r, 700));
              continue;
            }
            break;
          }

          const mimeType = audio.mime_type || "audio/wav";
          res.json({
            ok: true,
            audioDataUrl: `data:${mimeType};base64,${audio.data}`,
            mimeType,
            voice: selectedVoice,
            language: targetLang,
          });
          return;
        } catch (err) {
          if (timeoutHandle) clearTimeout(timeoutHandle);
          lastErr = err;
          const msg = err instanceof Error ? err.message.toUpperCase() : "";
          const status =
            typeof err === "object" &&
            err !== null &&
            "status" in err &&
            typeof (err as { status?: unknown }).status === "number"
              ? (err as { status: number }).status
              : 0;
          const isRateLimit =
            status === 429 ||
            msg.includes("429") ||
            msg.includes("RESOURCE_EXHAUSTED") ||
            msg.includes("RATE LIMIT");
          if (isRateLimit) {
            // Cool down the rate-limited model and immediately try the next TTS model
            ttsModelCooldownUntil.set(ttsModel, Date.now() + 15 * 60_000);
            break;
          }
          if (msg === "TTS_TIMEOUT") {
            ttsModelCooldownUntil.set(ttsModel, Date.now() + 60_000);
            break;
          }
          const isTransient =
            status === 500 ||
            status === 502 ||
            status === 503 ||
            status === 504 ||
            msg.includes("UNAVAILABLE") ||
            msg.includes("DEADLINE");
          if (isTransient && attempt < maxAttempts - 1) {
            await new Promise((r) => setTimeout(r, 700));
            continue;
          }
          break;
        }
      }
    }

    console.error("[/api/tts] Voice error:", lastErr);
    const formatted = formatGeminiError(lastErr);
    res.status(formatted.status).json({
      ok: false,
      error: formatted.message,
    });
  });

  app.get("/api/slide-image", async (req, res) => {
    const rawQuery =
      typeof req.query.query === "string"
        ? req.query.query.trim()
        : typeof req.query.prompt === "string"
          ? req.query.prompt.trim()
          : "";
    if (!rawQuery) {
      res.status(400).json({ error: "Missing image query." });
      return;
    }

    const prompt = rawQuery.slice(0, 260);
    const imagenDataUrl = await tryGenerateWithImagen(prompt);
    if (imagenDataUrl) {
      res.json({ imageUrl: imagenDataUrl, imageSource: "imagen" });
      return;
    }

    const usedUrls = new Set<string>();
    const wikimediaDataUrl = await resolveWikimediaPhotoDataUrl(
      [prompt, extractKeywords(prompt)],
      usedUrls
    );
    if (!wikimediaDataUrl) {
      res.status(404).json({ error: "No matching photo found for this slide." });
      return;
    }

    res.json({ imageUrl: wikimediaDataUrl, imageSource: "wikimedia" });
  });

  app.post("/api/slides", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const body = (req.body ?? {}) as { prompt?: unknown };
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      res.status(400).json({ error: "Please enter a topic for your presentation." });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Create a clean, engaging PowerPoint presentation of 5 to 7 slides about: ${prompt}`,
        system_instruction: SLIDES_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: "minimal",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: {
                  type: "string",
                  description: "Clear, concise slide heading (4 to 9 words).",
                },
                bullets: {
                  type: "array",
                  items: { type: "string" },
                  description: "3 to 5 concise bullet points for the slide.",
                },
                imagePrompt: {
                  type: "string",
                  description: "Detailed visual prompt for a clean editorial photo with no text.",
                },
                searchQuery: {
                  type: "string",
                  description: "Short 2 to 4 word concrete keyword query for finding a real Wikimedia photo of this subject.",
                },
              },
              required: ["title", "bullets", "imagePrompt", "searchQuery"],
            },
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() ?? "";
      if (!rawText) {
        res.status(502).json({
          error: "Najma returned an empty presentation. Please try again.",
        });
        return;
      }

      let parsed: unknown;
      try {
        const cleaned = rawText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/\s*```$/, "")
          .trim();
        parsed = JSON.parse(cleaned);
      } catch {
        console.error("[/api/slides] Invalid JSON:", rawText.slice(0, 400));
        res.status(502).json({
          error: "Could not organize the presentation slides. Please try again.",
        });
        return;
      }

      if (!Array.isArray(parsed) || parsed.length === 0) {
        res.status(502).json({
          error: "Could not build valid presentation slides. Please try again.",
        });
        return;
      }

      const rawSlides = normalizeRawSlides(parsed, prompt);
      const slides = await resolveSlidesWithImages(rawSlides, prompt);

      res.json({ slides });
    } catch (err) {
      console.error("[/api/slides] Slide error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/chat", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const body = (req.body ?? {}) as ChatRequestBody;
    const messages = validateMessages(body.messages);
    if (!messages) {
      res.status(400).json({
        error: "Please provide at least one valid message.",
      });
      return;
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== "user") {
      res.status(400).json({
        error: "The latest message must be from the user.",
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.socket?.setNoDelay?.(true);

    let clientClosed = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    try {
      const steps = buildInputSteps(messages);
      const isSingleTurnSimple =
        steps.length === 1 &&
        steps[0].type === "user_input" &&
        steps[0].content.length === 1 &&
        steps[0].content[0].type === "text";

      const interactionInput = isSingleTurnSimple
        ? (steps[0].content[0] as TextContentBlock).text
        : steps;

      const clientSettings = (req.body as {
        settings?: {
          userName?: unknown;
          customInstructions?: unknown;
          personalityPreset?: unknown;
          responseStyle?: unknown;
          deepThinking?: unknown;
          imageStyle?: unknown;
          geminiAccent?: unknown;
          geminiStyle?: unknown;
          voiceChatMode?: unknown;
        };
      })?.settings;

      const voiceChatMode = Boolean(clientSettings?.voiceChatMode);

      const userName =
        typeof clientSettings?.userName === "string"
          ? clientSettings.userName.trim().slice(0, 60)
          : "";
      const customInstructions =
        typeof clientSettings?.customInstructions === "string"
          ? clientSettings.customInstructions.trim().slice(0, 1200)
          : "";
      const personalityPreset =
        typeof clientSettings?.personalityPreset === "string"
          ? clientSettings.personalityPreset
          : "default";
      const responseStyle =
        clientSettings?.responseStyle === "concise" ||
        clientSettings?.responseStyle === "teacher"
          ? clientSettings.responseStyle
          : "balanced";
      const geminiAccent =
        typeof clientSettings?.geminiAccent === "string"
          ? clientSettings.geminiAccent
          : "auto";
      const geminiStyle =
        typeof clientSettings?.geminiStyle === "string"
          ? clientSettings.geminiStyle
          : "natural";
      const imageStyle =
        clientSettings?.imageStyle === "3d" || clientSettings?.imageStyle === "illustration"
          ? clientSettings.imageStyle
          : "photo";

      const latestUserText = lastMessage.text || "";
      const explicitArtifactRequest = isArtifactRequest(latestUserText);
      const explicitVideoRequest = !explicitArtifactRequest && isVideoRequest(latestUserText);
      const explicitPdfRequest = !explicitArtifactRequest && !explicitVideoRequest && isPdfRequest(latestUserText);
      const explicitDeckRequest =
        !explicitArtifactRequest && !explicitVideoRequest && !explicitPdfRequest && isPresentationRequest(latestUserText);
      const isSpecialCreation = explicitArtifactRequest || explicitVideoRequest || explicitPdfRequest || explicitDeckRequest;

      // Always use fast minimal thinking for lag-free chatting;
      // only run Google Search when the prompt actually asks for live/current info.
      const canTryGoogleSearch =
        !isSpecialCreation &&
        needsWebSearch(latestUserText) &&
        Date.now() >= googleSearchCooldownUntil;

      const buildToolsList = (includeSearch: boolean) => {
        if (explicitArtifactRequest) {
          return [CREATE_ARTIFACT_TOOL];
        }
        if (explicitVideoRequest) {
          return [CREATE_VIDEO_TOOL];
        }
        if (explicitPdfRequest) {
          return [CREATE_PDF_TOOL];
        }
        if (explicitDeckRequest) {
          return [CREATE_PRESENTATION_TOOL];
        }
        const tools: Array<Record<string, unknown>> = [];
        if (includeSearch) {
          tools.push({ type: "google_search" });
        }
        return tools;
      };

      const extraRules: string[] = [];
      if (userName) {
        extraRules.push(`The user's name is ${userName}. Address them warmly by name when natural.`);
      }
      const personalityInstructions: Record<string, string> = {
        default: "Personality: Warm, balanced, articulate, and helpful.",
        concise: "Personality: Extremely concise, direct, and to the point. No unnecessary fluff.",
        teacher: "Personality: Patient, educational teacher. Break everything down step by step with clear analogies and examples.",
        creative: "Personality: Highly imaginative, poetic, vivid, and creative.",
        genius: "Personality: Supreme 'Beyond the Limits' genius level. Rigorous, mathematically precise, analytical, infallible, and deep.",
      };
      if (personalityInstructions[personalityPreset]) {
        extraRules.push(personalityInstructions[personalityPreset]);
      }
      const chatStyleInstructions: Record<string, string> = {
        natural: "Voice & cadence: Speak naturally like a warm, sharp, conversational partner — fluid rhythm, zero robotic stiffness.",
        warm: "Voice & cadence: Speak with genuine warmth, empathy, kindness, and an inviting tone.",
        energetic: "Voice & cadence: Speak with upbeat energy, enthusiasm, and playful spark.",
        calm: "Voice & cadence: Speak calmly, softly, and reassuringly with unhurried phrasing.",
        teacher: "Voice & cadence: Speak like a clear, encouraging, articulate mentor using approachable examples.",
        storyteller: "Voice & cadence: Speak expressively with vivid imagery and natural storytelling rhythm.",
      };
      if (chatStyleInstructions[geminiStyle]) {
        extraRules.push(chatStyleInstructions[geminiStyle]);
      }
      const accentToneInstructions: Record<string, string> = {
        "en-GB": "Dialect & phrasing: When writing in English, use natural British spelling and tasteful, warm British phrasing.",
        "en-US": "Dialect & phrasing: When writing in English, use natural, conversational American English.",
        "fr-FR": "Dialect & phrasing: When writing in French, use natural, fluid contemporary French.",
        "ar-MA": "Dialect & phrasing: When the user writes in Arabic or Darija (or asks for Moroccan style), weave in warm, authentic Moroccan Arabic (Darija) naturally.",
        "ar-EG": "Dialect & phrasing: When the user writes in Arabic, respond in warm, natural Egyptian Arabic style.",
      };
      if (accentToneInstructions[geminiAccent]) {
        extraRules.push(accentToneInstructions[geminiAccent]);
      }
      if (responseStyle === "concise") {
        extraRules.push("Response style: Be crisp, direct, and concise while staying accurate.");
      } else if (responseStyle === "teacher") {
        extraRules.push("Response style: Act like a warm step-by-step teacher using clear structure and practical examples.");
      }
      if (imageStyle !== "photo") {
        extraRules.push(`For generated visual prompts (slides, PDFs, videos), prefer a polished ${imageStyle} aesthetic.`);
      }
      if (voiceChatMode) {
        extraRules.push(
          "LIVE VOICE CHAT MODE (ACTIVE): The user is talking with you out loud right now. Start answering immediately in 1 to 3 crisp, natural, spoken sentences — warm, clear, fast, and conversational. Avoid markdown tables, bullet dumps, long lists, or emojis so your spoken voice sounds natural and effortless. If the user just asked to start voice chat, greet them warmly right away and ask what they'd like to talk about."
        );
      }
      if (customInstructions) {
        extraRules.push(`User Custom Instructions (follow carefully):\n${customInstructions}`);
      }

      const effectiveSystemInstruction =
        extraRules.length > 0
          ? `${SYSTEM_INSTRUCTION}\n\n${extraRules.join("\n\n")}`
          : SYSTEM_INSTRUCTION;

      const startStream = (includeSearch: boolean) => {
        const tools = buildToolsList(includeSearch);
        const generationConfig: Record<string, unknown> = {
          thinking_level: "minimal",
        };

        return ai.interactions.create({
          model: MODEL_NAME,
          input: interactionInput as never,
          system_instruction: effectiveSystemInstruction,
          ...(tools.length > 0 ? { tools: tools as never } : {}),
          generation_config: generationConfig as never,
          stream: true,
          store: false,
        });
      };

      let emittedText = false;
      const pendingToolCalls = new Map<
        number,
        { id: string; name: string; argsBuffer: string; initialArgs?: unknown }
      >();
      const codeCallIdsByIndex = new Map<number, string>();
      const sourcesByUrl = new Map<string, { url: string; title?: string }>();

      const addSource = (url?: string, title?: string) => {
        if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
          return;
        }
        if (!sourcesByUrl.has(url)) {
          sourcesByUrl.set(url, { url, title });
        }
      };

      const consumeStream = async (includeSearch: boolean) => {
        const stream = await startStream(includeSearch);
        for await (const event of stream) {
          if (clientClosed) {
            break;
          }

          if (event.event_type === "step.start" && event.step) {
            const stepType = event.step.type;
            const stepIndex = typeof event.index === "number" ? event.index : 0;

            if (stepType === "function_call") {
              pendingToolCalls.set(stepIndex, {
                id: event.step.id || "",
                name: event.step.name || "",
                argsBuffer: "",
                initialArgs: event.step.arguments,
              });
              if (event.step.name === "create_presentation") {
                writeSseEvent(res, {
                  type: "status",
                  message: "Designing your presentation…",
                });
              } else if (event.step.name === "create_pdf") {
                writeSseEvent(res, {
                  type: "status",
                  message: "Writing your illustrated PDF…",
                });
              } else if (event.step.name === "create_video") {
                writeSseEvent(res, {
                  type: "status",
                  message: "Scripting your slideshow video…",
                });
              } else if (event.step.name === "create_artifact") {
                writeSseEvent(res, {
                  type: "status",
                  message: "Building your interactive app…",
                });
              }
            } else if (stepType === "google_search_call") {
              writeSseEvent(res, {
                type: "status",
                message: "Searching the web…",
              });
            } else if (stepType === "code_execution_call") {
              if (event.step.id) {
                codeCallIdsByIndex.set(stepIndex, event.step.id);
              }
              writeSseEvent(res, {
                type: "status",
                message: "Verifying with Python…",
              });
            } else if (stepType === "google_search_result" && Array.isArray(event.step.result)) {
              for (const item of event.step.result as Array<{ url?: string; title?: string }>) {
                addSource(item?.url, item?.title);
              }
            }
            continue;
          }

          if (event.event_type === "step.delta" && event.delta) {
            const deltaType = event.delta.type;
            const stepIndex = typeof event.index === "number" ? event.index : 0;

            if (deltaType === "thought_summary") {
              const content = (event.delta as { content?: { type?: string; text?: string } }).content;
              if (content?.type === "text" && content.text) {
                writeSseEvent(res, { type: "thought", text: content.text });
              }
            } else if (deltaType === "text" && event.delta.text) {
              emittedText = true;
              writeSseEvent(res, { type: "delta", text: event.delta.text });
              const annotations = (event.delta as { annotations?: Array<{ type?: string; url?: string; title?: string }> }).annotations;
              if (Array.isArray(annotations)) {
                for (const ann of annotations) {
                  if (ann?.type === "url_citation") {
                    addSource(ann.url, ann.title);
                  }
                }
              }
            } else if (deltaType === "code_execution_call") {
              const args = (event.delta as { arguments?: { language?: string; code?: string } }).arguments;
              const code = args?.code;
              if (typeof code === "string" && code.trim()) {
                const callId = codeCallIdsByIndex.get(stepIndex) || `code-${stepIndex}`;
                writeSseEvent(res, {
                  type: "code_call",
                  id: callId,
                  language: args?.language || "python",
                  code,
                });
              }
            } else if (deltaType === "code_execution_result") {
              const rawResult = (event.delta as { result?: unknown; is_error?: boolean }).result;
              let output = "";
              if (typeof rawResult === "string") {
                output = rawResult;
              } else if (Array.isArray(rawResult)) {
                output = rawResult
                  .filter((b): b is { type?: string; text?: string } => Boolean(b && typeof b === "object"))
                  .map((b) => (b.type === "text" && b.text ? b.text : ""))
                  .join("\n");
              }
              const isError = Boolean((event.delta as { is_error?: boolean }).is_error);
              const callId =
                (event.delta as { call_id?: string }).call_id ||
                codeCallIdsByIndex.get(stepIndex - 1) ||
                `code-${stepIndex - 1}`;
              if (output) {
                writeSseEvent(res, {
                  type: "code_result",
                  id: callId,
                  output,
                  isError,
                });
              }
            } else if (
              deltaType === "arguments_delta" &&
              typeof event.delta.arguments === "string"
            ) {
              const call = pendingToolCalls.get(stepIndex);
              if (call) {
                call.argsBuffer += event.delta.arguments;
              }
            }
          }
        }
      };

      try {
        await consumeStream(canTryGoogleSearch);
      } catch (streamErr) {
        const msg = streamErr instanceof Error ? streamErr.message : String(streamErr);
        const status = (streamErr as { status?: number })?.status;
        const isQuotaError =
          status === 429 ||
          msg.includes("429") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.toLowerCase().includes("quota");

        if (canTryGoogleSearch && isQuotaError && !emittedText && !clientClosed) {
          console.warn(
            "[/api/chat] Google Search quota hit; continuing with deep thinking + Python code execution."
          );
          googleSearchCooldownUntil = Date.now() + 5 * 60_000;
          await consumeStream(false);
        } else {
          throw streamErr;
        }
      }

      if (sourcesByUrl.size > 0 && !clientClosed && !res.writableEnded) {
        writeSseEvent(res, {
          type: "sources",
          sources: Array.from(sourcesByUrl.values()).slice(0, 8),
        });
      }

      if (clientClosed) {
        return;
      }

      // Check if Gemini automatically triggered create_artifact
      const artifactCall = Array.from(pendingToolCalls.values()).find(
        (c) => c.name === "create_artifact"
      );

      if (artifactCall) {
        let args: Record<string, unknown> = {};
        if (artifactCall.argsBuffer.trim()) {
          try {
            args = JSON.parse(artifactCall.argsBuffer) as Record<string, unknown>;
          } catch (parseErr) {
            console.error("[/api/chat] Invalid artifact tool arguments JSON:", parseErr);
          }
        } else if (
          artifactCall.initialArgs &&
          typeof artifactCall.initialArgs === "object"
        ) {
          args = artifactCall.initialArgs as Record<string, unknown>;
        }

        const title =
          typeof args.title === "string" && args.title.trim()
            ? args.title.trim()
            : "Interactive Artifact";
        const code =
          typeof args.code === "string" && args.code.trim()
            ? args.code.trim()
            : "<html><body><h1>Interactive App</h1></body></html>";
        const introMessage =
          typeof args.introMessage === "string" && args.introMessage.trim()
            ? args.introMessage.trim()
            : `Here is **${title}**. You can play the game or test the interactive app live right below using the Preview and Code tabs!`;

        if (!clientClosed && !res.writableEnded) {
          if (!emittedText) {
            writeSseEvent(res, { type: "delta", text: introMessage });
            emittedText = true;
          }
          writeSseEvent(res, { type: "artifact", title, code, introMessage });
          writeSseEvent(res, { type: "done" });
          res.end();
        }
        return;
      }

      // Check if Gemini automatically triggered create_presentation
      const presentationCall = Array.from(pendingToolCalls.values()).find(
        (c) => c.name === "create_presentation"
      );

      if (presentationCall) {
        let args: Record<string, unknown> = {};
        if (presentationCall.argsBuffer.trim()) {
          try {
            args = JSON.parse(presentationCall.argsBuffer) as Record<string, unknown>;
          } catch (parseErr) {
            console.error("[/api/chat] Invalid tool arguments JSON:", parseErr);
          }
        } else if (
          presentationCall.initialArgs &&
          typeof presentationCall.initialArgs === "object"
        ) {
          args = presentationCall.initialArgs as Record<string, unknown>;
        }

        const topic =
          typeof args.topic === "string" && args.topic.trim()
            ? args.topic.trim()
            : lastMessage.text || "Presentation";
        const introMessage =
          typeof args.introMessage === "string" && args.introMessage.trim()
            ? args.introMessage.trim()
            : `Here is your presentation about **${topic}**. Preview each slide below and click **Download .pptx** whenever you're ready.`;

        let rawSlides: RawSlideInput[] = [];
        if (Array.isArray(args.slides) && args.slides.length > 0) {
          rawSlides = normalizeRawSlides(args.slides, topic);
        } else {
          // Graceful fallback if model only supplied the topic argument
          writeSseEvent(res, {
            type: "status",
            message: "Drafting slide outline…",
          });
          const fallbackDeck = await ai.interactions.create({
            model: MODEL_NAME,
            input: `Create a clean, engaging PowerPoint presentation of 5 to 7 slides about: ${topic}`,
            system_instruction: SLIDES_SYSTEM_INSTRUCTION,
            generation_config: { thinking_level: "minimal" },
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    bullets: { type: "array", items: { type: "string" } },
                    imagePrompt: { type: "string" },
                    searchQuery: { type: "string" },
                  },
                  required: ["title", "bullets", "imagePrompt", "searchQuery"],
                },
              },
            },
            store: false,
          });
          const fallbackRaw = fallbackDeck.output_text?.trim() ?? "";
          if (fallbackRaw) {
            const parsedFallback = JSON.parse(
              fallbackRaw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "").trim()
            );
            if (Array.isArray(parsedFallback)) {
              rawSlides = normalizeRawSlides(parsedFallback, topic);
            }
          }
        }

        if (rawSlides.length === 0) {
          writeSseEvent(res, {
            type: "error",
            message: "Could not build the slides for that topic. Please try again.",
          });
          res.end();
          return;
        }

        writeSseEvent(res, {
          type: "status",
          message: `Gathering photos for ${rawSlides.length} slides…`,
        });

        const slides = await resolveSlidesWithImages(
          rawSlides,
          topic,
          () => clientClosed
        );

        if (!clientClosed && !res.writableEnded) {
          if (!emittedText) {
            writeSseEvent(res, { type: "delta", text: introMessage });
            emittedText = true;
          }
          writeSseEvent(res, { type: "slides", topic, slides });
          writeSseEvent(res, { type: "done" });
          res.end();
        }
        return;
      }

      // Check if Gemini triggered create_pdf
      const pdfCall = Array.from(pendingToolCalls.values()).find(
        (c) => c.name === "create_pdf"
      );

      if (pdfCall) {
        let args: Record<string, unknown> = {};
        if (pdfCall.argsBuffer.trim()) {
          try {
            args = JSON.parse(pdfCall.argsBuffer) as Record<string, unknown>;
          } catch (parseErr) {
            console.error("[/api/chat] Invalid create_pdf JSON:", parseErr);
          }
        } else if (pdfCall.initialArgs && typeof pdfCall.initialArgs === "object") {
          args = pdfCall.initialArgs as Record<string, unknown>;
        }

        const title =
          typeof args.title === "string" && args.title.trim()
            ? args.title.trim()
            : lastMessage.text || "Illustrated Report";
        const subtitle =
          typeof args.subtitle === "string" && args.subtitle.trim()
            ? args.subtitle.trim()
            : "Prepared by Najma · Beyond the Limits";
        const introMessage =
          typeof args.introMessage === "string" && args.introMessage.trim()
            ? args.introMessage.trim()
            : `Here is your illustrated PDF report on **${title}**. Preview the sections below and click **Download .pdf** anytime.`;

        const rawSections = Array.isArray(args.sections) ? args.sections.slice(0, 6) : [];
        const normalizedSections = rawSections.map((item) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const heading =
            typeof rec.heading === "string" && rec.heading.trim()
              ? rec.heading.trim()
              : "Overview";
          const paragraphs = Array.isArray(rec.paragraphs)
            ? rec.paragraphs
                .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
                .map((p) => p.trim())
                .slice(0, 4)
            : [];
          const bullets = Array.isArray(rec.bullets)
            ? rec.bullets
                .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
                .map((b) => b.replace(/^[-•*]\s*/, "").trim())
                .slice(0, 6)
            : [];
          const imagePrompt =
            typeof rec.imagePrompt === "string" && rec.imagePrompt.trim()
              ? rec.imagePrompt.trim()
              : `${heading}, clean editorial photograph, natural lighting, no text`;
          const searchQuery =
            typeof rec.searchQuery === "string" && rec.searchQuery.trim()
              ? rec.searchQuery.trim()
              : extractKeywords(heading) || extractKeywords(title);
          return {
            heading,
            paragraphs:
              paragraphs.length > 0 ? paragraphs : [`Key insights about ${heading}.`],
            bullets,
            imagePrompt,
            searchQuery,
          };
        });

        if (normalizedSections.length === 0) {
          writeSseEvent(res, {
            type: "error",
            message: "Could not build the PDF sections for that topic. Please try again.",
          });
          res.end();
          return;
        }

        writeSseEvent(res, {
          type: "status",
          message: `Gathering photos for ${normalizedSections.length} PDF sections…`,
        });

        const visuals = await resolveVisualsForItems(
          normalizedSections.map((s) => ({
            headingOrTitle: s.heading,
            imagePrompt: s.imagePrompt,
            searchQuery: s.searchQuery,
          })),
          title,
          () => clientClosed
        );

        const sections = normalizedSections.map((s, idx) => ({
          ...s,
          imageUrl: visuals[idx]?.imageUrl || "",
          imageSource: visuals[idx]?.imageSource || "none",
        }));

        if (!clientClosed && !res.writableEnded) {
          if (!emittedText) {
            writeSseEvent(res, { type: "delta", text: introMessage });
            emittedText = true;
          }
          writeSseEvent(res, {
            type: "pdf",
            pdf: { title, subtitle, sections },
          });
          writeSseEvent(res, { type: "done" });
          res.end();
        }
        return;
      }

      // Check if Gemini triggered create_video
      const videoCall = Array.from(pendingToolCalls.values()).find(
        (c) => c.name === "create_video"
      );

      if (videoCall) {
        let args: Record<string, unknown> = {};
        if (videoCall.argsBuffer.trim()) {
          try {
            args = JSON.parse(videoCall.argsBuffer) as Record<string, unknown>;
          } catch (parseErr) {
            console.error("[/api/chat] Invalid create_video JSON:", parseErr);
          }
        } else if (videoCall.initialArgs && typeof videoCall.initialArgs === "object") {
          args = videoCall.initialArgs as Record<string, unknown>;
        }

        const title =
          typeof args.title === "string" && args.title.trim()
            ? args.title.trim()
            : lastMessage.text || "Animated Video";
        const requestedShort =
          args.format === "short" ||
          /\b(short|shorts|reel|reels|tiktok|vertical|9:16)\b/i.test(lastMessage.text || "");
        const format: "short" | "youtube" = requestedShort ? "short" : "youtube";
        const introMessage =
          typeof args.introMessage === "string" && args.introMessage.trim()
            ? args.introMessage.trim()
            : `Here is your **${format === "short" ? "YouTube Short (9:16)" : "YouTube Video (16:9)"}** studio project for **${title}**. Pick your style, voice effect, and captions below, then click **Generate Video**!`;

        const rawScenes = Array.isArray(args.scenes) ? args.scenes.slice(0, 6) : [];
        const normalizedScenes = rawScenes.map((item, idx) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const sceneTitle =
            typeof rec.title === "string" && rec.title.trim()
              ? rec.title.trim()
              : `Scene ${idx + 1}`;
          const narration =
            typeof rec.narration === "string" && rec.narration.trim()
              ? rec.narration.trim()
              : `Exploring ${sceneTitle}.`;
          const imagePrompt =
            typeof rec.imagePrompt === "string" && rec.imagePrompt.trim()
              ? rec.imagePrompt.trim()
              : `${sceneTitle}, widescreen documentary photograph, natural light, no text`;
          const searchQuery =
            typeof rec.searchQuery === "string" && rec.searchQuery.trim()
              ? rec.searchQuery.trim()
              : extractKeywords(sceneTitle) || extractKeywords(title);
          const durationSec =
            typeof rec.durationSec === "number" && rec.durationSec >= 3 && rec.durationSec <= 15
              ? Math.round(rec.durationSec)
              : Math.min(10, Math.max(5, Math.round(narration.split(/\s+/).length / 2.2)));
          return {
            title: sceneTitle,
            narration,
            imagePrompt,
            searchQuery,
            durationSec,
          };
        });

        if (normalizedScenes.length === 0) {
          writeSseEvent(res, {
            type: "error",
            message: "Could not build the video scenes for that topic. Please try again.",
          });
          res.end();
          return;
        }

        writeSseEvent(res, {
          type: "status",
          message: `Gathering photos for ${normalizedScenes.length} video scenes…`,
        });

        const visuals = await resolveVisualsForItems(
          normalizedScenes.map((s) => ({
            headingOrTitle: s.title,
            imagePrompt: s.imagePrompt,
            searchQuery: s.searchQuery,
          })),
          title,
          () => clientClosed
        );

        const scenes = normalizedScenes.map((s, idx) => ({
          ...s,
          imageUrl: visuals[idx]?.imageUrl || "",
          imageSource: visuals[idx]?.imageSource || "none",
        }));

        if (!clientClosed && !res.writableEnded) {
          if (!emittedText) {
            writeSseEvent(res, { type: "delta", text: introMessage });
            emittedText = true;
          }
          writeSseEvent(res, {
            type: "video",
            video: { title, format, scenes },
          });
          writeSseEvent(res, { type: "done" });
          res.end();
        }
        return;
      }

      if (!clientClosed && !res.writableEnded) {
        if (!emittedText) {
          writeSseEvent(res, {
            type: "error",
            message: "No response text was returned by Najma. Please try again.",
          });
        } else {
          writeSseEvent(res, { type: "done" });
        }
        res.end();
      }
    } catch (err) {
      console.error("[/api/chat] Gemini error:", err);
      if (!clientClosed && !res.writableEnded) {
        const formatted = formatGeminiError(err);
        writeSseEvent(res, { type: "error", message: formatted.message });
        res.end();
      }
    }
  });

}

export default app;
