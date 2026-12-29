import React, { useState } from "react";
import { motion } from "motion/react";
import { PRIMORDIAL_PILLARS } from "./PrimordialMagicGraph";
import { GraphShareModal } from "./GraphShareModal";
import { DiscordBotModal } from "./DiscordBotModal";

interface GraphsHubProps {
  onSelectGraph: (tab: "magias" | "cosmos" | "planos") => void;
  articlesCount?: number;
}

const DEGREE_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

export function GraphsHub({ onSelectGraph, articlesCount = 0 }: GraphsHubProps) {
  const [shareModal, setShareModal] = useState<{ isOpen: boolean; graph: "hub" | "cosmos" | "magias" }>({
    isOpen: false,
    graph: "hub",
  });
  const [discordModalOpen, setDiscordModalOpen] = useState(false);

  const [pillarColors] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("primordial_pillar_colors");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const astrosCount = articlesCount > 0 ? articlesCount : 290;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] w-full bg-[#05080f] text-foreground font-body py-8 sm:py-10 px-4 sm:px-6 lg:px-10 overflow-y-auto relative">
      {/* Subtle architectural background vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(45, 212, 191, 0.05) 0%, transparent 65%), radial-gradient(ellipse 60% 40% at 85% 90%, rgba(212, 168, 83, 0.04) 0%, transparent 60%)",
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto space-y-8">
        {/* 1. Editorial Masthead */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative pb-7 border-b border-white/[0.08]"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-3 text-[10px] font-heading font-semibold uppercase tracking-[0.28em] text-primary/85">
                <span className="w-8 h-[1px] bg-primary/60" />
                <span>Observatorio Cartográfico · Caldo de Dragón</span>
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-foreground tracking-[0.06em] leading-[1.1]">
                Compendio de Grafos
              </h1>

              <p className="text-sm sm:text-[15px] text-muted-foreground/90 leading-relaxed font-light">
                Cartografía astral y cosmología interactiva del universo. Selecciona un atlas para
                inspeccionar las leyes metafísicas de la magia o navegar por la red viva de
                constelaciones y vínculos entre entidades.
              </p>
            </div>

            {/* Right Telemetry & Minimal Actions */}
            <div className="flex flex-col sm:items-end gap-4 shrink-0">
              <div className="flex items-center gap-6 px-4 py-2.5 rounded-xl bg-[#0a0f1a]/80 border border-white/[0.07] backdrop-blur-md">
                <div className="flex flex-col">
                  <span className="font-mono text-base font-bold text-foreground leading-none">03</span>
                  <span className="text-[9px] font-heading uppercase tracking-[0.2em] text-muted-foreground mt-1">
                    Atlas
                  </span>
                </div>
                <span className="h-6 w-[1px] bg-white/[0.08]" />
                <div className="flex flex-col">
                  <span className="font-mono text-base font-bold text-foreground leading-none">{astrosCount}</span>
                  <span className="text-[9px] font-heading uppercase tracking-[0.2em] text-muted-foreground mt-1">
                    Astros
                  </span>
                </div>
                <span className="h-6 w-[1px] bg-white/[0.08]" />
                <div className="flex flex-col">
                  <span className="font-mono text-base font-bold text-foreground leading-none">06</span>
                  <span className="text-[9px] font-heading uppercase tracking-[0.2em] text-muted-foreground mt-1">
                    Polos
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareModal({ isOpen: true, graph: "hub" })}
                  className="px-3.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.1] hover:border-primary/40 text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-foreground/85 hover:text-primary transition-all cursor-pointer"
                >
                  Compartir Compendio
                </button>
                <button
                  type="button"
                  onClick={() => setDiscordModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.1] hover:border-white/25 text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                >
                  Bot Discord
                </button>
              </div>
            </div>
          </div>
        </motion.header>

        {/* 2. Flagship Atlas Monoliths */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* ATLAS I: Magias Primordiales */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onSelectGraph("magias")}
            className="aaa-card-glint group relative flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#0b101c] to-[#070a12] border border-white/[0.09] hover:border-[#d4a853]/50 overflow-hidden transition-all duration-400 hover:-translate-y-1 hover:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] cursor-pointer ring-1 ring-inset ring-white/[0.04]"
          >
            {/* Top metallic accent hairline */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4a853]/65 to-transparent opacity-60 group-hover:opacity-100 transition-opacity z-20" />

            {/* Instrument Viewport */}
            <div className="relative w-full h-64 sm:h-72 bg-[#060911] border-b border-white/[0.07] overflow-hidden flex items-center justify-center">
              {/* Subtle astronomical registration corners */}
              <span className="pointer-events-none absolute top-3 left-3 w-3 h-3 border-t border-l border-white/20" />
              <span className="pointer-events-none absolute top-3 right-3 w-3 h-3 border-t border-r border-white/20" />
              <span className="pointer-events-none absolute bottom-3 left-3 w-3 h-3 border-b border-l border-white/20" />
              <span className="pointer-events-none absolute bottom-3 right-3 w-3 h-3 border-b border-r border-white/20" />

              {/* Top coordinate strip */}
              <div className="absolute top-4 left-5 right-5 z-10 flex items-center justify-between text-[10px] font-mono tracking-[0.2em] uppercase">
                <span className="text-[#d4a853]/90 font-semibold">ATLAS I · COSMOLOGÍA</span>
                <span className="flex items-center gap-2 text-muted-foreground/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4a853] animate-pulse" />
                  <span>HEXAGRAMA</span>
                </span>
              </div>

              {/* Living Sacred Geometry SVG */}
              <svg
                className="w-full h-full absolute inset-0 opacity-90 group-hover:scale-[1.04] transition-transform duration-700 ease-out pointer-events-none"
                viewBox="-220 -180 440 360"
              >
                <defs>
                  <radialGradient id="atelierMagicAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#d4a853" stopOpacity="0.22" />
                    <stop offset="45%" stopColor="#8b5cf6" stopOpacity="0.09" />
                    <stop offset="100%" stopColor="transparent" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <circle cx={0} cy={0} r={148} fill="url(#atelierMagicAura)" />

                {/* Meridian crosshair hairlines */}
                <line x1={-210} y1={0} x2={210} y2={0} stroke="rgba(255,255,255,0.04)" strokeWidth={0.8} />
                <line x1={0} y1={-170} x2={0} y2={170} stroke="rgba(255,255,255,0.04)" strokeWidth={0.8} />

                {/* Graduated rotating degree ring */}
                <motion.g
                  animate={{ rotate: 360 }}
                  transition={{ duration: 140, repeat: Infinity, ease: "linear" }}
                >
                  <circle cx={0} cy={0} r={134} fill="none" stroke="rgba(212, 168, 83, 0.16)" strokeWidth={0.8} />
                  {DEGREE_TICKS.map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    const isMajor = deg % 30 === 0;
                    const r1 = isMajor ? 127 : 131;
                    const r2 = 135;
                    return (
                      <line
                        key={`m-tick-${deg}`}
                        x1={Math.cos(rad) * r1}
                        y1={Math.sin(rad) * r1}
                        x2={Math.cos(rad) * r2}
                        y2={Math.sin(rad) * r2}
                        stroke={isMajor ? "rgba(212, 168, 83, 0.45)" : "rgba(255, 255, 255, 0.12)"}
                        strokeWidth={isMajor ? 1 : 0.6}
                      />
                    );
                  })}
                </motion.g>

                {/* Inner counter-rotating filigree ring */}
                <motion.g
                  animate={{ rotate: -360 }}
                  transition={{ duration: 180, repeat: Infinity, ease: "linear" }}
                >
                  <circle cx={0} cy={0} r={74} fill="none" stroke="rgba(255, 255, 255, 0.12)" strokeWidth={0.7} strokeDasharray="3 5" />
                </motion.g>

                {/* Equilibrium Hexagram */}
                <circle cx={0} cy={0} r={112} fill="none" stroke="rgba(255, 255, 255, 0.12)" strokeWidth={0.8} />
                <polygon
                  points="0,-112 96.99,56 -96.99,56"
                  fill="rgba(212, 168, 83, 0.03)"
                  stroke="rgba(212, 168, 83, 0.42)"
                  strokeWidth={1}
                />
                <polygon
                  points="0,112 -96.99,-56 96.99,-56"
                  fill="rgba(167, 139, 250, 0.03)"
                  stroke="rgba(167, 139, 250, 0.38)"
                  strokeWidth={1}
                />

                {/* Central Singularity */}
                <circle cx={0} cy={0} r={14} fill="none" stroke="rgba(212, 168, 83, 0.45)" strokeWidth={0.9} />
                <circle cx={0} cy={0} r={5} fill="#f8fafc" />
                <circle cx={0} cy={0} r={2.5} fill="#d4a853" />

                {/* 6 Primordial Poles */}
                {PRIMORDIAL_PILLARS.map((p) => {
                  const rad = (p.angleDeg * Math.PI) / 180;
                  const x = Math.cos(rad) * 112;
                  const y = Math.sin(rad) * 112;
                  const color = pillarColors[p.id] || p.color;
                  return (
                    <g key={`atelier-pole-${p.id}`}>
                      <line x1={0} y1={0} x2={x} y2={y} stroke={color} strokeWidth={0.8} strokeOpacity={0.3} strokeDasharray="2 4" />
                      <circle cx={x} cy={y} r={15} fill={color} opacity={0.14} />
                      <circle cx={x} cy={y} r={10.5} fill="#080c15" stroke={color} strokeWidth={1.8} />
                      <circle cx={x} cy={y} r={4.2} fill={color} />
                    </g>
                  );
                })}
              </svg>

              {/* Bottom subtle legend */}
              <div className="absolute bottom-3.5 left-5 right-5 z-10 flex items-center justify-between text-[9.5px] font-mono uppercase tracking-[0.18em] text-muted-foreground/75">
                <span>2ª GENERACIÓN · MAGIA ÁUREA</span>
                <span>BÓVEDA GEOMÉTRICA</span>
              </div>
            </div>

            {/* Editorial Content Body */}
            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground tracking-[0.05em] group-hover:text-[#e5c174] transition-colors">
                  Magias Primordiales
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-light">
                  Sistema cosmológico que estructura toda la energía arcana de Caldo de Dragón.
                  Organiza los seis Polos Primordiales, sus 28 submagias canónicas y el patrón
                  geométrico exterior de 2ª Generación liderado por la Magia Áurea.
                </p>
              </div>

              <div className="space-y-5">
                {/* Architectural Spec Strip */}
                <div className="grid grid-cols-3 border-y border-white/[0.07] py-3 text-center">
                  <div>
                    <span className="font-mono text-sm font-bold text-foreground block">06</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Polos</span>
                  </div>
                  <div className="border-x border-white/[0.07]">
                    <span className="font-mono text-sm font-bold text-foreground block">28</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Submagias</span>
                  </div>
                  <div>
                    <span className="font-mono text-sm font-bold text-[#e5c174] block">Áurea</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">2ª Gen</span>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-heading font-bold uppercase tracking-[0.18em] text-[#e5c174] group-hover:text-white transition-colors inline-flex items-center gap-2">
                    <span>Abrir Mandala</span>
                    <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShareModal({ isOpen: true, graph: "magias" });
                    }}
                    className="px-3 py-1.5 rounded-md text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground border border-white/[0.08] hover:border-white/25 transition-all cursor-pointer"
                  >
                    Compartir
                  </button>
                </div>
              </div>
            </div>
          </motion.article>

          {/* ATLAS II: Constelaciones del Cosmos */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onSelectGraph("cosmos")}
            className="aaa-card-glint group relative flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#0a111d] to-[#060a12] border border-white/[0.09] hover:border-primary/55 overflow-hidden transition-all duration-400 hover:-translate-y-1 hover:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] cursor-pointer ring-1 ring-inset ring-white/[0.04]"
          >
            {/* Top metallic accent hairline */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/70 to-transparent opacity-60 group-hover:opacity-100 transition-opacity z-20" />

            {/* Instrument Viewport */}
            <div className="relative w-full h-64 sm:h-72 bg-[#050912] border-b border-white/[0.07] overflow-hidden flex items-center justify-center">
              {/* Astronomical registration corners */}
              <span className="pointer-events-none absolute top-3 left-3 w-3 h-3 border-t border-l border-white/20" />
              <span className="pointer-events-none absolute top-3 right-3 w-3 h-3 border-t border-r border-white/20" />
              <span className="pointer-events-none absolute bottom-3 left-3 w-3 h-3 border-b border-l border-white/20" />
              <span className="pointer-events-none absolute bottom-3 right-3 w-3 h-3 border-b border-r border-white/20" />

              {/* Top coordinate strip */}
              <div className="absolute top-4 left-5 right-5 z-10 flex items-center justify-between text-[10px] font-mono tracking-[0.2em] uppercase">
                <span className="text-primary font-semibold">ATLAS II · ASTROGRAFÍA</span>
                <span className="flex items-center gap-2 text-muted-foreground/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  <span>EN VIVO</span>
                </span>
              </div>

              {/* Living Celestial Constellation SVG */}
              <svg
                className="w-full h-full absolute inset-0 opacity-90 group-hover:scale-[1.04] transition-transform duration-700 ease-out pointer-events-none"
                viewBox="-220 -180 440 360"
              >
                <defs>
                  <radialGradient id="atelierCosmosAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.2" />
                    <stop offset="50%" stopColor="#0284c7" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="transparent" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <circle cx={0} cy={0} r={155} fill="url(#atelierCosmosAura)" />

                {/* Meridian crosshair hairlines */}
                <line x1={-210} y1={0} x2={210} y2={0} stroke="rgba(255,255,255,0.04)" strokeWidth={0.8} />
                <line x1={0} y1={-170} x2={0} y2={170} stroke="rgba(255,255,255,0.04)" strokeWidth={0.8} />

                {/* Rotating Astrolabe Ring */}
                <motion.g
                  animate={{ rotate: -360 }}
                  transition={{ duration: 150, repeat: Infinity, ease: "linear" }}
                >
                  <circle cx={0} cy={0} r={134} fill="none" stroke="rgba(45, 212, 191, 0.16)" strokeWidth={0.8} strokeDasharray="2 6" />
                  <circle cx={0} cy={0} r={92} fill="none" stroke="rgba(56, 189, 248, 0.12)" strokeWidth={0.7} />
                </motion.g>

                {/* Constellation Link Threads */}
                <g stroke="rgba(125, 211, 252, 0.42)" strokeWidth={1}>
                  <line x1={-105} y1={-55} x2={-35} y2={-85} />
                  <line x1={-35} y1={-85} x2={58} y2={-62} />
                  <line x1={58} y1={-62} x2={112} y2={-14} />
                  <line x1={-105} y1={-55} x2={-122} y2={22} />
                  <line x1={-122} y1={22} x2={-42} y2={42} />
                  <line x1={-42} y1={42} x2={44} y2={48} />
                  <line x1={44} y1={48} x2={112} y2={-14} />
                  <line x1={-35} y1={-85} x2={0} y2={0} strokeDasharray="3 4" strokeOpacity={0.28} />
                  <line x1={0} y1={0} x2={44} y2={48} strokeDasharray="3 4" strokeOpacity={0.28} />
                  <line x1={-42} y1={42} x2={-12} y2={102} />
                  <line x1={44} y1={48} x2={94} y2={92} />
                </g>

                {/* Stars */}
                {[
                  { x: -105, y: -55, r: 4, color: "#67e8f9" },
                  { x: -35, y: -85, r: 6, color: "#ffffff", isAlpha: true },
                  { x: 58, y: -62, r: 3.8, color: "#38bdf8" },
                  { x: 112, y: -14, r: 5, color: "#e5c174" },
                  { x: -122, y: 22, r: 3.2, color: "#93c5fd" },
                  { x: -42, y: 42, r: 4.5, color: "#a78bfa" },
                  { x: 44, y: 48, r: 5.8, color: "#ffffff", isAlpha: true },
                  { x: 0, y: 0, r: 2.8, color: "#7dd3fc" },
                  { x: -12, y: 102, r: 3.8, color: "#a5b4fc" },
                  { x: 94, y: 92, r: 4.2, color: "#2dd4bf" },
                ].map((star, i) => (
                  <g key={`atelier-star-${i}`}>
                    {star.isAlpha && (
                      <>
                        <circle cx={star.x} cy={star.y} r={star.r * 2.8} fill="#2dd4bf" opacity={0.14} />
                        <circle cx={star.x} cy={star.y} r={star.r * 1.6} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={0.6} />
                      </>
                    )}
                    <circle cx={star.x} cy={star.y} r={star.r} fill={star.color} />
                  </g>
                ))}
              </svg>

              {/* Bottom subtle legend */}
              <div className="absolute bottom-3.5 left-5 right-5 z-10 flex items-center justify-between text-[9.5px] font-mono uppercase tracking-[0.18em] text-muted-foreground/75">
                <span>SIMULACIÓN FÍSICA · 60 FPS</span>
                <span>{astrosCount} ASTROS EN ÓRBITA</span>
              </div>
            </div>

            {/* Editorial Content Body */}
            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground tracking-[0.05em] group-hover:text-primary transition-colors">
                  Bóveda Celeste del Cosmos
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-light">
                  Mapa estelar vivo donde cada personaje, deidad, reino y reliquia orbita dentro de
                  constelaciones astronómicas. Explora vínculos cruzados, filtra capas celestes y
                  accede directamente a cada manuscrito.
                </p>
              </div>

              <div className="space-y-5">
                {/* Architectural Spec Strip */}
                <div className="grid grid-cols-3 border-y border-white/[0.07] py-3 text-center">
                  <div>
                    <span className="font-mono text-sm font-bold text-foreground block">{astrosCount}</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Astros</span>
                  </div>
                  <div className="border-x border-white/[0.07]">
                    <span className="font-mono text-sm font-bold text-primary block">60 FPS</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Física</span>
                  </div>
                  <div>
                    <span className="font-mono text-sm font-bold text-foreground block">Vivo</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Relacional</span>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-heading font-bold uppercase tracking-[0.18em] text-primary group-hover:text-white transition-colors inline-flex items-center gap-2">
                    <span>Abrir Bóveda Celeste</span>
                    <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShareModal({ isOpen: true, graph: "cosmos" });
                    }}
                    className="px-3 py-1.5 rounded-md text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground border border-white/[0.08] hover:border-white/25 transition-all cursor-pointer"
                  >
                    Compartir
                  </button>
                </div>
              </div>
            </div>
          </motion.article>

          {/* ATLAS III: Planos Interiores */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onSelectGraph("planos")}
            className="aaa-card-glint group relative flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[#0b101c] to-[#070a12] border border-white/[0.09] hover:border-teal-400/50 overflow-hidden transition-all duration-400 hover:-translate-y-1 hover:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] cursor-pointer ring-1 ring-inset ring-white/[0.04]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-teal-400/65 to-transparent opacity-60 group-hover:opacity-100 transition-opacity z-20" />

            {/* Instrument Viewport */}
            <div className="relative w-full h-64 sm:h-72 bg-[#060911] border-b border-white/[0.07] overflow-hidden flex items-center justify-center">
              <span className="pointer-events-none absolute top-3 left-3 w-3 h-3 border-t border-l border-white/20" />
              <span className="pointer-events-none absolute top-3 right-3 w-3 h-3 border-t border-r border-white/20" />
              <span className="pointer-events-none absolute bottom-3 left-3 w-3 h-3 border-b border-l border-white/20" />
              <span className="pointer-events-none absolute bottom-3 right-3 w-3 h-3 border-b border-r border-white/20" />

              <div className="absolute top-4 left-5 right-5 z-10 flex items-center justify-between text-[10px] font-mono tracking-[0.2em] uppercase">
                <span className="text-teal-300/90 font-semibold">ATLAS III · MULTIVERSO</span>
                <span className="flex items-center gap-2 text-muted-foreground/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                  <span>PLANOS</span>
                </span>
              </div>

              <svg
                className="w-full h-full absolute inset-0 opacity-90 group-hover:scale-[1.04] transition-transform duration-700 ease-out pointer-events-none"
                viewBox="-220 -160 440 320"
              >
                <defs>
                  <radialGradient id="planesHubAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.22" />
                    <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="transparent" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx={0} cy={0} r={130} fill="url(#planesHubAura)" />
                <ellipse cx={0} cy={0} rx={155} ry={108} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={0.9} />
                <ellipse cx={0} cy={0} rx={104} ry={72} fill="none" stroke="rgba(168,85,247,0.32)" strokeWidth={0.9} strokeDasharray="3 4" />
                <ellipse cx={0} cy={0} rx={52} ry={38} fill="none" stroke="rgba(45,212,191,0.5)" strokeWidth={1.1} />
                {/* Material core */}
                <circle cx={0} cy={0} r={12} fill="#070c16" stroke="#67e8f9" strokeWidth={2} />
                <circle cx={0} cy={0} r={4.5} fill="#67e8f9" />
                {/* Cardinal Elemental nodes */}
                <circle cx={0} cy={-108} r={7} fill="#38bdf8" />
                <circle cx={155} cy={0} r={7} fill="#d97706" />
                <circle cx={0} cy={108} r={7} fill="#f97316" />
                <circle cx={-155} cy={0} r={7} fill="#60a5fa" />
                {/* Echo nodes */}
                <circle cx={-72} cy={-50} r={5} fill="#94a3b8" />
                <circle cx={102} cy={-6} r={5} fill="#34d399" />
                <circle cx={-44} cy={64} r={5} fill="#a855f7" />
              </svg>

              <div className="absolute bottom-3.5 left-5 right-5 z-10 flex items-center justify-between text-[9.5px] font-mono uppercase tracking-[0.18em] text-muted-foreground/75">
                <span>4 ANILLOS · ELEMENTALES</span>
                <span>24 PLANOS</span>
              </div>
            </div>

            {/* Editorial Content Body */}
            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground tracking-[0.05em] group-hover:text-teal-300 transition-colors">
                  Planos Interiores
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-light">
                  Esquema interactivo basado en el mapa real de los planos: desde el Plano Material
                  y el Astral hasta los Ecos, los 4 Elementales, 6 Semiplanos y 9 Quasiplanos con
                  enlaces directos a sus mapas.
                </p>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-3 border-y border-white/[0.07] py-3 text-center">
                  <div>
                    <span className="font-mono text-sm font-bold text-foreground block">24</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Planos</span>
                  </div>
                  <div className="border-x border-white/[0.07]">
                    <span className="font-mono text-sm font-bold text-teal-300 block">4</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Elementales</span>
                  </div>
                  <div>
                    <span className="font-mono text-sm font-bold text-foreground block">15</span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground">Semi/Quasi</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-heading font-bold uppercase tracking-[0.18em] text-teal-300 group-hover:text-white transition-colors inline-flex items-center gap-2">
                    <span>Abrir Planos Interiores</span>
                    <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                  </span>
                </div>
              </div>
            </div>
          </motion.article>
        </div>

        {/* 3. Subtle Architectural Discord Integration Strip */}
        <motion.footer
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-xl bg-[#090d17]/75 border border-white/[0.07] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-md"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs">
            <span className="text-[10px] font-heading font-bold uppercase tracking-[0.2em] text-primary/90 shrink-0">
              Extensión Discord
            </span>
            <span className="hidden sm:inline h-3.5 w-[1px] bg-white/15" />
            <p className="text-muted-foreground font-light">
              Despliega grafos interactivos y fichas de astros en tu servidor con{" "}
              <code className="text-foreground/90 font-mono text-[11px]">/grafo</code> y{" "}
              <code className="text-foreground/90 font-mono text-[11px]">/tarot</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setDiscordModalOpen(true)}
            className="px-4 py-1.5 rounded-lg text-[10px] font-heading font-bold uppercase tracking-[0.16em] bg-white/[0.04] hover:bg-primary/15 border border-white/[0.12] hover:border-primary/45 text-foreground hover:text-primary transition-all shrink-0 cursor-pointer"
          >
            Configurar Bot
          </button>
        </motion.footer>
      </div>

      {/* Share Modal */}
      <GraphShareModal
        isOpen={shareModal.isOpen}
        onClose={() => setShareModal((prev) => ({ ...prev, isOpen: false }))}
        defaultGraph={shareModal.graph}
      />

      {/* Discord Bot Modal */}
      <DiscordBotModal
        isOpen={discordModalOpen}
        onClose={() => setDiscordModalOpen(false)}
      />
    </div>
  );
}
