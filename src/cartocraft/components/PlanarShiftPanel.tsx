import React from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { X, Compass, Moon, Sparkles, CloudMoon, Flame, ArrowUpRight, RotateCcw } from "lucide-react";

export type ParallelPlaneId = "material" | "shadowfell" | "feywild" | "suenos" | "pesadillas";

export interface ParallelPlaneConfig {
  id: ParallelPlaneId;
  name: string;
  shortName: string;
  group: "base" | "onirico";
  subtitle: string;
  description: string;
  color: string;
  wikiSlug?: string;
  mapFilter: string;
  vignetteGradient: string;
  tintOverlay: string;
}

export const PARALLEL_PLANES: Record<ParallelPlaneId, ParallelPlaneConfig> = {
  material: {
    id: "material",
    name: "Plano Material",
    shortName: "Material",
    group: "base",
    subtitle: "Realidad física",
    description: "El plano mortal base de Caldo de Dragón sin distorsiones planares.",
    color: "#70b8c8",
    wikiSlug: "el-plano-material",
    mapFilter: "none",
    vignetteGradient: "none",
    tintOverlay: "transparent",
  },
  shadowfell: {
    id: "shadowfell",
    name: "Shadowfell",
    shortName: "Shadowfell",
    group: "base",
    subtitle: "Eco de Sombras",
    description: "Reflejo lúgubre y desaturado donde el silencio, la ceniza y las sombras devoran el color.",
    color: "#a855f7",
    wikiSlug: "shadowfell",
    mapFilter: "grayscale(0.74) contrast(1.24) brightness(0.66) hue-rotate(210deg) saturate(1.15)",
    vignetteGradient:
      "radial-gradient(ellipse at center, rgba(15,10,30,0.08) 32%, rgba(10,6,24,0.68) 100%)",
    tintOverlay: "rgba(38, 18, 68, 0.24)",
  },
  feywild: {
    id: "feywild",
    name: "Feywild",
    shortName: "Feywild",
    group: "base",
    subtitle: "Eco Feérico",
    description: "Reflejo indómito de magia salvaje, bioluminiscencia esmeralda y crepúsculo perpetuo.",
    color: "#34d399",
    wikiSlug: "feywild",
    mapFilter: "saturate(1.75) contrast(1.08) brightness(1.05) hue-rotate(-14deg)",
    vignetteGradient:
      "radial-gradient(ellipse at center, rgba(52,211,153,0.04) 38%, rgba(6,78,59,0.44) 84%, rgba(88,28,135,0.48) 100%)",
    tintOverlay: "rgba(16, 185, 129, 0.10)",
  },
  suenos: {
    id: "suenos",
    name: "Reino de los Sueños",
    shortName: "Sueños",
    group: "onirico",
    subtitle: "Plano Onírico · Luz",
    description: "Dominio luminoso y etéreo del Plano Onírico, envuelto en bruma astral y calma dorada.",
    color: "#60a5fa",
    wikiSlug: "reino-de-los-suenos",
    mapFilter: "saturate(1.22) brightness(1.10) contrast(0.94) hue-rotate(12deg)",
    vignetteGradient:
      "radial-gradient(ellipse at center, rgba(251,191,36,0.06) 35%, rgba(30,58,138,0.52) 100%)",
    tintOverlay: "rgba(96, 165, 250, 0.14)",
  },
  pesadillas: {
    id: "pesadillas",
    name: "Reino de las Pesadillas",
    shortName: "Pesadillas",
    group: "onirico",
    subtitle: "Plano Onírico · Abismo",
    description: "Reflejo opresivo y carmesí del Plano Onírico donde los miedos cobran forma.",
    color: "#f43f5e",
    wikiSlug: "reino-de-las-pesadillas",
    mapFilter: "contrast(1.34) brightness(0.70) saturate(1.48) hue-rotate(-38deg)",
    vignetteGradient:
      "radial-gradient(ellipse at center, rgba(136,19,55,0.10) 30%, rgba(45,6,18,0.78) 100%)",
    tintOverlay: "rgba(190, 18, 60, 0.20)",
  },
};

