import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Lock,
  NotebookPen,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  QuickNote,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";

interface NotebookDrawerProps {
  open: boolean;
  onClose: () => void;
  workspace: WorldbuildingWorkspaceData;
  playerView: boolean;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onPromoteToCard: (card: WorldCard) => void;
}

export function NotebookDrawer({
  open,
  onClose,
  workspace,
  playerView,
  onUpdateWorkspace,
  onPromoteToCard,
}: NotebookDrawerProps) {
  const [search, setSearch] = useState("");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(
    workspace.notebooks?.[0]?.id || null
  );

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (workspace.notebooks || []).filter((n) => {
      if (playerView && n.gmOnly) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.folder.toLowerCase().includes(q)
      );
    });
  }, [workspace.notebooks, playerView, search]);

  const activeNote =
    visibleNotes.find((n) => n.id === activeNoteId) || visibleNotes[0] || null;

  if (!open) return null;

  const createNote = () => {
    const now = new Date().toISOString();
    const note: QuickNote = {
      id: generateId("note"),
      title: "Nota rápida",
      folder: "Borradores",
      content: "",
      tags: [],
      gmOnly: false,
      updatedAt: now,
    };
    onUpdateWorkspace((prev) => ({
      ...prev,
      notebooks: [note, ...(prev.notebooks || [])],
    }));
    setActiveNoteId(note.id);
  };

  const updateNote = (patch: Partial<QuickNote>) => {
    if (!activeNote) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      notebooks: (prev.notebooks || []).map((n) =>
        n.id === activeNote.id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  };

  const promoteCurrentNote = () => {
    if (!activeNote) return;
    const now = new Date().toISOString();
    const card: WorldCard = {
      id: generateId("card"),
      title: activeNote.title || "Nueva Tarjeta",
      typeId: "personaje",
      subtitle: activeNote.folder,
      summary: activeNote.content.slice(0, 140),
      body: activeNote.content,
      visibility: activeNote.gmOnly ? "gm_only" : "public",
      fields: {},
      tags: activeNote.tags,
      isPublicWiki: false,
      source: "studio",
      createdAt: now,
      updatedAt: now,
    };
    onPromoteToCard(card);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Cuaderno rápido"
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl h-full bg-[#0b0f17] border-l border-white/15 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <NotebookPen className="w-4 h-4 text-[#d4a853]" />
            <h2 className="font-heading text-sm font-bold text-slate-100">
              Cuaderno Deslizable
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              ({visibleNotes.length})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={createNote}
              className="h-8 px-3 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Nota</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar cuaderno"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Note List */}
          <div className="w-52 border-r border-white/10 flex flex-col min-h-0 bg-[#090c12]">
            <div className="p-2.5 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar notas..."
                  className="w-full h-8 pl-8 pr-2 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {visibleNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setActiveNoteId(n.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                    activeNote?.id === n.id
                      ? "bg-[#1a2436] text-white"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-500">
                    <span className="truncate">{n.folder}</span>
                    {n.gmOnly && <Lock className="w-2.5 h-2.5 text-rose-400 shrink-0" />}
                  </div>
                  <p className="text-xs font-medium truncate mt-0.5">{n.title}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Active Note Editor */}
          <div className="flex-1 flex flex-col min-h-0 p-4 space-y-3 overflow-y-auto">
            {activeNote ? (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) => updateNote({ title: e.target.value })}
                    className="flex-1 bg-transparent font-heading text-base font-bold text-slate-50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        notebooks: (prev.notebooks || []).filter((n) => n.id !== activeNote.id),
                      }));
                      setActiveNoteId(null);
                    }}
                    aria-label="Eliminar nota"
                    className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <input
                    type="text"
                    value={activeNote.folder}
                    onChange={(e) => updateNote({ folder: e.target.value })}
                    placeholder="Carpeta"
                    className="h-7 w-36 px-2 bg-[#090c12] border border-white/10 rounded text-xs text-slate-300"
                  />
                  {!playerView && (
                    <label className="flex items-center gap-1.5 text-xs text-rose-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeNote.gmOnly}
                        onChange={(e) => updateNote({ gmOnly: e.target.checked })}
                        className="rounded border-rose-400/40 bg-[#090c12]"
                      />
                      <span>Solo GM</span>
                    </label>
                  )}
                </div>

                <textarea
                  value={activeNote.content}
                  onChange={(e) => updateNote({ content: e.target.value })}
                  placeholder="Apunta ideas al vuelo, diálogos, nombres o giros de campaña mientras trabajas en cualquier módulo..."
                  className="flex-1 min-h-[260px] w-full p-3 bg-[#090c12] border border-white/10 rounded-xl text-xs text-slate-200 leading-relaxed resize-none focus:outline-none focus:ring-1 focus:ring-[#d4a853]/40"
                />

                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    Guardado automático
                  </span>
                  <button
                    type="button"
                    onClick={promoteCurrentNote}
                    className="h-8 px-3 bg-white/10 hover:bg-white/15 text-slate-100 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Convertir en Tarjeta</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#6ee7e0]" />
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500 py-10 text-center">
                Crea tu primera nota rápida para tomar apuntes mientras construyes tu mundo.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
