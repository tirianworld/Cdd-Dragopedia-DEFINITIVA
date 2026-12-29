import React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Route,
  X,
  ArrowLeftRight,
  RotateCcw,
  Sparkles,
  Footprints,
  Ship,
  Wind,
  Loader2,
  Compass,
  Caravan,
  Orbit,
} from "lucide-react";
import {
  MapScaleInfo,
  TRANSPORT_OPTIONS,
  TravelEstimate,
  TravelMode,
  TravelPoint,
} from "../utils/travelPlanner";

interface TravelPlannerPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  pointA: TravelPoint | null;
  pointB: TravelPoint | null;
  selectedMode: TravelMode;
  onSelectMode: (mode: TravelMode) => void;
  waterRatio: number;
  estimate: TravelEstimate | null;
  mapScale?: MapScaleInfo | null;
  isCalculatingAi: boolean;
  onSwapPoints: () => void;
  onClearPoints: () => void;
  onRecalculateAi: () => void;
}

function ModeIcon({ mode, size = 12 }: { mode: TravelMode; size?: number }) {
  switch (mode) {
    case "auto":
      return <Sparkles size={size} strokeWidth={1.8} />;
    case "foot":
      return <Footprints size={size} strokeWidth={1.8} />;
    case "horse":
      return <Compass size={size} strokeWidth={1.8} />;
    case "wagon":
      return <Caravan size={size} strokeWidth={1.8} />;
    case "ship":
      return <Ship size={size} strokeWidth={1.8} />;
    case "air":
      return <Wind size={size} strokeWidth={1.8} />;
    case "portal":
      return <Orbit size={size} strokeWidth={1.8} />;
    default:
      return <Route size={size} strokeWidth={1.8} />;
  }
}

