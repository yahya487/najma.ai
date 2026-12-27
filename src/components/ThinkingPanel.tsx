import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Code2, Sparkles } from "lucide-react";
import type { CodeExecutionStep } from "../types";

interface ThinkingPanelProps {
  thinking?: string;
  codeSteps?: CodeExecutionStep[];
  isStreaming?: boolean;
  liveStatus?: string | null;
}

/**
 * Collapsible "View Najma's Thinking" dropdown showing Najma's reasoning summary
 * and any Python code executed behind the scenes to verify math or logic.
 */
export function ThinkingPanel({
  thinking,
  codeSteps,
  isStreaming = false,
  liveStatus = null,
}: ThinkingPanelProps) {
  const [open, setOpen] = useState(false);

  const hasThinking = Boolean(thinking && thinking.trim().length > 0);
  const hasCode = Boolean(codeSteps && codeSteps.length > 0);
  if (!hasThinking && !hasCode) return null;

  const isStillReasoning = isStreaming && Boolean(liveStatus);
  const summaryMeta: string[] = [];
  if (hasCode) {
    summaryMeta.push(
      codeSteps!.length === 1
        ? "Python verified"
        : `${codeSteps!.length} Python checks`
    );
  }

  return (
    <div className="mb-3 rounded-xl border border-[#D4AF37]/38 bg-[#FAF6EC]/85 overflow-hidden transition-colors">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs text-[#0F3D68] hover:bg-[#FAF4E0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6050DC]"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#A6831E] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#A6831E] shrink-0" />
          )}
          {isStillReasoning ? (
            <Sparkles className="w-3.5 h-3.5 text-[#6050DC] shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6E4F] shrink-0" />
          )}
          <span className="font-medium truncate">
            {isStillReasoning
              ? liveStatus
              : open
                ? "Hide Najma's Thinking"
                : "View Najma's Thinking"}
          </span>
          {summaryMeta.length > 0 && (
            <span className="text-[#5C7086] truncate hidden sm:inline">
              <span aria-hidden="true" className="mx-1.5">·</span>
              {summaryMeta.join(" · ")}
            </span>
          )}
        </div>
      </button>

      {open && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-[#D4AF37]/25 space-y-3 text-[0.82rem] leading-relaxed text-[#2C4259]">
          {hasThinking && (
            <div className="whitespace-pre-wrap break-words font-normal text-[#30465E]">
              {thinking!.trim()}
            </div>
          )}

          {hasCode && (
            <div className="space-y-2.5">
              {codeSteps!.map((step, idx) => (
                <div
                  key={step.id || idx}
                  className="rounded-lg overflow-hidden border border-[#D4AF37]/30 bg-[#092642] text-[#EDF3F8]"
                >
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0F3D68] border-b border-[#D4AF37]/20 text-[11px] font-mono text-[#E8CF72]">
                    <Code2 className="w-3 h-3 shrink-0" />
                    <span className="lowercase">{step.language || "python"}</span>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span className="text-[#DCE7F2] font-sans">
                      Verification check {idx + 1}
                    </span>
                  </div>
                  <pre className="p-3 overflow-x-auto najma-scroll text-[0.76rem] leading-relaxed font-mono">
                    <code>{step.code}</code>
                  </pre>
                  {step.output !== undefined && step.output !== "" && (
                    <div
                      className={`px-3 py-2 border-t text-[0.76rem] font-mono whitespace-pre-wrap break-words ${
                        step.isError
                          ? "border-[#C85A32]/40 bg-[#2E1610] text-[#F5B8A1]"
                          : "border-[#0B6E4F]/40 bg-[#061D33] text-[#9BE3C9]"
                      }`}
                    >
                      <span className="block text-[10px] font-sans opacity-75 mb-0.5">
                        {step.isError ? "Execution error" : "Verified output"}
                      </span>
                      {step.output.trim()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
