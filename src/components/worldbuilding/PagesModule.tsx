import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CheckSquare,
  FileText,
  Heading,
  Minus,
  Plus,
  Quote,
  Trash2,
} from "lucide-react";
import {
  RichPage,
  RichPageBlock,
  RichPageBlockType,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";
import { MentionEditor, RichMentionText } from "./MentionEditor";

interface PagesModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function PagesModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: PagesModuleProps) {
  const [activePageId, setActivePageId] = useState<string>(workspace.pages[0]?.id || "");
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);

  const activePage = useMemo(
    () => workspace.pages.find((p) => p.id === activePageId) || workspace.pages[0] || null,
    [workspace.pages, activePageId]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const updatePage = (updater: (p: RichPage) => RichPage) => {
    if (!activePage) return;
    const now = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => (p.id === activePage.id ? { ...updater(p), updatedAt: now } : p)),
    }));
  };

  const createPage = () => {
    const page: RichPage = {
      id: generateId("page"),
      title: `Documento ${workspace.pages.length + 1}`,
      folder: "Notas de Mundo",
      summary: "Documento enriquecido con bloques modulares y tarjetas incrustadas.",
      isPublicWiki: false,
      updatedAt: new Date().toISOString(),
      blocks: [
        { id: generateId("blk"), type: "heading", text: "Introducción" },
        { id: generateId("blk"), type: "paragraph", text: "" },
      ],
    };
    onUpdateWorkspace((prev) => ({ ...prev, pages: [...prev.pages, page] }));
    setActivePageId(page.id);
  };

  const addBlock = (type: RichPageBlockType) => {
    if (!activePage) return;
    const block: RichPageBlock = {
      id: generateId("blk"),
      type,
      text:
        type === "heading"
          ? "Nueva Sección"
          : type === "quote"
          ? "Cita del archivo..."
          : type === "checklist"
          ? "Elemento de lista..."
          : "",
      checked: false,
      cardId: type === "card_embed" ? cards[0]?.id : undefined,
      stats:
        type === "stat_row"
          ? [
              { label: "Dato 1", value: "Valor" },
              { label: "Dato 2", value: "Valor" },
              { label: "Dato 3", value: "Valor" },
            ]
          : undefined,
    };
    updatePage((p) => ({ ...p, blocks: [...p.blocks, block] }));
    setEditingBlockId(block.id);
  };

  const updateBlock = (blockId: string, patch: Partial<RichPageBlock>) => {
    updatePage((p) => ({
      ...p,
      blocks: p.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const deleteBlock = (blockId: string) => {
    updatePage((p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== blockId) }));
  };

  return (
    <div className="h-full flex min-h-0">
      {/* Left Pages Sidebar */}
      <aside className="w-60 border-r border-white/10 bg-[#0b0f17] flex flex-col min-h-0 shrink-0">
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Páginas y Notas</span>
          </span>
          <button
            type="button"
            onClick={createPage}
            aria-label="Nueva página"
            className="p-1.5 rounded-md bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {workspace.pages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePageId(p.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                activePage?.id === p.id
                  ? "bg-[#162033] text-white border border-white/15"
                  : "text-slate-300 hover:bg-white/5 border border-transparent"
              }`}
            >
              <p className="text-[11px] text-slate-500 truncate">{p.folder}</p>
              <p className="text-xs font-medium truncate mt-0.5">{p.title}</p>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Rich Page Canvas */}
      <div className="flex-1 overflow-y-auto bg-[#090c12] px-6 sm:px-12 py-8">
        {activePage ? (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="space-y-2 pb-4 border-b border-white/10">
              <input
                type="text"
                value={activePage.folder}
                onChange={(e) => updatePage((p) => ({ ...p, folder: e.target.value }))}
                className="bg-transparent text-xs text-[#d4a853] font-medium focus:outline-none"
              />
              <input
                type="text"
                value={activePage.title}
                onChange={(e) => updatePage((p) => ({ ...p, title: e.target.value }))}
                className="w-full bg-transparent font-heading text-2xl sm:text-3xl font-bold text-slate-50 focus:outline-none"
              />
              <input
                type="text"
                value={activePage.summary}
                onChange={(e) => updatePage((p) => ({ ...p, summary: e.target.value }))}
                className="w-full bg-transparent text-sm text-slate-400 focus:text-slate-200 focus:outline-none"
                placeholder="Resumen del documento..."
              />
            </div>

            {/* Blocks */}
            <div className="space-y-4">
              {activePage.blocks.map((block) => {
                const isEditing = editingBlockId === block.id;
                return (
                  <div
                    key={block.id}
                    className="group relative rounded-lg p-3 -mx-3 hover:bg-white/[0.02] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      aria-label="Eliminar bloque"
                      className="absolute right-2 top-2 p-1 text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {block.type === "heading" && (
                      <input
                        type="text"
                        value={block.text || ""}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        className="w-full bg-transparent font-heading text-xl font-bold text-slate-100 focus:outline-none pr-8"
                      />
                    )}

                    {block.type === "paragraph" && (
                      <div>
                        {isEditing ? (
                          <div className="space-y-2">
                            <MentionEditor
                              value={block.text || ""}
                              onChange={(next) => updateBlock(block.id, { text: next })}
                              cards={cards}
                              rows={4}
                            />
                            <button
                              type="button"
                              onClick={() => setEditingBlockId(null)}
                              className="text-xs text-[#6ee7e0] hover:underline cursor-pointer"
                            >
                              Listo
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={() => setEditingBlockId(block.id)}
                            className="cursor-text text-sm pr-8"
                          >
                            {block.text ? (
                              <RichMentionText
                                text={block.text}
                                cards={cards}
                                onOpenCard={onOpenCard}
                              />
                            ) : (
                              <p className="text-slate-500">Haz clic para redactar o usar @menciones...</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === "quote" && (
                      <div className="p-4 rounded-xl bg-[#0e1420] border border-white/10 space-y-1.5 pr-8">
                        <input
                          type="text"
                          value={block.text || ""}
                          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                          className="w-full bg-transparent italic text-slate-200 text-sm focus:outline-none"
                        />
                        <input
                          type="text"
                          value={block.subtext || ""}
                          onChange={(e) => updateBlock(block.id, { subtext: e.target.value })}
                          placeholder="Autor o fuente..."
                          className="w-full bg-transparent text-xs text-slate-400 focus:outline-none"
                        />
                      </div>
                    )}

                    {block.type === "checklist" && (
                      <div className="flex items-center gap-3 pr-8">
                        <input
                          type="checkbox"
                          checked={Boolean(block.checked)}
                          onChange={(e) => updateBlock(block.id, { checked: e.target.checked })}
                          className="rounded border-white/20 bg-[#0b0f17] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={block.text || ""}
                          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                          className={`flex-1 bg-transparent text-sm focus:outline-none ${
                            block.checked ? "line-through text-slate-500" : "text-slate-200"
                          }`}
                        />
                      </div>
                    )}

                    {block.type === "stat_row" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pr-8">
                        {(block.stats || []).map((st, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 rounded-xl bg-[#0e1420] border border-white/10 space-y-1"
                          >
                            <input
                              type="text"
                              value={st.label}
                              onChange={(e) => {
                                const next = [...(block.stats || [])];
                                next[idx] = { ...next[idx], label: e.target.value };
                                updateBlock(block.id, { stats: next });
                              }}
                              className="w-full bg-transparent text-[11px] text-slate-400 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={st.value}
                              onChange={(e) => {
                                const next = [...(block.stats || [])];
                                next[idx] = { ...next[idx], value: e.target.value };
                                updateBlock(block.id, { stats: next });
                              }}
                              className="w-full bg-transparent text-sm font-semibold text-slate-100 focus:outline-none tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {block.type === "card_embed" && (
                      <div className="p-4 rounded-xl bg-[#0e1420] border border-white/15 space-y-3 pr-8">
                        <div className="flex items-center justify-between gap-2">
                          <select
                            value={block.cardId || ""}
                            onChange={(e) => updateBlock(block.id, { cardId: e.target.value })}
                            className="h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200"
                          >
                            <option value="">Seleccionar tarjeta incrustada...</option>
                            {cards.slice(0, 120).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.title}
                              </option>
                            ))}
                          </select>
                          {block.cardId && cardMap.has(block.cardId) && (
                            <button
                              type="button"
                              onClick={() => onOpenCard(block.cardId!)}
                              className="text-xs text-[#6ee7e0] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>Abrir Tarjeta</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {block.cardId && cardMap.get(block.cardId) && (
                          <div>
                            <h4 className="font-heading text-base font-bold text-slate-100">
                              {cardMap.get(block.cardId)!.title}
                            </h4>
                            <p className="text-xs text-slate-400 mt-1">
                              {cardMap.get(block.cardId)!.summary || cardMap.get(block.cardId)!.subtitle}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === "divider" && <hr className="border-white/10 my-2" />}
                  </div>
                );
              })}
            </div>

            {/* Block Inserter Bar */}
            <div className="pt-6 border-t border-white/10 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 mr-1">Insertar bloque:</span>
              <button
                type="button"
                onClick={() => addBlock("heading")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Heading className="w-3.5 h-3.5" />
                <span>Título</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("paragraph")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Párrafo @</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("card_embed")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
              >
                Incrustar Tarjeta
              </button>
              <button
                type="button"
                onClick={() => addBlock("stat_row")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
              >
                Fila de Datos
              </button>
              <button
                type="button"
                onClick={() => addBlock("quote")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Quote className="w-3.5 h-3.5" />
                <span>Cita</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("checklist")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Checklist</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("divider")}
                className="px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>Divisor</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
