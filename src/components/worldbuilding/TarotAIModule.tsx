import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  FileEdit,
  FilePlus2,
  FolderTree,
  GitBranch,
  History,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { WikiArticle } from "../../types";
import {
  TarotExecutionResultItem,
  TarotLaunchRequest,
  TarotWikiActionProposal,
  TarotWikiActionType,
  TarotWikiPlanResponse,
  WorldCard,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { TarotLogo } from "../TarotLogo";
import { getGitHubAuthHeaders, useCategories } from "../../context/CategoryContext";

interface TarotAIModuleProps {
  articles: WikiArticle[];
  cards: WorldCard[];
  workspace: WorldbuildingWorkspaceData;
  skin?: "worldanvil" | "vvd";
  pendingRequest?: TarotLaunchRequest | null;
  onConsumePendingRequest?: () => void;
  onSyncWikiState: (payload: {
    articles?: WikiArticle[];
    refreshCategories?: boolean;
    linkedCards?: Array<{ cardId: string; articleId: string; articleSlug: string }>;
    toastMessage?: string;
  }) => void;
  onOpenCard: (cardId: string) => void;
}

const HISTORY_STORAGE_KEY = "cdd_wb_tarot_history_v1";

function loadHistory(): TarotExecutionResultItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

function saveHistory(items: TarotExecutionResultItem[]) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {}
}

function buildCompactWorldContext(
  workspace: WorldbuildingWorkspaceData,
  cards: WorldCard[],
  includeGmSecrets: boolean
) {
  return {
    worldName: workspace.worldName,
    worldTagline: workspace.worldTagline,
    studioCards: workspace.studioCards.slice(0, 30).map((c) => ({
      id: c.id,
      title: c.title,
      typeId: c.typeId,
      subtitle: c.subtitle,
      summary: c.summary,
      bodyExcerpt: (c.body || "").slice(0, 400),
      fields: c.fields || {},
      tags: c.tags || [],
      linkedArticleSlug: c.linkedArticleSlug || null,
      isPublicWiki: c.isPublicWiki,
      ...(includeGmSecrets && c.gmSecret ? { gmSecret: c.gmSecret } : {}),
    })),
    eras: workspace.eras.slice(0, 10).map((e) => ({
      name: e.name,
      startYear: e.startYear,
      endYear: e.endYear,
      description: e.description,
    })),
    timelineEvents: workspace.timelineEvents
      .filter((ev) => includeGmSecrets || !ev.gmOnly)
      .slice(0, 20)
      .map((ev) => ({
        dateLabel: ev.dateLabel,
        title: ev.title,
        importance: ev.importance,
        description: ev.description.slice(0, 240),
      })),
    diplomacy: workspace.diplomacy.slice(0, 15).map((rel) => {
      const from = cards.find((c) => c.id === rel.fromCardId)?.title || rel.fromCardId;
      const to = cards.find((c) => c.id === rel.toCardId)?.title || rel.toCardId;
      return {
        from,
        to,
        stance: rel.stance,
        treatyName: rel.treatyName || "",
        notes: rel.notes.slice(0, 200),
      };
    }),
    campaigns: workspace.campaigns.slice(0, 2).map((camp) => ({
      name: camp.name,
      currentArc: camp.currentArc,
      activeQuests: camp.quests
        .filter((q) => q.status === "activa" || q.status === "completada")
        .slice(0, 6)
        .map((q) => ({ title: q.title, status: q.status, patron: q.patron })),
    })),
    chapters: workspace.chapters.slice(0, 6).map((ch) => ({
      bookTitle: ch.bookTitle,
      title: ch.title,
      synopsis: ch.synopsis.slice(0, 180),
    })),
  };
}

function getActionMeta(type: TarotWikiActionType) {
  switch (type) {
    case "create_article":
      return { label: "Crear artículo", color: "text-emerald-400", icon: FilePlus2 };
    case "update_article":
      return { label: "Actualizar artículo", color: "text-[#6ee7e0]", icon: FileEdit };
    case "append_section":
      return { label: "Añadir sección", color: "text-[#d4a853]", icon: Layers };
    case "create_category":
      return { label: "Crear categoría", color: "text-violet-400", icon: FolderTree };
    case "assign_category":
      return { label: "Asignar categoría", color: "text-sky-400", icon: FolderTree };
    case "delete_article":
      return { label: "Eliminar artículo", color: "text-rose-400", icon: Trash2 };
  }
}