const PLANE_ICONS: Record<ParallelPlaneId, React.ReactNode> = {
  material: <Compass className="h-3.5 w-3.5" strokeWidth={1.9} />,
  shadowfell: <Moon className="h-3.5 w-3.5" strokeWidth={1.9} />,
  feywild: <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} />,
  suenos: <CloudMoon className="h-3.5 w-3.5" strokeWidth={1.9} />,
  pesadillas: <Flame className="h-3.5 w-3.5" strokeWidth={1.9} />,
};

export interface PlanarMapOverride {
  cover_image: string;
  name: string;
  description?: string;
}

/**
 * Dedicated parallel-plane map artwork for specific zones (rendered at full original fidelity
 * without applying artificial CSS color filters or Material-plane water masks).
 */
export const PLANAR_MAP_OVERRIDES: Record<string, Partial<Record<ParallelPlaneId, PlanarMapOverride>>> = {
  "map-rid59mr": {
    shadowfell: {
      cover_image: "/images/maps/aeros_shadowfell.jpg",
      name: "Aeros (Shadowfell)",
      description: "Eco de Aeros en el Shadowfell: The Blight, El Lienzo, Las Tierras de La Plaga y Judgment.",
    },
  },
};

export function getPlanarMapOverride(
  mapId: string | null | undefined,
  planeId: ParallelPlaneId
): PlanarMapOverride | null {
  if (!mapId || planeId === "material") return null;
  return PLANAR_MAP_OVERRIDES[mapId]?.[planeId] || null;
}

interface PlanarShiftPanelProps {
  isOpen: boolean;
  activePlane: ParallelPlaneId;
  activeMapId?: string | null;
  activeMapName: string;
  onSelectPlane: (plane: ParallelPlaneId) => void;
  onClose: () => void;
}

