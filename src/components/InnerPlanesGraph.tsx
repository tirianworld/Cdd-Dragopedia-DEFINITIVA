import React, { useState, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  X,
  Map as MapIcon,
  Layers,
  ExternalLink,
} from "lucide-react";

export type PlaneTier =
  | "nucleo"
  | "astral"
  | "eco"
  | "elemental"
  | "semiplano"
  | "quasiplano";

export interface InnerPlaneNode {
  id: string;
  name: string;
  tier: PlaneTier;
  tierLabel: string;
  color: string;
  glow: string;
  /** Coordinates mapped directly to /images/cloud/mopyJCz_ec054febeb.png in centered viewBox [-600..600, -400..400] */
  x: number;
  y: number;
  radius: number;
  summary: string;
  linkedMapId?: string;
  linkedMapLabel?: string;
}

export interface InnerPlaneEdge {
  from: string;
  to: string;
  kind: "radial" | "ring" | "border" | "echo";
}

const TIER_META: Record<
  PlaneTier,
  { label: string; short: string; color: string }
> = {
  nucleo: { label: "Núcleo", short: "Núcleo", color: "#5eead4" },
  astral: { label: "Anillo Astral", short: "Astral", color: "#38bdf8" },
  eco: { label: "Plano de Eco", short: "Ecos", color: "#c084fc" },
  elemental: { label: "Plano Elemental", short: "Elementales", color: "#f59e0b" },
  semiplano: { label: "Semiplano", short: "Semiplanos", color: "#94a3b8" },
  quasiplano: { label: "Quasiplano", short: "Quasiplanos", color: "#a7f3d0" },
};

