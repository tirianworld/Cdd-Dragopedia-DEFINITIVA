import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  MapPin,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
} from "lucide-react";
import {
  TimelineEvent,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";
import { RichMentionText } from "./MentionEditor";

interface ChroniclesModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  playerView?: boolean;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function ChroniclesModule({
  cards,
  workspace,
  playerView = false,
  onUpdateWorkspace,
  onOpenCard,
}: ChroniclesModuleProps) {
  const [activeMapId, setActiveMapId] = useState<string>(workspace.maps[0]?.id || "");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [placeMode, setPlaceMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const visibleEvents = useMemo(() => {
    return workspace.timelineEvents
      .filter((e) => !playerView || !e.gmOnly)
      .slice()
      .sort((a, b) => a.year - b.year);
  }, [workspace.timelineEvents, playerView]);

  const minYear = useMemo(
    () => (visibleEvents.length ? Math.min(...visibleEvents.map((e) => e.year)) - 50 : -1500),
    [visibleEvents]
  );
  const maxYear = useMemo(
    () => (visibleEvents.length ? Math.max(...visibleEvents.map((e) => e.year)) + 50 : 1200),
    [visibleEvents]
  );

  const [currentYear, setCurrentYear] = useState<number>(() => maxYear);
  const mapBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isPlaying) return;
    const step = Math.max(5, Math.round((maxYear - minYear) / 90));
    const id = window.setInterval(() => {
      setCurrentYear((y) => {
        if (y + step >= maxYear) {
          setIsPlaying(false);
          return maxYear;
        }
        return y + step;
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [isPlaying, minYear, maxYear]);

  const activeMap = useMemo(
    () => workspace.maps.find((m) => m.id === activeMapId) || workspace.maps[0] || null,
    [workspace.maps, activeMapId]
  );

  const cardMap = useMemo(() => {
    const m = new Map<string, WorldCard>();
    cards.forEach((c) => m.set(c.id, c));
    return m;
  }, [cards]);

  const eraForYear = useMemo(() => {
    return workspace.eras.find((e) => currentYear >= e.startYear && currentYear <= e.endYear) || null;
  }, [workspace.eras, currentYear]);

  const mapEvents = useMemo(() => {
    if (!activeMap) return [];
    return visibleEvents.filter(
      (ev) => ev.mapId === activeMap.id && ev.mapX !== undefined && ev.mapY !== undefined
    );
  }, [visibleEvents, activeMap]);

  const activeMapEventsUpToYear = useMemo(
    () => mapEvents.filter((ev) => ev.year <= currentYear),
    [mapEvents, currentYear]
  );

  const selectedEvent = useMemo(
    () => visibleEvents.find((e) => e.id === selectedEventId) || activeMapEventsUpToYear[activeMapEventsUpToYear.length - 1] || null,
    [visibleEvents, selectedEventId, activeMapEventsUpToYear]
  );

  const tracks = useMemo(() => {
    const set = new Set<string>();
    visibleEvents.forEach((e) => set.add(e.timelineName || "Línea Principal"));
    return Array.from(set);
  }, [visibleEvents]);

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placeMode || !activeMap || !mapBoxRef.current) return;
    const rect = mapBoxRef.current.getBoundingClientRect();
    const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(2));
    const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(2));

    const eraId = eraForYear?.id || workspace.eras[0]?.id || "era-reinos";
    const newEv: TimelineEvent = {
      id: generateId("evt"),
      eraId,
      timelineName: tracks[0] || "Línea Principal",
      year: currentYear,
      dateLabel: currentYear < 0 ? `${Math.abs(currentYear)} a.F.` : `Año ${currentYear}`,
      title: `Hito en ${activeMap.name}`,
      description: "Describe el acontecimiento histórico ocurrido en este punto del mapa.",
      importance: "major",
      linkedCardIds: [],
      mapId: activeMap.id,
      mapX: x,
      mapY: y,
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      timelineEvents: [...prev.timelineEvents, newEv],
    }));
    setSelectedEventId(newEv.id);
    setPlaceMode(false);
  };

  const updateSelectedEvent = (patch: Partial<TimelineEvent>) => {
    if (!selectedEvent) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      timelineEvents: prev.timelineEvents.map((e) =>
        e.id === selectedEvent.id ? { ...e, ...patch } : e
      ),
    }));
  };

  const jumpToEvent = (ev: TimelineEvent) => {
    setSelectedEventId(ev.id);
    setCurrentYear(ev.year);
    if (ev.mapId && ev.mapId !== activeMapId) {
      setActiveMapId(ev.mapId);
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Top Chronicle Controls Bar */}
      <div className="px-5 py-3 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
            {workspace.maps.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveMapId(m.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  activeMap?.id === m.id ? "bg-[#192334] text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPlaceMode((p) => !p)}
            className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 border transition-colors ${
              placeMode
                ? "bg-[#6ee7e0] text-[#07090f] border-[#6ee7e0]"
                : "bg-white/5 hover:bg-white/10 text-slate-200 border-white/10"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{placeMode ? "Haz clic en el mapa para fijar hito" : "Fijar Hito en Mapa"}</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400">
            {eraForYear ? eraForYear.name : "Línea Cronológica"}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums font-semibold text-[#d4a853]">
            {currentYear < 0 ? `${Math.abs(currentYear)} a.F.` : `Año ${currentYear}`}
          </span>
        </div>
      </div>

      {/* Main Split: Synchronized Map + Chronicle Event Inspector */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Map Canvas + Bottom Scrubber */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#070a0f]">
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative">
            {activeMap ? (
              <div
                ref={mapBoxRef}
                onClick={handleMapClick}
                className={`relative max-w-4xl w-full rounded-xl overflow-hidden border border-white/10 bg-[#0b0f17] ${
                  placeMode ? "cursor-crosshair ring-1 ring-[#6ee7e0]" : "cursor-default"
                }`}
              >
                <img
                  src={activeMap.imageUrl}
                  alt={activeMap.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block select-none"
                />

                {/* Historical Path SVG connecting chronological events on this map */}
                {activeMapEventsUpToYear.length > 1 && (
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <polyline
                      fill="none"
                      stroke="#d4a853"
                      strokeOpacity="0.65"
                      strokeWidth="0.38"
                      strokeDasharray="1.1,0.9"
                      points={activeMapEventsUpToYear
                        .map((ev) => `${ev.mapX},${ev.mapY}`)
                        .join(" ")}
                    />
                  </svg>
                )}

                {/* Chronological Event Markers */}
                {activeMapEventsUpToYear.map((ev, idx) => {
                  const isSel = selectedEvent?.id === ev.id;
                  const isLatest = idx === activeMapEventsUpToYear.length - 1;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEventId(ev.id);
                      }}
                      style={{ left: `${ev.mapX}%`, top: `${ev.mapY}%` }}
                      className="absolute -translate-x-1/2 -translate-y-full group cursor-pointer focus-visible:outline-none"
                    >
                      <div className={`flex flex-col items-center transition-transform ${isSel ? "scale-110" : "hover:scale-105"}`}>
                        <span
                          className={`mb-1 px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap shadow-lg border ${
                            isSel
                              ? "bg-[#d4a853] text-[#07090f] border-[#d4a853] font-semibold"
                              : "bg-[#07090f]/90 text-slate-100 border-white/15"
                          }`}
                        >
                          <span className="font-mono tabular-nums mr-1.5 opacity-80">{ev.dateLabel}</span>
                          {ev.title}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full border-2 border-[#07090f] shadow-lg flex items-center justify-center ${
                            isSel || isLatest ? "bg-[#d4a853]" : "bg-[#6ee7e0]"
                          }`}
                        >
                          <span className="text-[8px] font-mono font-bold text-[#07090f]">{idx + 1}</span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Añade un mapa en el módulo Mapas para vincular Crónicas.</p>
            )}
          </div>

          {/* Synchronized Multi-Track Chronicle Timeline Scrubber */}
          <div className="border-t border-white/10 bg-[#0b0f17] px-5 py-3.5 space-y-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentYear(minYear);
                  }}
                  title="Ir al inicio"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (currentYear >= maxYear) setCurrentYear(minYear);
                    setIsPlaying((p) => !p);
                  }}
                  title={isPlaying ? "Pausar crónica" : "Reproducir crónica"}
                  className="p-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentYear(maxYear);
                  }}
                  title="Ir al presente"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                {minYear < 0 ? `${Math.abs(minYear)} a.F.` : minYear}
              </span>
              <input
                type="range"
                min={minYear}
                max={maxYear}
                value={currentYear}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentYear(Number(e.target.value));
                }}
                aria-label="Selector cronológico de año"
                className="flex-1 accent-[#d4a853] cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                {maxYear}
              </span>
            </div>

            {/* Parallel Tracks Strip */}
            <div className="space-y-1.5 max-h-24 overflow-y-auto">
              {tracks.map((track) => {
                const trackEvs = visibleEvents.filter((e) => (e.timelineName || "Línea Principal") === track);
                return (
                  <div key={track} className="flex items-center gap-3 text-xs">
                    <span className="w-28 truncate text-[11px] text-slate-400 shrink-0">{track}</span>
                    <div className="flex-1 relative h-6 bg-[#090c12] border border-white/10 rounded-md overflow-hidden">
                      {trackEvs.map((ev) => {
                        const pct = maxYear === minYear ? 50 : ((ev.year - minYear) / (maxYear - minYear)) * 100;
                        const active = ev.year <= currentYear;
                        const isSel = selectedEvent?.id === ev.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => jumpToEvent(ev)}
                            title={`${ev.dateLabel} · ${ev.title}`}
                            style={{ left: `calc(${Math.min(97, Math.max(3, pct))}% - 6px)` }}
                            className={`absolute top-1.5 w-3 h-3 rounded-full border border-[#07090f] transition-transform cursor-pointer ${
                              isSel
                                ? "bg-[#d4a853] scale-125 z-10"
                                : active
                                ? "bg-[#6ee7e0] hover:scale-110"
                                : "bg-slate-600 hover:bg-slate-400"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Panel: Active Chronicle Event & Geo-Binding Inspector */}
        <aside className="w-full lg:w-88 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0b0f17] overflow-y-auto p-5 space-y-5 shrink-0">
          {selectedEvent ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#d4a853]" />
                  <span>{selectedEvent.dateLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{selectedEvent.timelineName}</span>
                </div>
                <input
                  type="text"
                  value={selectedEvent.title}
                  onChange={(e) => updateSelectedEvent({ title: e.target.value })}
                  className="w-full bg-transparent font-heading text-lg font-bold text-slate-50 focus:outline-none focus:ring-1 focus:ring-[#d4a853]/40 rounded px-1 -mx-1"
                />
              </div>

              <div className="p-3.5 rounded-lg bg-[#090c12] border border-white/10 text-xs leading-relaxed">
                <RichMentionText
                  text={selectedEvent.description}
                  cards={cards}
                  onOpenCard={onOpenCard}
                />
              </div>

              {/* Geo-binding controls */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
                <div className="col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">Mapa de Crónica</label>
                  <select
                    value={selectedEvent.mapId || ""}
                    onChange={(e) =>
                      updateSelectedEvent({
                        mapId: e.target.value || undefined,
                        mapX: selectedEvent.mapX ?? 50,
                        mapY: selectedEvent.mapY ?? 50,
                      })
                    }
                    className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
                  >
                    <option value="">Sin ubicar en mapa</option>
                    {workspace.maps.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Año</label>
                  <input
                    type="number"
                    value={selectedEvent.year}
                    onChange={(e) => updateSelectedEvent({ year: Number(e.target.value) })}
                    className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">X (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={selectedEvent.mapX ?? 50}
                    onChange={(e) => updateSelectedEvent({ mapX: Number(e.target.value) })}
                    className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Y (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={selectedEvent.mapY ?? 50}
                    onChange={(e) => updateSelectedEvent({ mapY: Number(e.target.value) })}
                    className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white font-mono tabular-nums"
                  />
                </div>
              </div>

              {selectedEvent.linkedCardIds.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <h4 className="text-[11px] text-slate-400 font-medium">Tarjetas implicadas</h4>
                  <div className="space-y-1">
                    {selectedEvent.linkedCardIds.map((cid) => {
                      const c = cardMap.get(cid);
                      if (!c) return null;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => onOpenCard(cid)}
                          className="w-full px-3 py-2 rounded-lg bg-[#090c12] hover:bg-white/5 border border-white/10 flex items-center justify-between text-xs text-slate-200 cursor-pointer"
                        >
                          <span className="truncate">{c.title}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#6ee7e0] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Selecciona un marcador en la crónica o pulsa &ldquo;Fijar Hito en Mapa&rdquo; para ubicar eventos históricos sobre la cartografía.
            </p>
          )}

          {/* Chronological Index */}
          <div className="pt-4 border-t border-white/10 space-y-2">
            <h3 className="text-xs font-semibold text-slate-200">
              Eventos de la Crónica ({visibleEvents.length})
            </h3>
            <div className="space-y-1.5">
              {visibleEvents.map((ev) => {
                const isSel = selectedEvent?.id === ev.id;
                const mapRef = workspace.maps.find((m) => m.id === ev.mapId);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => jumpToEvent(ev)}
                    className={`w-full text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      isSel
                        ? "bg-[#172133] border-[#d4a853]/50"
                        : "bg-[#090c12] border-white/10 hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                      <span>{ev.dateLabel}</span>
                      {mapRef && (
                        <span className="inline-flex items-center gap-1 text-[#6ee7e0]">
                          <MapPin className="w-3 h-3" />
                          {mapRef.name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-100 mt-0.5 truncate">{ev.title}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