export function PlanarShiftPanel({
  isOpen,
  activePlane,
  activeMapId,
  activeMapName,
  onSelectPlane,
  onClose,
}: PlanarShiftPanelProps) {
  const navigate = useNavigate();
  const currentCfg = PARALLEL_PLANES[activePlane];
  const basePlanes: ParallelPlaneId[] = ["material", "shadowfell", "feywild"];
  const oniricPlanes: ParallelPlaneId[] = ["suenos", "pesadillas"];

  const renderPlaneRow = (planeId: ParallelPlaneId) => {
    const cfg = PARALLEL_PLANES[planeId];
    const isActive = activePlane === planeId;
    const hasCustomMap = Boolean(getPlanarMapOverride(activeMapId, planeId));
    return (
      <button
        key={planeId}
        type="button"
        onClick={() => onSelectPlane(planeId)}
        className={`relative w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer group ${
          isActive
            ? "border-white/[0.16] text-foreground"
            : "bg-white/[0.02] hover:bg-white/[0.05] border-white/[0.06] text-muted-foreground hover:text-foreground"
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="planar-shift-active-pill"
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="absolute inset-0 rounded-xl pointer-events-none"
            style={{
              backgroundColor: `${cfg.color}18`,
              border: `1px solid ${cfg.color}66`,
            }}
          />
        )}
        <div className="relative z-10 flex items-start gap-2.5">
          <span
            className="mt-0.5 shrink-0 w-7 h-7 rounded-lg flex items-center justify-center border"
            style={{
              color: cfg.color,
              backgroundColor: `${cfg.color}14`,
              borderColor: `${cfg.color}38`,
            }}
          >
            {PLANE_ICONS[planeId]}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-heading font-bold tracking-wide text-foreground truncate inline-flex items-center gap-1.5">
                <span className="truncate">{cfg.name}</span>
                {hasCustomMap && (
                  <span
                    className="px-1.5 py-[1px] rounded text-[8.5px] font-mono uppercase tracking-wider border shrink-0"
                    style={{
                      color: cfg.color,
                      backgroundColor: `${cfg.color}18`,
                      borderColor: `${cfg.color}48`,
                    }}
                  >
                    Mapa
                  </span>
                )}
              </span>
              <span
                className="font-mono text-[9px] uppercase tracking-wider shrink-0"
                style={{ color: isActive ? cfg.color : undefined }}
              >
                {cfg.subtitle}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground/85 leading-snug mt-0.5 line-clamp-2">
              {cfg.description}
            </p>
          </div>
        </div>
      </button>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ opacity: 0, x: 24, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 24, y: -10, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="fixed top-[4.6rem] right-4 sm:right-6 z-[46] w-[332px] max-w-[calc(100vw-2rem)] rounded-2xl bg-gradient-to-b from-[#0b101c]/96 to-[#070a12]/98 backdrop-blur-2xl border border-white/[0.1] shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden text-foreground"
        >
          {/* Top hairline colored by active plane */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] transition-all duration-500"
            style={{
              background: `linear-gradient(90deg, transparent, ${currentCfg.color}bb, transparent)`,
            }}
          />

          {/* Plane Groups */}
          <div className="p-3.5 space-y-3 max-h-[78vh] overflow-y-auto">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/80">
                  Ecos del Plano Material
                </span>
                <motion.button
                  type="button"
                  onClick={onClose}
                  whileHover={{ rotate: 90, scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 420, damping: 20 }}
                  aria-label="Cerrar selector de planos"
                  className="w-6 h-6 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                >
                  <X className="h-3 w-3" strokeWidth={2.2} />
                </motion.button>
              </div>
              {basePlanes.map(renderPlaneRow)}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
              <span className="block px-1 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/80">
                Plano Onírico
              </span>
              {oniricPlanes.map(renderPlaneRow)}
            </div>

            {/* Footer quick wiki link */}
            {currentCfg.wikiSlug && (
              <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
                <span className="text-[10px] text-muted-foreground truncate">
                  Plano activo: <strong className="text-foreground">{currentCfg.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/articulo/${encodeURIComponent(currentCfg.wikiSlug!)}`)}
                  className="inline-flex items-center gap-1 text-[10px] font-heading font-semibold uppercase tracking-[0.14em] hover:underline shrink-0 cursor-pointer"
                  style={{ color: currentCfg.color }}
                >
                  <span>Leer wiki</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

interface PlanarAtmosphereOverlayProps {
  activePlane: ParallelPlaneId;
  activeMapName: string;
  hasCustomPlanarMap?: boolean;
  isTransitioning: boolean;
  onReturnToMaterial: () => void;
}

export function PlanarAtmosphereOverlay({
  activePlane,
  activeMapName,
  hasCustomPlanarMap = false,
  isTransitioning,
  onReturnToMaterial,
}: PlanarAtmosphereOverlayProps) {
  const cfg = PARALLEL_PLANES[activePlane];

  return (
    <>
      {/* Persistent non-blocking atmospheric veil when shifted into a parallel plane (skipped when dedicated planar map artwork exists) */}
      <AnimatePresence>
        {activePlane !== "material" && !hasCustomPlanarMap && (
          <motion.div
            key={`veil-${activePlane}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            className="pointer-events-none absolute inset-0 z-20"
            style={{
              background: `${cfg.vignetteGradient}, ${cfg.tintOverlay}`,
              mixBlendMode: activePlane === "feywild" ? "screen" : "normal",
            }}
          />
        )}
      </AnimatePresence>

      {/* Brief Planar Rift Transition Flash */}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            key={`rift-${activePlane}`}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: [0, 0.85, 0], scale: [0.85, 1.15, 1.35] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
            style={{
              background: `radial-gradient(circle at center, ${cfg.color}55 0%, ${cfg.color}18 45%, transparent 78%)`,
            }}
          />
        )}
      </AnimatePresence>

      {/* Subtle Active Parallel Plane Indicator Pill */}
      <AnimatePresence>
        {activePlane !== "material" && (
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="fixed top-[4.4rem] left-1/2 -translate-x-1/2 z-[41] flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-full bg-[#070b14]/90 backdrop-blur-xl border shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
            style={{ borderColor: `${cfg.color}55` }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: cfg.color, boxShadow: `0 0 10px ${cfg.color}` }}
            />
            <span className="font-heading text-[10.5px] font-bold uppercase tracking-[0.14em] text-foreground whitespace-nowrap">
              {cfg.name}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground hidden sm:inline truncate max-w-[180px]">
              · Eco de {activeMapName}
            </span>
            <button
              type="button"
              onClick={onReturnToMaterial}
              title="Volver al Plano Material"
              className="ml-1 px-2 py-0.5 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] text-[9.5px] font-mono uppercase tracking-wider text-foreground/90 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Material</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