// All 24 planes positioned faithfully according to the painted map /images/cloud/mopyJCz_ec054febeb.png
export const INNER_PLANES_NODES: InnerPlaneNode[] = [
  // 1. Núcleo
  {
    id: "material",
    name: "Plano Material",
    tier: "nucleo",
    tierLabel: "Núcleo Central",
    color: "#67e8f9",
    glow: "rgba(103,232,249,0.55)",
    x: 0,
    y: -12,
    radius: 30,
    summary:
      "Corazón de los Planos Interiores donde convergen el Mundo Conocido, los océanos mortales y las fronteras de todos los ecos y elementos.",
    linkedMapId: "map-agoog8k",
    linkedMapLabel: "Mundo Conocido",
  },

  // 2. Anillo Astral
  {
    id: "astral",
    name: "Plano Astral",
    tier: "astral",
    tierLabel: "Anillo Interior",
    color: "#2dd4bf",
    glow: "rgba(45,212,191,0.45)",
    x: 24,
    y: -102,
    radius: 17,
    summary:
      "Manto etéreo e iridiscente que envuelve por completo al Plano Material y sirve de antesala hacia los planos de eco.",
  },

  // 3. Planos de Eco
  {
    id: "shadowfell",
    name: "Shadowfell",
    tier: "eco",
    tierLabel: "Plano de Eco · Sombra",
    color: "#94a3b8",
    glow: "rgba(148,163,184,0.4)",
    x: -118,
    y: -118,
    radius: 20,
    summary:
      "Reflejo sombrío del Plano Material situado al noroeste, entre el Plano Astral, el Plano del Agua y los confines helados.",
  },
  {
    id: "feywild",
    name: "Feywild",
    tier: "eco",
    tierLabel: "Plano de Eco · Feérico",
    color: "#34d399",
    glow: "rgba(52,211,153,0.48)",
    x: 170,
    y: -18,
    radius: 20,
    summary:
      "Eco exuberante y bioluminiscente al este del Plano Astral, lindante con el Arrecife y el Quasiplano de la Foresta.",
  },
  {
    id: "onirico",
    name: "Plano Onírico",
    tier: "eco",
    tierLabel: "Plano de Eco · Sueños",
    color: "#a855f7",
    glow: "rgba(168,85,247,0.48)",
    x: -88,
    y: 102,
    radius: 19,
    summary:
      "Frontera púrpura de los sueños y la vigilia ubicada al suroeste, en contacto directo con Shadowfell y el Plano del Fuego.",
  },

  // 4. Los 4 Planos Elementales
  {
    id: "agua",
    name: "Plano del Agua",
    tier: "elemental",
    tierLabel: "Plano Elemental · Norte",
    color: "#38bdf8",
    glow: "rgba(56,189,248,0.5)",
    x: -22,
    y: -275,
    radius: 24,
    summary:
      "Inmensidad oceánica primordial al norte de los Planos Interiores. Su borde se mezcla con Hielo, Barro, Abisal y el Arrecife.",
  },
  {
    id: "tierra",
    name: "Plano de la Tierra",
    tier: "elemental",
    tierLabel: "Plano Elemental · Este",
    color: "#d97706",
    glow: "rgba(217,119,6,0.48)",
    x: 422,
    y: -28,
    radius: 24,
    summary:
      "Cordilleras colosales, cavernas y mesetas minerales al este. Da paso al Polvo, la Sal, el Cristal, el Barro y el Metal.",
  },
  {
    id: "fuego",
    name: "Plano del Fuego",
    tier: "elemental",
    tierLabel: "Plano Elemental · Sur",
    color: "#f97316",
    glow: "rgba(249,115,22,0.55)",
    x: 24,
    y: 176,
    radius: 24,
    summary:
      "Territorio volcánico y ardiente al sur de los Planos Interiores, rodeado por el Plano Onírico, Magma, Ceniza, Humo y Metal.",
    linkedMapId: "map-1yn70y0",
    linkedMapLabel: "Plano del Fuego",
  },
  {
    id: "aire",
    name: "Plano del Aire",
    tier: "elemental",
    tierLabel: "Plano Elemental · Oeste",
    color: "#60a5fa",
    glow: "rgba(96,165,250,0.5)",
    x: -360,
    y: 72,
    radius: 24,
    summary:
      "Cielo abierto infinito repleto de islas flotantes al oeste. Se enlaza con Vapor, Tormenta, Glacial y el Semiplano del Hielo.",
  },

  // 5. Los 6 Semiplanos
  {
    id: "hielo",
    name: "Semiplano del Hielo",
    tier: "semiplano",
    tierLabel: "Semiplano · Agua / Aire",
    color: "#bae6fd",
    glow: "rgba(186,230,253,0.4)",
    x: -292,
    y: -206,
    radius: 15,
    summary: "Cumbres perpetuas congeladas en la frontera noroeste entre el Plano del Aire y el Plano del Agua.",
  },
  {
    id: "barro",
    name: "Semiplano del Barro",
    tier: "semiplano",
    tierLabel: "Semiplano · Agua / Tierra",
    color: "#a16207",
    glow: "rgba(161,98,7,0.38)",
    x: 326,
    y: -202,
    radius: 15,
    summary: "Llanuras de fango, turberas y ciénagas que marcan el encuentro noreste entre Agua y Tierra.",
  },
  {
    id: "polvo",
    name: "Semiplano del Polvo",
    tier: "semiplano",
    tierLabel: "Semiplano · Tierra Interior",
    color: "#eab308",
    glow: "rgba(234,179,8,0.4)",
    x: 298,
    y: -8,
    radius: 16,
    summary:
      "Extensión árida y arenosa adyacente al Quasiplano de la Foresta y las cordilleras del Plano de la Tierra.",
    linkedMapId: "map-iaai74g",
    linkedMapLabel: "Semiplano del Polvo",
  },
  {
    id: "ceniza",
    name: "Semiplano de la Ceniza",
    tier: "semiplano",
    tierLabel: "Semiplano · Sur de Fuego",
    color: "#cbd5e1",
    glow: "rgba(203,213,225,0.35)",
    x: 18,
    y: 288,
    radius: 15,
    summary: "Desierto gris de brumas sulfurosas y ceniza volcánica en el borde meridional exterior del Plano del Fuego.",
  },
  {
    id: "magma",
    name: "Semiplano de la Magma",
    tier: "semiplano",
    tierLabel: "Semiplano · Suroeste de Fuego",
    color: "#ef4444",
    glow: "rgba(239,68,68,0.45)",
    x: -168,
    y: 222,
    radius: 15,
    summary: "Ríos de roca fundida y obsidiana en el flanco suroeste que bordean al Plano del Fuego.",
  },
  {
    id: "vapor",
    name: "Semiplano del Vapor",
    tier: "semiplano",
    tierLabel: "Semiplano · Aire / Agua",
    color: "#7dd3fc",
    glow: "rgba(125,211,252,0.38)",
    x: -232,
    y: 28,
    radius: 15,
    summary: "Bancos flotantes de niebla cálida e islotes suspendidos entre el Plano del Aire y las fronteras interiores.",
  },

  // 6. Los 9 Quasiplanos
  {
    id: "abisal",
    name: "Quasiplano Abisal",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Agua / Shadowfell",
    color: "#38bdf8",
    glow: "rgba(56,189,248,0.32)",
    x: -116,
    y: -206,
    radius: 13,
    summary: "Fosas abisales oscuras donde el Plano del Agua desciende hacia la penumbra de Shadowfell.",
  },
  {
    id: "glacial",
    name: "Quasiplano Glacial",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Hielo / Shadowfell",
    color: "#93c5fd",
    glow: "rgba(147,197,253,0.32)",
    x: -214,
    y: -140,
    radius: 13,
    summary: "Glaciares quebrados entre el Semiplano del Hielo, la Tormenta y las sombras de Shadowfell.",
  },
  {
    id: "tormenta",
    name: "Quasiplano de la Tormenta",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Aire / Shadowfell",
    color: "#818cf8",
    glow: "rgba(129,140,248,0.38)",
    x: -236,
    y: -68,
    radius: 13,
    summary: "Cielos perpetuos de relámpagos y vientos oscuros en la transición entre Aire y Shadowfell.",
  },
  {
    id: "arrecife",
    name: "Quasiplano del Arrecife",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Agua / Feywild",
    color: "#2dd4bf",
    glow: "rgba(45,212,191,0.38)",
    x: 112,
    y: -188,
    radius: 13,
    summary: "Arrecifes coralinos vibrantes donde se entrelazan las mareas del Agua con la magia de Feywild.",
  },
  {
    id: "cristal",
    name: "Quasiplano del Cristal",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Barro / Tierra",
    color: "#67e8f9",
    glow: "rgba(103,232,249,0.4)",
    x: 264,
    y: -118,
    radius: 13,
    summary: "Afloramientos de cuarzo y espejos minerales que unen las zonas húmedas con la piedra de la Tierra.",
  },
  {
    id: "sal",
    name: "Quasiplano de la Sal",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Tierra Exterior",
    color: "#f1f5f9",
    glow: "rgba(241,245,249,0.32)",
    x: 392,
    y: -134,
    radius: 13,
    summary: "Desiertos salinos y costras cristalinas que absorben la humedad entre Barro y Tierra.",
  },
  {
    id: "foresta",
    name: "Quasiplano de la Foresta",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Feywild / Polvo",
    color: "#22c55e",
    glow: "rgba(34,197,94,0.45)",
    x: 236,
    y: -20,
    radius: 15,
    summary:
      "Franja selvática primordial situada exactamente entre Feywild y el Semiplano del Polvo.",
    linkedMapId: "map-oa2vb83",
    linkedMapLabel: "Quasiplano Forestal",
  },
  {
    id: "humo",
    name: "Quasiplano del Humo",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Fuego / Tierra",
    color: "#a8a29e",
    glow: "rgba(168,162,158,0.36)",
    x: 214,
    y: 122,
    radius: 13,
    summary: "Fumarolas y nubes densas de hollín que ascienden entre los bordes del Fuego y la Tierra.",
  },
  {
    id: "metal",
    name: "Quasiplano del Metal",
    tier: "quasiplano",
    tierLabel: "Quasiplano · Fuego / Tierra",
    color: "#cbd5e1",
    glow: "rgba(203,213,225,0.38)",
    x: 344,
    y: 146,
    radius: 13,
    summary: "Picos férreos y vetas forjadas al calor volcánico entre el Plano del Fuego y el Plano de la Tierra.",
  },
];

