import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  GitFork,
  Lock,
  Plus,
  Scale,
  Trash2,
} from "lucide-react";
import {
  DiplomacyRelation,
  DiplomaticStance,
  FamilyMemberNode,
  FamilyTree,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";

interface DiplomacyModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  playerView?: boolean;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

const STANCE_META: Record<DiplomaticStance, { label: string; color: string }> = {
  allied: { label: "Alianza", color: "#34d399" },
  trade: { label: "Comercio", color: "#6ee7e0" },
  truce: { label: "Tregua", color: "#60a5fa" },
  neutral: { label: "Neutral", color: "#94a3b8" },
  vassal: { label: "Vasallaje", color: "#c084fc" },
  rivalry: { label: "Rivalidad", color: "#f59e0b" },
  espionage: { label: "Espionaje", color: "#e879f9" },
  war: { label: "Guerra", color: "#f43f5e" },
};

export function DiplomacyModule({
  cards,
  workspace,
  playerView = false,
  onUpdateWorkspace,
  onOpenCard,
}: DiplomacyModuleProps) {
  const [subMode, setSubMode] = useState<"diplomacy" | "family">("diplomacy");

  // Diplomacy state
  const [selectedRelId, setSelectedRelId] = useState<string | null>(
    workspace.diplomacy[0]?.id || null
  );
  const [newFromId, setNewFromId] = useState<string>("");
  const [newToId, setNewToId] = useState<string>("");
  const [newStance, setNewStance] = useState<DiplomaticStance>("allied");
  const [newTreaty, setNewTreaty] = useState("");

  // Family Tree state
  const [activeTreeId, setActiveTreeId] = useState<string>(
    workspace.familyTrees[0]?.id || ""
  );
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    workspace.familyTrees[0]?.members[0]?.id || null
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  // Prioritize factions & places for diplomacy dropdowns, then other cards
  const factionCards = useMemo(() => {
    const primary = cards.filter((c) => c.typeId === "faccion" || c.typeId === "lugar");
    const others = cards.filter((c) => c.typeId !== "faccion" && c.typeId !== "lugar");
    return [...primary, ...others].slice(0, 140);
  }, [cards]);

  // Unique nodes participating in diplomacy web
  const webNodeIds = useMemo(() => {
    const set = new Set<string>();
    workspace.diplomacy.forEach((r) => {
      set.add(r.fromCardId);
      set.add(r.toCardId);
    });
    return Array.from(set);
  }, [workspace.diplomacy]);

  const webPositions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const count = Math.max(1, webNodeIds.length);
    const cx = 340;
    const cy = 220;
    const rx = count <= 2 ? 150 : 210;
    const ry = count <= 2 ? 0 : 145;
    webNodeIds.forEach((id, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      pos.set(id, {
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      });
    });
    return pos;
  }, [webNodeIds]);

  const selectedRel = useMemo(
    () => workspace.diplomacy.find((r) => r.id === selectedRelId) || null,
    [workspace.diplomacy, selectedRelId]
  );

  const addRelation = (e: React.FormEvent) => {
    e.preventDefault();
    const fromId = newFromId || factionCards[0]?.id;
    const toId = newToId || factionCards[1]?.id;
    if (!fromId || !toId || fromId === toId) return;
    const next: DiplomacyRelation = {
      id: generateId("dip"),
      fromCardId: fromId,
      toCardId: toId,
      stance: newStance,
      tension: newStance === "allied" || newStance === "trade" ? 65 : newStance === "war" ? -90 : 0,
      treatyName: newTreaty.trim() || STANCE_META[newStance].label,
      notes: "",
    };
    onUpdateWorkspace((prev) => ({ ...prev, diplomacy: [next, ...prev.diplomacy] }));
    setSelectedRelId(next.id);
    setNewTreaty("");
  };

  const updateSelectedRel = (patch: Partial<DiplomacyRelation>) => {
    if (!selectedRel) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      diplomacy: prev.diplomacy.map((r) => (r.id === selectedRel.id ? { ...r, ...patch } : r)),
    }));
  };

  // Family Tree helpers
  const activeTree = useMemo(
    () => workspace.familyTrees.find((t) => t.id === activeTreeId) || workspace.familyTrees[0] || null,
    [workspace.familyTrees, activeTreeId]
  );

  const selectedMember = useMemo(
    () => activeTree?.members.find((m) => m.id === selectedMemberId) || null,
    [activeTree, selectedMemberId]
  );

  const updateActiveTree = (updater: (t: FamilyTree) => FamilyTree) => {
    if (!activeTree) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      familyTrees: prev.familyTrees.map((t) => (t.id === activeTree.id ? updater(t) : t)),
    }));
  };

  const createTree = () => {
    const next: FamilyTree = {
      id: generateId("tree"),
      name: `Casa Noble ${workspace.familyTrees.length + 1}`,
      motto: "Honor y Memoria",
      description: "Genealogía oficial del linaje.",
      members: [
        {
          id: generateId("fm"),
          name: "Fundador del Linaje",
          title: "Patriarca / Matriarca",
          generation: 0,
          order: 0,
          birthYear: "100",
          status: "deceased",
          houseColor: "#d4a853",
          parentIds: [],
        },
      ],
    };
    onUpdateWorkspace((prev) => ({ ...prev, familyTrees: [...prev.familyTrees, next] }));
    setActiveTreeId(next.id);
    setSelectedMemberId(next.members[0].id);
  };

  const addFamilyMember = (generation: number, parentId?: string) => {
    if (!activeTree) return;
    const sameGenCount = activeTree.members.filter((m) => m.generation === generation).length;
    const next: FamilyMemberNode = {
      id: generateId("fm"),
      name: "Nuevo Integrante",
      title: "Heredero",
      generation,
      order: sameGenCount,
      status: "alive",
      houseColor: "#6ee7e0",
      parentIds: parentId ? [parentId] : [],
    };
    updateActiveTree((t) => ({ ...t, members: [...t.members, next] }));
    setSelectedMemberId(next.id);
  };

  // Compute clean coordinates for family tree SVG layout
  const treeLayout = useMemo(() => {
    if (!activeTree) return { nodes: new Map<string, { x: number; y: number }>(), width: 760, height: 420 };
    const byGen = new Map<number, FamilyMemberNode[]>();
    activeTree.members.forEach((m) => {
      const list = byGen.get(m.generation) || [];
      list.push(m);
      byGen.set(m.generation, list);
    });
    const gens = Array.from(byGen.keys()).sort((a, b) => a - b);
    const nodeW = 190;
    const gapX = 36;
    const rowH = 148;
    const maxCols = Math.max(1, ...Array.from(byGen.values()).map((l) => l.length));
    const width = Math.max(760, maxCols * (nodeW + gapX) + 80);
    const height = Math.max(420, gens.length * rowH + 100);
    const nodes = new Map<string, { x: number; y: number }>();

    gens.forEach((g, rowIdx) => {
      const list = (byGen.get(g) || []).slice().sort((a, b) => a.order - b.order);
      const totalRowW = list.length * nodeW + (list.length - 1) * gapX;
      const startX = (width - totalRowW) / 2;
      const y = 50 + rowIdx * rowH;
      list.forEach((m, colIdx) => {
        nodes.set(m.id, { x: startX + colIdx * (nodeW + gapX), y });
      });
    });

    return { nodes, width, height };
  }, [activeTree]);

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Top Mode Switcher Bar */}
      <div className="px-5 py-3 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
          <button
            type="button"
            onClick={() => setSubMode("diplomacy")}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              subMode === "diplomacy" ? "bg-[#1a2436] text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Scale className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Red Diplomática ({workspace.diplomacy.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode("family")}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              subMode === "family" ? "bg-[#1a2436] text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <GitFork className="w-3.5 h-3.5 text-[#6ee7e0]" />
            <span>Árboles Genealógicos ({workspace.familyTrees.length})</span>
          </button>
        </div>

        {subMode === "family" && (
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={activeTree?.id || ""}
              onChange={(e) => {
                setActiveTreeId(e.target.value);
                const next = workspace.familyTrees.find((t) => t.id === e.target.value);
                setSelectedMemberId(next?.members[0]?.id || null);
              }}
              className="h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
            >
              {workspace.familyTrees.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={createTree}
              className="h-8 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Linaje</span>
            </button>
            <button
              type="button"
              onClick={() => addFamilyMember(0)}
              className="h-8 px-3 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Añadir Miembro</span>
            </button>
          </div>
        )}
      </div>

      {/* DIPLOMACY WEB MODE */}
      {subMode === "diplomacy" && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Interactive Diplomacy Constellation + Relations Table */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div className="rounded-xl border border-white/10 bg-[#0b0f17] p-4 overflow-x-auto">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-heading text-sm font-bold text-slate-100">
                  Red de Alianzas, Tratados y Conflictos
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                  {(["allied", "trade", "rivalry", "espionage", "war"] as DiplomaticStance[]).map((st) => (
                    <span key={st} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-0.5 inline-block"
                        style={{ backgroundColor: STANCE_META[st].color }}
                      />
                      <span>{STANCE_META[st].label}</span>
                    </span>
                  ))}
                </div>
              </div>

              {webNodeIds.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  Crea una relación diplomática en el panel derecho para visualizar la red política.
                </div>
              ) : (
                <svg viewBox="0 0 680 440" className="w-full max-w-3xl mx-auto h-auto">
                  {/* Edges */}
                  {workspace.diplomacy.map((rel) => {
                    const p1 = webPositions.get(rel.fromCardId);
                    const p2 = webPositions.get(rel.toCardId);
                    if (!p1 || !p2) return null;
                    const meta = STANCE_META[rel.stance];
                    const isSel = selectedRel?.id === rel.id;
                    const mx = (p1.x + p2.x) / 2;
                    const my = (p1.y + p2.y) / 2;
                    return (
                      <g
                        key={rel.id}
                        onClick={() => setSelectedRelId(rel.id)}
                        className="cursor-pointer"
                      >
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={meta.color}
                          strokeWidth={isSel ? 3 : 1.75}
                          strokeDasharray={rel.stance === "espionage" || rel.stance === "truce" ? "5,4" : undefined}
                          strokeOpacity={isSel ? 1 : 0.72}
                        />
                        <rect
                          x={mx - 46}
                          y={my - 11}
                          width={92}
                          height={22}
                          rx={5}
                          fill="#090c12"
                          stroke={isSel ? meta.color : "rgba(255,255,255,0.12)"}
                          strokeWidth={1}
                        />
                        <text
                          x={mx}
                          y={my + 4}
                          textAnchor="middle"
                          fill={meta.color}
                          fontSize="10"
                          fontWeight="600"
                        >
                          {meta.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {webNodeIds.map((nid) => {
                    const pt = webPositions.get(nid);
                    if (!pt) return null;
                    const card = cardMap.get(nid);
                    const label = card?.title || nid;
                    return (
                      <g
                        key={nid}
                        onClick={() => card && onOpenCard(card.id)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={pt.x - 76}
                          y={pt.y - 22}
                          width={152}
                          height={44}
                          rx={9}
                          fill="#121927"
                          stroke="rgba(255,255,255,0.18)"
                          strokeWidth={1}
                        />
                        <text
                          x={pt.x}
                          y={pt.y + 4}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="11"
                          fontWeight="600"
                        >
                          {label.length > 21 ? `${label.slice(0, 20)}…` : label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Relations Directory Table */}
            <div className="border border-white/10 rounded-xl overflow-hidden bg-[#0e131d]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0b0f17] text-slate-400">
                    <th className="px-4 py-2.5 font-medium">Facción A</th>
                    <th className="px-4 py-2.5 font-medium">Facción B</th>
                    <th className="px-4 py-2.5 font-medium">Estado</th>
                    <th className="px-4 py-2.5 font-medium">Tratado / Vínculo</th>
                    <th className="px-4 py-2.5 font-medium text-right">Afinidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {workspace.diplomacy.map((rel) => {
                    const a = cardMap.get(rel.fromCardId);
                    const b = cardMap.get(rel.toCardId);
                    const meta = STANCE_META[rel.stance];
                    const isSel = selectedRel?.id === rel.id;
                    return (
                      <tr
                        key={rel.id}
                        onClick={() => setSelectedRelId(rel.id)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? "bg-[#172235]" : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-100">{a?.title || rel.fromCardId}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-100">{b?.title || rel.toCardId}</td>
                        <td className="px-4 py-2.5 font-semibold" style={{ color: meta.color }}>
                          {meta.label}
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">{rel.treatyName || "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {rel.tension > 0 ? `+${rel.tension}` : rel.tension}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Panel: Create & Edit Diplomatic Relation */}
          <aside className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0b0f17] overflow-y-auto p-5 space-y-6 shrink-0">
            <form onSubmit={addRelation} className="space-y-3 p-4 rounded-xl bg-[#090c12] border border-white/10">
              <h3 className="text-xs font-semibold text-slate-100">Nueva Relación Diplomática</h3>
              <div className="space-y-2">
                <select
                  value={newFromId}
                  onChange={(e) => setNewFromId(e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-100"
                >
                  <option value="">Facción / Reino A...</option>
                  {factionCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={newToId}
                  onChange={(e) => setNewToId(e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-100"
                >
                  <option value="">Facción / Reino B...</option>
                  {factionCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newStance}
                    onChange={(e) => setNewStance(e.target.value as DiplomaticStance)}
                    className="h-8 px-2 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-slate-100"
                  >
                    {Object.entries(STANCE_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newTreaty}
                    onChange={(e) => setNewTreaty(e.target.value)}
                    placeholder="Nombre del pacto..."
                    className="h-8 px-2.5 bg-[#0e131d] border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-8 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold cursor-pointer"
              >
                Conectar Facciones
              </button>
            </form>

            {selectedRel && (
              <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-100">Detalle del Tratado</h3>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        diplomacy: prev.diplomacy.filter((r) => r.id !== selectedRel.id),
                      }));
                      setSelectedRelId(null);
                    }}
                    aria-label="Eliminar relación"
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Estado</label>
                    <select
                      value={selectedRel.stance}
                      onChange={(e) =>
                        updateSelectedRel({ stance: e.target.value as DiplomaticStance })
                      }
                      className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                    >
                      {Object.entries(STANCE_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Afinidad ({selectedRel.tension})
                    </label>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={selectedRel.tension}
                      onChange={(e) => updateSelectedRel({ tension: Number(e.target.value) })}
                      className="w-full accent-[#d4a853] mt-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Nombre del Tratado / Acuerdo</label>
                  <input
                    type="text"
                    value={selectedRel.treatyName || ""}
                    onChange={(e) => updateSelectedRel({ treatyName: e.target.value })}
                    className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Situación geopolítica</label>
                  <textarea
                    rows={3}
                    value={selectedRel.notes}
                    onChange={(e) => updateSelectedRel({ notes: e.target.value })}
                    className="w-full px-2.5 py-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200 resize-none"
                  />
                </div>

                {!playerView && (
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] text-rose-300 mb-1">
                      <Lock className="w-3 h-3 text-rose-400" />
                      <span>Intriga Secreta (Solo GM)</span>
                    </label>
                    <textarea
                      rows={2}
                      value={selectedRel.gmSecret || ""}
                      onChange={(e) => updateSelectedRel({ gmSecret: e.target.value })}
                      placeholder="Traiciones planeadas, espías o cláusulas ocultas..."
                      className="w-full px-2.5 py-2 bg-rose-950/20 border border-rose-500/25 rounded-lg text-xs text-rose-100 placeholder:text-rose-300/40 resize-none"
                    />
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* FAMILY TREE MODE */}
      {subMode === "family" && activeTree && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Generational Tree Stage */}
          <div className="flex-1 overflow-auto p-6 bg-[#070a0f]">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-slate-50">{activeTree.name}</h2>
                <p className="text-xs text-slate-400">
                  &ldquo;{activeTree.motto}&rdquo; · {activeTree.description}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {activeTree.members.length} miembros registrados
              </span>
            </div>

            <div
              className="relative rounded-xl border border-white/10 bg-[#0b0f17] overflow-auto"
              style={{ minHeight: treeLayout.height }}
            >
              <div
                className="relative mx-auto"
                style={{ width: treeLayout.width, height: treeLayout.height }}
              >
                {/* SVG Lineage Connectors */}
                <svg
                  width={treeLayout.width}
                  height={treeLayout.height}
                  className="absolute inset-0 pointer-events-none"
                >
                  {/* Spouse links */}
                  {activeTree.members.map((m) => {
                    if (!m.spouseId || m.id > m.spouseId) return null;
                    const a = treeLayout.nodes.get(m.id);
                    const b = treeLayout.nodes.get(m.spouseId);
                    if (!a || !b) return null;
                    return (
                      <line
                        key={`sp-${m.id}-${m.spouseId}`}
                        x1={a.x + 95}
                        y1={a.y + 42}
                        x2={b.x + 95}
                        y2={b.y + 42}
                        stroke="#d4a853"
                        strokeWidth={1.75}
                        strokeDasharray="4,3"
                      />
                    );
                  })}

                  {/* Parent -> Child curves */}
                  {activeTree.members.map((child) => {
                    const cp = treeLayout.nodes.get(child.id);
                    if (!cp) return null;
                    return child.parentIds.map((pid) => {
                      const pp = treeLayout.nodes.get(pid);
                      if (!pp) return null;
                      const x1 = pp.x + 95;
                      const y1 = pp.y + 84;
                      const x2 = cp.x + 95;
                      const y2 = cp.y;
                      const midY = (y1 + y2) / 2;
                      return (
                        <path
                          key={`pc-${pid}-${child.id}`}
                          d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                          fill="none"
                          stroke="#6ee7e0"
                          strokeOpacity={0.55}
                          strokeWidth={1.5}
                        />
                      );
                    });
                  })}
                </svg>

                {/* Member Cards */}
                {activeTree.members.map((member) => {
                  const pos = treeLayout.nodes.get(member.id);
                  if (!pos) return null;
                  const isSel = selectedMember?.id === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedMemberId(member.id)}
                      style={{ left: pos.x, top: pos.y, width: 190 }}
                      className={`absolute text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                        isSel
                          ? "bg-[#172235] border-[#d4a853]"
                          : "bg-[#0e131d] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <div
                        className="h-1 w-8 rounded-full mb-2"
                        style={{ backgroundColor: member.houseColor }}
                      />
                      <p className="text-xs font-semibold text-slate-100 truncate">{member.name}</p>
                      {member.title && (
                        <p className="text-[11px] text-slate-400 truncate">{member.title}</p>
                      )}
                      <p className="text-[10px] font-mono tabular-nums text-slate-500 mt-1.5">
                        {member.birthYear || "?"} – {member.status === "alive" ? "Presente" : member.deathYear || "?"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Tree & Member Inspector */}
          <aside className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0b0f17] overflow-y-auto p-5 space-y-5 shrink-0">
            <div className="space-y-2 pb-4 border-b border-white/10">
              <label className="block text-[11px] text-slate-400">Nombre de la Casa / Linaje</label>
              <input
                type="text"
                value={activeTree.name}
                onChange={(e) => updateActiveTree((t) => ({ ...t, name: e.target.value }))}
                className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
              />
              <input
                type="text"
                value={activeTree.motto}
                onChange={(e) => updateActiveTree((t) => ({ ...t, motto: e.target.value }))}
                placeholder="Lema de la casa..."
                className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-300"
              />
            </div>

            {selectedMember ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-100">Miembro seleccionado</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addFamilyMember(selectedMember.generation + 1, selectedMember.id)}
                      className="text-[11px] text-[#6ee7e0] hover:underline cursor-pointer"
                    >
                      + Descendiente
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members
                            .filter((m) => m.id !== selectedMember.id)
                            .map((m) => ({
                              ...m,
                              parentIds: m.parentIds.filter((pid) => pid !== selectedMember.id),
                              spouseId: m.spouseId === selectedMember.id ? undefined : m.spouseId,
                            })),
                        }));
                        setSelectedMemberId(null);
                      }}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Nombre</label>
                  <input
                    type="text"
                    value={selectedMember.name}
                    onChange={(e) =>
                      updateActiveTree((t) => ({
                        ...t,
                        members: t.members.map((m) =>
                          m.id === selectedMember.id ? { ...m, name: e.target.value } : m
                        ),
                      }))
                    }
                    className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Título</label>
                    <input
                      type="text"
                      value={selectedMember.title || ""}
                      onChange={(e) =>
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members.map((m) =>
                            m.id === selectedMember.id ? { ...m, title: e.target.value } : m
                          ),
                        }))
                      }
                      className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Generación</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={selectedMember.generation}
                      onChange={(e) =>
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members.map((m) =>
                            m.id === selectedMember.id
                              ? { ...m, generation: Math.max(0, Number(e.target.value)) }
                              : m
                          ),
                        }))
                      }
                      className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Nac.</label>
                    <input
                      type="text"
                      value={selectedMember.birthYear || ""}
                      onChange={(e) =>
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members.map((m) =>
                            m.id === selectedMember.id ? { ...m, birthYear: e.target.value } : m
                          ),
                        }))
                      }
                      className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Fall.</label>
                    <input
                      type="text"
                      value={selectedMember.deathYear || ""}
                      onChange={(e) =>
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members.map((m) =>
                            m.id === selectedMember.id ? { ...m, deathYear: e.target.value } : m
                          ),
                        }))
                      }
                      className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Estado</label>
                    <select
                      value={selectedMember.status}
                      onChange={(e) =>
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members.map((m) =>
                            m.id === selectedMember.id
                              ? { ...m, status: e.target.value as "alive" | "deceased" | "unknown" }
                              : m
                          ),
                        }))
                      }
                      className="w-full h-8 px-1.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                    >
                      <option value="alive">Vivo</option>
                      <option value="deceased">Fallecido</option>
                      <option value="unknown">Desconocido</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Cónyuge / Pareja</label>
                  <select
                    value={selectedMember.spouseId || ""}
                    onChange={(e) => {
                      const nextSpouse = e.target.value || undefined;
                      updateActiveTree((t) => ({
                        ...t,
                        members: t.members.map((m) => {
                          if (m.id === selectedMember.id) return { ...m, spouseId: nextSpouse };
                          if (nextSpouse && m.id === nextSpouse) return { ...m, spouseId: selectedMember.id };
                          return m;
                        }),
                      }));
                    }}
                    className="w-full h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                  >
                    <option value="">Ninguno</option>
                    {activeTree.members
                      .filter((m) => m.id !== selectedMember.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Vincular con Tarjeta de Personaje</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedMember.cardId || ""}
                      onChange={(e) =>
                        updateActiveTree((t) => ({
                          ...t,
                          members: t.members.map((m) =>
                            m.id === selectedMember.id
                              ? { ...m, cardId: e.target.value || undefined }
                              : m
                          ),
                        }))
                      }
                      className="flex-1 h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white min-w-0"
                    >
                      <option value="">Sin vincular</option>
                      {cards.slice(0, 120).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    {selectedMember.cardId && (
                      <button
                        type="button"
                        onClick={() => onOpenCard(selectedMember.cardId!)}
                        className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[#6ee7e0] cursor-pointer"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Notas biográficas</label>
                  <textarea
                    rows={3}
                    value={selectedMember.notes || ""}
                    onChange={(e) =>
                      updateActiveTree((t) => ({
                        ...t,
                        members: t.members.map((m) =>
                          m.id === selectedMember.id ? { ...m, notes: e.target.value } : m
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200 resize-none"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Haz clic sobre un miembro del árbol para editar su linaje, fechas o descendientes.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
