import React, { useMemo, useState } from "react";
import { Calendar, Plus, Trash2, X } from "lucide-react";
import {
  TimelineEra,
  TimelineEvent,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";
import { MentionEditor, RichMentionText } from "./MentionEditor";

interface TimelineModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function TimelineModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: TimelineModuleProps) {
  const [eraFilter, setEraFilter] = useState<string>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [showEraModal, setShowEraModal] = useState(false);

  // Era form state
  const [eraName, setEraName] = useState("");
  const [eraStart, setEraStart] = useState(0);
  const [eraEnd, setEraEnd] = useState(500);
  const [eraColor, setEraColor] = useState("#6ee7e0");
  const [eraDesc, setEraDesc] = useState("");

  const branches = useMemo(() => {
    const set = new Set<string>();
    workspace.timelineEvents.forEach((ev) => set.add(ev.timelineName || "Línea Principal"));
    return Array.from(set);
  }, [workspace.timelineEvents]);

  const eraMap = useMemo(() => {
    const map = new Map<string, TimelineEra>();
    workspace.eras.forEach((e) => map.set(e.id, e));
    return map;
  }, [workspace.eras]);

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const sortedEvents = useMemo(() => {
    return [...workspace.timelineEvents]
      .filter((ev) => {
        if (eraFilter !== "all" && ev.eraId !== eraFilter) return false;
        if (branchFilter !== "all" && (ev.timelineName || "Línea Principal") !== branchFilter) return false;
        return true;
      })
      .sort((a, b) => a.year - b.year);
  }, [workspace.timelineEvents, eraFilter, branchFilter]);

  const editingEvent = workspace.timelineEvents.find((e) => e.id === editingEventId) || null;

  const createEvent = () => {
    const targetEra = eraFilter !== "all" ? eraFilter : workspace.eras[0]?.id || "era-primordial";
    const eraObj = eraMap.get(targetEra);
    const year = eraObj ? Math.round((eraObj.startYear + eraObj.endYear) / 2) : 0;
    const ev: TimelineEvent = {
      id: generateId("evt"),
      eraId: targetEra,
      timelineName: branchFilter !== "all" ? branchFilter : "Línea Principal",
      year,
      dateLabel: year < 0 ? `${Math.abs(year)} a.F.` : `Año ${year}`,
      title: "Nuevo Acontecimiento",
      description: "",
      importance: "major",
      linkedCardIds: [],
    };
    onUpdateWorkspace((prev) => ({
      ...prev,
      timelineEvents: [...prev.timelineEvents, ev],
    }));
    setEditingEventId(ev.id);
  };