export const INNER_PLANES_EDGES: InnerPlaneEdge[] = [
  // Núcleo <-> Astral <-> Ecos
  { from: "material", to: "astral", kind: "radial" },
  { from: "astral", to: "shadowfell", kind: "echo" },
  { from: "astral", to: "feywild", kind: "echo" },
  { from: "astral", to: "onirico", kind: "echo" },

  // Ecos entre sí
  { from: "shadowfell", to: "onirico", kind: "ring" },
  { from: "shadowfell", to: "arrecife", kind: "border" },
  { from: "feywild", to: "arrecife", kind: "border" },
  { from: "feywild", to: "foresta", kind: "border" },
  { from: "feywild", to: "humo", kind: "border" },
  { from: "onirico", to: "fuego", kind: "border" },
  { from: "onirico", to: "magma", kind: "border" },

  // Frontera oeste (Aire - Hielo - Agua - Shadowfell)
  { from: "aire", to: "vapor", kind: "border" },
  { from: "aire", to: "tormenta", kind: "border" },
  { from: "aire", to: "hielo", kind: "border" },
  { from: "vapor", to: "tormenta", kind: "border" },
  { from: "vapor", to: "onirico", kind: "border" },
  { from: "tormenta", to: "glacial", kind: "border" },
  { from: "tormenta", to: "shadowfell", kind: "border" },
  { from: "glacial", to: "hielo", kind: "border" },
  { from: "glacial", to: "shadowfell", kind: "border" },
  { from: "hielo", to: "agua", kind: "border" },
  { from: "hielo", to: "abisal", kind: "border" },
  { from: "abisal", to: "agua", kind: "border" },
  { from: "abisal", to: "shadowfell", kind: "border" },

  // Frontera noreste (Agua - Barro - Sal - Cristal - Tierra)
  { from: "agua", to: "arrecife", kind: "border" },
  { from: "agua", to: "barro", kind: "border" },
  { from: "barro", to: "cristal", kind: "border" },
  { from: "barro", to: "sal", kind: "border" },
  { from: "sal", to: "tierra", kind: "border" },
  { from: "cristal", to: "tierra", kind: "border" },
  { from: "cristal", to: "arrecife", kind: "border" },
  { from: "cristal", to: "foresta", kind: "border" },

  // Frontera este (Foresta - Polvo - Tierra)
  { from: "foresta", to: "polvo", kind: "border" },
  { from: "polvo", to: "tierra", kind: "border" },
  { from: "polvo", to: "humo", kind: "border" },

  // Frontera sur / sureste (Fuego - Humo - Metal - Ceniza - Magma)
  { from: "fuego", to: "humo", kind: "border" },
  { from: "fuego", to: "ceniza", kind: "border" },
  { from: "fuego", to: "magma", kind: "border" },
  { from: "humo", to: "metal", kind: "border" },
  { from: "metal", to: "tierra", kind: "border" },
  { from: "ceniza", to: "magma", kind: "border" },
  { from: "ceniza", to: "metal", kind: "border" },
];