export default function TravelPlannerPanel({
  isOpen,
  onToggle,
  pointA,
  pointB,
  selectedMode,
  onSelectMode,
  waterRatio,
  estimate,
  mapScale,
  isCalculatingAi,
  onSwapPoints,
  onClearPoints,
  onRecalculateAi,
}: TravelPlannerPanelProps) {
  const waterPct = Math.round(Math.max(0, Math.min(1, waterRatio)) * 100);
  const landPct = 100 - waterPct;

  const helperText = !pointA
    ? "Selecciona el punto de origen en el mapa"
    : !pointB
    ? "Selecciona el destino en el mapa"
    : "Pulsa en el mapa para fijar una nueva ruta";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="fixed top-[4.15rem] right-4 sm:right-6 z-[45] w-[316px] max-w-[calc(100vw-2rem)] rounded-xl bg-card/94 backdrop-blur-xl border border-border/80 shadow-[0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden text-foreground"
        >
          {/* Subtle top accent line matching Layout header */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

          {/* Header */}
          <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Route className="h-3.5 w-3.5 text-primary shrink-0" strokeWidth={1.9} />
              <div className="min-w-0">
                <span className="font-heading text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground block truncate leading-tight">
                  Ruta y transporte
                </span>
                {mapScale && (
                  <span className="font-mono text-[9.5px] text-muted-foreground block truncate leading-tight mt-0.5">
                    Escala: {mapScale.label} · {mapScale.widthLabel}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              {pointA && pointB && (
                <button
                  type="button"
                  onClick={onSwapPoints}
                  title="Intercambiar origen y destino"
                  aria-label="Intercambiar origen y destino"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                </button>
              )}
              {(pointA || pointB) && (
                <button
                  type="button"
                  onClick={onClearPoints}
                  title="Limpiar ruta"
                  aria-label="Limpiar ruta"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={onToggle}
                title="Cerrar"
                aria-label="Cerrar panel"
                className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-4 max-h-[calc(100vh-8rem)] overflow-y-auto">
            {/* Origen y destino en timeline minimalista */}
            <div className="relative pl-5 space-y-2.5">
              <div className="absolute left-[6px] top-[9px] bottom-[9px] w-px bg-border/80" />

              <div className="relative flex items-center justify-between gap-2">
                <span
                  className={`absolute -left-5 w-3 h-3 rounded-full border-2 ${
                    pointA
                      ? "bg-emerald-400 border-card shadow-[0_0_8px_rgba(52,211,153,0.45)]"
                      : "bg-card border-muted-foreground/50"
                  }`}
                />
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                  Origen
                </span>
                <span className="text-xs font-medium text-foreground truncate max-w-[175px] tabular-nums">
                  {pointA
                    ? pointA.label || `${pointA.x.toFixed(1)}%, ${pointA.y.toFixed(1)}%`
                    : "—"}
                </span>
              </div>

              <div className="relative flex items-center justify-between gap-2">
                <span
                  className={`absolute -left-5 w-3 h-3 rounded-full border-2 ${
                    pointB
                      ? "bg-amber-400 border-card shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                      : pointA
                      ? "bg-card border-primary animate-pulse"
                      : "bg-card border-muted-foreground/50"
                  }`}
                />
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                  Destino
                </span>
                <span className="text-xs font-medium text-foreground truncate max-w-[175px] tabular-nums">
                  {pointB
                    ? pointB.label || `${pointB.x.toFixed(1)}%, ${pointB.y.toFixed(1)}%`
                    : "—"}
                </span>
              </div>
            </div>

            {/* Selector de transporte */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                  Transporte
                </span>
                <span className="text-[10px] text-muted-foreground/80">
                  {selectedMode === "auto" ? "Selección IA" : "Manual"}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {TRANSPORT_OPTIONS.map((opt) => {
                  const active = selectedMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectMode(opt.id)}
                      className={`h-8 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                        active
                          ? "bg-primary/12 border-primary/50 text-primary"
                          : "bg-secondary/35 border-border/60 text-muted-foreground hover:text-foreground hover:bg-secondary/70 hover:border-border"
                      }`}
                      title={opt.label}
                    >
                      <span className="flex items-center gap-1 text-[10px] font-medium leading-none">
                        <ModeIcon mode={opt.id} size={11} />
                        <span>{opt.shortLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resultados */}
            {pointA && pointB && estimate ? (
              <div className="space-y-3.5 pt-3 border-t border-border/60">
                {/* KPI principal */}
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                      Tiempo estimado
                    </div>
                    <div className="font-heading text-lg font-semibold text-foreground tracking-tight leading-snug tabular-nums mt-0.5">
                      {estimate.estimatedTime}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                      Distancia
                    </div>
                    <div className="font-mono text-xs text-foreground/90 tabular-nums mt-1">
                      {estimate.distanceLabel || `~${estimate.estimatedDistanceKm.toLocaleString("es-ES")} km`}
                    </div>
                  </div>
                </div>

                {/* Etiqueta transporte + estado IA */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      estimate.isLandUnreachable ? "text-red-300" : "text-primary"
                    }`}
                  >
                    <ModeIcon mode={estimate.recommendedMode} size={12} />
                    {estimate.recommendedLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    {isCalculatingAi ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin text-primary" />
                        IA…
                      </>
                    ) : estimate.avoidedWater ? (
                      "Sin barco"
                    ) : estimate.isAi ? (
                      <>
                        <Sparkles className="h-3 w-3 text-primary" />
                        IA
                      </>
                    ) : (
                      "Estimado"
                    )}
                  </span>
                </div>

                {/* Barra de terreno sutil */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono tabular-nums">
                    <span>Tierra {landPct}%</span>
                    <span>Agua {waterPct}%</span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-secondary overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-500/70 transition-all duration-300"
                      style={{ width: `${landPct}%` }}
                    />
                    <div
                      className="h-full bg-sky-500/75 transition-all duration-300"
                      style={{ width: `${waterPct}%` }}
                    />
                  </div>
                </div>

                {/* Resumen */}
                {estimate.summary && (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {estimate.summary}
                  </p>
                )}

                {/* Tramos */}
                {estimate.segments && estimate.segments.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-border/50">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                      Itinerario
                    </div>
                    {estimate.segments.map((seg, idx) => (
                      <div
                        key={`${seg.label}-${idx}`}
                        className="flex items-start justify-between gap-2 py-1"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="mt-0.5 text-muted-foreground shrink-0">
                            <ModeIcon mode={seg.mode} size={12} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-foreground truncate">
                              {seg.label}
                            </div>
                            {seg.detail && (
                              <div className="text-[10px] text-muted-foreground leading-snug">
                                {seg.detail}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-primary shrink-0 tabular-nums mt-0.5">
                          {seg.duration}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Nota */}
                {estimate.hazards && (
                  <p className="text-[10px] text-muted-foreground/85 border-l-2 border-primary/40 pl-2.5 leading-relaxed">
                    {estimate.hazards}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isCalculatingAi}
                  onClick={onRecalculateAi}
                  className="w-full h-8 rounded-lg bg-secondary/50 hover:bg-secondary/90 border border-border/80 hover:border-primary/40 text-[11px] font-medium text-foreground flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isCalculatingAi ? (
                    <Loader2 className="h-3 w-3 animate-spin text-primary" />
                  ) : (
                    <Sparkles className="h-3 w-3 text-primary" />
                  )}
                  Recalcular con IA
                </button>
              </div>
            ) : (
              <div className="pt-3 border-t border-border/60">
                <p className="text-[11px] text-muted-foreground leading-relaxed text-center">
                  {helperText}
                </p>
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
