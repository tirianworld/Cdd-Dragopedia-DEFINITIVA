import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Download,
  Plus,
  Search,
  Table2,
  Trash2,
} from "lucide-react";
import {
  SheetColumn,
  TableColumnType,
  WorldCard,
  WorldTable,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { generateId } from "../../utils/worldbuildingStore";

interface TablesModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onOpenCard: (cardId: string) => void;
}

export function TablesModule({
  cards,
  workspace,
  onUpdateWorkspace,
  onOpenCard,
}: TablesModuleProps) {
  const [activeTableId, setActiveTableId] = useState<string>(workspace.tables[0]?.id || "");
  const [search, setSearch] = useState("");
  const [sortColId, setSortColId] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [newColName, setNewColName] = useState("");
  const [newColType, setNewColType] = useState<TableColumnType>("text");

  const activeTable = useMemo(
    () => workspace.tables.find((t) => t.id === activeTableId) || workspace.tables[0] || null,
    [workspace.tables, activeTableId]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const updateTable = (updater: (t: WorldTable) => WorldTable) => {
    if (!activeTable) return;
    const now = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => (t.id === activeTable.id ? { ...updater(t), updatedAt: now } : t)),
    }));
  };

  const createTable = () => {
    const t: WorldTable = {
      id: generateId("tbl"),
      name: `Hoja ${workspace.tables.length + 1}`,
      category: "Datos",
      description: "Tabla estructurada para inventarios, población o estadísticas.",
      columns: [
        { id: generateId("col"), name: "Nombre", type: "text" },
        { id: generateId("col"), name: "Tarjeta", type: "card_ref" },
        { id: generateId("col"), name: "Valor", type: "number" },
      ],
      rows: [],
      updatedAt: new Date().toISOString(),
    };
    onUpdateWorkspace((prev) => ({ ...prev, tables: [...prev.tables, t] }));
    setActiveTableId(t.id);
  };

  const addRow = () => {
    if (!activeTable) return;
    const cells: Record<string, string | number | boolean> = {};
    activeTable.columns.forEach((col) => {
      if (col.type === "number") cells[col.id] = 0;
      else if (col.type === "checkbox") cells[col.id] = false;
      else cells[col.id] = "";
    });
    updateTable((t) => ({
      ...t,
      rows: [...t.rows, { id: generateId("row"), cells }],
    }));
  };

  const addColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable || !newColName.trim()) return;
    const col: SheetColumn = {
      id: generateId("col"),
      name: newColName.trim(),
      type: newColType,
      options: newColType === "select" ? ["Opción A", "Opción B", "Opción C"] : undefined,
    };
    updateTable((t) => ({ ...t, columns: [...t.columns, col] }));
    setNewColName("");
  };

  const processedRows = useMemo(() => {
    if (!activeTable) return [];
    const q = search.toLowerCase().trim();
    let rows = activeTable.rows.filter((row) => {
      if (!q) return true;
      return Object.values(row.cells).some((v) => String(v).toLowerCase().includes(q));
    });
    if (sortColId) {
      rows = [...rows].sort((a, b) => {
        const av = a.cells[sortColId] ?? "";
        const bv = b.cells[sortColId] ?? "";
        if (typeof av === "number" && typeof bv === "number") {
          return sortAsc ? av - bv : bv - av;
        }
        return sortAsc
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
    }
    return rows;
  }, [activeTable, search, sortColId, sortAsc]);

  const exportCsv = () => {
    if (!activeTable) return;
    const header = activeTable.columns.map((c) => `"${c.name.replace(/"/g, '""')}"`).join(",");
    const lines = activeTable.rows.map((row) =>
      activeTable.columns
        .map((c) => {
          const raw = row.cells[c.id];
          const val = c.type === "card_ref" && typeof raw === "string" ? cardMap.get(raw)?.title || raw : raw;
          return `"${String(val ?? "").replace(/"/g, '""')}"`;
        })
        .join(",")
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeTable.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex min-h-0">
      {/* Tables List Sidebar */}
      <aside className="w-60 border-r border-white/10 bg-[#0b0f17] flex flex-col min-h-0 shrink-0">
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
            <Table2 className="w-3.5 h-3.5 text-[#6ee7e0]" />
            <span>Hojas y Tablas</span>
          </span>
          <button
            type="button"
            onClick={createTable}
            aria-label="Nueva tabla"
            className="p-1.5 rounded-md bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {workspace.tables.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTableId(t.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                activeTable?.id === t.id
                  ? "bg-[#162033] text-white border border-white/15"
                  : "text-slate-300 hover:bg-white/5 border border-transparent"
              }`}
            >
              <p className="text-xs font-medium truncate">{t.name}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                {t.category} · {t.rows.length} filas
              </p>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Sheet Viewport */}
      <div className="flex-1 flex flex-col min-h-0 bg-[#090c12]">
        {activeTable ? (
          <>
            <div className="px-6 py-4 border-b border-white/10 bg-[#0b0f17] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <input
                  type="text"
                  value={activeTable.name}
                  onChange={(e) => updateTable((t) => ({ ...t, name: e.target.value }))}
                  className="bg-transparent font-heading text-lg font-bold text-slate-100 focus:outline-none"
                />
                <p className="text-xs text-slate-400">{activeTable.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrar filas..."
                    className="h-9 pl-8 pr-3 w-44 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="h-9 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar CSV</span>
                </button>
                <button
                  type="button"
                  onClick={addRow}
                  className="h-9 px-3.5 bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir Fila</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 space-y-5">
              <div className="border border-white/10 rounded-xl overflow-x-auto bg-[#0e131d]">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="border-b border-white/10 bg-[#0b0f17] text-xs font-medium text-slate-400">
                      {activeTable.columns.map((col) => (
                        <th
                          key={col.id}
                          className={`py-2.5 px-3.5 ${col.type === "number" ? "text-right" : "text-left"}`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (sortColId === col.id) setSortAsc((prev) => !prev);
                              else {
                                setSortColId(col.id);
                                setSortAsc(true);
                              }
                            }}
                            className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                          >
                            <span>{col.name}</span>
                            <ArrowUpDown className="w-3 h-3 opacity-60" />
                          </button>
                        </th>
                      ))}
                      <th className="py-2.5 px-3 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {processedRows.map((row) => (
                      <tr key={row.id} className="hover:bg-white/[0.02]">
                        {activeTable.columns.map((col) => {
                          const val = row.cells[col.id];
                          const updateCell = (next: string | number | boolean) => {
                            updateTable((t) => ({
                              ...t,
                              rows: t.rows.map((r) =>
                                r.id === row.id ? { ...r, cells: { ...r.cells, [col.id]: next } } : r
                              ),
                            }));
                          };

                          return (
                            <td
                              key={col.id}
                              className={`py-2 px-3 ${col.type === "number" ? "text-right" : "text-left"}`}
                            >
                              {col.type === "checkbox" ? (
                                <input
                                  type="checkbox"
                                  checked={Boolean(val)}
                                  onChange={(e) => updateCell(e.target.checked)}
                                  className="rounded border-white/20 bg-[#090c12] cursor-pointer"
                                />
                              ) : col.type === "select" ? (
                                <select
                                  value={String(val ?? "")}
                                  onChange={(e) => updateCell(e.target.value)}
                                  className="h-7 px-2 bg-[#090c12] border border-white/10 rounded text-xs text-slate-100"
                                >
                                  <option value="">—</option>
                                  {(col.options || []).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : col.type === "card_ref" ? (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={String(val ?? "")}
                                    onChange={(e) => updateCell(e.target.value)}
                                    className="h-7 px-2 bg-[#090c12] border border-white/10 rounded text-xs text-slate-100 max-w-[180px]"
                                  >
                                    <option value="">Sin tarjeta</option>
                                    {cards.slice(0, 120).map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.title}
                                      </option>
                                    ))}
                                  </select>
                                  {typeof val === "string" && val && cardMap.has(val) && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenCard(val)}
                                      className="text-[11px] text-[#6ee7e0] hover:underline cursor-pointer"
                                    >
                                      Ver
                                    </button>
                                  )}
                                </div>
                              ) : col.type === "number" ? (
                                <input
                                  type="number"
                                  value={val === undefined ? 0 : Number(val)}
                                  onChange={(e) => updateCell(Number(e.target.value) || 0)}
                                  className="w-24 h-7 px-2 text-right font-mono tabular-nums bg-transparent focus:bg-[#090c12] border border-transparent focus:border-white/15 rounded text-slate-100 focus:outline-none"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={String(val ?? "")}
                                  onChange={(e) => updateCell(e.target.value)}
                                  className="w-full h-7 px-2 bg-transparent focus:bg-[#090c12] border border-transparent focus:border-white/15 rounded text-slate-100 focus:outline-none"
                                />
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              updateTable((t) => ({
                                ...t,
                                rows: t.rows.filter((r) => r.id !== row.id),
                              }))
                            }
                            aria-label="Eliminar fila"
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {/* Summary Footer for Numeric Columns */}
                  <tfoot>
                    <tr className="border-t border-white/10 bg-[#0b0f17] text-xs font-mono tabular-nums text-slate-300">
                      {activeTable.columns.map((col, idx) => {
                        if (col.type === "number") {
                          const total = processedRows.reduce(
                            (sum, r) => sum + (Number(r.cells[col.id]) || 0),
                            0
                          );
                          return (
                            <td key={col.id} className="py-2.5 px-3.5 text-right font-semibold text-[#d4a853]">
                              Total: {total.toLocaleString("es-ES")}
                            </td>
                          );
                        }
                        return (
                          <td key={col.id} className="py-2.5 px-3.5 text-slate-500">
                            {idx === 0 ? `${processedRows.length} filas` : ""}
                          </td>
                        );
                      })}
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Add Column Bar */}
              <form onSubmit={addColumn} className="flex flex-wrap items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Nombre de nueva columna..."
                  className="h-8 px-3 bg-[#0b0f17] border border-white/10 rounded-lg text-xs text-white"
                />
                <select
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value as TableColumnType)}
                  className="h-8 px-2.5 bg-[#0b0f17] border border-white/10 rounded-lg text-xs text-slate-200"
                >
                  <option value="text">Texto</option>
                  <option value="number">Número</option>
                  <option value="select">Selector</option>
                  <option value="checkbox">Casilla</option>
                  <option value="card_ref">Enlace a Tarjeta</option>
                </select>
                <button
                  type="submit"
                  className="h-8 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-200 cursor-pointer"
                >
                  + Añadir Columna
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            Crea una hoja para comenzar a registrar datos estructurados.
          </div>
        )}
      </div>
    </div>
  );
}
