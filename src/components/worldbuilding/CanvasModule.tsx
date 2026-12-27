import React, { useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  GitBranch,
  Maximize2,
  Minus,
  Plus,
  Search,
  Square,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  CanvasBoard,
  CanvasNode,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";

interface CanvasModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function CanvasModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: CanvasModuleProps) {
  const [activeBoardId, setActiveBoardId] = useState<string>(workspace.boards[0]?.id || "");
  const [pan, setPan] = useState({ x: 40, y: 30 });
  const [zoom, setZoom] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [edgeLabelDraft, setEdgeLabelDraft] = useState("Relación");
  const [cardSearch, setCardSearch] = useState("");
  const [showCardTray, setShowCardTray] = useState(true);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    type: "pan" | "node";
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const activeBoard: CanvasBoard | undefined = useMemo(
    () => workspace.boards.find((b) => b.id === activeBoardId) || workspace.boards[0],
    [workspace.boards, activeBoardId]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const trayCards = useMemo(() => {
    const q = cardSearch.toLowerCase().trim();
    const list = q
      ? cards.filter(
          (c) => c.title.toLowerCase().includes(q) || (c.subtitle || "").toLowerCase().includes(q)
        )
      : cards;
    return list.slice(0, 30);
  }, [cards, cardSearch]);

  const updateBoard = (updater: (board: CanvasBoard) => CanvasBoard) => {
    if (!activeBoard) return;
    const now = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      boards: prev.boards.map((b) => (b.id === activeBoard.id ? { ...updater(b), updatedAt: now } : b)),
    }));
  };

  const createBoard = () => {
    const newBoard: CanvasBoard = {
      id: generateId("board"),
      name: `Lienzo ${workspace.boards.length + 1}`,
      description: "Tablero libre para relaciones, tramas y notas.",
      nodes: [],
      edges: [],
      updatedAt: new Date().toISOString(),
    };
    onUpdateWorkspace((prev) => ({ ...prev, boards: [...prev.boards, newBoard] }));
    setActiveBoardId(newBoard.id);
    setSelectedNodeId(null);
    setPan({ x: 40, y: 30 });
    setZoom(1);
  };

  const addNode = (kind: "card" | "note" | "group", card?: WorldCard) => {
    if (!activeBoard) return;
    const centerX = Math.round((320 - pan.x) / zoom + (activeBoard.nodes.length % 4) * 32);
    const centerY = Math.round((160 - pan.y) / zoom + (activeBoard.nodes.length % 4) * 28);
    const node: CanvasNode = {
      id: generateId("node"),
      kind,
      cardId: card?.id,
      title:
        kind === "card" && card
          ? card.title
          : kind === "group"
          ? "Grupo de Ideas"
          : "Nota de Worldbuilding",
      content:
        kind === "card" && card
          ? card.summary || card.subtitle || ""
          : kind === "group"
          ? "Arrastra tarjetas dentro de este marco"
          : "Escribe una nota o conexión...",
      color: kind === "card" ? "#6ee7e0" : kind === "group" ? "#1e293b" : "#d4a853",
      x: centerX,
      y: centerY,
      width: kind === "group" ? 420 : 230,
      height: kind === "group" ? 260 : 124,
    };
    updateBoard((b) => ({ ...b, nodes: [...b.nodes, node] }));
    setSelectedNodeId(node.id);
  };

  const handlePointerDownCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    setSelectedNodeId(null);
    if (connectMode) setConnectFromId(null);
    dragRef.current = {
      type: "pan",
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;

    if (drag.type === "pan") {
      setPan({ x: drag.origX + dx, y: drag.origY + dy });
    } else if (drag.type === "node" && drag.nodeId) {
      const nx = Math.round(drag.origX + dx / zoom);
      const ny = Math.round(drag.origY + dy / zoom);
      updateBoard((b) => ({
        ...b,
        nodes: b.nodes.map((n) => (n.id === drag.nodeId ? { ...n, x: nx, y: ny } : n)),
      }));
    }
  };

  const handlePointerUpCanvas = () => {
    dragRef.current = null;
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    e.stopPropagation();
    if (connectMode) {
      if (!connectFromId) {
        setConnectFromId(node.id);
      } else if (connectFromId !== node.id) {
        updateBoard((b) => ({
          ...b,
          edges: [
            ...b.edges,
            {
              id: generateId("edge"),
              fromNodeId: connectFromId,
              toNodeId: node.id,
              label: edgeLabelDraft.trim() || "Conectado",
              color: "#6ee7e0",
            },
          ],
        }));
        setConnectFromId(null);
      }
      return;
    }

    setSelectedNodeId(node.id);
    dragRef.current = {
      type: "node",
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
    canvasRef.current?.setPointerCapture(e.pointerId);
  };

  const selectedNode = activeBoard?.nodes.find((n) => n.id === selectedNodeId) || null;

  const sortedNodes = useMemo(() => {
    if (!activeBoard) return [];
    // Groups render behind cards and notes
    return [...activeBoard.nodes].sort((a, b) => {
      if (a.kind === "group" && b.kind !== "group") return -1;
      if (a.kind !== "group" && b.kind === "group") return 1;
      return 0;
    });
  }, [activeBoard]);

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Canvas Toolbar */}
      <div className="px-5 py-3 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={activeBoard?.id || ""}
            onChange={(e) => {
              setActiveBoardId(e.target.value);
              setSelectedNodeId(null);
            }}
            className="h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-xs font-medium text-slate-100"
          >
            {workspace.boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={createBoard}
            className="h-9 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo Lienzo</span>
          </button>

          <div className="h-5 w-px bg-white/10 mx-1 hidden sm:block" />

          <button
            type="button"
            onClick={() => addNode("note")}
            className="h-9 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <StickyNote className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Añadir Nota</span>
          </button>

          <button
            type="button"
            onClick={() => addNode("group")}
            className="h-9 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5 text-slate-400" />
            <span>Añadir Marco</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConnectMode((prev) => !prev);
              setConnectFromId(null);
            }}
            className={`h-9 px-3 border rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              connectMode
                ? "bg-[#6ee7e0] text-[#07090f] border-[#6ee7e0]"
                : "bg-white/5 hover:bg-white/10 text-slate-200 border-white/10"
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>{connectMode ? "Conectando (clic 2 nodos)" : "Conectar Nodos"}</span>
          </button>

          {connectMode && (
            <input
              type="text"
              value={edgeLabelDraft}
              onChange={(e) => setEdgeLabelDraft(e.target.value)}
              placeholder="Etiqueta de relación..."
              className="h-9 px-2.5 w-40 bg-[#090c12] border border-[#6ee7e0]/50 rounded-lg text-xs text-white"
            />
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[#090c12] border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
              aria-label="Alejar"
              className="p-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
              aria-label="Acercar"
              className="p-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setPan({ x: 40, y: 30 });
              setZoom(1);
            }}
            aria-label="Centrar lienzo"
            className="p-2 h-9 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 hover:text-white cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowCardTray((prev) => !prev)}
            className="h-9 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            {showCardTray ? "Ocultar Tarjetas" : "Añadir Tarjetas"}
          </button>
        </div>
      </div>

      {/* Workspace Area */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Infinite Pan/Zoom Viewport */}
        <div
          ref={canvasRef}
          onPointerDown={handlePointerDownCanvas}
          onPointerMove={handlePointerMoveCanvas}
          onPointerUp={handlePointerUpCanvas}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom((z) => Math.min(1.8, Math.max(0.45, Number((z - e.deltaY * 0.001).toFixed(2)))));
            }
          }}
          className="flex-1 relative overflow-hidden bg-[#080b11] select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundImage: "radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)",
            backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          <div
            className="absolute inset-0 origin-top-left pointer-events-none"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            {/* SVG Edges Layer */}
            <svg className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none">
              <defs>
                <marker
                  id="wb-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#6ee7e0" />
                </marker>
              </defs>
              {(activeBoard?.edges || []).map((edge) => {
                const from = activeBoard?.nodes.find((n) => n.id === edge.fromNodeId);
                const to = activeBoard?.nodes.find((n) => n.id === edge.toNodeId);
                if (!from || !to) return null;
                const x1 = from.x + from.width / 2;
                const y1 = from.y + from.height / 2;
                const x2 = to.x + to.width / 2;
                const y2 = to.y + to.height / 2;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                return (
                  <g key={edge.id} className="pointer-events-auto">
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={edge.color || "#6ee7e0"}
                      strokeWidth="1.75"
                      strokeOpacity="0.7"
                      markerEnd="url(#wb-arrow)"
                    />
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        updateBoard((b) => ({
                          ...b,
                          edges: b.edges.filter((item) => item.id !== edge.id),
                        }));
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={mx - 58}
                        y={my - 11}
                        width={116}
                        height={22}
                        rx={6}
                        fill="#0f1522"
                        stroke="rgba(255,255,255,0.16)"
                      />
                      <text
                        x={mx}
                        y={my + 4}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="10"
                        fontFamily="'Plus Jakarta Sans', sans-serif"
                      >
                        {edge.label.slice(0, 18)}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>

            {/* Nodes Layer */}
            {sortedNodes.map((node) => {
              const liveCard = node.cardId ? cardMap.get(node.cardId) : undefined;
              const isSelected = selectedNodeId === node.id || connectFromId === node.id;

              if (node.kind === "group") {
                return (
                  <div
                    key={node.id}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.width,
                      height: node.height,
                    }}
                    className={`pointer-events-auto absolute rounded-xl border border-dashed p-3.5 transition-colors ${
                      isSelected
                        ? "border-[#6ee7e0] bg-[#131d2d]/55"
                        : "border-white/20 bg-[#0f1623]/40 hover:border-white/35"
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-200">{node.title}</p>
                    {node.content && <p className="text-[11px] text-slate-400 mt-0.5">{node.content}</p>}
                  </div>
                );
              }

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  onDoubleClick={() => {
                    if (node.cardId) onOpenCard(node.cardId);
                  }}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    minHeight: node.height,
                  }}
                  className={`pointer-events-auto absolute rounded-xl border p-3.5 shadow-lg transition-colors flex flex-col justify-between ${
                    isSelected
                      ? "bg-[#152033] border-[#6ee7e0]"
                      : node.kind === "note"
                      ? "bg-[#161510] border-[#d4a853]/35 hover:border-[#d4a853]/70"
                      : "bg-[#0e1420] border-white/15 hover:border-white/35"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span style={{ color: node.color }}>
                        {node.kind === "card" ? liveCard?.subtitle || "Tarjeta" : "Nota"}
                      </span>
                      {node.cardId && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => onOpenCard(node.cardId!)}
                          title="Abrir tarjeta completa"
                          className="text-slate-400 hover:text-[#6ee7e0] cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h4 className="font-heading text-sm font-bold text-slate-100 leading-snug">
                      {liveCard ? liveCard.title : node.title}
                    </h4>
                    <p className="text-xs text-slate-300/90 line-clamp-3 leading-relaxed">
                      {liveCard ? liveCard.summary || node.content : node.content}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom hint bar */}
          <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-lg bg-[#0b0f17]/90 border border-white/10 text-[11px] text-slate-400 pointer-events-none">
            Arrastra el fondo para moverte · Doble clic en una tarjeta para abrir su ficha · Clic en una etiqueta de flecha para borrarla
          </div>
        </div>

        {/* Right Side Panel: Selected Node Editor or Card Drawer */}
        {(showCardTray || selectedNode) && (
          <aside className="w-72 xl:w-80 border-l border-white/10 bg-[#0b0f17] flex flex-col min-h-0">
            {selectedNode ? (
              <div className="p-4 space-y-4 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-200">Editar elemento del lienzo</h3>
                  <button
                    type="button"
                    onClick={() => {
                      updateBoard((b) => ({
                        ...b,
                        nodes: b.nodes.filter((n) => n.id !== selectedNode.id),
                        edges: b.edges.filter(
                          (e) => e.fromNodeId !== selectedNode.id && e.toNodeId !== selectedNode.id
                        ),
                      }));
                      setSelectedNodeId(null);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer"
                    title="Eliminar del lienzo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Título</label>
                    <input
                      type="text"
                      value={selectedNode.title}
                      onChange={(e) =>
                        updateBoard((b) => ({
                          ...b,
                          nodes: b.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, title: e.target.value } : n
                          ),
                        }))
                      }
                      className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Contenido</label>
                    <textarea
                      rows={4}
                      value={selectedNode.content || ""}
                      onChange={(e) =>
                        updateBoard((b) => ({
                          ...b,
                          nodes: b.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, content: e.target.value } : n
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200 resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Ancho (px)</label>
                      <input
                        type="number"
                        value={selectedNode.width}
                        onChange={(e) =>
                          updateBoard((b) => ({
                            ...b,
                            nodes: b.nodes.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, width: Math.max(160, Number(e.target.value) || 220) }
                                : n
                            ),
                          }))
                        }
                        className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Color</label>
                      <input
                        type="color"
                        value={selectedNode.color}
                        onChange={(e) =>
                          updateBoard((b) => ({
                            ...b,
                            nodes: b.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, color: e.target.value } : n
                            ),
                          }))
                        }
                        className="w-full h-8 p-1 bg-[#090c12] border border-white/10 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>
                  {selectedNode.cardId && (
                    <button
                      type="button"
                      onClick={() => onOpenCard(selectedNode.cardId!)}
                      className="w-full py-2 text-xs font-medium text-[#6ee7e0] bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg cursor-pointer"
                    >
                      Abrir Tarjeta Completa
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="p-4 border-b border-white/10 space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-200">Añadir Tarjetas al Lienzo</h3>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={cardSearch}
                      onChange={(e) => setCardSearch(e.target.value)}
                      placeholder="Buscar tarjeta..."
                      className="w-full h-8 pl-8 pr-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                  {trayCards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => addNode("card", card)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-[#0e1420] hover:bg-[#162033] border border-white/10 transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-100 truncate">{card.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">{card.subtitle || card.typeId}</p>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[#6ee7e0] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
