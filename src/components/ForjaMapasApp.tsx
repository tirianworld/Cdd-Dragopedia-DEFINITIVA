import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Dices,
  Download,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Castle,
  Home as HomeIcon,
  Compass,
  Landmark,
  Loader2,
} from "lucide-react";
import {
  ForjaAssetMap,
  ForjaConfig,
  ForjaMode,
  ForjaSize,
  generateFantasyTitle,
  loadForjaAssets,
  renderForjaMap,
} from "../utils/forjaMapRenderer";

const MODE_OPTIONS: Array<{ id: ForjaMode; label: string; desc: string; icon: React.ReactNode }> = [
  { id: "ciudad", label: "Ciudad", desc: "Ciudad medieval amurallada", icon: <Castle className="h-3.5 w-3.5" /> },
  { id: "aldea", label: "Aldea", desc: "Pueblo rural y caminos", icon: <HomeIcon className="h-3.5 w-3.5" /> },
  { id: "mazmorra", label: "Mazmorra", desc: "Salas, pasillos y tesoros", icon: <Landmark className="h-3.5 w-3.5" /> },
  { id: "reino", label: "Reino / Isla", desc: "Costa, montes y rutas", icon: <Compass className="h-3.5 w-3.5" /> },
];

export function ForjaMapasApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [assets, setAssets] = useState<ForjaAssetMap | null>(null);
  const [loadingAssets, setLoadingAssets] = useState(true);

  const [config, setConfig] = useState<ForjaConfig>({
    mode: "ciudad",
    seed: 48291,
    size: "medium",
    theme: "parchment",
    hasWalls: true,
    hasWater: true,
    showLabels: true,
    showAtmosphere: true,
  });

  // Viewport Pan & Zoom
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, px: 0, py: 0 });

  useEffect(() => {
    let active = true;
    loadForjaAssets()
      .then((loaded) => {
        if (active) {
          setAssets(loaded);
          setLoadingAssets(false);
        }
      })
      .catch((err) => {
        console.error("[Forja de Mapas] Error cargando assets:", err);
        if (active) setLoadingAssets(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!assets || !canvasRef.current) return;
    renderForjaMap(canvasRef.current, assets, config);
  }, [assets, config]);

  const randomizeSeed = () => {
    setConfig((prev) => ({
      ...prev,
      seed: Math.floor(10000 + Math.random() * 89999),
    }));
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement("a");
    const slug = generateFantasyTitle(config.mode, config.seed)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    link.download = `${slug}-${config.seed}.png`;
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.65, Math.min(2.8, z * factor)));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    setPan({
      x: dragStartRef.current.px + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.py + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const currentTitle = generateFantasyTitle(config.mode, config.seed);

  return (
    <div className="h-[calc(100vh-3.5rem)] w-full bg-[#05080f] text-foreground flex flex-col lg:flex-row overflow-hidden">
      {/* Left Cartographic Atelier Controls */}
      <aside className="w-full lg:w-[300px] shrink-0 bg-card/90 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-border/80 flex flex-col overflow-y-auto z-20">
        <div className="px-4 py-3.5 border-b border-border/60 space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-primary">
            <span className="w-4 h-px bg-primary/60" />
            <span>Cartografía Procedural</span>
          </div>
          <h1 className="font-heading text-lg font-extrabold tracking-[0.06em] text-foreground">
            Forja de Mapas
          </h1>
          <p className="text-[11px] text-muted-foreground leading-snug">
            Genera ciudades medievales, aldeas, mazmorras y reinos usando assets cartográficos ilustrados.
          </p>
        </div>

        <div className="p-4 space-y-3.5 flex-1">
          {/* Mode Selector */}
          <div className="space-y-2">
            <span className="text-[10px] font-heading uppercase tracking-[0.16em] text-muted-foreground font-semibold">
              Tipo de Mapa
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {MODE_OPTIONS.map((opt) => {
                const active = config.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, mode: opt.id }))}
                    className={`relative p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "border-primary/50 text-foreground"
                        : "bg-secondary/35 border-border/60 text-muted-foreground hover:text-foreground hover:border-border"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="forja-mode-pill"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-primary/15 border border-primary/40 pointer-events-none"
                      />
                    )}
                    <div className="relative z-10 flex items-center gap-1.5 text-xs font-heading font-bold">
                      <span className={active ? "text-primary" : ""}>{opt.icon}</span>
                      <span>{opt.label}</span>
                    </div>
                    <span className="relative z-10 block text-[10px] text-muted-foreground mt-0.5 truncate">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seed & Randomize */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-heading uppercase tracking-[0.16em] text-muted-foreground font-semibold">
                Semilla
              </span>
              <span className="font-mono text-[10px] text-primary truncate max-w-[170px]">
                {currentTitle}
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <input
                type="number"
                value={config.seed}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, seed: Math.max(1, parseInt(e.target.value, 10) || 1) }))
                }
                className="min-w-0 flex-1 h-9 px-3 rounded-lg bg-secondary/70 border border-border font-mono text-xs text-foreground"
              />
              <button
                type="button"
                onClick={randomizeSeed}
                className="shrink-0 h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-heading font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Dices className="h-3.5 w-3.5" />
                <span>Generar</span>
              </button>
            </div>
          </div>

          {/* Size */}
          <div className="space-y-2">
            <span className="text-[10px] font-heading uppercase tracking-[0.16em] text-muted-foreground font-semibold">
              Escala / Tamaño
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["small", "Pequeño"],
                  ["medium", "Mediano"],
                  ["large", "Grande"],
                ] as Array<[ForjaSize, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, size: id }))}
                  className={`h-8 rounded-lg border text-[11px] font-medium transition-all cursor-pointer ${
                    config.size === id
                      ? "bg-primary/15 border-primary/50 text-primary"
                      : "bg-secondary/35 border-border/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div className="space-y-2">
            <span className="text-[10px] font-heading uppercase tracking-[0.16em] text-muted-foreground font-semibold">
              Acabado Cartográfico
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setConfig((p) => ({ ...p, theme: "parchment" }))}
                className={`h-8 rounded-lg border text-[11px] font-medium cursor-pointer transition-all ${
                  config.theme === "parchment"
                    ? "bg-amber-500/15 border-amber-400/50 text-amber-200"
                    : "bg-secondary/35 border-border/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                Pergamino
              </button>
              <button
                type="button"
                onClick={() => setConfig((p) => ({ ...p, theme: "obsidian" }))}
                className={`h-8 rounded-lg border text-[11px] font-medium cursor-pointer transition-all ${
                  config.theme === "obsidian"
                    ? "bg-primary/15 border-primary/50 text-primary"
                    : "bg-secondary/35 border-border/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                Atlas Oscuro
              </button>
            </div>
          </div>

          {/* Feature Toggles */}
          <div className="space-y-2 pt-1 border-t border-border/60">
            <span className="text-[10px] font-heading uppercase tracking-[0.16em] text-muted-foreground font-semibold block">
              Elementos
            </span>
            <div className="space-y-2 text-xs">
              {config.mode === "ciudad" && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-foreground/85">Murallas y torres</span>
                  <input
                    type="checkbox"
                    checked={config.hasWalls}
                    onChange={(e) => setConfig((p) => ({ ...p, hasWalls: e.target.checked }))}
                    className="accent-primary"
                  />
                </label>
              )}
              {config.mode !== "mazmorra" && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-foreground/85">Río / Agua</span>
                  <input
                    type="checkbox"
                    checked={config.hasWater}
                    onChange={(e) => setConfig((p) => ({ ...p, hasWater: e.target.checked }))}
                    className="accent-primary"
                  />
                </label>
              )}
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-foreground/85">Etiquetas y títulos</span>
                <input
                  type="checkbox"
                  checked={config.showLabels}
                  onChange={(e) => setConfig((p) => ({ ...p, showLabels: e.target.checked }))}
                  className="accent-primary"
                />
              </label>
              {config.mode !== "mazmorra" && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-foreground/85">Nubes cartoony en bordes</span>
                  <input
                    type="checkbox"
                    checked={config.showAtmosphere}
                    onChange={(e) => setConfig((p) => ({ ...p, showAtmosphere: e.target.checked }))}
                    className="accent-primary"
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Export Button */}
        <div className="px-4 py-3 border-t border-border/60 shrink-0">
          <button
            type="button"
            disabled={!assets}
            onClick={handleDownloadPng}
            className="w-full h-9 rounded-xl bg-secondary/70 hover:bg-secondary border border-border hover:border-primary/45 text-xs font-heading font-bold uppercase tracking-[0.14em] text-foreground flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            <span>Exportar Mapa PNG</span>
          </button>
        </div>
      </aside>

      {/* Main Interactive Canvas Viewport */}
      <main
        className="flex-1 min-w-0 relative bg-[#04070d] overflow-hidden flex items-center justify-center p-4 cursor-grab active:cursor-grabbing select-none"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {loadingAssets && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#05080f]/80 backdrop-blur-sm">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <span className="text-xs font-heading uppercase tracking-[0.18em] text-muted-foreground">
              Cargando assets cartográficos...
            </span>
          </div>
        )}

        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <canvas
            ref={canvasRef}
            width={1280}
            height={820}
            className="max-w-full max-h-full w-auto h-auto object-contain rounded-xl shadow-[0_30px_80px_rgba(0,0,0,0.85)] border border-white/[0.08]"
          />
        </div>

        {/* Floating Zoom Bar (top-right, clear of Tarot AI orb and Radio) */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-1 p-1 rounded-xl bg-card/88 backdrop-blur-xl border border-border/80 shadow-xl">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.8, z * 1.18))}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/70 cursor-pointer"
            title="Acercar"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <span className="px-2 font-mono text-[10px] text-muted-foreground tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, z * 0.85))}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/70 cursor-pointer"
            title="Alejar"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/70 cursor-pointer"
            title="Restablecer vista"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </main>
    </div>
  );
}

export default ForjaMapasApp;
