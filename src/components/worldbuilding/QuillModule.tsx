import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Download,
  Eye,
  Feather,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  QuillChapter,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { extractMentionIds, generateId } from "../../utils/worldbuildingStore";
import { MentionEditor, RichMentionText } from "./MentionEditor";

interface QuillModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function QuillModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: QuillModuleProps) {
  const [activeChapterId, setActiveChapterId] = useState<string>(workspace.chapters[0]?.id || "");
  const [mode, setMode] = useState<"write" | "read">("write");
  const [loreSearch, setLoreSearch] = useState("");
  const [peekCardId, setPeekCardId] = useState<string | null>(null);

  const activeChapter = useMemo(
    () => workspace.chapters.find((c) => c.id === activeChapterId) || workspace.chapters[0] || null,
    [workspace.chapters, activeChapterId]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const mentionedCardsInChapter = useMemo(() => {
    if (!activeChapter) return [];
    const ids = extractMentionIds(activeChapter.content);
    return ids.map((id) => cardMap.get(id)).filter((c): c is WorldCard => Boolean(c));
  }, [activeChapter, cardMap]);

  const wordCount = useMemo(() => {
    if (!activeChapter?.content) return 0;
    return activeChapter.content
      .replace(/\[\[card:[^|\]]+\|([^\]]+)\]\]/g, "$1")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [activeChapter]);