export function TarotAIModule({
  articles,
  cards,
  workspace,
  skin = "worldanvil",
  pendingRequest,
  onConsumePendingRequest,
  onSyncWikiState,
  onOpenCard,
}: TarotAIModuleProps) {
  const { mergedCategories } = useCategories();

  // Command & Scope State
  const [instruction, setInstruction] = useState("");
  const [scopeKind, setScopeKind] = useState<"all" | "card" | "category">("all");
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [includeGmSecrets, setIncludeGmSecrets] = useState(false);
  const [autoApplySafe, setAutoApplySafe] = useState(true);

  // Plan & Execution State
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [activeWorkflowLabel, setActiveWorkflowLabel] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [plan, setPlan] = useState<TarotWikiPlanResponse | null>(null);
  const [selectedActionIds, setSelectedActionIds] = useState<Record<string, boolean>>({});
  const [expandedActionIds, setExpandedActionIds] = useState<Record<string, boolean>>({});
  const [editingActionIds, setEditingActionIds] = useState<Record<string, boolean>>({});
  const [executing, setExecuting] = useState(false);
  const [executionNotice, setExecutionNotice] = useState<{
    text: string;
    firstSlug?: string;
    firstTitle?: string;
  } | null>(null);

  // History & Native Article Tools Tab
  const [rightView, setRightView] = useState<"plan" | "history" | "tools">("plan");
  const [history, setHistory] = useState<TarotExecutionResultItem[]>(() => loadHistory());
  const [undoingId, setUndoingId] = useState<string | null>(null);

  // Direct Native Tarot Article Tools State
  const [toolArticleId, setToolArticleId] = useState<string>(articles[0]?.id || "");
  const [toolSearch, setToolSearch] = useState("");
  const [runningTool, setRunningTool] = useState<string | null>(null);
  const [toolOutput, setToolOutput] = useState<{ title: string; body: string; slug?: string } | null>(null);

  useEffect(() => {
    if (!toolArticleId && articles.length > 0) {
      setToolArticleId(articles[0].id);
    }
  }, [articles, toolArticleId]);

  const accentPrimaryBg =
    skin === "worldanvil"
      ? "bg-[#b91c1c] hover:bg-[#dc2626] text-white"
      : "bg-[#d4a853] hover:bg-[#e3ba68] text-[#0b0c10]";

  const unpublishedStudioCount = useMemo(
    () => workspace.studioCards.filter((c) => !c.linkedArticleSlug).length,
    [workspace.studioCards]
  );

  const shortArticlesCount = useMemo(
    () =>
      articles.filter(
        (a) => (a.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length < 700
      ).length,
    [articles]
  );

  const executeActionsBatch = useCallback(
    async (toRun: TarotWikiActionProposal[], planOverride?: TarotWikiPlanResponse | null) => {
      if (toRun.length === 0) return;

      setExecuting(true);
      setPlanError(null);
      setExecutionNotice(null);

      try {
        const res = await fetch("/api/worldbuilding/tarot/execute", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getGitHubAuthHeaders(),
          },
          body: JSON.stringify({ actions: toRun }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "No se pudieron aplicar los cambios en Dragopedia.");
        }

        const nowIso = new Date().toISOString();
        const resultItems: TarotExecutionResultItem[] = (data.results || []).map((r: any) => ({
          ...r,
          executedAt: nowIso,
        }));

        setHistory((prev) => {
          const nextHistory = [...resultItems, ...prev].slice(0, 40);
          saveHistory(nextHistory);
          return nextHistory;
        });

        const linkedCards = resultItems
          .filter((r) => r.status === "applied" && r.sourceCardId && r.articleId && r.articleSlug)
          .map((r) => ({
            cardId: r.sourceCardId!,
            articleId: r.articleId!,
            articleSlug: r.articleSlug!,
          }));

        const appliedItems = resultItems.filter((r) => r.status === "applied");
        const appliedCount = appliedItems.length;
        const firstArt = appliedItems.find((r) => r.articleSlug && r.type !== "delete_article");
        const hasCatChange = appliedItems.some(
          (r) => r.type === "create_category" || r.type === "assign_category"
        );

        onSyncWikiState({
          articles: Array.isArray(data.articles) ? data.articles : undefined,
          refreshCategories: hasCatChange,
          linkedCards,
          toastMessage: `Tarot AI aplicó ${appliedCount} cambio(s) en Dragopedia.`,
        });

        setExecutionNotice({
          text: `${appliedCount} cambio(s) aplicados en la wiki Dracopedia con respaldo automático.`,
          firstSlug: firstArt?.articleSlug,
          firstTitle: firstArt?.articleTitle,
        });

        const appliedIds = new Set(appliedItems.map((r) => r.actionId));
        setPlan((prev) => {
          const base = planOverride || prev;
          if (!base) return null;
          return {
            ...base,
            actions: base.actions.filter((a) => !appliedIds.has(a.id)),
          };
        });
      } catch (err: any) {
        setPlanError(err?.message || "Error al aplicar cambios en la wiki.");
      } finally {
        setExecuting(false);
      }
    },
    [onSyncWikiState]
  );

  const runPlanRequest = useCallback(
    async (opts: {
      mode: TarotLaunchRequest["mode"];
      customInstruction?: string;
      focusCardOverride?: WorldCard | null;
      label: string;
    }) => {
      setLoadingPlan(true);
      setActiveWorkflowLabel(opts.label);
      setPlanError(null);
      setExecutionNotice(null);
      setRightView("plan");

      try {
        const focusCard =
          opts.focusCardOverride !== undefined
            ? opts.focusCardOverride
            : scopeKind === "card"
            ? cards.find((c) => c.id === selectedCardId) || null
            : null;

        const targetArticleIds =
          scopeKind === "category" && selectedCategory
            ? articles
                .filter(
                  (a) =>
                    (a.category || "").toLowerCase() === selectedCategory.toLowerCase() ||
                    (a.extra_categories || []).some(
                      (ec) => ec.toLowerCase() === selectedCategory.toLowerCase()
                    )
                )
                .slice(0, 14)
                .map((a) => a.id)
            : focusCard?.linkedArticleId
            ? [focusCard.linkedArticleId]
            : [];

        const isCardOp = [
          "card_to_wiki_article",
          "enrich_linked_article",
          "propagate_card_lore",
          "check_card_canon",
        ].includes(opts.mode);

        const endpoint = isCardOp
          ? "/api/worldbuilding/tarot/card-action"
          : "/api/worldbuilding/tarot/plan";

        const body = isCardOp
          ? {
              card: focusCard,
              operation: opts.mode,
              extraInstruction: opts.customInstruction || instruction,
              worldContext: buildCompactWorldContext(workspace, cards, includeGmSecrets),
              includeGmSecrets,
            }
          : {
              instruction: opts.customInstruction !== undefined ? opts.customInstruction : instruction,
              mode: opts.mode,
              focusCard,
              targetArticleIds,
              worldContext: buildCompactWorldContext(workspace, cards, includeGmSecrets),
              includeGmSecrets,
            };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getGitHubAuthHeaders(),
          },
          body: JSON.stringify(body),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Tarot AI no pudo completar el análisis.");
        }

        const nextPlan = data as TarotWikiPlanResponse;
        setPlan(nextPlan);

        const defaults: Record<string, boolean> = {};
        const expanded: Record<string, boolean> = {};
        (nextPlan.actions || []).forEach((act, idx) => {
          defaults[act.id] = act.type !== "delete_article";
          if (idx === 0) expanded[act.id] = true;
        });
        setSelectedActionIds(defaults);
        setExpandedActionIds(expanded);
        setEditingActionIds({});

        const safeActions = (nextPlan.actions || []).filter((a) => a.type !== "delete_article");
        if (autoApplySafe && opts.mode === "command" && safeActions.length > 0) {
          await executeActionsBatch(safeActions, nextPlan);
        }
      } catch (err: any) {
        setPlanError(err?.message || "Error al conectar con Tarot AI.");
      } finally {
        setLoadingPlan(false);
        setActiveWorkflowLabel(null);
      }
    },
    [
      articles,
      autoApplySafe,
      cards,
      executeActionsBatch,
      includeGmSecrets,
      instruction,
      scopeKind,
      selectedCardId,
      selectedCategory,
      workspace,
    ]
  );

  useEffect(() => {
    if (!pendingRequest) return;
    const focusCard = pendingRequest.focusCardId
      ? cards.find((c) => c.id === pendingRequest.focusCardId) || null
      : null;

    if (focusCard) {
      setScopeKind("card");
      setSelectedCardId(focusCard.id);
    }
    if (pendingRequest.instruction) {
      setInstruction(pendingRequest.instruction);
    }

    if (pendingRequest.autoRun) {
      const labelMap: Record<string, string> = {
        card_to_wiki_article: `Redactando artículo para "${focusCard?.title || "tarjeta"}"...`,
        enrich_linked_article: `Sincronizando "${focusCard?.title || "tarjeta"}" con Dragopedia...`,
        propagate_card_lore: `Propagando lore de "${focusCard?.title || "tarjeta"}" a la wiki...`,
        check_card_canon: `Auditando canon de "${focusCard?.title || "tarjeta"}"...`,
        sync_cards: "Analizando tarjetas del Estudio para Dragopedia...",
        audit_canon: "Auditando canon entre Estudio y Wiki...",
        propagate_lore: "Propagando cambios del mundo a Dragopedia...",
      };
      runPlanRequest({
        mode: pendingRequest.mode,
        customInstruction: pendingRequest.instruction || "",
        focusCardOverride: focusCard,
        label: labelMap[pendingRequest.mode] || "Tarot AI analizando Dragopedia...",
      });
    }
    onConsumePendingRequest?.();
  }, [pendingRequest, cards, onConsumePendingRequest, runPlanRequest]);

  const updateProposalField = (actionId: string, patch: Partial<TarotWikiActionProposal>) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        actions: prev.actions.map((a) => (a.id === actionId ? { ...a, ...patch } : a)),
      };
    });
  };

  const selectedActionsCount = useMemo(() => {
    if (!plan) return 0;
    return plan.actions.filter((a) => selectedActionIds[a.id]).length;
  }, [plan, selectedActionIds]);

  const handleExecuteSelected = async () => {
    if (!plan) return;
    const toRun = plan.actions.filter((a) => selectedActionIds[a.id]);
    await executeActionsBatch(toRun);
  };

  const handleUndoHistoryItem = async (item: TarotExecutionResultItem, idx: number) => {
    setUndoingId(`${item.actionId}-${idx}`);
    setPlanError(null);
    try {
      const res = await fetch("/api/worldbuilding/tarot/undo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getGitHubAuthHeaders(),
        },
        body: JSON.stringify({
          type: item.type,
          articleId: item.articleId,
          backupId: item.backupId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo deshacer el cambio.");
      }

      const nextHistory = history.map((h, i) => (i === idx ? { ...h, undone: true } : h));
      setHistory(nextHistory);
      saveHistory(nextHistory);

      onSyncWikiState({
        articles: Array.isArray(data.articles) ? data.articles : undefined,
        toastMessage: data.message || "Cambio de Tarot AI revertido en Dragopedia.",
      });
    } catch (err: any) {
      setPlanError(err?.message || "Error al deshacer cambio.");
    } finally {
      setUndoingId(null);
    }
  };

  const runNativeArticleTool = async (
    tool: "autoformat" | "consistency" | "timeline" | "infobox" | "dm-notes"
  ) => {
    const art = articles.find((a) => a.id === toolArticleId);
    if (!art) return;

    setRunningTool(tool);
    setToolOutput(null);
    setPlanError(null);

    try {
      if (tool === "autoformat") {
        const res = await fetch(`/api/articles/${art.id}/autoformat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getGitHubAuthHeaders() },
          body: JSON.stringify({ content: art.content, title: art.title }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo autoformatear el artículo.");
        const updatedList = articles.map((a) => (a.id === art.id ? { ...a, ...data } : a));
        onSyncWikiState({
          articles: updatedList,
          toastMessage: `"${art.title}" autoformateado con Tarot AI.`,
        });
        setToolOutput({
          title: `Autoformato aplicado a "${art.title}"`,
          body: "El HTML del artículo fue estructurado y guardado en Dracopedia con respaldo previo.",
          slug: art.slug,
        });
      } else if (tool === "consistency") {
        const res = await fetch("/api/tarot/check-consistency", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: art.title,
            category: art.category,
            content: art.content,
            articleId: art.id,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo verificar coherencia.");
        const issues = Array.isArray(data.inconsistencies) ? data.inconsistencies : [];
        const summaryText =
          issues.length === 0
            ? data.summary || "No se detectaron contradicciones con el canon de Dragopedia."
            : issues
                .map(
                  (iss: any, i: number) =>
                    `${i + 1}. ${iss.title || iss.issue || "Inconsistencia"}: ${iss.description || iss.suggestion || ""}`
                )
                .join("\n\n");
        setToolOutput({
          title: `Auditoría de coherencia · ${art.title}`,
          body: summaryText,
          slug: art.slug,
        });
      } else if (tool === "timeline") {
        const res = await fetch(`/api/articles/${art.id}/detect-timeline-events`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getGitHubAuthHeaders() },
          body: JSON.stringify({ content: art.content, title: art.title }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudieron detectar eventos temporales.");
        const events = Array.isArray(data.events) ? data.events : Array.isArray(data.timeline_markers) ? data.timeline_markers : [];
        setToolOutput({
          title: `Eventos cronológicos detectados · ${art.title}`,
          body:
            events.length > 0
              ? events.map((ev: any) => `• ${ev.date || ev.year || "Fecha"} — ${ev.title || ev.label || ev.description}`).join("\n")
              : data.message || "Análisis cronológico completado.",
          slug: art.slug,
        });
      } else if (tool === "infobox") {
        const res = await fetch(`/api/articles/${art.id}/migrate-raw-infobox`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getGitHubAuthHeaders() },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo extraer la infobox.");
        if (data.article) {
          const updatedList = articles.map((a) => (a.id === art.id ? { ...a, ...data.article } : a));
          onSyncWikiState({
            articles: updatedList,
            toastMessage: `Infobox actualizada para "${art.title}".`,
          });
        }
        setToolOutput({
          title: `Infobox procesada · ${art.title}`,
          body: data.message || "Los metadatos estructurados de la infobox fueron extraídos y guardados.",
          slug: art.slug,
        });
      } else if (tool === "dm-notes") {
        const res = await fetch("/api/articles/generate-dm-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: art.title,
            category: art.category,
            content: art.content,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudieron generar notas GM.");
        setToolOutput({
          title: `Notas de Narrador (GM) · ${art.title}`,
          body: data.dmNotes || data.notes || JSON.stringify(data, null, 2),
          slug: art.slug,
        });
      }
    } catch (err: any) {
      setPlanError(err?.message || "Error ejecutando herramienta de Tarot AI.");
    } finally {
      setRunningTool(null);
    }
  };

  const filteredToolArticles = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    return articles
      .filter((a) => !q || a.title.toLowerCase().includes(q) || (a.category || "").toLowerCase().includes(q))
      .slice(0, 80);
  }, [articles, toolSearch]);

  const selectedToolArticle = useMemo(
    () => articles.find((a) => a.id === toolArticleId) || null,
    [articles, toolArticleId]
  );

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0 bg-[#0c0d11] text-slate-100">
      {/* LEFT RAIL: Tarot AI Command Center & Workflows */}
      <aside className="lg:w-[390px] xl:w-[420px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#101218] flex flex-col min-h-0 overflow-y-auto">
        <div className="px-5 py-4 border-b border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TarotLogo className="w-7 h-7 text-[#d4a853] shrink-0" />
              <div className="min-w-0">
                <h1 className="font-heading text-base font-bold text-slate-50 truncate">
                  Tarot AI · Puente Wiki
                </h1>
                <p className="text-[11px] text-slate-400 truncate">
                  Afecta artículos y categorías reales de Dracopedia
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              {articles.length} arts
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-1">
            <span className="font-mono tabular-nums text-slate-300">
              {unpublishedStudioCount} borradores Estudio
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">
              {shortArticlesCount} artículos breves
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">
              {mergedCategories.length} categorías
            </span>
          </div>
        </div>

        {/* Free-form Command Composer */}
        <div className="p-5 border-b border-white/[0.08] space-y-3">
          <label className="block text-xs font-semibold text-slate-200">
            Orden directa para Tarot AI sobre la Wiki
          </label>
          <textarea
            rows={4}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Ej.: Crea el artículo de El Consejo de Ceniza, o refleja un tratado diplomático en los artículos de las razas afectadas..."
            className="w-full p-3 bg-[#090a0e] border border-white/10 focus:border-[#d4a853]/60 focus:outline-none rounded-lg text-xs text-slate-100 placeholder:text-slate-500 resize-y leading-relaxed"
          />

          {/* Scope Selector */}
          <div className="space-y-2">
            <div className="flex items-center gap-1 p-0.5 bg-[#090a0e] border border-white/[0.08] rounded-lg">
              {(
                [
                  { id: "all", label: "Toda la Wiki" },
                  { id: "card", label: "Tarjeta Codex" },
                  { id: "category", label: "Categoría" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScopeKind(opt.id)}
                  className={`flex-1 py-1.5 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                    scopeKind === opt.id
                      ? "bg-[#19202e] text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {scopeKind === "card" && (
              <select
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
                className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-[#d4a853]/60"
              >
                <option value="">Selecciona una tarjeta del Worldbuilding...</option>
                {cards.slice(0, 150).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.source === "studio" ? "Estudio" : "Wiki"})
                  </option>
                ))}
              </select>
            )}

            {scopeKind === "category" && (
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-[#d4a853]/60"
              >
                <option value="">Selecciona una categoría de Dragopedia...</option>
                {mergedCategories.map((cat) => (
                  <option key={cat.slug} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Execution & Privacy Toggles */}
          <div className="space-y-1.5">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#090a0e] border border-white/[0.08] cursor-pointer">
              <span className="flex items-center gap-2 text-[11px] text-slate-200">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Aplicar automáticamente en la Wiki (con Deshacer)</span>
              </span>
              <input
                type="checkbox"
                checked={autoApplySafe}
                onChange={(e) => setAutoApplySafe(e.target.checked)}
                className="rounded border-white/20 bg-[#0c0d11]"
              />
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#090a0e] border border-white/[0.08] cursor-pointer">
              <span className="flex items-center gap-2 text-[11px] text-slate-300">
                <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Incluir secretos GM en el análisis</span>
              </span>
              <input
                type="checkbox"
                checked={includeGmSecrets}
                onChange={(e) => setIncludeGmSecrets(e.target.checked)}
                className="rounded border-white/20 bg-[#0c0d11]"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={loadingPlan || executing || !instruction.trim()}
            onClick={() =>
              runPlanRequest({
                mode: "command",
                label: autoApplySafe
                  ? "Tarot AI redactando y aplicando en Dragopedia..."
                  : "Tarot AI diseñando cambios en Dragopedia...",
              })
            }
            className={`w-full h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 ${accentPrimaryBg}`}
          >
            {loadingPlan || executing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{executing ? "Guardando en Dragopedia..." : "Procesando con Tarot AI..."}</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>
                  {autoApplySafe ? "Ejecutar en Dracopedia con Tarot AI" : "Planificar cambios con Tarot AI"}
                </span>
              </>
            )}
          </button>
        </div>

        {/* 1-Click Automated Workflows */}
        <div className="p-5 space-y-2.5">
          <p className="text-[11px] font-semibold text-slate-300">
            Acciones rápidas de Worldbuilding → Wiki
          </p>

          {[
            {
              mode: "propagate_lore" as const,
              title: "Propagar lore a la Wiki",
              desc: "Refleja hitos temporales, tratados y tarjetas del Estudio en artículos existentes.",
              icon: GitBranch,
              color: "text-[#6ee7e0]",
            },
            {
              mode: "audit_canon" as const,
              title: "Auditar canon (Estudio vs Wiki)",
              desc: "Detecta contradicciones, entidades sin entrada y resúmenes desactualizados.",
              icon: ShieldCheck,
              color: "text-[#d4a853]",
            },
            {
              mode: "sync_cards" as const,
              title: "Convertir tarjetas en artículos",
              desc: "Genera entradas enciclopédicas completas para tarjetas privadas del Estudio.",
              icon: FilePlus2,
              color: "text-emerald-400",
            },
            {
              mode: "enrich_stubs" as const,
              title: "Enriquecer artículos breves",
              desc: "Expande artículos cortos de Dracopedia manteniendo fidelidad al canon.",
              icon: Sparkles,
              color: "text-amber-400",
            },
            {
              mode: "reorganize_wiki" as const,
              title: "Organizar categorías de la Wiki",
              desc: "Propone nuevas categorías y asignaciones para mejorar la navegación.",
              icon: FolderTree,
              color: "text-violet-400",
            },
          ].map((wf) => {
            const Icon = wf.icon;
            return (
              <button
                key={wf.mode}
                type="button"
                disabled={loadingPlan || executing}
                onClick={() =>
                  runPlanRequest({
                    mode: wf.mode,
                    customInstruction: "",
                    label: `${wf.title}...`,
                  })
                }
                className="w-full text-left p-3 rounded-lg bg-[#0b0c10] hover:bg-white/[0.04] border border-white/[0.08] hover:border-white/15 transition-colors cursor-pointer disabled:opacity-50 flex items-start gap-2.5"
              >
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${wf.color}`} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100">{wf.title}</p>
                  <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{wf.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* RIGHT WORKBENCH: Staging Queue / History / Native Article Tools */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="px-6 py-3 border-b border-white/[0.08] bg-[#101218] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-0.5 bg-[#090a0e] border border-white/[0.08] rounded-lg">
            <button
              type="button"
              onClick={() => setRightView("plan")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                rightView === "plan" ? "bg-[#1a2232] text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 text-[#d4a853]" />
              <span>Propuestas ({plan?.actions.length || 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setRightView("history")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                rightView === "history" ? "bg-[#1a2232] text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <History className="w-3.5 h-3.5 text-[#6ee7e0]" />
              <span>Historial y Deshacer ({history.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setRightView("tools")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                rightView === "tools" ? "bg-[#1a2232] text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>Herramientas de Artículo</span>
            </button>
          </div>

          {rightView === "plan" && plan && plan.actions.length > 0 && (
            <button
              type="button"
              disabled={executing || selectedActionsCount === 0}
              onClick={handleExecuteSelected}
              className={`h-8 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45 ${accentPrimaryBg}`}
            >
              {executing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Aplicando a Dragopedia...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Aplicar {selectedActionsCount} cambio(s) a la Wiki</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Error / Success Banners */}
        {planError && (
          <div className="mx-6 mt-4 p-3.5 rounded-lg bg-rose-950/35 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2.5 shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{planError}</span>
          </div>
        )}
        {executionNotice && (
          <div className="mx-6 mt-4 p-3.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <span className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{executionNotice.text}</span>
            </span>
            <div className="flex items-center gap-3 shrink-0">
              {executionNotice.firstSlug && (
                <Link
                  to={`/articulo/${executionNotice.firstSlug}`}
                  className="px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-semibold inline-flex items-center gap-1"
                >
                  <span>Abrir {executionNotice.firstTitle || "artículo"}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setRightView("history")}
                className="text-emerald-300 hover:underline font-medium cursor-pointer"
              >
                Historial / Deshacer
              </button>
            </div>
          </div>
        )}

        {/* VIEW 1: STAGING PLAN & DIFF REVIEW */}
        {rightView === "plan" && (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {loadingPlan ? (
              <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
                <TarotLogo className="w-12 h-12 text-[#d4a853] mx-auto animate-pulse" />
                <div className="space-y-1">
                  <p className="font-heading text-base font-bold text-slate-100">
                    {activeWorkflowLabel || "Tarot AI consultando Dragopedia..."}
                  </p>
                  <p className="text-xs text-slate-400">
                    Cruzando artículos reales de la wiki, categorías, líneas temporales y tarjetas del Estudio.
                  </p>
                </div>
              </div>
            ) : !plan ? (
              <div className="max-w-2xl mx-auto py-14 space-y-6">
                <div className="text-center space-y-2">
                  <TarotLogo className="w-11 h-11 text-[#d4a853] mx-auto" />
                  <h2 className="font-heading text-xl font-bold text-slate-100">
                    Edita la Wiki Dracopedia directamente desde el Estudio
                  </h2>
                  <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                    Tarot AI lee tu universo en tiempo real y crea o actualiza artículos, añade secciones y organiza categorías en Dracopedia con respaldo automático y botón de deshacer.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-4 rounded-xl bg-[#101218] border border-white/[0.08] space-y-1">
                    <p className="font-semibold text-slate-100">1. Ordena o audita</p>
                    <p className="text-slate-400 leading-relaxed">
                      Escribe un artículo a crear, un cambio de lore o lanza una auditoría de canon.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#101218] border border-white/[0.08] space-y-1">
                    <p className="font-semibold text-slate-100">2. Crea o revisa</p>
                    <p className="text-slate-400 leading-relaxed">
                      Aplica cambios seguros automáticamente o desmarca la casilla para revisarlos antes.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#101218] border border-white/[0.08] space-y-1">
                    <p className="font-semibold text-slate-100">3. Respaldo y Deshacer</p>
                    <p className="text-slate-400 leading-relaxed">
                      Cada cambio sobre Dracopedia guarda copia de seguridad reversible al instante.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="p-5 rounded-xl bg-[#101218] border border-white/[0.08] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TarotLogo className="w-5 h-5 text-[#d4a853]" />
                      <h2 className="font-heading text-sm font-bold text-slate-100">
                        Diagnóstico de Tarot AI
                      </h2>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {plan.analyzedArticlesCount} artículos revisados · {plan.totalWikiArticles} en Dracopedia
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{plan.summary}</p>
                </div>

                {plan.canonFindings && plan.canonFindings.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-300">
                      Hallazgos de Canon ({plan.canonFindings.length})
                    </h3>
                    <div className="border border-white/[0.08] rounded-xl divide-y divide-white/[0.06] bg-[#101218]">
                      {plan.canonFindings.map((f, idx) => {
                        const sevColor =
                          f.severity === "contradiction"
                            ? "text-rose-400"
                            : f.severity === "missing_article"
                            ? "text-[#d4a853]"
                            : f.severity === "outdated"
                            ? "text-amber-400"
                            : "text-[#6ee7e0]";
                        const sevLabel =
                          f.severity === "contradiction"
                            ? "Contradicción"
                            : f.severity === "missing_article"
                            ? "Artículo faltante"
                            : f.severity === "outdated"
                            ? "Desactualizado"
                            : "Oportunidad";
                        return (
                          <div key={idx} className="px-4 py-3 flex items-start justify-between gap-4">
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs font-semibold text-slate-100">
                                <span className={`${sevColor} mr-2`}>{sevLabel}</span>
                                <span>{f.title}</span>
                              </p>
                              <p className="text-xs text-slate-400 leading-relaxed">{f.detail}</p>
                            </div>
                            {f.relatedArticleSlug && (
                              <Link
                                to={`/articulo/${f.relatedArticleSlug}`}
                                className="text-xs text-[#6ee7e0] hover:underline inline-flex items-center gap-1 shrink-0"
                              >
                                <span>Ver artículo</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </Link>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xs font-semibold text-slate-300">
                      Cambios pendientes en la cola ({plan.actions.length})
                    </h3>
                    {plan.actions.length > 0 && (
                      <div className="flex items-center gap-3 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            const next: Record<string, boolean> = {};
                            plan.actions.forEach((a) => {
                              next[a.id] = a.type !== "delete_article";
                            });
                            setSelectedActionIds(next);
                          }}
                          className="text-slate-400 hover:text-white cursor-pointer"
                        >
                          Seleccionar seguros
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedActionIds({})}
                          className="text-slate-400 hover:text-white cursor-pointer"
                        >
                          Ninguno
                        </button>
                      </div>
                    )}
                  </div>

                  {plan.actions.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[#101218] border border-white/[0.08] text-center text-xs text-slate-400">
                      Todos los cambios propuestos ya fueron aplicados en Dragopedia. Revisa el historial si deseas abrir o deshacer alguno.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {plan.actions.map((act) => {
                        const meta = getActionMeta(act.type);
                        const Icon = meta.icon;
                        const checked = Boolean(selectedActionIds[act.id]);
                        const expanded = Boolean(expandedActionIds[act.id]);
                        const isEditing = Boolean(editingActionIds[act.id]);

                        return (
                          <div
                            key={act.id}
                            className={`rounded-xl border transition-colors bg-[#101218] ${
                              checked ? "border-white/20" : "border-white/[0.07] opacity-75"
                            }`}
                          >
                            <div className="px-4 py-3.5 flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedActionIds((prev) => ({
                                    ...prev,
                                    [act.id]: e.target.checked,
                                  }))
                                }
                                className="mt-1 rounded border-white/25 bg-[#090a0e] cursor-pointer"
                              />

                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  <span className={`inline-flex items-center gap-1 font-semibold ${meta.color}`}>
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{meta.label}</span>
                                  </span>
                                  {act.category && (
                                    <>
                                      <span className="text-slate-600">·</span>
                                      <span className="text-slate-400">{act.category}</span>
                                    </>
                                  )}
                                  {act.articleSlug && (
                                    <>
                                      <span className="text-slate-600">·</span>
                                      <span className="font-mono text-slate-500">/{act.articleSlug}</span>
                                    </>
                                  )}
                                  {act.risk === "destructive" && (
                                    <>
                                      <span className="text-slate-600">·</span>
                                      <span className="text-rose-400 font-medium">Requiere confirmación</span>
                                    </>
                                  )}
                                </div>

                                <p className="text-sm font-semibold text-slate-100 mt-1">
                                  {act.articleTitle || act.categoryName || act.title}
                                </p>
                                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{act.reason}</p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {act.currentSnapshot && (
                                  <Link
                                    to={`/articulo/${act.currentSnapshot.slug}`}
                                    title="Abrir artículo actual en Dracopedia"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#6ee7e0] hover:bg-white/5"
                                  >
                                    <ArrowUpRight className="w-4 h-4" />
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  disabled={executing}
                                  onClick={() => executeActionsBatch([act])}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Aplicar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedActionIds((prev) => ({ ...prev, [act.id]: !expanded }))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  {expanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                  <span>{expanded ? "Ocultar" : "Revisar"}</span>
                                </button>
                              </div>
                            </div>

                            {expanded && (
                              <div className="px-4 pb-4 pt-3 border-t border-white/[0.08] space-y-4 bg-[#0b0d13] rounded-b-xl">
                                {act.currentSnapshot && (
                                  <div className="p-3 rounded-lg bg-[#090a0e] border border-white/[0.07] space-y-1 text-xs">
                                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                                      <span className="font-semibold text-slate-300">
                                        Estado actual en Dracopedia
                                      </span>
                                      <span className="font-mono tabular-nums">
                                        {act.currentSnapshot.contentLength} caracteres · {act.currentSnapshot.category}
                                      </span>
                                    </div>
                                    {act.currentSnapshot.summary && (
                                      <p className="text-slate-400">{act.currentSnapshot.summary}</p>
                                    )}
                                    {act.currentSnapshot.excerpt && (
                                      <p className="text-slate-500 line-clamp-2">{act.currentSnapshot.excerpt}...</p>
                                    )}
                                  </div>
                                )}

                                {(act.type === "create_category" || act.type === "assign_category") && (
                                  <div className="space-y-2 text-xs">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      <div>
                                        <label className="block text-[11px] text-slate-400 mb-1">
                                          Nombre de categoría
                                        </label>
                                        <input
                                          type="text"
                                          value={act.categoryName || ""}
                                          onChange={(e) =>
                                            updateProposalField(act.id, { categoryName: e.target.value })
                                          }
                                          className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] text-slate-400 mb-1">
                                          Descripción
                                        </label>
                                        <input
                                          type="text"
                                          value={act.categoryDescription || ""}
                                          onChange={(e) =>
                                            updateProposalField(act.id, {
                                              categoryDescription: e.target.value,
                                            })
                                          }
                                          className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                                        />
                                      </div>
                                    </div>
                                    {act.assignArticleSlugs && act.assignArticleSlugs.length > 0 && (
                                      <p className="text-[11px] text-slate-400">
                                        Artículos a vincular:{" "}
                                        <span className="text-slate-200 font-mono">
                                          {act.assignArticleSlugs.join(", ")}
                                        </span>
                                      </p>
                                    )}
                                  </div>
                                )}

                                {(act.type === "create_article" ||
                                  act.type === "update_article" ||
                                  act.type === "append_section") && (
                                  <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-semibold text-slate-300">
                                        {act.type === "append_section"
                                          ? "Nueva sección a añadir al artículo"
                                          : "Contenido propuesto para Dracopedia"}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditingActionIds((prev) => ({
                                            ...prev,
                                            [act.id]: !isEditing,
                                          }))
                                        }
                                        className="text-xs text-[#6ee7e0] hover:underline inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        {isEditing ? (
                                          <>
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>Vista previa</span>
                                          </>
                                        ) : (
                                          <>
                                            <FileEdit className="w-3.5 h-3.5" />
                                            <span>Editar antes de aplicar</span>
                                          </>
                                        )}
                                      </button>
                                    </div>

                                    {isEditing ? (
                                      <div className="space-y-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                          <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">
                                              Título del artículo
                                            </label>
                                            <input
                                              type="text"
                                              value={act.articleTitle || ""}
                                              onChange={(e) =>
                                                updateProposalField(act.id, { articleTitle: e.target.value })
                                              }
                                              className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                                            />
                                          </div>
                                          <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">
                                              Categoría principal
                                            </label>
                                            <input
                                              type="text"
                                              value={act.category || ""}
                                              onChange={(e) =>
                                                updateProposalField(act.id, { category: e.target.value })
                                              }
                                              className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                                            />
                                          </div>
                                        </div>

                                        {act.type === "append_section" ? (
                                          <>
                                            <div>
                                              <label className="block text-[11px] text-slate-400 mb-1">
                                                Encabezado de la nueva sección
                                              </label>
                                              <input
                                                type="text"
                                                value={act.sectionHeading || ""}
                                                onChange={(e) =>
                                                  updateProposalField(act.id, {
                                                    sectionHeading: e.target.value,
                                                  })
                                                }
                                                className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[11px] text-slate-400 mb-1">
                                                HTML de la sección
                                              </label>
                                              <textarea
                                                rows={6}
                                                value={act.sectionHtml || act.contentHtml || ""}
                                                onChange={(e) =>
                                                  updateProposalField(act.id, { sectionHtml: e.target.value })
                                                }
                                                className="w-full p-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs font-mono text-slate-200"
                                              />
                                            </div>
                                          </>
                                        ) : (
                                          <>
                                            <div>
                                              <label className="block text-[11px] text-slate-400 mb-1">
                                                Resumen del artículo
                                              </label>
                                              <textarea
                                                rows={2}
                                                value={act.summary || ""}
                                                onChange={(e) =>
                                                  updateProposalField(act.id, { summary: e.target.value })
                                                }
                                                className="w-full p-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-slate-200"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[11px] text-slate-400 mb-1">
                                                Contenido HTML del artículo
                                              </label>
                                              <textarea
                                                rows={9}
                                                value={act.contentHtml || ""}
                                                onChange={(e) =>
                                                  updateProposalField(act.id, { contentHtml: e.target.value })
                                                }
                                                className="w-full p-2.5 bg-[#090a0e] border border-white/10 rounded-lg text-xs font-mono text-slate-200"
                                              />
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="space-y-2.5">
                                        {act.summary && (
                                          <p className="text-xs text-slate-300 italic">{act.summary}</p>
                                        )}
                                        {act.infobox && Object.keys(act.infobox).length > 0 && (
                                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-[#090a0e] border border-white/[0.07] text-[11px]">
                                            {Object.entries(act.infobox).map(([k, v]) => (
                                              <div key={k} className="min-w-0">
                                                <span className="text-slate-500 block truncate">{k}</span>
                                                <span className="text-slate-200 font-medium block truncate">
                                                  {v}
                                                </span>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                        {act.sectionHeading && (
                                          <p className="font-heading text-sm font-bold text-[#d4a853]">
                                            {act.sectionHeading}
                                          </p>
                                        )}
                                        {(act.sectionHtml || act.contentHtml) && (
                                          <div
                                            className="p-4 rounded-lg bg-[#090a0e] border border-white/[0.08] max-h-72 overflow-y-auto prose prose-invert prose-sm max-w-none text-slate-300"
                                            dangerouslySetInnerHTML={{
                                              __html: act.sectionHtml || act.contentHtml || "",
                                            }}
                                          />
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {act.sourceCardId && (
                                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400">
                                    <span>Vinculado automáticamente a su tarjeta del Estudio al publicar</span>
                                    <button
                                      type="button"
                                      onClick={() => onOpenCard(act.sourceCardId!)}
                                      className="text-[#d4a853] hover:underline cursor-pointer"
                                    >
                                      Abrir tarjeta origen
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* VIEW 2: EXECUTION HISTORY & 1-CLICK UNDO */}
        {rightView === "history" && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-100">
                    Historial de cambios aplicados por Tarot AI
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Cada modificación sobre Dracopedia genera un respaldo automático para revertirla cuando quieras.
                  </p>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistory([]);
                      saveHistory([]);
                    }}
                    className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Limpiar registro local
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#101218] border border-white/[0.08] text-center text-xs text-slate-400">
                  Aún no has aplicado cambios con Tarot AI desde el Estudio.
                </div>
              ) : (
                <div className="border border-white/[0.08] rounded-xl overflow-hidden bg-[#101218] divide-y divide-white/[0.06]">
                  {history.map((item, idx) => {
                    const canUndo =
                      item.status === "applied" &&
                      !item.undone &&
                      (Boolean(item.backupId) || (item.type === "create_article" && Boolean(item.articleId)));
                    const isUndoing = undoingId === `${item.actionId}-${idx}`;
                    return (
                      <div
                        key={`${item.actionId}-${idx}`}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                item.undone
                                  ? "text-slate-500 line-through"
                                  : item.status === "applied"
                                  ? "text-slate-100 font-medium"
                                  : "text-rose-400"
                              }
                            >
                              {item.message}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono tabular-nums">
                            {item.executedAt && (
                              <span>{new Date(item.executedAt).toLocaleString("es-ES")}</span>
                            )}
                            {item.undone && (
                              <>
                                <span>·</span>
                                <span className="text-amber-400">Revertido</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.articleSlug && !item.undone && item.type !== "delete_article" && (
                            <Link
                              to={`/articulo/${item.articleSlug}`}
                              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#6ee7e0] inline-flex items-center gap-1"
                            >
                              <span>Abrir artículo</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          )}
                          {canUndo && (
                            <button
                              type="button"
                              disabled={isUndoing}
                              onClick={() => handleUndoHistoryItem(item, idx)}
                              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {isUndoing ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>Deshacer</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 3: NATIVE TAROT AI ARTICLE MAINTENANCE TOOLS */}
        {rightView === "tools" && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="font-heading text-base font-bold text-slate-100">
                  Herramientas de Tarot AI sobre artículos de Dracopedia
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ejecuta utilidades editoriales directas de Tarot AI sobre cualquier artículo real de la wiki sin salir del Estudio.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#101218] border border-white/[0.08] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Filtrar artículos</label>
                    <input
                      type="text"
                      value={toolSearch}
                      onChange={(e) => setToolSearch(e.target.value)}
                      placeholder="Buscar por título o categoría..."
                      className="w-full h-9 px-3 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Artículo objetivo</label>
                    <select
                      value={toolArticleId}
                      onChange={(e) => setToolArticleId(e.target.value)}
                      className="w-full h-9 px-3 bg-[#090a0e] border border-white/10 rounded-lg text-xs text-white"
                    >
                      {filteredToolArticles.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title} ({a.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedToolArticle && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                    <span className="text-slate-400 truncate">
                      Seleccionado:{" "}
                      <strong className="text-slate-100">{selectedToolArticle.title}</strong> ·{" "}
                      {selectedToolArticle.category}
                    </span>
                    <Link
                      to={`/articulo/${selectedToolArticle.slug}`}
                      className="text-[#6ee7e0] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Ver en Dracopedia</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(
                  [
                    {
                      id: "autoformat",
                      title: "Autoformatear HTML",
                      desc: "Estructura encabezados, listas y citas del artículo con respaldo automático.",
                      icon: RefreshCw,
                    },
                    {
                      id: "consistency",
                      title: "Comprobar coherencia",
                      desc: "Cruza el artículo contra el canon de Dracopedia en busca de contradicciones.",
                      icon: ShieldCheck,
                    },
                    {
                      id: "timeline",
                      title: "Detectar eventos",
                      desc: "Extrae fechas e hitos históricos mencionados dentro del artículo.",
                      icon: Clock,
                    },
                    {
                      id: "infobox",
                      title: "Migrar Infobox",
                      desc: "Extrae ficha estructurada del contenido y la guarda en el artículo.",
                      icon: Layers,
                    },
                    {
                      id: "dm-notes",
                      title: "Generar Notas GM",
                      desc: "Crea secretos de campaña, ganchos de aventura y pistas para el Narrador.",
                      icon: Lock,
                    },
                  ] as const
                ).map((tool) => {
                  const Icon = tool.icon;
                  const busy = runningTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      disabled={Boolean(runningTool) || !selectedToolArticle}
                      onClick={() => runNativeArticleTool(tool.id)}
                      className="text-left p-4 rounded-xl bg-[#101218] hover:bg-white/[0.04] border border-white/[0.08] hover:border-white/15 transition-colors cursor-pointer disabled:opacity-50 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-100">{tool.title}</span>
                        {busy ? (
                          <Loader2 className="w-4 h-4 text-[#d4a853] animate-spin" />
                        ) : (
                          <Icon className="w-4 h-4 text-[#d4a853]" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{tool.desc}</p>
                    </button>
                  );
                })}
              </div>

              {toolOutput && (
                <div className="p-5 rounded-xl bg-[#101218] border border-white/15 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#d4a853]">{toolOutput.title}</h3>
                    {toolOutput.slug && (
                      <Link
                        to={`/articulo/${toolOutput.slug}`}
                        className="text-xs text-[#6ee7e0] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Abrir artículo</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed">
                    {toolOutput.body}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
