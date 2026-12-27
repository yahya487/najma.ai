import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { PdfDocument, PdfSection } from "../types";
import {
  downloadPdfDocument,
  fetchSectionImageFromServer,
} from "../lib/pdf";
import { NajmaMark } from "./NajmaMark";

interface SectionImageFrameProps {
  section: PdfSection;
  isCover?: boolean;
}

function SectionImageFrame({ section, isCover = false }: SectionImageFrameProps) {
  const initialSrc =
    section.imageUrl && section.imageUrl.startsWith("data:image/")
      ? section.imageUrl
      : "";
  const [src, setSrc] = useState(initialSrc);
  const [loading, setLoading] = useState(false);

  const handleFetch = async () => {
    setLoading(true);
    const dataUrl = await fetchSectionImageFromServer(section);
    if (dataUrl) setSrc(dataUrl);
    setLoading(false);
  };

  return (
    <div
      className={`relative w-full h-full min-h-[170px] rounded-xl overflow-hidden border ${
        isCover
          ? "border-[#D4AF37]/60 bg-[#0F3D68]"
          : "border-[#D4AF37]/38 bg-[#F4EFE4]"
      }`}
    >
      {src ? (
        <img
          src={src}
          alt={section.heading}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center ${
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
              <NajmaMark size={28} className="opacity-85" />
              <button
                type="button"
                onClick={() => void handleFetch()}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  isCover
                    ? "bg-white/15 hover:bg-white/25 text-white border border-[#D4AF37]/45"
                    : "bg-white hover:bg-[#f2f6fb] text-[#0F3D68] border border-[#0F3D68]/15"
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

interface PdfPreviewCardProps {
  doc: PdfDocument;
}

export function PdfPreviewCard({ doc }: PdfPreviewCardProps) {
  // 0 = cover page, 1..N = sections
  const [pageIdx, setPageIdx] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sections = doc.sections;
  const totalPages = sections.length + 1;
  const safeIdx = Math.min(pageIdx, Math.max(0, totalPages - 1));
  const isCover = safeIdx === 0;
  const currentSection = isCover ? null : sections[safeIdx - 1];
  const heroSection = sections.find((s) => s.imageUrl) || sections[0];

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    try {
      await downloadPdfDocument(doc);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not build the PDF file. Please try again."
      );
    } finally {
      setDownloading(false);
    }
  };

  if (sections.length === 0) return null;

  return (
    <div className="w-full space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileText className="w-4 h-4 text-[#0B6E4F] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-[1.05rem] font-medium text-[#11243f] truncate leading-snug">
              {doc.title}
            </h3>
            <p className="text-xs text-[#607590] tabular-nums">
              Illustrated PDF
              <span aria-hidden="true" className="mx-1.5">·</span>
              {sections.length} sections
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="najma-btn-glow inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#0D825D] border border-[#D4AF37]/50 disabled:opacity-70 text-[#FDFBF7] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_-4px_rgba(11,110,79,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
        >
          {downloading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Building .pdf…</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5 text-[#E8CF72]" />
              <span>Download .pdf</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-[#C85A32]" role="alert">
          {error}
        </p>
      )}

      <div
        className={`relative rounded-2xl overflow-hidden border transition-colors ${
          isCover
            ? "bg-[#0F3D68] border-[#D4AF37]/65 text-[#FDFBF7]"
            : "bg-[#FDFBF7] border-[#D4AF37]/45 text-[#12263A]"
        } shadow-[0_14px_34px_-18px_rgba(9,38,66,0.28)]`}
      >
        {!isCover && (
          <div className="h-[3px] w-full bg-[#0F3D68] flex">
            <div className="h-full w-24 bg-[#D4AF37]" />
            <div className="h-full w-10 bg-[#0B6E4F]" />
            <div className="h-full w-6 bg-[#C85A32]" />
          </div>
        )}

        {isCover ? (
          <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch min-h-[250px]">
            <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
              <div>
                <div className="flex items-center gap-1.5 mb-3.5">
                  <span className="w-10 h-[3px] bg-[#D4AF37]" />
                  <span className="w-4 h-[3px] bg-[#0B6E4F]" />
                  <span className="w-2.5 h-[3px] bg-[#C85A32]" />
                </div>
                <p className="text-[10.5px] tracking-[0.14em] uppercase text-[#E8CF72] font-medium mb-2">
                  Cover Page
                </p>
                <h4
                  className="font-display text-[1.45rem] sm:text-[1.68rem] font-medium text-white leading-tight tracking-[-0.015em]"
                  style={{ textWrap: "balance" }}
                >
                  {doc.title}
                </h4>
                {doc.subtitle && (
                  <p className="mt-3 text-[0.88rem] leading-relaxed text-[#DDE8F6]">
                    {doc.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 text-[11px] tabular-nums">
                <span className="text-[#E8CF72] font-display">
                  Najma · Beyond the Limits
                </span>
                <span className="text-[#B6C8DF]">{sections.length} sections</span>
              </div>
            </div>

            {heroSection && (
              <div className="md:col-span-5 flex flex-col">
                <div className="flex-1 aspect-[4/3] md:aspect-auto">
                  <SectionImageFrame
                    key={`cover-${heroSection.heading}`}
                    section={heroSection}
                    isCover
                  />
                </div>
              </div>
            )}
          </div>
        ) : currentSection ? (
          <div className="p-5 sm:p-6 space-y-4 min-h-[250px]">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-7 space-y-2.5 min-w-0">
                <p className="text-[10.5px] font-semibold tracking-[0.1em] uppercase text-[#A6831E] tabular-nums">
                  Section {String(safeIdx).padStart(2, "0")}
                </p>
                <h4 className="font-display text-[1.24rem] font-medium text-[#0F3D68] leading-snug">
                  {currentSection.heading}
                </h4>
                <div className="space-y-2 text-[0.86rem] leading-relaxed text-[#253954]">
                  {currentSection.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                {currentSection.bullets && currentSection.bullets.length > 0 && (
                  <ul className="pt-1 space-y-1.5">
                    {currentSection.bullets.map((bullet, bIdx) => (
                      <li
                        key={bIdx}
                        className="flex items-start gap-2 text-[0.84rem] leading-relaxed text-[#253954]"
                      >
                        <span
                          className="mt-[0.55em] w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="md:col-span-5">
                <div className="aspect-[4/3]">
                  <SectionImageFrame
                    key={`sec-${safeIdx}-${currentSection.heading}`}
                    section={currentSection}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#D4AF37]/25 text-[11px] text-[#607590] tabular-nums">
              <span>{doc.title}</span>
              <span>
                Section {safeIdx} of {sections.length}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto najma-scroll pb-0.5 min-w-0">
          <button
            type="button"
            onClick={() => setPageIdx(0)}
            className={`najma-btn-glow-soft px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC] ${
              isCover
                ? "bg-[#0F3D68] border border-[#D4AF37]/50 text-[#FDFBF7]"
                : "bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] text-[#4B617A] border border-[#D4AF37]/28"
            }`}
          >
            Cover
          </button>
          {sections.map((s, idx) => {
            const target = idx + 1;
            const active = target === safeIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setPageIdx(target)}
                title={s.heading}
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
            onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
            disabled={safeIdx === 0}
            aria-label="Previous PDF section"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPageIdx((i) => Math.min(totalPages - 1, i + 1))}
            disabled={safeIdx === totalPages - 1}
            aria-label="Next PDF section"
            className="najma-btn-glow-soft w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#FDFBF7]/85 hover:bg-[#FAF4E0] border border-[#D4AF37]/30 text-[#0F3D68] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
