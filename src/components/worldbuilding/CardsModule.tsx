import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Eye,
  Grid,
  HelpCircle,
  Link2,
  List,
  Lock,
  Plus,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  CardTemplate,
  CardTemplateField,
  FieldType,
  TarotLaunchRequest,
  VisibilityLevel,
  WorldCard,
  WorldbuildingModuleId,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { computeBacklinks, generateId } from "../../utils/worldbuildingStore";
import { MentionEditor, RichMentionText } from "./MentionEditor";
import { TarotLogo } from "../TarotLogo";

interface CardsModuleProps {
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  selectedCardId: string | null;
  playerView?: boolean;
  skin?: "worldanvil" | "vvd";
  onSelectCard: (cardId: string | null) => void;
  onUpdateWorkspace: (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => void;
  onPublishCardToWiki: (card: WorldCard) => Promise<void>;
  onJumpToModule: (module: WorldbuildingModuleId) => void;
  onOpenTemplatePicker?: () => void;
  onLaunchTarotAI?: (req: Omit<TarotLaunchRequest, "id">) => void;
}

export function CardsModule({
  cards,
  workspace,
  selectedCardId,
  playerView = false,
  skin = "worldanvil",
  onSelectCard,
  onUpdateWorkspace,
  onPublishCardToWiki,
  onJumpToModule,
  onOpenTemplatePicker,
  onLaunchTarotAI,
}: CardsModuleProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "studio" | "wiki">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [bodyTab, setBodyTab] = useState<"edit" | "preview">("preview");
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Template creator state
  const [newTplName, setNewTplName] = useState("");
  const [newTplColor, setNewTplColor] = useState("#6ee7e0");
  const [newTplFields, setNewTplFields] = useState<CardTemplateField[]>([
    { id: "campo_1", label: "Atributo Principal", type: "text", placeholder: "Valor..." },
  ]);

  const templateMap = useMemo(() => {
    const map = new Map<string, CardTemplate>();
    workspace.templates.forEach((t) => map.set(t.id, t));
    return map;
  }, [workspace.templates]);

  const filteredCards = useMemo(() => {
    const q = search.toLowerCase().trim();
    return cards.filter((card) => {
      if (playerView && card.visibility === "gm_only") return false;
      if (typeFilter !== "all" && card.typeId !== typeFilter) return false;
      if (sourceFilter !== "all" && card.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        card.title.toLowerCase().includes(q) ||
        (card.subtitle || "").toLowerCase().includes(q) ||
        (card.summary || "").toLowerCase().includes(q) ||
        card.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, search, typeFilter, sourceFilter, playerView]);

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || null,
    [cards, selectedCardId]
  );

  const selectedTemplate = selectedCard ? templateMap.get(selectedCard.typeId) || workspace.templates[0] : null;

  const backlinks = useMemo(() => {
    if (!selectedCard) return [];
    return computeBacklinks(selectedCard.id, cards, workspace);
  }, [selectedCard, cards, workspace]);

  const createNewCard = () => {
    const now = new Date().toISOString();
    const targetType = typeFilter !== "all" ? typeFilter : workspace.templates[0]?.id || "personaje";
    const newCard: WorldCard = {
      id: generateId("card"),
      title: "Nueva Tarjeta",
      typeId: targetType,
      subtitle: templateMap.get(targetType)?.name || "Entidad",
      summary: "",
      body: "",
      fields: {},
      tags: [],
      isPublicWiki: false,
      source: "studio",
      createdAt: now,
      updatedAt: now,
    };
    onUpdateWorkspace((prev) => ({
      ...prev,
      studioCards: [newCard, ...prev.studioCards],
    }));
    onSelectCard(newCard.id);
    setBodyTab("edit");
  };

  const updateSelectedCard = (patch: Partial<WorldCard>) => {
    if (!selectedCard) return;
    const now = new Date().toISOString();
    if (selectedCard.source === "studio") {
      onUpdateWorkspace((prev) => ({
        ...prev,
        studioCards: prev.studioCards.map((c) =>
          c.id === selectedCard.id ? { ...c, ...patch, updatedAt: now } : c
        ),
      }));
    } else {
      // Save non-destructive studio overlay for Dracopedia wiki articles
      onUpdateWorkspace((prev) => {
        const currentOv = prev.wikiOverrides[selectedCard.id] || {};
        return {
          ...prev,
          wikiOverrides: {
            ...prev.wikiOverrides,
            [selectedCard.id]: {
              ...currentOv,
              typeId: patch.typeId !== undefined ? patch.typeId : currentOv.typeId,
              subtitle: patch.subtitle !== undefined ? patch.subtitle : currentOv.subtitle,
              fields: patch.fields !== undefined ? patch.fields : currentOv.fields,
              bodyOverride: patch.body !== undefined ? patch.body : currentOv.bodyOverride,
              gmSecret: patch.gmSecret !== undefined ? patch.gmSecret : currentOv.gmSecret,
              visibility: patch.visibility !== undefined ? patch.visibility : currentOv.visibility,
              isPublicWiki: patch.isPublicWiki !== undefined ? patch.isPublicWiki : currentOv.isPublicWiki,
              tags: patch.tags !== undefined ? patch.tags : currentOv.tags,
            },
          },
        };
      });
    }
  };

  const deleteSelectedCard = () => {
    if (!selectedCard || selectedCard.source !== "studio") return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      studioCards: prev.studioCards.filter((c) => c.id !== selectedCard.id),
    }));
    onSelectCard(null);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedCard) return;
    setUploadingCover(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch("/api/upload-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              dataUrl: reader.result,
              filename: file.name,
            }),
          });
          const data = await res.json();
          if (res.ok && data.url) {
            updateSelectedCard({ coverUrl: data.url });
          }
        } finally {
          setUploadingCover(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingCover(false);
    }
  };

  const handleAddTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim()) return;
    const tpl: CardTemplate = {
      id: generateId("tpl"),
      name: newTplName.trim(),
      color: newTplColor,
      icon: "layers",
      fields: newTplFields.filter((f) => f.label.trim()),
    };
    onUpdateWorkspace((prev) => ({
      ...prev,
      templates: [...prev.templates, tpl],
    }));
    setNewTplName("");
    setNewTplFields([{ id: "campo_1", label: "Atributo Principal", type: "text", placeholder: "Valor..." }]);
    setShowTemplateModal(false);
  };

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0">
      {/* Left / Main Cards Explorer */}
      <div className={`${selectedCard ? "lg:w-[54%] xl:w-[58%] border-r border-white/[0.08]" : "w-full"} flex flex-col min-h-0 bg-[#0c0d11]`}>
        {/* Toolbar */}
        <div className="px-6 py-4 border-b border-white/[0.08] space-y-3 bg-[#101218]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar tarjetas, artículos o etiquetas..."
                className="w-full h-9 pl-9 pr-3 bg-[#090c12] border border-white/10 focus:border-[#6ee7e0]/60 focus:outline-none rounded-lg text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
                {(["all", "studio", "wiki"] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSourceFilter(src)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      sourceFilter === src
                        ? "bg-[#192334] text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {src === "all" ? "Todas" : src === "studio" ? "Estudio" : "Wiki"}
                  </button>
                ))}
              </div>

              <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Vista en cuadrícula"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === "grid" ? "bg-[#192334] text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="Vista en lista"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === "list" ? "bg-[#192334] text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplateModal(true)}
                className="px-3 py-1.5 h-9 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Tipos</span>
              </button>

              <button
                type="button"
                onClick={onOpenTemplatePicker || createNewCard}
                className={`px-3.5 py-1.5 h-9 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  skin === "worldanvil"
                    ? "bg-[#b91c1c] hover:bg-[#dc2626] text-white"
                    : "bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f]"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva Tarjeta</span>
              </button>
            </div>
          </div>

          {/* Segmented Card Type Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === "all"
                  ? "bg-[#1a2436] text-white"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              Todos ({cards.length})
            </button>
            {workspace.templates.map((tpl) => {
              const count = cards.filter((c) => c.typeId === tpl.id).length;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTypeFilter(tpl.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                    typeFilter === tpl.id
                      ? "bg-[#1a2436] text-white"
                      : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: tpl.color }}
                  />
                  <span>{tpl.name}</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cards List / Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredCards.length === 0 ? (
            <div className="py-16 text-center max-w-md mx-auto space-y-3">
              <p className="text-sm font-medium text-slate-200">No se encontraron tarjetas</p>
              <p className="text-xs text-slate-400">
                Ajusta los filtros o crea una nueva tarjeta personalizada para empezar a enlazar tu lore.
              </p>
              <button
                type="button"
                onClick={createNewCard}
                className="px-4 py-2 text-xs font-semibold bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg cursor-pointer"
              >
                Crear primera tarjeta
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className={`grid gap-4 ${selectedCard ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"}`}>
              {filteredCards.map((card) => {
                const tpl = templateMap.get(card.typeId);
                const isSelected = card.id === selectedCardId;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onSelectCard(card.id)}
                    className={`text-left rounded-xl border transition-colors overflow-hidden flex flex-col cursor-pointer ${
                      isSelected
                        ? "bg-[#151e2e] border-[#6ee7e0]/60"
                        : "bg-[#0e131d] border-white/10 hover:border-white/25"
                    }`}
                  >
                    {card.coverUrl && (
                      <div className="h-28 w-full overflow-hidden bg-[#090c12]">
                        <img
                          src={card.coverUrl}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span style={{ color: tpl?.color || "#d4a853" }}>{tpl?.name || card.typeId}</span>
                          <span aria-hidden="true">·</span>
                          <span>{card.source === "wiki" ? "Dracopedia" : "Estudio"}</span>
                          {card.isPublicWiki && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400/90">Pública</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-heading text-base font-bold text-slate-100 leading-snug">
                          {card.title}
                        </h3>
                        {card.summary && (
                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                            {card.summary}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-white/5">
                        <span className="truncate">{card.subtitle || "Sin subtítulo"}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {Object.keys(card.fields || {}).length} campos
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="border border-white/10 rounded-xl overflow-hidden bg-[#0e131d]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-medium text-slate-400 bg-[#0b0f17]">
                    <th className="py-2.5 px-4">Título</th>
                    <th className="py-2.5 px-4">Tipo</th>
                    <th className="py-2.5 px-4">Origen</th>
                    <th className="py-2.5 px-4">Estado Wiki</th>
                    <th className="py-2.5 px-4 text-right">Campos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-sm">
                  {filteredCards.map((card) => {
                    const tpl = templateMap.get(card.typeId);
                    return (
                      <tr
                        key={card.id}
                        onClick={() => onSelectCard(card.id)}
                        className={`cursor-pointer transition-colors ${
                          card.id === selectedCardId ? "bg-[#162032]" : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <td className="py-2.5 px-4 font-medium text-slate-100">{card.title}</td>
                        <td className="py-2.5 px-4 text-xs" style={{ color: tpl?.color || "#d4a853" }}>
                          {tpl?.name || card.typeId}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-400">
                          {card.source === "wiki" ? "Dracopedia" : "Estudio"}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-300">
                          {card.isPublicWiki ? "Pública" : "Privada"}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-400 text-right font-mono tabular-nums">
                          {Object.keys(card.fields || {}).length}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Right Inspector / Living Card Editor */}
      {selectedCard && (
        <aside className="lg:w-[46%] xl:w-[42%] flex flex-col min-h-0 bg-[#0b0f17]">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
              <span style={{ color: selectedTemplate?.color || "#d4a853" }} className="font-medium shrink-0">
                {selectedTemplate?.name || selectedCard.typeId}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{selectedCard.source === "wiki" ? "Vinculada a Dracopedia" : "Tarjeta del Estudio"}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedCard.linkedArticleSlug ? (
                <Link
                  to={`/articulo/${selectedCard.linkedArticleSlug}`}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#6ee7e0] hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Abrir en Wiki</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={async () => {
                    setIsPublishing(true);
                    try {
                      await onPublishCardToWiki(selectedCard);
                    } finally {
                      setIsPublishing(false);
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#07090f] bg-[#6ee7e0] hover:bg-[#93f3ed] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isPublishing ? "Publicando..." : "Publicar en Wiki"}
                </button>
              )}

              {selectedCard.source === "studio" && (
                <button
                  type="button"
                  onClick={deleteSelectedCard}
                  aria-label="Eliminar tarjeta"
                  className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectCard(null)}
                aria-label="Cerrar panel"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Title & Cover */}
            <div className="space-y-3">
              {selectedCard.coverUrl && (
                <div className="relative h-40 rounded-xl overflow-hidden border border-white/10 bg-[#090c12]">
                  <img
                    src={selectedCard.coverUrl}
                    alt={selectedCard.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {selectedCard.source === "studio" ? (
                <input
                  type="text"
                  value={selectedCard.title}
                  onChange={(e) => updateSelectedCard({ title: e.target.value })}
                  className="w-full bg-transparent font-heading text-2xl font-bold text-slate-50 focus:outline-none border-b border-transparent focus:border-white/20 pb-1"
                  placeholder="Nombre de la tarjeta"
                />
              ) : (
                <h2 className="font-heading text-2xl font-bold text-slate-50">{selectedCard.title}</h2>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Tipo de Tarjeta</label>
                  <select
                    value={selectedCard.typeId}
                    onChange={(e) => updateSelectedCard({ typeId: e.target.value })}
                    className="w-full h-9 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-[#6ee7e0]/60"
                  >
                    {workspace.templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Subtítulo / Rol</label>
                  <input
                    type="text"
                    value={selectedCard.subtitle || ""}
                    onChange={(e) => updateSelectedCard({ subtitle: e.target.value })}
                    className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-[#6ee7e0]/60"
                  />
                </div>
              </div>

              {selectedCard.source === "studio" && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={selectedCard.coverUrl || ""}
                    onChange={(e) => updateSelectedCard({ coverUrl: e.target.value })}
                    placeholder="URL de imagen de portada (opcional)"
                    className="flex-1 h-8 px-3 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200 placeholder:text-slate-500"
                  />
                  <label className="px-2.5 h-8 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingCover ? "Subiendo..." : "Subir"}</span>
                    <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                  </label>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Resumen breve</label>
                <textarea
                  rows={2}
                  value={selectedCard.summary}
                  onChange={(e) => updateSelectedCard({ summary: e.target.value })}
                  disabled={selectedCard.source === "wiki"}
                  placeholder="Síntesis de una o dos líneas..."
                  className="w-full px-3 py-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200 placeholder:text-slate-500 resize-none disabled:opacity-75"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Privacidad / Acceso</label>
                  <select
                    value={selectedCard.visibility || "public"}
                    onChange={(e) =>
                      updateSelectedCard({ visibility: e.target.value as VisibilityLevel })
                    }
                    className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
                  >
                    <option value="public">Público (Wiki y Jugadores)</option>
                    <option value="players">Solo Jugadores de Campaña</option>
                    <option value="gm_only">Solo Narrador (Secreto GM)</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCard.isPublicWiki}
                      onChange={(e) => updateSelectedCard({ isPublicWiki: e.target.checked })}
                      className="rounded border-white/20 bg-[#090c12]"
                    />
                    <span>Publicar en Dracopedia</span>
                  </label>
                </div>
              </div>

              {selectedTemplate?.promptHint && (
                <div className="p-3 rounded-lg bg-[#090c12] border border-white/10 flex items-start gap-2.5">
                  <HelpCircle className="w-4 h-4 text-[#d4a853] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-400 leading-relaxed">
                    <span className="text-slate-200 font-medium">Pregunta guía ({selectedTemplate.name}): </span>
                    {selectedTemplate.promptHint}
                  </p>
                </div>
              )}

              {onLaunchTarotAI && (
                <div className="p-3.5 rounded-lg bg-[#0e121b] border border-[#d4a853]/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5">
                      <TarotLogo className="w-4 h-4 text-[#d4a853]" />
                      <span>Tarot AI · Afectar la Wiki</span>
                    </span>
                    <span className="text-[11px] text-slate-500">Vista previa con respaldo</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchTarotAI({
                          mode: selectedCard.linkedArticleSlug
                            ? "enrich_linked_article"
                            : "card_to_wiki_article",
                          focusCardId: selectedCard.id,
                          autoRun: true,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-md bg-[#d4a853]/15 hover:bg-[#d4a853]/25 border border-[#d4a853]/35 text-[11px] font-medium text-[#f2cf7e] cursor-pointer"
                    >
                      {selectedCard.linkedArticleSlug
                        ? "Sincronizar con artículo Wiki"
                        : "Redactar artículo completo"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchTarotAI({
                          mode: "propagate_card_lore",
                          focusCardId: selectedCard.id,
                          autoRun: true,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-slate-200 cursor-pointer"
                    >
                      Propagar lore a artículos
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchTarotAI({
                          mode: "check_card_canon",
                          focusCardId: selectedCard.id,
                          autoRun: true,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-slate-200 cursor-pointer"
                    >
                      Auditar canon
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Structured Custom Fields from Template */}
            {selectedTemplate && selectedTemplate.fields.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-white/10">
                <h3 className="text-xs font-semibold text-slate-300">Campos estructurados</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedTemplate.fields.map((field) => {
                    const val = selectedCard.fields?.[field.id] || "";
                    const setField = (nextVal: string) => {
                      updateSelectedCard({
                        fields: { ...(selectedCard.fields || {}), [field.id]: nextVal },
                      });
                    };

                    return (
                      <div key={field.id}>
                        <label className="block text-[11px] text-slate-400 mb-1">{field.label}</label>
                        {field.type === "select" ? (
                          <select
                            value={val}
                            onChange={(e) => setField(e.target.value)}
                            className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100"
                          >
                            <option value="">Seleccionar...</option>
                            {(field.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : field.type === "card_ref" ? (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={val}
                              onChange={(e) => setField(e.target.value)}
                              className="flex-1 h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100 min-w-0"
                            >
                              <option value="">Sin vincular</option>
                              {cards
                                .filter((c) => c.id !== selectedCard.id)
                                .slice(0, 120)
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title}
                                  </option>
                                ))}
                            </select>
                            {val && (
                              <button
                                type="button"
                                onClick={() => onSelectCard(val)}
                                title="Ir a tarjeta vinculada"
                                className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[#6ee7e0] cursor-pointer"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <input
                            type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                            value={val}
                            onChange={(e) => setField(e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 tabular-nums"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Notes & Dynamic @Mentions */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">Contenido y @Menciones</h3>
                <div className="flex items-center p-0.5 bg-[#090c12] border border-white/10 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setBodyTab("preview")}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer inline-flex items-center gap-1 ${
                      bodyTab === "preview" ? "bg-[#1a2436] text-white" : "text-slate-400"
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Vista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBodyTab("edit")}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                      bodyTab === "edit" ? "bg-[#1a2436] text-white" : "text-slate-400"
                    }`}
                  >
                    Editar
                  </button>
                </div>
              </div>

              {bodyTab === "edit" ? (
                <MentionEditor
                  value={selectedCard.body}
                  onChange={(next) => updateSelectedCard({ body: next })}
                  cards={cards}
                  rows={8}
                />
              ) : (
                <div
                  onDoubleClick={() => setBodyTab("edit")}
                  className="min-h-[140px] p-4 rounded-lg bg-[#090c12] border border-white/10 text-sm"
                >
                  {selectedCard.body ? (
                    <RichMentionText
                      text={selectedCard.body}
                      cards={cards}
                      onOpenCard={(id) => onSelectCard(id)}
                    />
                  ) : (
                    <p className="text-xs text-slate-500">
                      Sin notas todavía. Cambia a "Editar" para escribir lore y añadir @menciones dinámicas.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* World Anvil GM Secret Block (Hidden in Player View) */}
            {!playerView && (
              <div className="space-y-2.5 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-rose-300 inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                    <span>Secretos del Narrador (Ocultos en Vista Jugador)</span>
                  </h3>
                </div>
                <textarea
                  rows={3}
                  value={selectedCard.gmSecret || ""}
                  onChange={(e) => updateSelectedCard({ gmSecret: e.target.value })}
                  placeholder="Giros de trama, verdades ocultas, pistas de campaña o notas privadas del GM..."
                  className="w-full px-3 py-2.5 bg-rose-950/20 border border-rose-500/25 rounded-lg text-xs text-rose-100 placeholder:text-rose-300/40 resize-y focus:outline-none focus:ring-1 focus:ring-rose-400/50"
                />
              </div>
            )}

            {/* Automatic Backlinks */}
            <div className="space-y-2.5 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#d4a853]" />
                  <span>Referencias Inversas ({backlinks.length})</span>
                </h3>
              </div>
              {backlinks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Ningún capítulo, mapa, línea temporal o tarjeta menciona esta entidad todavía.
                </p>
              ) : (
                <div className="divide-y divide-white/5 border border-white/10 rounded-lg bg-[#090c12]">
                  {backlinks.map((ref, idx) => (
                    <button
                      key={`${ref.sourceType}-${ref.sourceId}-${idx}`}
                      type="button"
                      onClick={() => {
                        if (ref.sourceType === "card") onSelectCard(ref.sourceId);
                        else if (ref.sourceType === "chapter") onJumpToModule("quill");
                        else if (ref.sourceType === "timeline") onJumpToModule("timelines");
                        else if (ref.sourceType === "map") onJumpToModule("maps");
                        else if (ref.sourceType === "canvas") onJumpToModule("canvas");
                        else if (ref.sourceType === "page") onJumpToModule("pages");
                        else if (ref.sourceType === "diplomacy") onJumpToModule("diplomacy");
                        else if (ref.sourceType === "campaign") onJumpToModule("campaign");
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-white/5 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-200 truncate">{ref.sourceTitle}</span>
                      <span className="text-[11px] text-slate-400 shrink-0">{ref.contextLabel}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Custom Card Type Modal */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowTemplateModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#0f141e] border border-white/15 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-slate-100">
                Crear Tipo de Tarjeta Personalizado
              </h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddTemplate} className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">Nombre del tipo</label>
                  <input
                    type="text"
                    required
                    value={newTplName}
                    onChange={(e) => setNewTplName(e.target.value)}
                    placeholder="Ej. Linaje, Hechizo, Nave, Lengua"
                    className="w-full h-9 px-3 bg-[#090c12] border border-white/10 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Color</label>
                  <input
                    type="color"
                    value={newTplColor}
                    onChange={(e) => setNewTplColor(e.target.value)}
                    className="w-full h-9 p-1 bg-[#090c12] border border-white/10 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-slate-300">Campos personalizados</label>
                  <button
                    type="button"
                    onClick={() =>
                      setNewTplFields((prev) => [
                        ...prev,
                        { id: generateId("fld"), label: "", type: "text" },
                      ])
                    }
                    className="text-xs text-[#6ee7e0] hover:underline cursor-pointer"
                  >
                    + Añadir campo
                  </button>
                </div>

                {newTplFields.map((fld, idx) => (
                  <div key={fld.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={fld.label}
                      onChange={(e) =>
                        setNewTplFields((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                      placeholder="Nombre del campo"
                      className="flex-1 h-8 px-2.5 bg-[#090c12] border border-white/10 rounded-lg text-xs text-white"
                    />
                    <select
                      value={fld.type}
                      onChange={(e) =>
                        setNewTplFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, type: e.target.value as FieldType } : item
                          )
                        )
                      }
                      className="h-8 px-2 bg-[#090c12] border border-white/10 rounded-lg text-xs text-slate-200"
                    >
                      <option value="text">Texto</option>
                      <option value="number">Número</option>
                      <option value="date">Fecha</option>
                      <option value="card_ref">Enlace a Tarjeta</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setNewTplFields((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg cursor-pointer"
                >
                  Guardar Tipo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
