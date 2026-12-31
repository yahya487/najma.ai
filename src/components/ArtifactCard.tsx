import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Code,
  Copy,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { ArtifactDoc } from "../types";

interface ArtifactCardProps {
  artifact: ArtifactDoc;
}

export function ArtifactCard({ artifact }: ArtifactCardProps) {
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [isPortalFullscreen, setIsPortalFullscreen] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const isFullscreen = isNativeFullscreen || isPortalFullscreen;

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = document.fullscreenElement === rootRef.current;
      setIsNativeFullscreen(active);
      if (active) {
        setTimeout(() => iframeRef.current?.focus(), 60);
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isPortalFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsPortalFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => iframeRef.current?.focus(), 60);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [isPortalFullscreen]);

  const handleToggleFullscreen = async () => {
    if (isNativeFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        setIsNativeFullscreen(false);
      }
      return;
    }

    if (isPortalFullscreen) {
      setIsPortalFullscreen(false);
      return;
    }

    // Prefer native browser Fullscreen API so live game state stays intact without reloading
    const el = rootRef.current;
    if (el && typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
        if (document.fullscreenElement === el) {
          return;
        }
      } catch {
        // Blocked in sandboxed iframe preview — fall back to full-viewport portal overlay
      }
    }

    setIsPortalFullscreen(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownload = () => {
    const blob = new Blob([artifact.code], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${artifact.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderCard = (expandedInPortal: boolean) => (
    <div
      ref={expandedInPortal ? undefined : rootRef}
      className={
        expandedInPortal
          ? "fixed inset-0 z-[90] flex flex-col bg-[#091829]"
          : isNativeFullscreen
            ? "flex flex-col w-screen h-screen bg-[#091829]"
            : "my-3 rounded-2xl border border-[#D4AF37]/50 bg-white shadow-[0_12px_32px_rgba(15,61,104,0.12)] overflow-hidden"
      }
    >
      {/* Header bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#0F3D68] to-[#164E82] text-[#FDFBF7] shrink-0 ${
          isFullscreen ? "px-4 py-2 border-b border-[#D4AF37]/35" : "px-4 py-3"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center border border-[#D4AF37]/50 shrink-0">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-bold tracking-wide truncate">
              {artifact.title}
            </h4>
            {!isFullscreen && (
              <p className="text-[10px] text-[#E8CF72] uppercase tracking-wider font-medium">
                Interactive Game &amp; App
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Tab switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-black/25 border border-white/15">
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                tab === "preview"
                  ? "bg-[#D4AF37] text-[#091829] shadow-sm font-semibold"
                  : "text-[#FDFBF7]/80 hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("code")}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                tab === "code"
                  ? "bg-[#D4AF37] text-[#091829] shadow-sm font-semibold"
                  : "text-[#FDFBF7]/80 hover:text-white"
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>
          </div>

          {tab === "preview" && (
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Restart game"
              aria-label="Restart game"
              className="inline-flex items-center justify-center w-7 h-7 sm:w-auto sm:h-auto sm:px-2 sm:py-1 gap-1 rounded-lg bg-white/12 hover:bg-white/22 border border-white/20 text-xs font-medium text-[#FDFBF7] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#E8CF72]" />
              <span className="hidden md:inline">Restart</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? "Exit full screen (Esc)" : "Play in full screen"}
            aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
              isFullscreen
                ? "bg-[#D4AF37] hover:bg-[#E5C14F] border-[#E8CF72] text-[#091829]"
                : "bg-white/18 hover:bg-white/28 border-[#E8CF72]/55 text-[#FDFBF7]"
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#E8CF72]" />
                <span className="hidden sm:inline">Full screen</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="Download HTML file"
            aria-label="Download HTML file"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium text-[#FDFBF7] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#E8CF72]" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* Content body */}
      <div
        className={`relative bg-[#091829] flex flex-col ${
          isFullscreen ? "flex-1 min-h-0" : "min-h-[380px] sm:min-h-[440px]"
        }`}
      >
        {tab === "preview" ? (
          <div
            className={`flex-1 w-full bg-white relative ${
              isFullscreen ? "h-full min-h-0" : "h-[400px] sm:h-[460px]"
            }`}
          >
            <iframe
              key={reloadKey}
              ref={iframeRef}
              srcDoc={artifact.code}
              title={artifact.title}
              allow="fullscreen; autoplay"
              allowFullScreen
              sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
              className="w-full h-full border-0 bg-white block"
            />
          </div>
        ) : (
          <div
            className={`flex-1 p-4 bg-[#0A1B31] text-[#EAE6DC] font-mono text-xs overflow-auto ${
              isFullscreen ? "h-full max-h-none" : "max-h-[460px]"
            }`}
          >
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#164E82] hover:bg-[#1D5E9E] border border-[#D4AF37]/40 text-[#FDFBF7] text-xs font-sans cursor-pointer transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#E8CF72]" />
                )}
                <span>{copied ? "Copied!" : "Copy Code"}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap leading-relaxed">
              <code>{artifact.code}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );

  if (isPortalFullscreen) {
    return (
      <>
        <div className="my-3 rounded-2xl border border-[#D4AF37]/40 bg-[#091829]/90 px-4 py-6 text-center text-xs text-[#E8CF72]">
          Playing <span className="font-semibold text-[#FDFBF7]">{artifact.title}</span> in full screen…
        </div>
        {createPortal(renderCard(true), document.body)}
      </>
    );
  }

  return renderCard(false);
}
