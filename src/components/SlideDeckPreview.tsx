import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Presentation,
  RefreshCw,
} from "lucide-react";
import type { PptxTheme, SlideDeck, SlideItem } from "../types";
import {
  downloadSlideDeckPptx,
  fetchSlideImageFromServer,
} from "../lib/pptx";
import { NajmaMark } from "./NajmaMark";

interface SlideImageFrameProps {
  slide: SlideItem;
  isCover: boolean;
}

function SlideImageFrame({ slide, isCover }: SlideImageFrameProps) {
  const initialSrc =
    slide.imageUrl && slide.imageUrl.startsWith("data:image/")
      ? slide.imageUrl
      : "";

  const [src, setSrc] = useState<string>(initialSrc);
  const [loading, setLoading] = useState(false);

  const handleFetchPhoto = async () => {
    setLoading(true);
    const dataUrl = await fetchSlideImageFromServer(slide);
    if (dataUrl) {
      setSrc(dataUrl);
    }
    setLoading(false);
  };

  return (
    <div
      className={`relative w-full h-full min-h-[168px] rounded-xl overflow-hidden border ${
        isCover
          ? "border-[#D4AF37]/60 bg-[#0F3D68]"
          : "border-[#D4AF37]/38 bg-[#F4EFE4]"
      }`}
    >
      {src ? (
        <img
          src={src}
          alt={slide.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-4 text-center ${
            isCover
              ? "bg-gradient-to-br from-[#1d4276] to-[#0f2442] text-[#dce7f5]"
              : "bg-gradient-to-br from-[#edf3fa] to-[#dce8f5] text-[#284266]"
          }`}
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin opacity-80" />
              <span className="text-[11px]">Finding photo…</span>
            </>
          ) : (
            <>
              <NajmaMark size={30} className="opacity-85" />
              <p className="text-[11px] leading-snug max-w-[180px] opacity-85">
                No photo attached for this slide.
              </p>
              <button
                type="button"
                onClick={() => void handleFetchPhoto()}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  isCover
                    ? "bg-white/15 hover:bg-white/25 text-white border border-[#c79f4b]/40"
                    : "bg-white hover:bg-[#f2f6fb] text-[#16335c] border border-[#1d4276]/15"
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Find photo</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

interface SlideDeckPreviewProps {
  deck: SlideDeck;
  pptxTheme?: PptxTheme;
}

export function SlideDeckPreview({ deck, pptxTheme = "royal-fez" }: SlideDeckPreviewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const slides = deck.slides;
  const total = slides.length;
  const safeIndex = Math.min(activeIndex, Math.max(0, total - 1));
  const current = slides[safeIndex];
  const isCover = safeIndex === 0;

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadSlideDeckPptx(deck, pptxTheme);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : "Could not build the PowerPoint file. Please try again."
      );
    } finally {
      setDownloading(false);
    }
  };

  if (!current) return null;

  const hasImagen = slides.some((s) => s.imageSource === "imagen");
  const hasWikimedia = slides.some((s) => s.imageSource === "wikimedia");
  const sourceLabel = hasImagen
    ? "Imagen visuals"
    : hasWikimedia
      ? "Wikimedia Commons photos"
      : "Widescreen 16:9";

  return (
    <div className="w-full space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Presentation className="w-4 h-4 text-[#ab8434] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-[1.05rem] font-medium text-[#11243f] truncate leading-snug">
              {slides[0]?.title || deck.topic}
            </h3>
            <p className="text-xs text-[#607590] tabular-nums">
              {total} slides
              <span aria-hidden="true" className="mx-1.5">·</span>
              {sourceLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="najma-btn-glow inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#0F3D68] hover:bg-[#164E82] border border-[#D4AF37]/45 disabled:opacity-70 text-[#FDFBF7] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_-4px_rgba(15,61,104,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
        >
          {downloading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Building .pptx…</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5 text-[#E8CF72]" />
              <span>Download .pptx</span>
            </>
          )}
        </button>
      </div>

      {downloadError && (
        <p className="text-xs text-[#C85A32]" role="alert">
          {downloadError}
        </p>
      )}

      <div
        className={`relative rounded-2xl overflow-hidden border transition-colors ${
          isCover
            ? "bg-[#0F3D68] border-[#D4AF37]/60 text-[#FDFBF7]"
            : "bg-[#FDFBF7] border-[#D4AF37]/45 text-[#12263A]"
        } shadow-[0_14px_34px_-18px_rgba(9,38,66,0.3)]`}
      >
        {!isCover && (
          <div className="h-[3px] w-full bg-[#0F3D68] flex">
            <div className="h-full w-24 bg-[#D4AF37]" />
            <div className="h-full w-10 bg-[#0B6E4F]" />
            <div className="h-full w-6 bg-[#C85A32]" />
          </div>
        )}

        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch min-h-[250px]">
          <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
            <div>
              {isCover ? (
                <div className="w-10 h-[3px] bg-[#c79f4b] mb-3.5" />
              ) : (
                <p className="text-[11px] font-medium text-[#ab8434] tabular-nums mb-1.5">
                  Slide {safeIndex + 1} of {total}
                </p>
              )}

              <h4
                className={`font-display leading-tight tracking-[-0.015em] ${
                  isCover
                    ? "text-[1.45rem] sm:text-[1.65rem] font-medium text-white"
                    : "text-[1.22rem] sm:text-[1.32rem] font-medium text-[#16335c]"
                }`}
                style={{ textWrap: "balance" }}
              >
                {current.title}
              </h4>

              <ul className="mt-3.5 space-y-2">
                {current.bullets.map((bullet, bIdx) => (
                  <li
                    key={bIdx}
                    className={`flex items-start gap-2.5 text-[0.86rem] leading-relaxed ${
                      isCover ? "text-[#e1ebf7]" : "text-[#253954]"
                    }`}
                  >
                    <span
                      className="mt-[0.52em] w-1.5 h-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: isCover ? "#d9b86c" : "#ab8434",
                      }}
                      aria-hidden="true"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between pt-2 text-[11px] tabular-nums">
              <span className={isCover ? "text-[#d9b86c] font-display" : "text-[#637790]"}>
                {isCover ? "Najma" : slides[0]?.title || deck.topic}
              </span>
              <span className={isCover ? "text-[#b6c8df]" : "text-[#637790]"}>
                {String(safeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col">
            <div className="flex-1 aspect-[4/3] md:aspect-auto">
              <SlideImageFrame
                key={`${safeIndex}-${current.title}`}
                slide={current}
                isCover={isCover}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto najma-scroll pb-0.5 min-w-0">
          {slides.map((s, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                title={s.title}
                className={`najma-btn-glow-soft px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC] ${
                  active
                    ? "bg-[#0F3D68] border border-[#D4AF37]/50 text-[#FDFBF7]"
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
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            disabled={safeIndex === 0}
            aria-label="Previous slide"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveIndex((i) => Math.min(total - 1, i + 1))}
            disabled={safeIndex === total - 1}
            aria-label="Next slide"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