  const updateEvent = (id: string, patch: Partial<TimelineEvent>) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      timelineEvents: prev.timelineEvents.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
    }));
  };

  const deleteEvent = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      timelineEvents: prev.timelineEvents.filter((ev) => ev.id !== id),
    }));
    if (editingEventId === id) setEditingEventId(null);
  };

  const handleAddEra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eraName.trim()) return;
    const era: TimelineEra = {
      id: generateId("era"),
      name: eraName.trim(),
      startYear: Number(eraStart) || 0,
      endYear: Number(eraEnd) || 100,
      color: eraColor,
      description: eraDesc.trim(),
    };
    onUpdateWorkspace((prev) => ({
      ...prev,
      eras: [...prev.eras, era].sort((a, b) => a.startYear - b.startYear),
    }));
    setEraName("");
    setEraDesc("");
    setShowEraModal(false);
  };

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0">
      <div className={`${editingEvent ? "lg:w-[58%] border-r border-white/10" : "w-full"} flex flex-col min-h-0`}>
        {/* Header Toolbar */}
        <div className="px-6 py-4 border-b border-white/10 bg-[#0b0f17] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-100">
                Líneas Temporales y Eras
              </h2>
              <p className="text-xs text-slate-400">
                Organiza hitos cronológicos, eras históricas y líneas temporales paralelas vinculadas a tus tarjetas.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEraModal(true)}
                className="px-3 py-1.5 h-9 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg whitespace-nowrap cursor-pointer"
              >
                + Nueva Era
              </button>
              <button
                type="button"
                onClick={createEvent}
                className="px-3.5 py-1.5 h-9 text-xs font-semibold text-[#07090f] bg-[#d4a853] hover:bg-[#e3ba68] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir Evento</span>
              </button>
            </div>
          </div>

          {/* Era & Branch Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setEraFilter("all")}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  eraFilter === "all" ? "bg-[#1a2436] text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Todas las Eras
              </button>
              {workspace.eras.map((era) => (
                <button
                  key={era.id}
                  type="button"
                  onClick={() => setEraFilter(era.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap flex items-center gap-2 ${
                    eraFilter === era.id ? "bg-[#1a2436] text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: era.color }} />
                  <span>{era.name}</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500">
                    {era.startYear}–{era.endYear}
                  </span>
                </button>
              ))}
            </div>

            {branches.length > 1 && (
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200"
              >
                <option value="all">Todas las ramas temporales</option>
                {branches.map((br) => (
                  <option key={br} value={br}>
                    {br}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Chronological Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Era Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workspace.eras.map((era) => {
              const count = workspace.timelineEvents.filter((ev) => ev.eraId === era.id).length;
              return (
                <div
                  key={era.id}
                  onClick={() => setEraFilter((prev) => (prev === era.id ? "all" : era.id))}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                    eraFilter === era.id
                      ? "bg-[#141e2e] border-white/30"
                      : "bg-[#0e131d] border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold" style={{ color: era.color }}>
                      {era.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {era.startYear} → {era.endYear}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{era.description}</p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-2">
                    {count} {count === 1 ? "evento" : "eventos"}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Vertical Timeline */}
          {sortedEvents.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-white/10 rounded-xl">
              <Calendar className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <p className="text-sm text-slate-300">No hay eventos en esta selección</p>
              <button
                type="button"
                onClick={createEvent}
                className="mt-3 px-4 py-2 text-xs font-semibold bg-[#d4a853] text-[#07090f] rounded-lg cursor-pointer"
              >
                Crear primer evento
              </button>
            </div>
          ) : (
            <div className="relative pl-6 space-y-5">
              <div className="absolute left-2 top-2 bottom-2 w-px bg-white/15" aria-hidden="true" />
              {sortedEvents.map((ev) => {
                const era = eraMap.get(ev.eraId);
                const isSelected = editingEventId === ev.id;
                return (
                  <article
                    key={ev.id}
                    onClick={() => setEditingEventId(ev.id)}
                    className={`relative rounded-xl border p-5 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#151e2e] border-[#6ee7e0]/60"
                        : "bg-[#0e131d] border-white/10 hover:border-white/25"
                    }`}
                  >
                    <span
                      className="absolute -left-[21px] top-6 w-2.5 h-2.5 rounded-full border-2 border-[#090c12]"
                      style={{ backgroundColor: era?.color || "#d4a853" }}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums font-semibold text-slate-200">
                          {ev.dateLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: era?.color || "#d4a853" }}>{era?.name || "Era"}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ev.timelineName || "Línea Principal"}</span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {ev.importance === "turning_point"
                          ? "Punto de Inflexión"
                          : ev.importance === "major"
                          ? "Hito Mayor"
                          : "Evento Menor"}
                      </span>
                    </div>

                    <h3 className="font-heading text-base font-bold text-slate-100 mb-2">
                      {ev.title}
                    </h3>

                    {ev.description && (
                      <div className="text-xs sm:text-sm" onClick={(e) => e.stopPropagation()}>
                        <RichMentionText
                          text={ev.description}
                          cards={cards}
                          onOpenCard={onOpenCard}
                        />
                      </div>
                    )}

                    {ev.linkedCardIds.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/5 flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-slate-500">Tarjetas vinculadas:</span>
                        {ev.linkedCardIds.map((cid) => {
                          const card = cardMap.get(cid);
                          if (!card) return null;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenCard(cid);
                              }}
                              className="text-[#6ee7e0] hover:underline underline-offset-4 cursor-pointer"
                            >
                              @{card.title}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Event Editor Panel */}
      {editingEvent && (
        <aside className="lg:w-[42%] bg-[#0b0f17] flex flex-col min-h-0">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Editar Evento Cronológico</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => deleteEvent(editingEvent.id)}
                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer"
                aria-label="Eliminar evento"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingEventId(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Cerrar editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Título del evento</label>
              <input
                type="text"
                value={editingEvent.title}
                onChange={(e) => updateEvent(editingEvent.id, { title: e.target.value })}
                className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Año numérico (orden)</label>
                <input
                  type="number"
                  value={editingEvent.year}
                  onChange={(e) =>
                    updateEvent(editingEvent.id, { year: Number(e.target.value) || 0 })
                  }
                  className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Etiqueta de fecha</label>
                <input
                  type="text"
                  value={editingEvent.dateLabel}
                  onChange={(e) => updateEvent(editingEvent.id, { dateLabel: e.target.value })}
                  placeholder="Ej. 1555 DDD · Aeros"
                  className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Era</label>
                <select
                  value={editingEvent.eraId}
                  onChange={(e) => updateEvent(editingEvent.id, { eraId: e.target.value })}
                  className="w-full h-9 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                >
                  {workspace.eras.map((era) => (
                    <option key={era.id} value={era.id}>
                      {era.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Rama / Línea Temporal</label>
                <input
                  type="text"
                  value={editingEvent.timelineName}
                  onChange={(e) => updateEvent(editingEvent.id, { timelineName: e.target.value })}
                  placeholder="Línea Principal, Línea Fracturada..."
                  className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Importancia</label>
              <select
                value={editingEvent.importance}
                onChange={(e) =>
                  updateEvent(editingEvent.id, {
                    importance: e.target.value as TimelineEvent["importance"],
                  })
                }
                className="w-full h-9 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
              >
                <option value="minor">Evento Menor</option>
                <option value="major">Hito Mayor</option>
                <option value="turning_point">Punto de Inflexión</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Descripción (soporta @menciones)</label>
              <MentionEditor
                value={editingEvent.description}
                onChange={(next) => updateEvent(editingEvent.id, { description: next })}
                cards={cards}
                rows={6}
              />
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <label className="block text-[11px] text-slate-400">Vincular tarjeta al evento</label>
              <select
                value=""
                onChange={(e) => {
                  const cid = e.target.value;
                  if (!cid || editingEvent.linkedCardIds.includes(cid)) return;
                  updateEvent(editingEvent.id, {
                    linkedCardIds: [...editingEvent.linkedCardIds, cid],
                  });
                }}
                className="w-full h-9 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200"
              >
                <option value="">Seleccionar tarjeta para añadir...</option>
                {cards.slice(0, 120).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              {editingEvent.linkedCardIds.length > 0 && (
                <div className="space-y-1 pt-1">
                  {editingEvent.linkedCardIds.map((cid) => {
                    const card = cardMap.get(cid);
                    return (
                      <div
                        key={cid}
                        className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#090c12] border border-white/10 text-xs"
                      >
                        <span className="text-slate-200">{card?.title || cid}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateEvent(editingEvent.id, {
                              linkedCardIds: editingEvent.linkedCardIds.filter((id) => id !== cid),
                            })
                          }
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* New Era Modal */}
      {showEraModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowEraModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#0f141e] border border-white/15 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-slate-100">Nueva Era Histórica</h3>
              <button
                type="button"
                onClick={() => setShowEraModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddEra} className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Nombre de la Era</label>
                <input
                  type="text"
                  required
                  value={eraName}
                  onChange={(e) => setEraName(e.target.value)}
                  placeholder="Ej. Era del Eclipse"
                  className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Año inicio</label>
                  <input
                    type="number"
                    value={eraStart}
                    onChange={(e) => setEraStart(Number(e.target.value))}
                    className="w-full h-9 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Año fin</label>
                  <input
                    type="number"
                    value={eraEnd}
                    onChange={(e) => setEraEnd(Number(e.target.value))}
                    className="w-full h-9 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Color</label>
                  <input
                    type="color"
                    value={eraColor}
                    onChange={(e) => setEraColor(e.target.value)}
                    className="w-full h-9 p-1 bg-[#090c12] border border-white/10 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Descripción</label>
                <textarea
                  rows={3}
                  value={eraDesc}
                  onChange={(e) => setEraDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white resize-none"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEraModal(false)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#d4a853] text-[#07090f] rounded-lg cursor-pointer"
                >
                  Crear Era
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