interface InnerPlanesGraphProps {
  tabSelector?: React.ReactNode;
}

export function InnerPlanesGraph({ tabSelector }: InnerPlanesGraphProps) {
  const navigate = useNavigate();
  const [selectedPlaneId, setSelectedPlaneId] = useState<string | null>("material");
  const [hoveredPlaneId, setHoveredPlaneId] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<PlaneTier | "todos">("todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [showMapBackdrop, setShowMapBackdrop] = useState(true);

  // Pan & Zoom state
  const [viewBox, setViewBox] = useState({ zoom: 1, panX: 0, panY: 0 });
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const nodeById = useMemo(
    () => Object.fromEntries(INNER_PLANES_NODES.map((n) => [n.id, n])),
    []
  );

  const selectedPlane = selectedPlaneId ? nodeById[selectedPlaneId] : null;
  const activeFocusId = hoveredPlaneId || selectedPlaneId;

  const connectedToActive = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId) return set;
    set.add(activeFocusId);
    for (const e of INNER_PLANES_EDGES) {
      if (e.from === activeFocusId) set.add(e.to);
      if (e.to === activeFocusId) set.add(e.from);
    }
    return set;
  }, [activeFocusId]);

  const selectedNeighbors = useMemo(() => {
    if (!selectedPlaneId) return [];
    const ids = new Set<string>();
    for (const e of INNER_PLANES_EDGES) {
      if (e.from === selectedPlaneId) ids.add(e.to);
      if (e.to === selectedPlaneId) ids.add(e.from);
    }
    return Array.from(ids)
      .map((id) => nodeById[id])
      .filter(Boolean);
  }, [selectedPlaneId, nodeById]);

  const filteredIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return new Set(
      INNER_PLANES_NODES.filter((n) => {
        if (tierFilter !== "todos" && n.tier !== tierFilter) return false;
        if (q && !n.name.toLowerCase().includes(q) && !n.tierLabel.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      }).map((n) => n.id)
    );
  }, [tierFilter, searchQuery]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    setViewBox((prev) => ({
      ...prev,
      zoom: Math.max(0.65, Math.min(2.6, prev.zoom * factor)),
    }));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".interactive-ui")) return;
    isPanningRef.current = true;
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: viewBox.panX,
      panY: viewBox.panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isPanningRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setViewBox((prev) => ({
      ...prev,
      panX: panStartRef.current.panX + dx,
      panY: panStartRef.current.panY + dy,
    }));
  };

  const handlePointerUp = () => {
    isPanningRef.current = false;
  };

  const resetView = () => setViewBox({ zoom: 1, panX: 0, panY: 0 });

  return (
    <div
      className="relative w-full h-[calc(100vh-3.5rem)] bg-[#04070d] overflow-hidden select-none text-foreground"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Subtle deep-space backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 50%, rgba(56,189,248,0.08) 0%, rgba(168,85,247,0.04) 45%, transparent 78%)",
        }}
      />

      {/* Top Bar */}
      <div className="absolute top-3.5 left-4 right-4 z-30 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto interactive-ui">
          {tabSelector}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto interactive-ui">
          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar plano..."
              className="h-8 w-40 sm:w-48 pl-8 pr-2.5 rounded-lg bg-[#080d18]/85 border border-white/[0.1] text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 backdrop-blur-xl"
            />
          </div>

          {/* Toggle Painted Map Backdrop */}
          <button
            type="button"
            onClick={() => setShowMapBackdrop((v) => !v)}
            className={`h-8 px-3 rounded-lg border text-[10px] font-heading font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 backdrop-blur-xl transition-all cursor-pointer ${
              showMapBackdrop
                ? "bg-primary/15 border-primary/45 text-primary"
                : "bg-[#080d18]/85 border-white/[0.1] text-muted-foreground hover:text-foreground"
            }`}
            title="Mostrar u ocultar el mapa pintado de fondo"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mapa base</span>
          </button>

          {/* Direct link to Explorar Mundo */}
          <button
            type="button"
            onClick={() => navigate("/mundo#/map/map-pabwctf")}
            className="h-8 px-3 rounded-lg bg-[#080d18]/85 hover:bg-white/[0.08] border border-white/[0.1] hover:border-primary/40 text-[10px] font-heading font-semibold uppercase tracking-[0.14em] text-foreground/85 hover:text-primary flex items-center gap-1.5 backdrop-blur-xl transition-all cursor-pointer"
            title="Abrir el mapa completo de Planos Interiores en Explorar Mundo"
          >
            <MapIcon className="w-3.5 h-3.5 text-primary" />
            <span className="hidden md:inline">Explorar mapa</span>
          </button>
        </div>
      </div>

      {/* Bottom Filter Strip & Zoom Controls */}
      <div className="absolute bottom-4 left-4 right-4 z-30 flex items-center justify-between gap-3 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#080d18]/85 border border-white/[0.08] backdrop-blur-xl pointer-events-auto interactive-ui">
          {(["todos", "elemental", "eco", "semiplano", "quasiplano"] as const).map((tier) => {
            const active = tierFilter === tier;
            const label = tier === "todos" ? "Todos (24)" : TIER_META[tier].short;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-heading font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer ${
                  active
                    ? "bg-primary/20 text-primary border border-primary/40"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#080d18]/85 border border-white/[0.08] backdrop-blur-xl pointer-events-auto interactive-ui">
          <button
            type="button"
            onClick={() => setViewBox((p) => ({ ...p, zoom: Math.min(2.6, p.zoom * 1.18) }))}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/[0.08] cursor-pointer"
            title="Acercar"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewBox((p) => ({ ...p, zoom: Math.max(0.65, p.zoom * 0.85) }))}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/[0.08] cursor-pointer"
            title="Alejar"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/[0.08] cursor-pointer"
            title="Centrar vista"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Interactive SVG Canvas */}
      <div className="absolute inset-0 flex items-center justify-center cursor-grab active:cursor-grabbing">
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `translate(${viewBox.panX}px, ${viewBox.panY}px) scale(${viewBox.zoom})`,
          }}
        >
          <svg
            viewBox="-580 -395 1160 790"
            className="w-full h-full max-w-[1400px] max-h-[950px] overflow-visible"
          >
            <defs>
              <clipPath id="innerPlanesOvalClip">
                <ellipse cx={0} cy={-12} rx={505} ry={348} />
              </clipPath>
              <radialGradient id="corePulseGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.28" />
                <stop offset="65%" stopColor="#2dd4bf" stopOpacity="0.06" />
                <stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Optional painted Planos Interiores map backdrop subtly blended */}
            {showMapBackdrop && (
              <image
                href="/images/cloud/mopyJCz_ec054febeb.png"
                x={-555}
                y={-375}
                width={1110}
                height={750}
                preserveAspectRatio="xMidYMid meet"
                opacity={0.38}
                clipPath="url(#innerPlanesOvalClip)"
              />
            )}

            {/* Sacred concentric astrolabe rings */}
            <g opacity={0.55} className="pointer-events-none">
              <ellipse cx={0} cy={-12} rx={505} ry={348} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1.1} />
              <ellipse cx={0} cy={-12} rx={378} ry={258} fill="none" stroke="rgba(212,168,83,0.18)" strokeWidth={0.9} strokeDasharray="4 6" />
              <ellipse cx={0} cy={-12} rx={212} ry={148} fill="none" stroke="rgba(168,85,247,0.22)" strokeWidth={0.9} strokeDasharray="3 5" />
              <ellipse cx={0} cy={-12} rx={118} ry={96} fill="none" stroke="rgba(45,212,191,0.34)" strokeWidth={1.2} />
              <circle cx={0} cy={-12} r={84} fill="url(#corePulseGrad)" />
            </g>

            {/* Edges */}
            <g>
              {INNER_PLANES_EDGES.map((edge, idx) => {
                const a = nodeById[edge.from];
                const b = nodeById[edge.to];
                if (!a || !b) return null;
                const isConnected = activeFocusId
                  ? edge.from === activeFocusId || edge.to === activeFocusId
                  : true;
                const matchesFilter = filteredIds.has(edge.from) || filteredIds.has(edge.to);
                const strokeColor =
                  edge.kind === "radial"
                    ? "#67e8f9"
                    : edge.kind === "echo"
                    ? "#c084fc"
                    : isConnected && activeFocusId
                    ? a.color
                    : "rgba(255,255,255,0.28)";

                return (
                  <line
                    key={`${edge.from}-${edge.to}-${idx}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={strokeColor}
                    strokeWidth={isConnected && activeFocusId ? 1.9 : 1}
                    strokeDasharray={edge.kind === "border" ? "4 4" : undefined}
                    strokeOpacity={
                      !matchesFilter
                        ? 0.06
                        : isConnected
                        ? activeFocusId
                          ? 0.85
                          : 0.42
                        : 0.08
                    }
                    className="transition-all duration-200 pointer-events-none"
                  />
                );
              })}
            </g>

            {/* Plane Nodes */}
            <g>
              {INNER_PLANES_NODES.map((node) => {
                const isSelected = selectedPlaneId === node.id;
                const isHovered = hoveredPlaneId === node.id;
                const inFocus = !activeFocusId || connectedToActive.has(node.id);
                const inFilter = filteredIds.has(node.id);
                const dimmed = !inFilter || !inFocus;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlaneId(node.id);
                    }}
                    onMouseEnter={() => setHoveredPlaneId(node.id)}
                    onMouseLeave={() => setHoveredPlaneId(null)}
                    className="interactive-ui cursor-pointer"
                    style={{
                      opacity: dimmed ? 0.2 : 1,
                      transition: "opacity 0.2s ease",
                    }}
                  >
                    {/* Soft glow halo */}
                    <circle
                      r={node.radius + (isSelected || isHovered ? 12 : 6)}
                      fill={node.color}
                      opacity={isSelected ? 0.22 : isHovered ? 0.16 : 0.08}
                    />
                    {/* Selection outer ring */}
                    {(isSelected || isHovered) && (
                      <circle
                        r={node.radius + 5}
                        fill="none"
                        stroke={node.color}
                        strokeWidth={1.3}
                        strokeOpacity={0.85}
                        strokeDasharray="3 3"
                      />
                    )}
                    {/* Core node disc */}
                    <circle
                      r={node.radius}
                      fill="#070c16"
                      stroke={node.color}
                      strokeWidth={node.tier === "nucleo" || node.tier === "elemental" ? 2.2 : 1.5}
                      style={{
                        filter: `drop-shadow(0 0 10px ${node.glow})`,
                      }}
                    />
                    <circle
                      r={Math.max(4, node.radius * 0.42)}
                      fill={node.color}
                      opacity={0.92}
                    />
                    {/* Linked map badge dot */}
                    {node.linkedMapId && (
                      <circle
                        cx={node.radius * 0.72}
                        cy={-node.radius * 0.72}
                        r={4.2}
                        fill="#e5c174"
                        stroke="#070c16"
                        strokeWidth={1.2}
                      />
                    )}

                    {/* Clean readable pill label */}
                    <g transform={`translate(0, ${node.radius + 13})`}>
                      <rect
                        x={-(node.name.length * 3.1 + 10)}
                        y={-9}
                        width={node.name.length * 6.2 + 20}
                        height={17}
                        rx={5}
                        fill="rgba(6, 10, 18, 0.88)"
                        stroke={isSelected || isHovered ? node.color : "rgba(255,255,255,0.12)"}
                        strokeWidth={0.8}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={isSelected || isHovered ? "#ffffff" : "rgba(241,245,249,0.92)"}
                        fontSize={node.tier === "nucleo" || node.tier === "elemental" ? 10.5 : 9.2}
                        fontWeight={node.tier === "nucleo" || node.tier === "elemental" ? 700 : 600}
                        className="font-heading tracking-wide"
                      >
                        {node.name}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>

      {/* Right-hand Editorial Inspector Drawer */}
      <AnimatePresence>
        {selectedPlane && (
          <motion.aside
            key={selectedPlane.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="interactive-ui absolute top-16 right-4 z-30 w-[300px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-9.5rem)] overflow-y-auto rounded-2xl bg-[#070c16]/92 backdrop-blur-2xl border border-white/[0.1] shadow-2xl"
          >
            <div
              className="h-1 w-full"
              style={{
                background: `linear-gradient(90deg, ${selectedPlane.color}, transparent)`,
              }}
            />
            <div className="p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block text-[9.5px] font-mono uppercase tracking-[0.18em] font-semibold"
                    style={{ color: selectedPlane.color }}
                  >
                    {selectedPlane.tierLabel}
                  </span>
                  <h2 className="font-heading text-lg font-bold text-white leading-tight mt-0.5">
                    {selectedPlane.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlaneId(null)}
                  className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/[0.08] cursor-pointer shrink-0"
                  title="Cerrar panel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-white/75">
                {selectedPlane.summary}
              </p>

              {/* Direct button to open CartoCraft map if linked */}
              {selectedPlane.linkedMapId && (
                <button
                  type="button"
                  onClick={() => navigate(`/mundo#/map/${selectedPlane.linkedMapId}`)}
                  className="w-full py-2 px-3 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-xs font-heading font-semibold uppercase tracking-[0.12em] text-primary flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir {selectedPlane.linkedMapLabel}</span>
                </button>
              )}

              {/* Connected Neighbors */}
              {selectedNeighbors.length > 0 && (
                <div className="pt-2.5 border-t border-white/[0.08] space-y-2">
                  <div className="text-[10px] font-heading uppercase tracking-[0.16em] text-muted-foreground">
                    Planos colindantes ({selectedNeighbors.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNeighbors.map((nb) => (
                      <button
                        key={nb.id}
                        type="button"
                        onClick={() => setSelectedPlaneId(nb.id)}
                        className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] text-[10.5px] text-white/85 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: nb.color }}
                        />
                        <span>{nb.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Small Legend */}
              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[9.5px] font-mono text-muted-foreground/80">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#e5c174]" />
                  Tiene mapa interactivo
                </span>
                <span>24 planos</span>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