  const sideLoreCards = useMemo(() => {
    const q = loreSearch.toLowerCase().trim();
    const list = q
      ? cards.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            (c.summary || "").toLowerCase().includes(q)
        )
      : cards;
    return list.slice(0, 24);
  }, [cards, loreSearch]);

  const peekCard = peekCardId ? cardMap.get(peekCardId) || null : null;

  const updateChapter = (id: string, patch: Partial<QuillChapter>) => {
    const now = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch) => (ch.id === id ? { ...ch, ...patch, updatedAt: now } : ch)),
    }));
  };

  const createChapter = () => {
    const nextOrder = workspace.chapters.length + 1;
    const ch: QuillChapter = {
      id: generateId("chap"),
      bookTitle: activeChapter?.bookTitle || "Crónicas de Caldo de Dragón",
      title: `Capítulo ${nextOrder} · Sin título`,
      order: nextOrder,
      status: "borrador",
      synopsis: "",
      content: "",
      notes: "",
      updatedAt: new Date().toISOString(),
    };
    onUpdateWorkspace((prev) => ({ ...prev, chapters: [...prev.chapters, ch] }));
    setActiveChapterId(ch.id);
    setMode("write");
  };

  const deleteChapter = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      chapters: prev.chapters.filter((ch) => ch.id !== id),
    }));
    const remaining = workspace.chapters.filter((ch) => ch.id !== id);
    setActiveChapterId(remaining[0]?.id || "");
  };

  const exportMarkdown = () => {
    if (!activeChapter) return;
    const cleanContent = activeChapter.content.replace(/\[\[card:[^|\]]+\|([^\]]+)\]\]/g, "**$1**");
    const md = `# ${activeChapter.title}\n\n_${activeChapter.bookTitle}_\n\n${activeChapter.synopsis ? `> ${activeChapter.synopsis}\n\n` : ""}${cleanContent}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeChapter.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex min-h-0">
      {/* Left: Chapters & Manuscripts Sidebar */}
      <aside className="w-64 border-r border-white/10 bg-[#0b0f17] flex flex-col min-h-0 shrink-0">
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Feather className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Manuscritos (Pluma)</span>
          </div>
          <button
            type="button"
            onClick={createChapter}
            aria-label="Nuevo capítulo"
            className="p-1.5 rounded-md bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {workspace.chapters.map((ch) => {
            const isSel = ch.id === activeChapter?.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveChapterId(ch.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  isSel
                    ? "bg-[#162033] text-white border border-white/15"
                    : "text-slate-300 hover:bg-white/5 border border-transparent"
                }`}
              >
                <p className="text-[11px] text-slate-500 truncate">{ch.bookTitle}</p>
                <p className="text-xs font-medium truncate mt-0.5">{ch.title}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                  <span>
                    {ch.status === "final" ? "Final" : ch.status === "revision" ? "Revisión" : "Borrador"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center: Distraction-Free Manuscript Editor */}
      <div className="flex-1 flex flex-col min-h-0 bg-[#090c12]">
        {activeChapter ? (
          <>
            <div className="px-6 py-3 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <input
                  type="text"
                  value={activeChapter.bookTitle}
                  onChange={(e) => updateChapter(activeChapter.id, { bookTitle: e.target.value })}
                  className="bg-transparent text-slate-300 font-medium focus:outline-none border-b border-transparent focus:border-white/20 w-44"
                />
                <span aria-hidden="true">·</span>
                <select
                  value={activeChapter.status}
                  onChange={(e) =>
                    updateChapter(activeChapter.id, {
                      status: e.target.value as QuillChapter["status"],
                    })
                  }
                  className="bg-[#090c12] border border-white/10 rounded px-2 py-1 text-xs text-slate-200"
                >
                  <option value="borrador">Borrador</option>
                  <option value="revision">En Revisión</option>
                  <option value="final">Final</option>
                </select>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-300">{wordCount} palabras</span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMode("write")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      mode === "write" ? "bg-[#1a2436] text-white" : "text-slate-400"
                    }`}
                  >
                    Escribir
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("read")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1 ${
                      mode === "read" ? "bg-[#1a2436] text-white" : "text-slate-400"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Lectura</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="h-8 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Markdown</span>
                </button>

                <button
                  type="button"
                  onClick={() => deleteChapter(activeChapter.id)}
                  aria-label="Eliminar capítulo"
                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-8">
              <div className="max-w-3xl mx-auto space-y-6">
                <input
                  type="text"
                  value={activeChapter.title}
                  onChange={(e) => updateChapter(activeChapter.id, { title: e.target.value })}
                  className="w-full bg-transparent font-heading text-2xl sm:text-3xl font-bold text-slate-50 focus:outline-none"
                  placeholder="Título del capítulo o escena"
                />

                <input
                  type="text"
                  value={activeChapter.synopsis}
                  onChange={(e) => updateChapter(activeChapter.id, { synopsis: e.target.value })}
                  placeholder="Sinopsis breve de la escena..."
                  className="w-full bg-transparent text-sm text-slate-400 focus:text-slate-200 focus:outline-none border-b border-white/10 pb-3"
                />

                {mode === "write" ? (
                  <MentionEditor
                    value={activeChapter.content}
                    onChange={(next) => updateChapter(activeChapter.id, { content: next })}
                    cards={cards}
                    rows={18}
                    placeholder="Empieza a redactar tu capítulo o sesión. Escribe @ para enlazar personajes, lugares u objetos en vivo..."
                    className="text-[15px] leading-8 bg-[#0b0f17] border-white/10"
                  />
                ) : (
                  <div className="py-2 text-base leading-8">
                    <RichMentionText
                      text={activeChapter.content}
                      cards={cards}
                      onOpenCard={(id) => setPeekCardId(id)}
                    />
                  </div>
                )}

                <div className="pt-6 border-t border-white/10 space-y-2">
                  <label className="block text-xs font-medium text-slate-400">
                    Notas del autor / Director de Juego
                  </label>
                  <textarea
                    rows={3}
                    value={activeChapter.notes}
                    onChange={(e) => updateChapter(activeChapter.id, { notes: e.target.value })}
                    placeholder="Recordatorios de continuidad, secretos o tareas pendientes para esta escena..."
                    className="w-full px-3.5 py-2.5 bg-[#0b0f17] border border-white/10 rounded-lg text-xs text-slate-300 resize-none focus:outline-none focus:border-white/25"
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-slate-500" />
            <p className="text-sm text-slate-300">Aún no tienes capítulos creados en Pluma.</p>
            <button
              type="button"
              onClick={createChapter}
              className="px-4 py-2 text-xs font-semibold bg-[#d4a853] text-[#07090f] rounded-lg cursor-pointer"
            >
              Crear primer capítulo
            </button>
          </div>
        )}
      </div>

      {/* Right: Side-by-Side Lore Companion Panel */}
      <aside className="hidden xl:flex w-80 border-l border-white/10 bg-[#0b0f17] flex-col min-h-0 shrink-0">
        <div className="p-4 border-b border-white/10 space-y-3">
          <h3 className="text-xs font-semibold text-slate-200">Referencia de Lore</h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={loreSearch}
              onChange={(e) => setLoreSearch(e.target.value)}
              placeholder="Consultar tarjeta sin salir..."
              className="w-full h-8 pl-8 pr-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {peekCard ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setPeekCardId(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  ← Volver a la lista
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCard(peekCard.id)}
                  className="text-xs text-[#6ee7e0] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Editar ficha</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
              <h4 className="font-heading text-base font-bold text-slate-100">{peekCard.title}</h4>
              <p className="text-xs text-slate-400">{peekCard.subtitle}</p>
              {peekCard.summary && (
                <p className="text-xs text-slate-300 leading-relaxed">{peekCard.summary}</p>
              )}
              {Object.keys(peekCard.fields || {}).length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  {Object.entries(peekCard.fields).map(([k, v]) =>
                    v ? (
                      <div key={k} className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-500 capitalize">{k.replace(/_/g, " ")}</span>
                        <span className="text-slate-200 truncate">{cardMap.get(v)?.title || v}</span>
                      </div>
                    ) : null
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              {mentionedCardsInChapter.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[11px] font-semibold text-[#6ee7e0]">
                    Mencionados en este capítulo ({mentionedCardsInChapter.length})
                  </h4>
                  <div className="space-y-1.5">
                    {mentionedCardsInChapter.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPeekCardId(c.id)}
                        className="w-full text-left px-3 py-2 rounded-lg bg-[#111927] hover:bg-[#172235] border border-[#6ee7e0]/25 cursor-pointer"
                      >
                        <p className="text-xs font-medium text-slate-100 truncate">{c.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">{c.subtitle || c.typeId}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold text-slate-400">Todas las tarjetas</h4>
                <div className="space-y-1">
                  {sideLoreCards.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPeekCardId(c.id)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-medium text-slate-200 truncate">{c.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{c.subtitle || c.typeId}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
