import { useState } from "react";
import { Code, Eye, Download, Copy, Check, Sparkles } from "lucide-react";
import type { ArtifactDoc } from "../types";

interface ArtifactCardProps {
  artifact: ArtifactDoc;
}

export function ArtifactCard({ artifact }: ArtifactCardProps) {
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);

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

  return (
    <div className="my-3 rounded-2xl border border-[#D4AF37]/50 bg-white shadow-[0_12px_32px_rgba(15,61,104,0.12)] overflow-hidden">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#0F3D68] to-[#164E82] text-[#FDFBF7]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center border border-[#D4AF37]/50">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold tracking-wide">
              {artifact.title}
            </h4>
            <p className="text-[10px] text-[#E8CF72] uppercase tracking-wider font-medium">
              Interactive Artifact &bull; Claude Style
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Tab switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-black/25 border border-white/15">
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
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
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                tab === "code"
                  ? "bg-[#D4AF37] text-[#091829] shadow-sm font-semibold"
                  : "text-[#FDFBF7]/80 hover:text-white"
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            title="Download HTML file"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium text-[#FDFBF7] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#E8CF72]" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* Content body */}
      <div className="relative bg-[#091829] min-h-[380px] sm:min-h-[440px] flex flex-col">
        {tab === "preview" ? (
          <div className="flex-1 w-full h-[400px] sm:h-[460px] bg-white relative">
            <iframe
              srcDoc={artifact.code}
              title={artifact.title}
              sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
              className="w-full h-full border-0 bg-white"
            />
          </div>
        ) : (
          <div className="flex-1 p-4 bg-[#0A1B31] text-[#EAE6DC] font-mono text-xs overflow-auto max-h-[460px]">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#164E82] hover:bg-[#1D5E9E] border border-[#D4AF37]/40 text-[#FDFBF7] text-xs font-sans cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5 text-[#E8CF72]" />}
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
}
