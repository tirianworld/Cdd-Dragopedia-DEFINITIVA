import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CheckSquare,
  Dices,
  Lock,
  Plus,
  ScrollText,
  Shield,
  Swords,
  Trash2,
} from "lucide-react";
import {
  CampaignData,
  CampaignQuest,
  CampaignSession,
  RPGStatblock,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";
import { MentionEditor, RichMentionText } from "./MentionEditor";

interface CampaignModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  playerView?: boolean;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

interface InitiativeEntry {
  id: string;
  name: string;
  initiative: number;
  hp: number;
  hpMax: number;
  ac: number;
}

function calcMod(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function CampaignModule({
  cards,
  workspace,
  playerView = false,
  onUpdateWorkspace,
  onOpenCard,
}: CampaignModuleProps) {
  const [activeCampId, setActiveCampId] = useState<string>(workspace.campaigns[0]?.id || "");
  const [tab, setTab] = useState<"sessions" | "quests" | "statblocks" | "screen">("sessions");

  // Selection states
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    workspace.campaigns[0]?.sessions[0]?.id || null
  );
  const [selectedStatblockId, setSelectedStatblockId] = useState<string | null>(
    workspace.campaigns[0]?.statblocks[0]?.id || null
  );

  // GM Screen: Dice Roller + Initiative + Random Tables (live session state)
  const [diceMod, setDiceMod] = useState(0);
  const [diceLog, setDiceLog] = useState<Array<{ id: string; label: string; total: number; detail: string }>>([]);
  const [initiativeList, setInitiativeList] = useState<InitiativeEntry[]>([]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [initNameDraft, setInitNameDraft] = useState("");
  const [initRollDraft, setInitRollDraft] = useState(12);
  const [tableRollResult, setTableRollResult] = useState<Record<string, string>>({});

  // Quest objective input
  const [newObjText, setNewObjText] = useState<Record<string, string>>({});

  const activeCamp = useMemo(
    () => workspace.campaigns.find((c) => c.id === activeCampId) || workspace.campaigns[0] || null,
    [workspace.campaigns, activeCampId]
  );

  const updateCamp = (updater: (c: CampaignData) => CampaignData) => {
    if (!activeCamp) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => (c.id === activeCamp.id ? updater(c) : c)),
    }));
  };

  const selectedSession = useMemo(
    () => activeCamp?.sessions.find((s) => s.id === selectedSessionId) || activeCamp?.sessions[0] || null,
    [activeCamp, selectedSessionId]
  );

  const selectedStatblock = useMemo(
    () => activeCamp?.statblocks.find((s) => s.id === selectedStatblockId) || activeCamp?.statblocks[0] || null,
    [activeCamp, selectedStatblockId]
  );

  const rollDie = (sides: number) => {
    const raw = Math.floor(Math.random() * sides) + 1;
    const total = raw + diceMod;
    const label = diceMod === 0 ? `1d${sides}` : `1d${sides}${diceMod > 0 ? `+${diceMod}` : diceMod}`;
    setDiceLog((prev) => [
      { id: generateId("roll"), label, total, detail: `Dado: ${raw}` },
      ...prev.slice(0, 11),
    ]);
  };

  const addToInitiative = (sb: RPGStatblock) => {
    const roll = Math.floor(Math.random() * 20) + 1 + sb.initiativeBonus;
    setInitiativeList((prev) =>
      [
        ...prev,
        {
          id: generateId("init"),
          name: sb.name,
          initiative: roll,
          hp: sb.hpCurrent,
          hpMax: sb.hpMax,
          ac: sb.ac,
        },
      ].sort((a, b) => b.initiative - a.initiative)
    );
    setTab("screen");
  };

  const addCustomCombatant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!initNameDraft.trim()) return;
    setInitiativeList((prev) =>
      [
        ...prev,
        {
          id: generateId("init"),
          name: initNameDraft.trim(),
          initiative: initRollDraft,
          hp: 40,
          hpMax: 40,
          ac: 14,
        },
      ].sort((a, b) => b.initiative - a.initiative)
    );
    setInitNameDraft("");
  };

  const createSession = () => {
    if (!activeCamp) return;
    const nextNum = activeCamp.sessions.length + 1;
    const ses: CampaignSession = {
      id: generateId("ses"),
      number: nextNum,
      title: `Sesión ${nextNum} · Nuevo Capítulo`,
      datePlayed: new Date().toISOString().slice(0, 10),
      inWorldDate: "1588 DDD",
      status: "planeada",
      summary: "",
      gmNotes: "",
      linkedCardIds: [],
    };
    updateCamp((c) => ({ ...c, sessions: [...c.sessions, ses] }));
    setSelectedSessionId(ses.id);
  };

  const createQuest = () => {
    const q: CampaignQuest = {
      id: generateId("quest"),
      title: "Nueva Misión de Campaña",
      patron: "Sin patrón",
      status: "activa",
      priority: "secundaria",
      reward: "Por definir",
      description: "",
      objectives: [{ id: generateId("obj"), text: "Primer objetivo", done: false }],
    };
    updateCamp((c) => ({ ...c, quests: [q, ...c.quests] }));
  };

  const createStatblock = () => {
    const sb: RPGStatblock = {
      id: generateId("sb"),
      name: "Nuevo Héroe / Criatura",
      role: "hero",
      system: "D&D 5e",
      classOrType: "Guerrero · Humano",
      levelOrCr: "Nivel 5",
      ac: 16,
      hpCurrent: 48,
      hpMax: 48,
      speed: "30 pies",
      initiativeBonus: 2,
      stats: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 11 },
      traits: "",
      actions: "",
      inventory: "",
    };
    updateCamp((c) => ({ ...c, statblocks: [sb, ...c.statblocks] }));
    setSelectedStatblockId(sb.id);
  };

  if (!activeCamp) return null;

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Campaign Top Toolbar */}
      <div className="px-5 py-3 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
            {(
              [
                { id: "sessions", label: `Sesiones (${activeCamp.sessions.length})`, icon: ScrollText },
                { id: "quests", label: `Misiones (${activeCamp.quests.length})`, icon: CheckSquare },
                { id: "statblocks", label: `Héroes y Statblocks (${activeCamp.statblocks.length})`, icon: Shield },
                { id: "screen", label: "Pantalla del GM", icon: Swords },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    tab === item.id ? "bg-[#1a2436] text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-[#d4a853]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="font-medium text-slate-200 truncate max-w-[200px]">{activeCamp.currentArc}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[#6ee7e0]">Nivel Grupo {activeCamp.partyLevel}</span>
        </div>
      </div>

      {/* TAB 1: SESSIONS */}
      {tab === "sessions" && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0b0f17] overflow-y-auto p-4 space-y-3 shrink-0">
            <button
              type="button"
              onClick={createSession}
              className="w-full h-9 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Sesión</span>
            </button>

            <div className="space-y-1.5">
              {activeCamp.sessions.map((ses) => (
                <button
                  key={ses.id}
                  type="button"
                  onClick={() => setSelectedSessionId(ses.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    selectedSession?.id === ses.id
                      ? "bg-[#172235] border-[#d4a853]/50"
                      : "bg-[#090c12] border-white/10 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span>Sesión #{ses.number}</span>
                    <span
                      className={
                        ses.status === "completada"
                          ? "text-emerald-400"
                          : ses.status === "en_curso"
                          ? "text-[#6ee7e0]"
                          : "text-[#d4a853]"
                      }
                    >
                      {ses.status}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-100 mt-1 truncate">{ses.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">{ses.inWorldDate}</p>
                </button>
              ))}
            </div>
          </aside>

          <div className="flex-1 overflow-y-auto p-6">
            {selectedSession ? (
              <div className="max-w-3xl space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex-1 min-w-[240px]">
                    <p className="text-xs font-mono text-[#d4a853] mb-1">
                      Sesión #{selectedSession.number} · {activeCamp.name}
                    </p>
                    <input
                      type="text"
                      value={selectedSession.title}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          sessions: c.sessions.map((s) =>
                            s.id === selectedSession.id ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full bg-transparent font-heading text-2xl font-bold text-slate-50 focus:outline-none focus:ring-1 focus:ring-[#d4a853]/40 rounded px-1 -mx-1"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateCamp((c) => ({
                        ...c,
                        sessions: c.sessions.filter((s) => s.id !== selectedSession.id),
                      }));
                      setSelectedSessionId(null);
                    }}
                    className="p-2 text-slate-400 hover:text-rose-400 cursor-pointer"
                    aria-label="Eliminar sesión"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Estado</label>
                    <select
                      value={selectedSession.status}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          sessions: c.sessions.map((s) =>
                            s.id === selectedSession.id
                              ? { ...s, status: e.target.value as CampaignSession["status"] }
                              : s
                          ),
                        }))
                      }
                      className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                    >
                      <option value="planeada">Planeada</option>
                      <option value="en_curso">En curso</option>
                      <option value="completada">Completada</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Fecha en el mundo</label>
                    <input
                      type="text"
                      value={selectedSession.inWorldDate}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          sessions: c.sessions.map((s) =>
                            s.id === selectedSession.id ? { ...s, inWorldDate: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Fecha real</label>
                    <input
                      type="date"
                      value={selectedSession.datePlayed}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          sessions: c.sessions.map((s) =>
                            s.id === selectedSession.id ? { ...s, datePlayed: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-200">
                    Crónica / Resumen para Jugadores (acepta @menciones)
                  </label>
                  <MentionEditor
                    value={selectedSession.summary}
                    onChange={(next) =>
                      updateCamp((c) => ({
                        ...c,
                        sessions: c.sessions.map((s) =>
                          s.id === selectedSession.id ? { ...s, summary: next } : s
                        ),
                      }))
                    }
                    cards={cards}
                    rows={5}
                  />
                  {selectedSession.summary && (
                    <div className="p-3.5 rounded-lg bg-[#0e131d] border border-white/10 text-xs">
                      <RichMentionText text={selectedSession.summary} cards={cards} onOpenCard={onOpenCard} />
                    </div>
                  )}
                </div>

                {!playerView && (
                  <div className="space-y-2 pt-3 border-t border-white/10">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                      <Lock className="w-3.5 h-3.5 text-rose-400" />
                      <span>Guion Privado y Secretos del GM</span>
                    </label>
                    <textarea
                      rows={4}
                      value={selectedSession.gmNotes}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          sessions: c.sessions.map((s) =>
                            s.id === selectedSession.id ? { ...s, gmNotes: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Encuentros ocultos, CD de tiradas, pistas que los jugadores aún no descubren..."
                      className="w-full px-3 py-2.5 bg-rose-950/20 border border-rose-500/25 rounded-lg text-xs text-rose-100 placeholder:text-rose-300/40 resize-y"
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Crea tu primera sesión para planificar la campaña.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: QUESTS & PLOTS */}
      {tab === "quests" && (
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-xl font-bold text-slate-50">Misiones y Arcos de Trama</h2>
              <p className="text-xs text-slate-400">
                Rastrea objetivos activos, recompensas y secretos de historia.
              </p>
            </div>
            <button
              type="button"
              onClick={createQuest}
              className="h-9 px-4 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Misión</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeCamp.quests.map((q) => {
              const doneCount = q.objectives.filter((o) => o.done).length;
              return (
                <div
                  key={q.id}
                  className="p-5 rounded-xl bg-[#0e131d] border border-white/10 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                        <span className="text-[#d4a853]">{q.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span>{q.patron}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {doneCount}/{q.objectives.length} objetivos
                        </span>
                      </div>
                      <input
                        type="text"
                        value={q.title}
                        onChange={(e) =>
                          updateCamp((c) => ({
                            ...c,
                            quests: c.quests.map((x) => (x.id === q.id ? { ...x, title: e.target.value } : x)),
                          }))
                        }
                        className="w-full bg-transparent font-heading text-base font-bold text-slate-50 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={q.status}
                        onChange={(e) =>
                          updateCamp((c) => ({
                            ...c,
                            quests: c.quests.map((x) =>
                              x.id === q.id ? { ...x, status: e.target.value as CampaignQuest["status"] } : x
                            ),
                          }))
                        }
                        className="h-7 px-2 bg-[#090c12] border border-white/10 rounded text-[11px] text-slate-200"
                      >
                        <option value="activa">Activa</option>
                        <option value="pausada">Pausada</option>
                        <option value="completada">Completada</option>
                        <option value="fallida">Fallida</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updateCamp((c) => ({
                            ...c,
                            quests: c.quests.filter((x) => x.id !== q.id),
                          }))
                        }
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={q.description}
                    onChange={(e) =>
                      updateCamp((c) => ({
                        ...c,
                        quests: c.quests.map((x) => (x.id === q.id ? { ...x, description: e.target.value } : x)),
                      }))
                    }
                    placeholder="Descripción de la misión..."
                    className="w-full px-3 py-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-300 resize-none"
                  />

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={q.patron}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          quests: c.quests.map((x) => (x.id === q.id ? { ...x, patron: e.target.value } : x)),
                        }))
                      }
                      placeholder="Patrón / Facción"
                      className="h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200"
                    />
                    <input
                      type="text"
                      value={q.reward}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          quests: c.quests.map((x) => (x.id === q.id ? { ...x, reward: e.target.value } : x)),
                        }))
                      }
                      placeholder="Recompensa"
                      className="h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-[#d4a853]"
                    />
                  </div>

                  {/* Objectives checklist */}
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    {q.objectives.map((obj) => (
                      <label
                        key={obj.id}
                        className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={obj.done}
                          onChange={() =>
                            updateCamp((c) => ({
                              ...c,
                              quests: c.quests.map((x) =>
                                x.id === q.id
                                  ? {
                                      ...x,
                                      objectives: x.objectives.map((o) =>
                                        o.id === obj.id ? { ...o, done: !o.done } : o
                                      ),
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="rounded border-white/20 bg-[#090c12]"
                        />
                        <span className={obj.done ? "line-through text-slate-500" : ""}>{obj.text}</span>
                      </label>
                    ))}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={newObjText[q.id] || ""}
                        onChange={(e) => setNewObjText((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Añadir objetivo..."
                        className="flex-1 h-7 px-2.5 bg-[#090c12] border border-white/10 rounded-md text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const txt = (newObjText[q.id] || "").trim();
                          if (!txt) return;
                          updateCamp((c) => ({
                            ...c,
                            quests: c.quests.map((x) =>
                              x.id === q.id
                                ? { ...x, objectives: [...x.objectives, { id: generateId("obj"), text: txt, done: false }] }
                                : x
                            ),
                          }));
                          setNewObjText((prev) => ({ ...prev, [q.id]: "" }));
                        }}
                        className="h-7 px-2.5 bg-white/10 hover:bg-white/15 rounded-md text-xs text-slate-100 cursor-pointer"
                      >
                        Añadir
                      </button>
                    </div>
                  </div>

                  {!playerView && (
                    <div className="pt-2 border-t border-white/10">
                      <label className="flex items-center gap-1.5 text-[11px] text-rose-300 mb-1">
                        <Lock className="w-3 h-3 text-rose-400" />
                        <span>Giro Secreto del GM</span>
                      </label>
                      <input
                        type="text"
                        value={q.gmSecret || ""}
                        onChange={(e) =>
                          updateCamp((c) => ({
                            ...c,
                            quests: c.quests.map((x) => (x.id === q.id ? { ...x, gmSecret: e.target.value } : x)),
                          }))
                        }
                        placeholder="Consecuencia secreta o trampa narrativa..."
                        className="w-full h-8 px-2.5 bg-rose-950/20 border border-rose-500/25 rounded-lg text-xs text-rose-100 placeholder:text-rose-300/40"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: HEROES & 5E STATBLOCKS */}
      {tab === "statblocks" && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0b0f17] overflow-y-auto p-4 space-y-3 shrink-0">
            <button
              type="button"
              onClick={createStatblock}
              className="w-full h-9 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Héroe / Statblock</span>
            </button>

            <div className="space-y-1.5">
              {activeCamp.statblocks.map((sb) => (
                <button
                  key={sb.id}
                  type="button"
                  onClick={() => setSelectedStatblockId(sb.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    selectedStatblock?.id === sb.id
                      ? "bg-[#172235] border-[#d4a853]/50"
                      : "bg-[#090c12] border-white/10 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>{sb.levelOrCr}</span>
                    <span className="tabular-nums text-[#6ee7e0]">
                      CA {sb.ac} · PG {sb.hpCurrent}/{sb.hpMax}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-100 mt-1 truncate">{sb.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{sb.classOrType}</p>
                </button>
              ))}
            </div>
          </aside>

          <div className="flex-1 overflow-y-auto p-6">
            {selectedStatblock ? (
              <div className="max-w-3xl space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex-1 min-w-[240px]">
                    <input
                      type="text"
                      value={selectedStatblock.name}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.map((s) =>
                            s.id === selectedStatblock.id ? { ...s, name: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full bg-transparent font-heading text-2xl font-bold text-slate-50 focus:outline-none"
                    />
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="text"
                        value={selectedStatblock.classOrType}
                        onChange={(e) =>
                          updateCamp((c) => ({
                            ...c,
                            statblocks: c.statblocks.map((s) =>
                              s.id === selectedStatblock.id ? { ...s, classOrType: e.target.value } : s
                            ),
                          }))
                        }
                        className="bg-transparent text-xs text-slate-400 focus:outline-none w-56"
                      />
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <input
                        type="text"
                        value={selectedStatblock.levelOrCr}
                        onChange={(e) =>
                          updateCamp((c) => ({
                            ...c,
                            statblocks: c.statblocks.map((s) =>
                              s.id === selectedStatblock.id ? { ...s, levelOrCr: e.target.value } : s
                            ),
                          }))
                        }
                        className="bg-transparent text-xs font-mono text-[#d4a853] focus:outline-none w-24"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => addToInitiative(selectedStatblock)}
                      className="h-8 px-3 bg-[#6ee7e0] hover:bg-[#99f3ed] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      <span>Enviar a Iniciativa</span>
                    </button>
                    {selectedStatblock.linkedCardId && (
                      <button
                        type="button"
                        onClick={() => onOpenCard(selectedStatblock.linkedCardId!)}
                        className="h-8 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Tarjeta</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.filter((s) => s.id !== selectedStatblock.id),
                        }));
                        setSelectedStatblockId(null);
                      }}
                      className="p-2 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Combat Vitals Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#0e131d] border border-white/10">
                    <p className="text-[11px] text-slate-400">Clase de Armadura</p>
                    <input
                      type="number"
                      value={selectedStatblock.ac}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.map((s) =>
                            s.id === selectedStatblock.id ? { ...s, ac: Number(e.target.value) } : s
                          ),
                        }))
                      }
                      className="w-full bg-transparent font-mono tabular-nums text-2xl font-bold text-slate-50 focus:outline-none mt-1"
                    />
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0e131d] border border-white/10 col-span-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Puntos de Golpe</span>
                      <span className="font-mono tabular-nums text-emerald-400">
                        {selectedStatblock.hpCurrent} / {selectedStatblock.hpMax}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2">
                      {[-10, -5, -1, 1, 5, 10].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() =>
                            updateCamp((c) => ({
                              ...c,
                              statblocks: c.statblocks.map((s) =>
                                s.id === selectedStatblock.id
                                  ? {
                                      ...s,
                                      hpCurrent: Math.max(0, Math.min(s.hpMax, s.hpCurrent + delta)),
                                    }
                                  : s
                              ),
                            }))
                          }
                          className={`flex-1 h-7 rounded text-[11px] font-mono tabular-nums cursor-pointer ${
                            delta < 0
                              ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
                              : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300"
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0e131d] border border-white/10">
                    <p className="text-[11px] text-slate-400">Bono Iniciativa</p>
                    <input
                      type="number"
                      value={selectedStatblock.initiativeBonus}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.map((s) =>
                            s.id === selectedStatblock.id
                              ? { ...s, initiativeBonus: Number(e.target.value) }
                              : s
                          ),
                        }))
                      }
                      className="w-full bg-transparent font-mono tabular-nums text-2xl font-bold text-[#6ee7e0] focus:outline-none mt-1"
                    />
                  </div>
                </div>

                {/* 6 Core RPG Ability Scores */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {(
                    [
                      { key: "str", label: "FUE" },
                      { key: "dex", label: "DES" },
                      { key: "con", label: "CON" },
                      { key: "int", label: "INT" },
                      { key: "wis", label: "SAB" },
                      { key: "cha", label: "CAR" },
                    ] as const
                  ).map((ab) => {
                    const val = selectedStatblock.stats[ab.key];
                    return (
                      <div
                        key={ab.key}
                        className="p-3 rounded-xl bg-[#0e131d] border border-white/10 text-center"
                      >
                        <p className="text-[11px] font-mono text-slate-400">{ab.label}</p>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={val}
                          onChange={(e) =>
                            updateCamp((c) => ({
                              ...c,
                              statblocks: c.statblocks.map((s) =>
                                s.id === selectedStatblock.id
                                  ? { ...s, stats: { ...s.stats, [ab.key]: Number(e.target.value) } }
                                  : s
                              ),
                            }))
                          }
                          className="w-full text-center bg-transparent font-mono tabular-nums text-lg font-bold text-white focus:outline-none mt-0.5"
                        />
                        <p className="text-xs font-mono tabular-nums text-[#d4a853] font-semibold">
                          {calcMod(val)}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Traits, Actions, Inventory */}
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Rasgos y Pasivas</label>
                    <textarea
                      rows={3}
                      value={selectedStatblock.traits}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.map((s) =>
                            s.id === selectedStatblock.id ? { ...s, traits: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full px-3 py-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-200 resize-y"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Acciones y Ataques</label>
                    <textarea
                      rows={3}
                      value={selectedStatblock.actions}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.map((s) =>
                            s.id === selectedStatblock.id ? { ...s, actions: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full px-3 py-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-200 resize-y"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Equipo / Botín</label>
                    <textarea
                      rows={2}
                      value={selectedStatblock.inventory}
                      onChange={(e) =>
                        updateCamp((c) => ({
                          ...c,
                          statblocks: c.statblocks.map((s) =>
                            s.id === selectedStatblock.id ? { ...s, inventory: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-200 resize-y"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Crea un bloque de estadísticas o ficha de héroe.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DIGITAL STORYTELLER'S SCREEN (INITIATIVE + DICE + RANDOM TABLES) */}
      {tab === "screen" && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Initiative Tracker (5 cols) */}
            <section className="lg:col-span-5 p-5 rounded-xl bg-[#0e131d] border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-slate-100 inline-flex items-center gap-2">
                  <Swords className="w-4 h-4 text-[#d4a853]" />
                  <span>Rastreador de Iniciativa</span>
                </h3>
                {initiativeList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTurnIndex((i) => (i + 1) % initiativeList.length)}
                    className="h-7 px-3 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded text-xs font-semibold cursor-pointer"
                  >
                    Siguiente Turno
                  </button>
                )}
              </div>

              <form onSubmit={addCustomCombatant} className="flex items-center gap-2">
                <input
                  type="text"
                  value={initNameDraft}
                  onChange={(e) => setInitNameDraft(e.target.value)}
                  placeholder="Nombre del combatiente..."
                  className="flex-1 h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                />
                <input
                  type="number"
                  value={initRollDraft}
                  onChange={(e) => setInitRollDraft(Number(e.target.value))}
                  aria-label="Iniciativa"
                  className="w-16 h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs font-mono text-center text-white"
                />
                <button
                  type="submit"
                  className="h-8 px-3 bg-white/10 hover:bg-white/15 rounded-lg text-xs font-medium text-white cursor-pointer"
                >
                  Añadir
                </button>
              </form>

              {initiativeList.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Añade combatientes arriba o pulsa &ldquo;Enviar a Iniciativa&rdquo; desde cualquier Statblock.
                </p>
              ) : (
                <div className="space-y-2">
                  {initiativeList.map((entry, idx) => {
                    const isTurn = idx === turnIndex;
                    return (
                      <div
                        key={entry.id}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                          isTurn
                            ? "bg-[#1a263a] border-[#d4a853]"
                            : "bg-[#090c12] border-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-md bg-white/5 font-mono tabular-nums text-xs font-bold text-[#d4a853] flex items-center justify-center shrink-0">
                            {entry.initiative}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-100 truncate">{entry.name}</p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-400">
                              CA {entry.ac} · PG {entry.hp}/{entry.hpMax}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setInitiativeList((prev) =>
                                prev.map((x) => (x.id === entry.id ? { ...x, hp: Math.max(0, x.hp - 5) } : x))
                              )
                            }
                            className="px-1.5 py-1 bg-rose-500/15 text-rose-300 rounded text-[10px] font-mono cursor-pointer"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setInitiativeList((prev) =>
                                prev.map((x) => (x.id === entry.id ? { ...x, hp: Math.min(x.hpMax, x.hp + 5) } : x))
                              )
                            }
                            className="px-1.5 py-1 bg-emerald-500/15 text-emerald-300 rounded text-[10px] font-mono cursor-pointer"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setInitiativeList((prev) => prev.filter((x) => x.id !== entry.id))
                            }
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Dice Roller (3 cols) */}
            <section className="lg:col-span-3 p-5 rounded-xl bg-[#0e131d] border border-white/10 space-y-4">
              <h3 className="font-heading text-sm font-bold text-slate-100 inline-flex items-center gap-2">
                <Dices className="w-4 h-4 text-[#6ee7e0]" />
                <span>Lanzador de Dados</span>
              </h3>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">Modificador</span>
                <input
                  type="number"
                  value={diceMod}
                  onChange={(e) => setDiceMod(Number(e.target.value))}
                  className="w-20 h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs font-mono text-center text-white"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[4, 6, 8, 10, 12, 20, 100].map((sides) => (
                  <button
                    key={sides}
                    type="button"
                    onClick={() => rollDie(sides)}
                    className="h-9 rounded-lg bg-[#090c12] hover:bg-[#1a2538] border border-white/10 text-xs font-mono font-semibold text-slate-100 cursor-pointer"
                  >
                    d{sides}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/10 max-h-60 overflow-y-auto">
                {diceLog.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">Pulsa un dado para lanzar.</p>
                ) : (
                  diceLog.map((r) => (
                    <div
                      key={r.id}
                      className="px-3 py-2 rounded-lg bg-[#090c12] border border-white/5 flex items-center justify-between text-xs"
                    >
                      <span className="font-mono text-slate-400">
                        {r.label} <span className="text-slate-600">({r.detail})</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[#d4a853] text-sm">
                        {r.total}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Random Tables (4 cols) */}
            <section className="lg:col-span-4 p-5 rounded-xl bg-[#0e131d] border border-white/10 space-y-4">
              <h3 className="font-heading text-sm font-bold text-slate-100">Tablas Aleatorias</h3>
              <div className="space-y-3">
                {activeCamp.randomTables.map((rt) => (
                  <div
                    key={rt.id}
                    className="p-3.5 rounded-lg bg-[#090c12] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-200">{rt.name}</p>
                      <button
                        type="button"
                        onClick={() => {
                          const pick = rt.entries[Math.floor(Math.random() * rt.entries.length)];
                          setTableRollResult((prev) => ({ ...prev, [rt.id]: pick }));
                        }}
                        className="h-7 px-2.5 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Tirar
                      </button>
                    </div>
                    {tableRollResult[rt.id] && (
                      <p className="text-xs text-[#6ee7e0] bg-[#0e1824] border border-[#6ee7e0]/20 rounded-md p-2.5 leading-relaxed">
                        {tableRollResult[rt.id]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
