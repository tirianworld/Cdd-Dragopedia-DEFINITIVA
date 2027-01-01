import React, { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckSquare,
  Feather,
  History,
  Layers,
  Lightbulb,
  Lock,
  Map as MapIcon,
  Network,
  Plus,
  Scale,
  Swords,
} from "lucide-react";
import {
  WorldCard,
  WorldbuildingModuleId,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { getTemplateIcon } from "./TemplatePickerModal";
import { TarotLogo } from "../TarotLogo";

interface DashboardModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  playerView: boolean;
  skin: "vvd" | "worldanvil";
  onOpenCard: (cardId: string) => void;
  onOpenModule: (module: WorldbuildingModuleId) => void;
  onOpenTemplatePicker: () => void;
  onCreateWithTemplate: (templateId: string) => void;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
}

export function DashboardModule({
  cards,
  workspace,
  playerView,
  skin,
  onOpenCard,
  onOpenModule,
  onOpenTemplatePicker,
  onCreateWithTemplate,
  onUpdateWorkspace,
}: DashboardModuleProps) {
  const visibleCards = useMemo(
    () => (playerView ? cards.filter((c) => c.visibility !== "gm_only") : cards),
    [cards, playerView]
  );

  const recentCards = useMemo(() => {
    return visibleCards
      .slice()
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 8);
  }, [visibleCards]);

  const templateMap = useMemo(() => {
    const map = new Map(workspace.templates.map((t) => [t.id, t]));
    return map;
  }, [workspace.templates]);

  const totalPins = useMemo(
    () => workspace.maps.reduce((sum, m) => sum + m.pins.length, 0),
    [workspace.maps]
  );

  const activeCamp = workspace.campaigns[0] || null;
  const activeQuests = (activeCamp?.quests || []).filter((q) => q.status === "activa");
  const nextSession =
    (activeCamp?.sessions || []).find((s) => s.status !== "completada") ||
    activeCamp?.sessions[activeCamp.sessions.length - 1] ||
    null;

  const completedPrompts = Object.values(workspace.promptAnswers || {}).filter((a) => a.completed).length;
  const activeCal = workspace.calendars[0] || null;
  const activeCalMonth = activeCal?.months[activeCal.currentMonthIndex];

  const primaryBtnClass =
    skin === "worldanvil"
      ? "bg-[#b91c1c] hover:bg-[#dc2626] text-white"
      : "bg-[#d4a853] hover:bg-[#e3ba68] text-[#0b0c10]";

  const studioShortcuts: Array<{
    id: WorldbuildingModuleId;
    title: string;
    desc: string;
    metric: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    {
      id: "tarot-ai",
      title: "Tarot AI · Puente Wiki",
      desc: "Crea y actualiza artículos, propaga lore y audita el canon de Dracopedia",
      metric: `${cards.length} tarjetas vinculables`,
      icon: TarotLogo,
      accent: "#d4a853",
    },
    {
      id: "maps",
      title: "Atlas y Mapas",
      desc: "Pines, polígonos, capas y niebla GM",
      metric: `${workspace.maps.length} mapas · ${totalPins} pines`,
      icon: MapIcon,
      accent: "#60a5fa",
    },
    {
      id: "chronicles",
      title: "Crónicas",
      desc: "Historia sincronizada sobre la cartografía",
      metric: `${workspace.timelineEvents.length} eventos`,
      icon: History,
      accent: "#d4a853",
    },
    {
      id: "canvas",
      title: "Lienzo Infinito",
      desc: "Tableros visuales y redes de ideas",
      metric: `${workspace.boards.length} pizarras`,
      icon: Network,
      accent: "#6ee7e0",
    },
    {
      id: "diplomacy",
      title: "Linajes y Diplomacia",
      desc: "Árboles genealógicos y pactos políticos",
      metric: `${workspace.diplomacy.length} pactos · ${workspace.familyTrees.length} linajes`,
      icon: Scale,
      accent: "#c084fc",
    },
    {
      id: "campaign",
      title: "Campaña RPG y GM",
      desc: "Sesiones, misiones, statblocks 5e e iniciativa",
      metric: `${activeCamp?.statblocks.length || 0} statblocks`,
      icon: Swords,
      accent: "#f87171",
    },
    {
      id: "quill",
      title: "Estudio Pluma",
      desc: "Manuscrito con @menciones y reparto en vivo",
      metric: `${workspace.chapters.length} capítulos`,
      icon: Feather,
      accent: "#34d399",
    },
  ];

  return (
    <div className="h-full overflow-y-auto bg-[#0c0d11]">
      {/* Atmospheric World Anvil Header Banner */}
      <section className="relative border-b border-white/10 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={workspace.maps[0]?.imageUrl || "/images/cloud/jpoqquy_b0caf286fc.png"}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-20"
          />
          <div
            className={`absolute inset-0 ${
              skin === "worldanvil"
                ? "bg-gradient-to-r from-[#120c0e]/95 via-[#0f1016]/90 to-[#0c0d11]/95"
                : "bg-gradient-to-r from-[#0c0d11]/95 via-[#0e1017]/90 to-[#0c0d11]/95"
            }`}
          />
        </div>

        <div className="relative max-w-[1360px] mx-auto px-6 py-8 sm:py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-mono text-[#d4a853]">
                {skin === "worldanvil" ? "Estudio Codex · World Anvil + VVD" : "Estudio de Mundo · VVD + World Anvil"}
              </span>
              <span aria-hidden="true">·</span>
              {activeCal && (
                <button
                  type="button"
                  onClick={() => onOpenModule("calendars")}
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#6ee7e0]" />
                  <span className="font-mono tabular-nums">
                    {activeCal.currentDay} {activeCalMonth?.name}, {activeCal.currentYear} {activeCal.eraSuffix}
                  </span>
                </button>
              )}
            </div>

            <h1
              className="font-heading text-2xl sm:text-4xl font-bold text-slate-50 tracking-tight"
              style={{ textWrap: "balance" }}
            >
              {workspace.worldName || "Caldo de Dragón"}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed max-w-[65ch]">
              {workspace.worldTagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenTemplatePicker}
              className={`h-10 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${primaryBtnClass}`}
            >
              <Plus className="w-4 h-4" />
              <span>Forjar Nuevo Artículo</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModule("cards")}
              className="h-10 px-4 bg-[#171922] hover:bg-[#1f222e] border border-white/10 text-slate-100 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Layers className="w-4 h-4 text-[#d4a853]" />
              <span>Explorar Codex ({visibleCards.length})</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1360px] mx-auto px-6 py-7 space-y-8">
        {/* World Anvil Quick-Create Template Ribbon */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Creación Rápida por Plantilla
            </h2>
            <button
              type="button"
              onClick={onOpenTemplatePicker}
              className="text-xs text-[#d4a853] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ver las {workspace.templates.length} plantillas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {workspace.templates.slice(0, 6).map((tpl) => {
              const Icon = getTemplateIcon(tpl.icon);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onCreateWithTemplate(tpl.id)}
                  className="group p-3 rounded-xl bg-[#13151c] hover:bg-[#1a1d27] border border-white/[0.08] hover:border-white/20 transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <span
                    className="w-8 h-8 rounded-lg bg-[#0c0d11] border border-white/10 flex items-center justify-center shrink-0"
                    style={{ color: tpl.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 group-hover:text-white truncate">
                      + {tpl.name}
                    </p>
                    <p className="text-[10px] font-mono tabular-nums text-slate-500">
                      {visibleCards.filter((c) => c.typeId === tpl.id).length} entradas
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* VVD Visual Studio Modules Grid */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Espacios de Trabajo del Estudio
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {studioShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenModule(item.id)}
                  className="group p-4 rounded-xl bg-[#13151c] hover:bg-[#191c26] border border-white/[0.08] hover:border-white/20 transition-colors text-left flex items-start justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-lg bg-[#0c0d11] border border-white/10 flex items-center justify-center shrink-0 mt-0.5"
                      style={{ color: item.accent }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-slate-100 group-hover:text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 pt-0.5">
                        {item.metric}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-[#d4a853] shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        </section>

        {/* 2-Column Activity & Campaign Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left (7 cols): Recent Cards & Codex Entries */}
          <section className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Artículos y Tarjetas Recientes
              </h2>
              <button
                type="button"
                onClick={() => onOpenModule("cards")}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Abrir todos
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recentCards.map((card) => {
                const tpl = templateMap.get(card.typeId);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onOpenCard(card.id)}
                    className="group text-left rounded-xl bg-[#13151c] hover:bg-[#191c26] border border-white/[0.08] hover:border-white/20 overflow-hidden transition-colors cursor-pointer flex flex-col"
                  >
                    {card.coverUrl && (
                      <div className="h-24 w-full overflow-hidden bg-[#0c0d11] relative">
                        <img
                          src={card.coverUrl}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-200"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#13151c] via-transparent to-transparent" />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mb-1">
                          <span style={{ color: tpl?.color || "#d4a853" }} className="font-medium truncate">
                            {tpl?.name || "Entidad"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500 font-mono">
                            {card.visibility === "gm_only" && <Lock className="w-3 h-3 text-rose-400" />}
                            <span>{card.source === "wiki" ? "Wiki" : "Estudio"}</span>
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-100 group-hover:text-white truncate">
                          {card.title}
                        </p>
                        {card.summary && (
                          <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                            {card.summary}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right (5 cols): Active Campaign + Prompts Challenge + World To-Do */}
          <aside className="lg:col-span-5 space-y-4">
            {/* Active Campaign Card */}
            {activeCamp && (
              <div className="p-5 rounded-xl bg-[#13151c] border border-white/[0.08] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-[#d4a853]">Campaña Activa</p>
                    <h3 className="font-heading text-base font-bold text-slate-50">
                      {activeCamp.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenModule("campaign")}
                    className="h-8 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Abrir Pantalla GM
                  </button>
                </div>

                {nextSession && (
                  <div className="p-3 rounded-lg bg-[#0d0f15] border border-white/[0.07] space-y-1">
                    <p className="text-[11px] font-mono text-slate-400">
                      Próxima Sesión #{nextSession.number} · {nextSession.inWorldDate}
                    </p>
                    <p className="text-xs font-semibold text-slate-100">{nextSession.title}</p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-[11px] text-slate-400 font-medium">
                    Misiones activas ({activeQuests.length})
                  </p>
                  {activeQuests.slice(0, 2).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onOpenModule("campaign")}
                      className="w-full text-left px-3 py-2 rounded-lg bg-[#0d0f15] hover:bg-white/[0.04] border border-white/[0.06] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="text-slate-200 truncate">{q.title}</span>
                      <span className="font-mono tabular-nums text-[11px] text-[#6ee7e0] shrink-0">
                        {q.objectives.filter((o) => o.done).length}/{q.objectives.length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Worldbuilding Prompts Progress + World To-Do */}
            <div className="p-5 rounded-xl bg-[#13151c] border border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-[#d4a853]" />
                  <h3 className="text-sm font-semibold text-slate-100">Reto de Worldbuilding</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenModule("prompts")}
                  className="text-xs text-[#6ee7e0] hover:underline cursor-pointer"
                >
                  Responder prompts
                </button>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Progreso del desafío</span>
                  <span className="font-mono tabular-nums text-slate-200">{completedPrompts} / 12</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      skin === "worldanvil" ? "bg-[#dc2626]" : "bg-[#d4a853]"
                    }`}
                    style={{ width: `${Math.round((completedPrompts / 12) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300 inline-flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-[#6ee7e0]" />
                    <span>Tareas Pendientes</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {(workspace.todos || []).filter((t) => !t.done).length} pendientes
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(workspace.todos || []).slice(0, 4).map((todo) => (
                    <label
                      key={todo.id}
                      className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer py-1"
                    >
                      <input
                        type="checkbox"
                        checked={todo.done}
                        onChange={() =>
                          onUpdateWorkspace((prev) => ({
                            ...prev,
                            todos: prev.todos.map((t) =>
                              t.id === todo.id ? { ...t, done: !t.done } : t
                            ),
                          }))
                        }
                        className="rounded border-white/20 bg-[#0c0d11]"
                      />
                      <span className={`truncate ${todo.done ? "line-through text-slate-500" : ""}`}>
                        {todo.text}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
