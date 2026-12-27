import { useMemo, useState } from "react";
import { Download, MessageSquare, Plus, Search, Trash2, X } from "lucide-react";
import type { Conversation } from "../types";
import { formatRelativeDate } from "../lib/storage";

interface ConversationDrawerProps {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onExport: (conversation: Conversation) => void;
  birthdayPreviewActive?: boolean;
  onToggleBirthdayPreview?: () => void;
}

export function ConversationDrawer({
  open,
  onClose,
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onDelete,
  onExport,
  birthdayPreviewActive = false,
  onToggleBirthdayPreview,
}: ConversationDrawerProps) {
  const [query, setQuery] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex" role="dialog" aria-modal="true" aria-label="Conversations">
      {/* Soft backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close conversations"
        className="fixed inset-0 bg-[#092642]/30 backdrop-blur-[2px] cursor-default"
      />

      {/* Frosted warm ivory drawer panel */}
      <aside className="relative z-10 flex flex-col w-[300px] max-w-[85vw] h-full bg-[#FDFBF7]/94 backdrop-blur-2xl border-r border-[#D4AF37]/50 shadow-[20px_0_50px_-20px_rgba(9,38,66,0.3)] animate-najma-enter">
        <div className="flex items-center justify-between px-4 h-16 border-b border-[#D4AF37]/30 shrink-0">
          <h2 className="font-display text-lg font-medium text-[#0F3D68]">
            Conversations
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="najma-btn-glow-soft w-9 h-9 inline-flex items-center justify-center rounded-xl text-[#4B617A] hover:text-[#0F3D68] hover:bg-[#FAF4E0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 space-y-2.5 border-b border-[#D4AF37]/22 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="najma-btn-glow w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#0F3D68] hover:bg-[#164E82] border border-[#D4AF37]/40 text-[#FDFBF7] text-sm font-medium cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <Plus className="w-4 h-4 text-[#E8CF72]" />
            <span>New chat</span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#758496] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats…"
              aria-label="Search conversations"
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#F4EFE4] border border-[#D4AF37]/30 text-sm text-[#12263A] placeholder:text-[#7F8B96] focus:outline-none focus:border-[#D4AF37]/80 focus:bg-[#FDFBF7] transition-colors"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto najma-scroll p-2.5 space-y-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <MessageSquare className="w-6 h-6 mx-auto mb-2.5 text-[#A6831E]/70" />
              <p className="text-sm text-[#546985]">
                {query.trim() ? "No matching conversations." : "Your conversations will appear here."}
              </p>
            </div>
          ) : (
            filtered.map((conv) => {
              const active = conv.id === activeId;
              const confirmingDelete = pendingDeleteId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={`group rounded-xl transition-colors ${
                    active
                      ? "bg-[#E4EEF6] border border-[#D4AF37]/50"
                      : "hover:bg-[#FAF4E0]/70 border border-transparent"
                  }`}
                >
                  {confirmingDelete ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <span className="text-xs text-[#A64623] font-medium">
                        Delete this chat?
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(conv.id);
                            setPendingDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#C85A32] hover:bg-[#A64623] text-white text-xs font-medium cursor-pointer transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="px-2 py-1 rounded-md text-[#4B617A] hover:bg-[#EAE3D5] text-xs cursor-pointer transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 pr-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(conv.id);
                          onClose();
                        }}
                        className="flex-1 min-w-0 text-left px-3 py-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6050DC] rounded-xl"
                      >
                        <p className="text-sm font-medium text-[#0F3D68] truncate">
                          {conv.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#68798C] tabular-nums">
                          {formatRelativeDate(conv.updatedAt)}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          {conv.messages.length} {conv.messages.length === 1 ? "msg" : "msgs"}
                        </p>
                      </button>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() => onExport(conv)}
                          title="Export as Markdown"
                          aria-label={`Export ${conv.title}`}
                          className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#566C85] hover:text-[#0F3D68] hover:bg-white/80 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(conv.id)}
                          title="Delete conversation"
                          aria-label={`Delete ${conv.title}`}
                          className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#566C85] hover:text-[#C85A32] hover:bg-[#FAECE6] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {onToggleBirthdayPreview && (
          <div className="p-3 border-t border-[#D4AF37]/25 shrink-0 sm:hidden">
            <button
              type="button"
              onClick={() => {
                onToggleBirthdayPreview();
                onClose();
              }}
              className="najma-btn-glow-soft w-full h-9 inline-flex items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-[#FAF4E0]/80 text-[#0B6E4F] text-xs font-medium cursor-pointer"
            >
              {birthdayPreviewActive ? "Hide Birthday" : "Test Birthday"}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
