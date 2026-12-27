import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Columns2,
  Eye,
  Feather,
  FileText,
  Globe,
  History,
  LayoutDashboard,
  Layers,
  Lightbulb,
  Lock,
  Map as MapIcon,
  Menu,
  Network,
  NotebookPen,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Scale,
  Search,
  Swords,
  Table2,
  X,
} from "lucide-react";
import { WikiArticle } from "../../types";
import {
  TarotLaunchRequest,
  WorldCard,
  WorldbuildingModuleId,
  WorldbuildingWorkspaceData,
} from "../../types/worldbuilding";
import { getCachedArticles, setCachedArticles, syncFetch } from "../../utils/syncArticles";
import { useCategories } from "../../context/CategoryContext";
import { TarotLogo } from "../TarotLogo";
import {
  MENTION_REGEX,
  buildUnifiedCards,
  fetchServerWorkspace,
  generateId,
  loadLocalWorkspace,
  persistServerWorkspace,
  saveLocalWorkspace,
} from "../../utils/worldbuildingStore";
import { DashboardModule } from "./DashboardModule";
import { TarotAIModule } from "./TarotAIModule";
import { CardsModule } from "./CardsModule";
import { CanvasModule } from "./CanvasModule";
import { TimelineModule } from "./TimelineModule";
import { ChroniclesModule } from "./ChroniclesModule";
import { MapsModule } from "./MapsModule";
import { CalendarsModule } from "./CalendarsModule";
import { DiplomacyModule } from "./DiplomacyModule";
import { CampaignModule } from "./CampaignModule";
import { QuillModule } from "./QuillModule";
import { TablesModule } from "./TablesModule";
import { PagesModule } from "./PagesModule";
import { PromptsModule } from "./PromptsModule";
import { PublishModule } from "./PublishModule";
import { NotebookDrawer } from "./NotebookDrawer";
import { TemplatePickerModal, getTemplateIcon } from "./TemplatePickerModal";
import { RichMentionText } from "./MentionEditor";

interface ModuleMeta {
  id: WorldbuildingModuleId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface StudioTab {
  id: string;
  module: WorldbuildingModuleId;
  label: string;
  cardId?: string;
}

const MODULE_META: ModuleMeta[] = [
  { id: "dashboard", label: "Panel del Mundo", shortDesc: "Vista general, creación rápida y campaña", icon: LayoutDashboard },
  { id: "tarot-ai", label: "Tarot AI · Wiki", shortDesc: "Edita artículos, propaga lore y audita el canon de Dragopedia", icon: TarotLogo },
  { id: "cards", label: "Codex y Tarjetas", shortDesc: "12 plantillas, campos, secretos GM y referencias", icon: Layers },
  { id: "canvas", label: "Lienzo Infinito", shortDesc: "Pizarra visual y redes de relación", icon: Network },
  { id: "maps", label: "Atlas y Mapas", shortDesc: "Cartografía, pines, regiones y niebla GM", icon: MapIcon },
  { id: "chronicles", label: "Crónicas", shortDesc: "Mapas sincronizados con pistas históricas", icon: History },
  { id: "timelines", label: "Líneas Temporales", shortDesc: "Eras, ramas e hitos cronológicos", icon: Clock },
  { id: "calendars", label: "Calendarios", shortDesc: "Meses, fases lunares y festividades", icon: Calendar },
  { id: "diplomacy", label: "Linajes y Diplomacia", shortDesc: "Árboles genealógicos y tratados políticos", icon: Scale },
  { id: "campaign", label: "Campaña RPG", shortDesc: "Sesiones, misiones, statblocks 5e y pantalla GM", icon: Swords },
  { id: "quill", label: "Estudio Pluma", shortDesc: "Manuscrito con @menciones y reparto", icon: Feather },
  { id: "tables", label: "Tablas y Hojas", shortDesc: "Economía, censos y datos estructurados", icon: Table2 },
  { id: "pages", label: "Páginas", shortDesc: "Documentos en bloques enriquecidos", icon: FileText },
  { id: "prompts", label: "Prompts y Retos", shortDesc: "Desafíos creativos y lista de tareas", icon: Lightbulb },
  { id: "publish", label: "Publicar Wiki", shortDesc: "Sincronización con Dragopedia y respaldo JSON", icon: Globe },
];

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `entrada-${Date.now()}`
  );
}

function mapTemplateIdToWikiCategory(typeId: string): string {
  switch (typeId) {
    case "personaje":
      return "Personajes";
    case "lugar":
      return "Lugares";
    case "faccion":
      return "Organizaciones";
    case "objeto":
      return "Objetos";
    case "deidad":
      return "Dioses";
    case "criatura":
      return "Dragones";
    case "conflicto":
      return "Eventos";
    default:
      return "Personajes";
  }
}

export function WorldbuildingStudio() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = (searchParams.get("tab") as WorldbuildingModuleId) || "dashboard";
  const validInitialModule: WorldbuildingModuleId = MODULE_META.some((m) => m.id === requestedTab)
    ? requestedTab
    : "dashboard";

  // Studio visual skin: World Anvil Crimson-Gold vs VVD Quiet Obsidian-Gold
  const [skin, setSkin] = useState<"worldanvil" | "vvd">(() => {
    try {
      return localStorage.getItem("cdd_wb_skin") === "vvd" ? "vvd" : "worldanvil";
    } catch {
      return "worldanvil";
    }
  });

  // VVD Multi-Tab system
  const [tabs, setTabs] = useState<StudioTab[]>(() => {
    const initialMeta = MODULE_META.find((m) => m.id === validInitialModule) || MODULE_META[0];
    const base: StudioTab[] = [{ id: "tab-dashboard", module: "dashboard", label: "Panel del Mundo" }];
    if (validInitialModule !== "dashboard") {
      base.push({ id: `tab-${validInitialModule}`, module: validInitialModule, label: initialMeta.label });
    }
    return base;
  });
  const [activeTabId, setActiveTabId] = useState<string>(
    validInitialModule === "dashboard" ? "tab-dashboard" : `tab-${validInitialModule}`
  );

  // Collapsible World Anvil Codex Tree Sidebar & VVD Split-Screen Lore Companion
  const [codexOpen, setCodexOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [codexFilter, setCodexFilter] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    personaje: true,
    faccion: true,
    objeto: true,
    lugar: true,
  });

  // VVD Side-by-Side Split-Screen Lore Reference Pane
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitCardId, setSplitCardId] = useState<string | null>(null);
  const [splitSearch, setSplitSearch] = useState("");

  // World Anvil global Privacy Mode, Slide-Out Notebook & Template Picker
  const [playerView, setPlayerView] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);

  const [workspace, setWorkspace] = useState<WorldbuildingWorkspaceData>(() => loadLocalWorkspace());
  const [articles, setArticles] = useState<WikiArticle[]>(() => {
    const cached = getCachedArticles();
    return Array.isArray(cached) ? cached : [];
  });
  const { refreshCategories } = useCategories();
  const [syncState, setSyncState] = useState<"saved" | "syncing" | "local">("saved");
  const [toast, setToast] = useState<string | null>(null);
  const [pendingTarotRequest, setPendingTarotRequest] = useState<TarotLaunchRequest | null>(null);

  // Quick Command Palette (Ctrl+K)
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const commandInputRef = useRef<HTMLInputElement | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );
  const activeModule = activeTab.module;
  const selectedCardId = activeTab.cardId || null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const toggleSkin = () => {
    setSkin((prev) => {
      const next = prev === "worldanvil" ? "vvd" : "worldanvil";
      try {
        localStorage.setItem("cdd_wb_skin", next);
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    let mounted = true;
    syncFetch("/api/articles")
      .then((res) => res.json())
      .then((data) => {
        if (mounted && Array.isArray(data)) setArticles(data);
      })
      .catch(() => {});

    fetchServerWorkspace().then((serverData) => {
      if (!mounted) return;
      if (!serverData) {
        // Server either uninitialized or still had legacy v1 seed — sync clean v2 canonical seed
        setWorkspace((currentLocal) => {
          saveLocalWorkspace(currentLocal);
          persistServerWorkspace(currentLocal).catch(() => {});
          return currentLocal;
        });
        return;
      }
      setWorkspace((currentLocal) => {
        if ((serverData.updatedAt || 0) > (currentLocal.updatedAt || 0)) {
          saveLocalWorkspace(serverData);
          return serverData;
        }
        return currentLocal;
      });
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        if (commandOpen) setCommandOpen(false);
        if (notebookOpen) setNotebookOpen(false);
        if (templatePickerOpen) setTemplatePickerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, notebookOpen, templatePickerOpen]);

  useEffect(() => {
    if (commandOpen) {
      setTimeout(() => commandInputRef.current?.focus(), 30);
    } else {
      setCommandQuery("");
    }
  }, [commandOpen]);

  const handleUpdateWorkspace = useCallback(
    (updater: (prev: WorldbuildingWorkspaceData) => WorldbuildingWorkspaceData) => {
      setWorkspace((prev) => {
        const next: WorldbuildingWorkspaceData = {
          ...updater(prev),
          updatedAt: Date.now(),
        };
        saveLocalWorkspace(next);
        setSyncState("syncing");
        if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = window.setTimeout(async () => {
          const ok = await persistServerWorkspace(next);
          setSyncState(ok ? "saved" : "local");
        }, 700);
        return next;
      });
    },
    []
  );

  const cards = useMemo(() => buildUnifiedCards(articles, workspace), [articles, workspace]);

  const visibleCards = useMemo(
    () => (playerView ? cards.filter((c) => c.visibility !== "gm_only") : cards),
    [cards, playerView]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, WorldCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  // Open or focus a module tab
  const openModuleTab = useCallback(
    (mod: WorldbuildingModuleId) => {
      const meta = MODULE_META.find((m) => m.id === mod) || MODULE_META[0];
      const existing = tabs.find((t) => t.module === mod && !t.cardId);
      if (existing) {
        setActiveTabId(existing.id);
      } else {
        const newTab: StudioTab = { id: `tab-${mod}`, module: mod, label: meta.label };
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(newTab.id);
      }
      setMobileNavOpen(false);
      setSearchParams(mod === "dashboard" ? {} : { tab: mod }, { replace: true });
    },
    [tabs, setSearchParams]
  );

  // Launch Tarot AI tab with optional contextual card / workflow request
  const handleLaunchTarotAI = useCallback(
    (req?: Omit<TarotLaunchRequest, "id">) => {
      if (req) {
        setPendingTarotRequest({
          ...req,
          id: `tarot-req-${Date.now()}`,
        });
      }
      openModuleTab("tarot-ai");
    },
    [openModuleTab]
  );

  // Sync live Dragopedia wiki articles, categories & studio card links after Tarot AI mutations
  const handleSyncWikiState = useCallback(
    (payload: {
      articles?: WikiArticle[];
      refreshCategories?: boolean;
      linkedCards?: Array<{ cardId: string; articleId: string; articleSlug: string }>;
      toastMessage?: string;
    }) => {
      if (Array.isArray(payload.articles)) {
        setArticles(payload.articles);
        setCachedArticles(payload.articles);
        window.dispatchEvent(new CustomEvent("wiki-articles-updated"));
      }
      if (payload.refreshCategories) {
        refreshCategories().catch(() => {});
      }
      if (payload.linkedCards && payload.linkedCards.length > 0) {
        const linkMap = new Map(payload.linkedCards.map((item) => [item.cardId, item]));
        handleUpdateWorkspace((prev) => ({
          ...prev,
          studioCards: prev.studioCards.map((sc) => {
            const match = linkMap.get(sc.id);
            if (!match) return sc;
            return {
              ...sc,
              isPublicWiki: true,
              linkedArticleId: match.articleId,
              linkedArticleSlug: match.articleSlug,
              updatedAt: new Date().toISOString(),
            };
          }),
        }));
      }
      if (payload.toastMessage) {
        showToast(payload.toastMessage);
      }
    },
    [handleUpdateWorkspace, refreshCategories, showToast]
  );

  // Open a specific Card in its own VVD Tab (or focus if already open)
  const handleOpenCard = useCallback(
    (cardId: string) => {
      const card = cardMap.get(cardId);
      const label = card?.title || "Tarjeta";
      const tabId = `card-${cardId}`;
      setTabs((prev) => {
        if (prev.some((t) => t.id === tabId)) {
          return prev.map((t) => (t.id === tabId ? { ...t, label } : t));
        }
        return [...prev, { id: tabId, module: "cards", label, cardId }];
      });
      setActiveTabId(tabId);
      setMobileNavOpen(false);
      setSearchParams({ tab: "cards" }, { replace: true });
    },
    [cardMap, setSearchParams]
  );

  const handleSelectCardInsideModule = useCallback(
    (cardId: string | null) => {
      if (!cardId) {
        setTabs((prev) =>
          prev.map((t) => (t.id === activeTabId ? { ...t, cardId: undefined, label: "Codex y Tarjetas" } : t))
        );
        return;
      }
      const card = cardMap.get(cardId);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabId ? { ...t, cardId, label: card?.title || t.label } : t
        )
      );
    },
    [activeTabId, cardMap]
  );

  const closeTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex((t) => t.id === tabId);
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId) {
      const fallback = nextTabs[Math.max(0, idx - 1)] || nextTabs[0];
      setActiveTabId(fallback.id);
    }
  };

  // Create a brand new card from any World Anvil template & open it in a new Tab
  const handleCreateWithTemplate = useCallback(
    (templateId: string) => {
      const tpl = workspace.templates.find((t) => t.id === templateId) || workspace.templates[0];
      const now = new Date().toISOString();
      const newCard: WorldCard = {
        id: generateId("card"),
        title: `Nuevo · ${tpl?.name || "Artículo"}`,
        typeId: tpl?.id || "personaje",
        subtitle: tpl?.name || "Entidad",
        summary: "",
        body: "",
        visibility: "public",
        fields: {},
        tags: [],
        isPublicWiki: false,
        source: "studio",
        createdAt: now,
        updatedAt: now,
      };
      handleUpdateWorkspace((prev) => ({
        ...prev,
        studioCards: [newCard, ...prev.studioCards],
      }));
      const tabId = `card-${newCard.id}`;
      setTabs((prev) => [...prev, { id: tabId, module: "cards", label: newCard.title, cardId: newCard.id }]);
      setActiveTabId(tabId);
      setExpandedFolders((prev) => ({ ...prev, [newCard.typeId]: true }));
      showToast(`Plantilla "${tpl?.name}" creada en el Codex.`);
    },
    [workspace.templates, handleUpdateWorkspace, showToast]
  );

  const handlePromoteNotebookToCard = useCallback(
    (newCard: WorldCard) => {
      handleUpdateWorkspace((prev) => ({
        ...prev,
        studioCards: [newCard, ...prev.studioCards],
      }));
      const tabId = `card-${newCard.id}`;
      setTabs((prev) => [...prev, { id: tabId, module: "cards", label: newCard.title, cardId: newCard.id }]);
      setActiveTabId(tabId);
      showToast(`"${newCard.title}" convertida en tarjeta.`);
    },
    [handleUpdateWorkspace, showToast]
  );

  const handlePublishCardToWiki = useCallback(
    async (card: WorldCard) => {
      const template = workspace.templates.find((t) => t.id === card.typeId);
      const slug = card.linkedArticleSlug || slugify(card.title);
      const category = mapTemplateIdToWikiCategory(card.typeId);

      const resolvedBody = (card.body || card.summary || "").replace(
        new RegExp(MENTION_REGEX.source, "g"),
        (_full, id: string, fallbackName: string) => {
          const target = cardMap.get(id);
          const name = target ? target.title : fallbackName;
          if (target?.linkedArticleSlug) {
            return `[${name}](/articulo/${target.linkedArticleSlug})`;
          }
          return `**${name}**`;
        }
      );

      const infobox: Record<string, string> = {};
      if (template) {
        template.fields.forEach((f) => {
          const rawVal = card.fields?.[f.id];
          if (!rawVal) return;
          if (f.type === "card_ref") {
            const refCard = cardMap.get(rawVal);
            infobox[f.label] = refCard ? refCard.title : rawVal;
          } else {
            infobox[f.label] = rawVal;
          }
        });
      } else {
        Object.entries(card.fields || {}).forEach(([k, v]) => {
          if (v) infobox[k] = v;
        });
      }

      const payload: Partial<WikiArticle> = {
        id: card.linkedArticleId || `art-wb-${slug}`,
        title: card.title,
        slug,
        summary: card.summary || card.subtitle || "",
        content: resolvedBody,
        category,
        image_url: card.coverUrl || "",
        tags: card.tags || [],
        infobox,
      };

      const res = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        showToast("No se pudo publicar la tarjeta en Dragopedia.");
        return;
      }

      const savedArticle = (await res.json()) as WikiArticle;

      handleUpdateWorkspace((prev) => ({
        ...prev,
        studioCards: prev.studioCards.map((sc) =>
          sc.id === card.id
            ? {
                ...sc,
                isPublicWiki: true,
                linkedArticleSlug: savedArticle.slug || slug,
                linkedArticleId: savedArticle.id || payload.id,
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));

      setArticles((prev) => {
        const filtered = prev.filter(
          (a) => a.id !== savedArticle.id && a.slug !== savedArticle.slug
        );
        return [savedArticle, ...filtered];
      });

      showToast(`"${card.title}" publicada en Dragopedia.`);
    },
    [cardMap, handleUpdateWorkspace, showToast, workspace.templates]
  );

  // Filtered Codex tree items
  const codexGroups = useMemo(() => {
    const q = codexFilter.trim().toLowerCase();
    return workspace.templates.map((tpl) => {
      const items = visibleCards.filter((c) => {
        if (c.typeId !== tpl.id) return false;
        if (!q) return true;
        return c.title.toLowerCase().includes(q) || (c.subtitle || "").toLowerCase().includes(q);
      });
      return { template: tpl, items };
    });
  }, [workspace.templates, visibleCards, codexFilter]);

  // Split-screen reference card
  const splitCard = useMemo(
    () => (splitCardId ? cardMap.get(splitCardId) || null : visibleCards[0] || null),
    [splitCardId, cardMap, visibleCards]
  );
  const splitMatches = useMemo(() => {
    const q = splitSearch.trim().toLowerCase();
    return visibleCards
      .filter((c) => !q || c.title.toLowerCase().includes(q) || (c.summary || "").toLowerCase().includes(q))
      .slice(0, 12);
  }, [visibleCards, splitSearch]);

  // Global Quick Search Results
  const commandResults = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    const results: Array<{
      id: string;
      kind: string;
      title: string;
      subtitle: string;
      action: () => void;
    }> = [];

    visibleCards
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q))
      .slice(0, 6)
      .forEach((c) => {
        results.push({
          id: `c-${c.id}`,
          kind: "Codex",
          title: c.title,
          subtitle: c.subtitle || (c.source === "wiki" ? "Dragopedia" : "Estudio"),
          action: () => {
            handleOpenCard(c.id);
            setCommandOpen(false);
          },
        });
      });

    (workspace.campaigns[0]?.statblocks || [])
      .filter((sb) => !q || sb.name.toLowerCase().includes(q) || sb.classOrType.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((sb) => {
        results.push({
          id: `sb-${sb.id}`,
          kind: "Statblock",
          title: sb.name,
          subtitle: `${sb.classOrType} · ${sb.levelOrCr}`,
          action: () => {
            openModuleTab("campaign");
            setCommandOpen(false);
          },
        });
      });

    workspace.chapters
      .filter((ch) => !q || ch.title.toLowerCase().includes(q) || ch.bookTitle.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((ch) => {
        results.push({
          id: `ch-${ch.id}`,
          kind: "Pluma",
          title: ch.title,
          subtitle: ch.bookTitle,
          action: () => {
            openModuleTab("quill");
            setCommandOpen(false);
          },
        });
      });

    workspace.timelineEvents
      .filter((ev) => !q || ev.title.toLowerCase().includes(q) || ev.dateLabel.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((ev) => {
        results.push({
          id: `ev-${ev.id}`,
          kind: ev.mapId ? "Crónica" : "Evento",
          title: ev.title,
          subtitle: `${ev.dateLabel} · ${ev.timelineName}`,
          action: () => {
            openModuleTab(ev.mapId ? "chronicles" : "timelines");
            setCommandOpen(false);
          },
        });
      });

    return results;
  }, [commandQuery, visibleCards, workspace, handleOpenCard, openModuleTab]);

  const accentPrimaryBg =
    skin === "worldanvil"
      ? "bg-[#b91c1c] hover:bg-[#dc2626] text-white"
      : "bg-[#d4a853] hover:bg-[#e3ba68] text-[#0b0c10]";
  const activeTabBorder = skin === "worldanvil" ? "border-t-[#dc2626]" : "border-t-[#d4a853]";
  const activeRailAccent = skin === "worldanvil" ? "text-[#f87171] bg-[#dc2626]/15" : "text-[#d4a853] bg-[#d4a853]/15";

  const CodexTreePanel = (
    <div className="flex flex-col h-full bg-[#101218] border-r border-white/[0.08]">
      {/* World Header */}
      <div className="px-3.5 py-3 border-b border-white/[0.08] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => openModuleTab("dashboard")}
            className="text-left min-w-0 cursor-pointer group"
          >
            <p className="font-heading text-xs font-bold text-slate-100 group-hover:text-white truncate tracking-wide">
              {workspace.worldName || "Caldo de Dragón"}
            </p>
            <p className="text-[10px] font-mono text-slate-500 truncate">
              {skin === "worldanvil" ? "Codex · World Anvil" : "Workspace · VVD Studio"}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              setCodexOpen(false);
              setMobileNavOpen(false);
            }}
            title="Contraer Codex"
            className="p-1 rounded text-slate-500 hover:text-slate-200 hover:bg-white/5 cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* World Anvil Forge Article CTA */}
        <button
          type="button"
          onClick={() => setTemplatePickerOpen(true)}
          className={`w-full h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${accentPrimaryBg}`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Crear Artículo / Tarjeta</span>
        </button>

        {/* Codex Tree Filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={codexFilter}
            onChange={(e) => setCodexFilter(e.target.value)}
            placeholder="Filtrar árbol del Codex..."
            className="w-full h-7.5 pl-8 pr-2.5 bg-[#0b0c10] border border-white/[0.08] rounded-lg text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-white/20"
          />
        </div>
      </div>

      {/* World Anvil Hierarchical Codex Tree */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-1">
        <p className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">
          Árbol del Codex ({visibleCards.length})
        </p>

        {codexGroups.map(({ template, items }) => {
          const isOpen = codexFilter.trim().length > 0 || Boolean(expandedFolders[template.id]);
          const Icon = getTemplateIcon(template.icon);
          return (
            <div key={template.id} className="space-y-0.5">
              <div className="flex items-center group">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedFolders((prev) => ({ ...prev, [template.id]: !isOpen }))
                  }
                  className="flex-1 flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs text-slate-300 hover:text-white hover:bg-white/[0.04] cursor-pointer min-w-0"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-3 h-3 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3 h-3 text-slate-500 shrink-0" />
                    )}
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: template.color }} />
                    <span className="truncate font-medium">{template.name}</span>
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 shrink-0">
                    {items.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateWithTemplate(template.id)}
                  title={`Crear ${template.name}`}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-white cursor-pointer transition-opacity"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {isOpen && (
                <div className="ml-4 pl-2.5 border-l border-white/[0.07] space-y-0.5 py-0.5">
                  {items.length === 0 ? (
                    <p className="px-2 py-1 text-[11px] text-slate-600">Sin entradas</p>
                  ) : (
                    items.slice(0, 14).map((card) => {
                      const isSel = selectedCardId === card.id && activeModule === "cards";
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => handleOpenCard(card.id)}
                          className={`w-full text-left px-2 py-1 rounded text-xs truncate flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                            isSel
                              ? "bg-white/10 text-white font-medium"
                              : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                          }`}
                        >
                          <span className="truncate">{card.title}</span>
                          {card.visibility === "gm_only" && (
                            <Lock className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                  {items.length > 14 && (
                    <button
                      type="button"
                      onClick={() => openModuleTab("cards")}
                      className="px-2 py-1 text-[11px] text-[#d4a853] hover:underline cursor-pointer"
                    >
                      Ver +{items.length - 14} más en Codex...
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Wiki Return */}
      <div className="p-2.5 border-t border-white/[0.08] space-y-1 shrink-0">
        <Link
          to="/dragopedia"
          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-white/[0.05] transition-colors"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Dragopedia Pública</span>
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
        </Link>
        <Link
          to="/grafos"
          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors"
        >
          <span className="flex items-center gap-2">
            <Network className="w-3.5 h-3.5 text-[#6ee7e0]" />
            <span>Atlas de Grafos</span>
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 text-slate-600" />
        </Link>
      </div>
    </div>
  );

  return (
    <div
      className="h-screen w-full overflow-hidden flex bg-[#0c0d11] text-slate-100 selection:bg-[#d4a853]/30 selection:text-white"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {/* 1. VVD / World Anvil Ultra-Clean Left Icon Rail (Desktop) */}
      <aside className="hidden lg:flex w-13 shrink-0 h-full bg-[#090a0e] border-r border-white/[0.08] flex-col items-center py-2.5 justify-between z-20">
        <div className="flex flex-col items-center gap-1 w-full px-1.5 overflow-y-auto">
          <Link
            to="/"
            title="Volver al Launcher de Caldo de Dragón"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 mb-2 shrink-0"
          >
            <img
              src="/images/logo_caldo_de_dragon.png"
              alt="Caldo de Dragón"
              referrerPolicy="no-referrer"
              className="w-6 h-6 object-contain"
            />
          </Link>

          {MODULE_META.map((mod) => {
            const Icon = mod.icon;
            const isActive = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => openModuleTab(mod.id)}
                title={`${mod.label} — ${mod.shortDesc}`}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? activeRailAccent
                    : "text-slate-500 hover:text-slate-100 hover:bg-white/[0.06]"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        {/* Bottom Skin Switcher (World Anvil vs VVD Studio) */}
        <div className="flex flex-col items-center gap-1.5 pt-2 border-t border-white/[0.08] w-full px-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleSkin}
            title={
              skin === "worldanvil"
                ? "Estilo activo: World Anvil (Carmesí/Oro) — Clic para cambiar a VVD Studio"
                : "Estilo activo: VVD Studio (Obsidiana/Oro) — Clic para cambiar a World Anvil"
            }
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <Palette className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* 2. Collapsible World Anvil Codex Tree Sidebar (Desktop) */}
      {codexOpen && (
        <aside className="hidden lg:block w-64 shrink-0 h-full">{CodexTreePanel}</aside>
      )}

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navegación del estudio"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full flex flex-col bg-[#101218]">
            <div className="p-2 border-b border-white/10 flex flex-wrap gap-1 bg-[#090a0e]">
              {MODULE_META.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => openModuleTab(mod.id)}
                    className={`px-2 py-1.5 rounded text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                      activeModule === mod.id ? activeRailAccent : "text-slate-400"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{mod.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex-1 min-h-0">{CodexTreePanel}</div>
          </div>
        </div>
      )}

      {/* 3. Right Main Studio Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Studio Utility Header */}
        <header className="h-12 px-3 sm:px-4 border-b border-white/[0.08] bg-[#101218] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            {!codexOpen && (
              <button
                type="button"
                onClick={() => setCodexOpen(true)}
                title="Mostrar árbol del Codex"
                className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="h-8 px-3 bg-[#090a0e] hover:bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap min-w-0 max-w-xs"
            >
              <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">Buscar en {workspace.worldName}...</span>
              <kbd className="hidden sm:inline font-mono text-[10px] text-slate-500 border border-white/10 rounded px-1 py-0.5 shrink-0">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Skin quick indicator toggle */}
            <button
              type="button"
              onClick={toggleSkin}
              className="hidden xl:inline-flex h-8 px-2.5 bg-[#090a0e] hover:bg-white/[0.04] border border-white/[0.08] rounded-lg text-[11px] font-medium text-slate-300 items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Palette className="w-3.5 h-3.5 text-[#d4a853]" />
              <span>{skin === "worldanvil" ? "World Anvil" : "VVD Studio"}</span>
            </button>

            {/* VVD Split-Screen Lore Reference Toggle */}
            <button
              type="button"
              onClick={() => setSplitOpen((s) => !s)}
              title="Vista Dividida VVD: abre un panel de referencia de lore al lado de tu trabajo"
              className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                splitOpen
                  ? "bg-white/12 border-white/25 text-white"
                  : "bg-[#090a0e] hover:bg-white/[0.04] border-white/[0.08] text-slate-300"
              }`}
            >
              <Columns2 className="w-3.5 h-3.5 text-[#6ee7e0]" />
              <span className="hidden md:inline">Dividir</span>
            </button>

            {/* World Anvil GM / Player View Switch */}
            <button
              type="button"
              onClick={() => setPlayerView((p) => !p)}
              title="Alterna entre Modo GM (con secretos) y Vista Jugador (oculta secretos)"
              className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                playerView
                  ? "bg-[#6ee7e0]/15 border-[#6ee7e0]/40 text-[#6ee7e0]"
                  : "bg-[#090a0e] hover:bg-white/[0.04] border-white/[0.08] text-slate-300"
              }`}
            >
              {playerView ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-rose-400" />}
              <span className="hidden sm:inline">{playerView ? "Vista Jugador" : "Modo GM"}</span>
            </button>

            {/* Tarot AI Wiki Bridge Quick Launcher */}
            <button
              type="button"
              onClick={() =>
                handleLaunchTarotAI(
                  selectedCardId
                    ? { mode: "command", focusCardId: selectedCardId, autoRun: false }
                    : undefined
                )
              }
              title="Abrir Tarot AI para modificar artículos y categorías de Dragopedia desde el Estudio"
              className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeModule === "tarot-ai"
                  ? "bg-[#d4a853]/18 border-[#d4a853]/50 text-[#f2cf7e]"
                  : "bg-[#090a0e] hover:bg-white/[0.04] border-white/[0.08] text-slate-200 hover:text-white"
              }`}
            >
              <TarotLogo className="w-3.5 h-3.5 text-[#d4a853]" />
              <span className="hidden sm:inline">Tarot AI</span>
            </button>

            {/* World Anvil Slide-Out Quick Notebook */}
            <button
              type="button"
              onClick={() => setNotebookOpen(true)}
              className="h-8 px-2.5 bg-[#090a0e] hover:bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <NotebookPen className="w-3.5 h-3.5 text-[#d4a853]" />
              <span className="hidden sm:inline">Cuaderno</span>
            </button>

            {/* Quiet Save State */}
            <span className="hidden 2xl:inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0 px-1">
              {syncState === "saved" && (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Guardado</span>
                </>
              )}
              {syncState === "syncing" && <span>Guardando...</span>}
              {syncState === "local" && <span>Local</span>}
            </span>

            {/* Single Primary Header CTA */}
            <Link
              to="/dragopedia"
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${accentPrimaryBg}`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ver Wiki</span>
            </Link>
          </div>
        </header>

        {/* VVD Iconic Multi-Tab Bar */}
        <div className="h-9 bg-[#090a0e] border-b border-white/[0.08] flex items-center overflow-x-auto px-2 gap-1 shrink-0">
          {tabs.map((tab) => {
            const meta = MODULE_META.find((m) => m.id === tab.module) || MODULE_META[0];
            const Icon = meta.icon;
            const isActive = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                role="tab"
                tabIndex={0}
                aria-selected={isActive}
                onClick={() => setActiveTabId(tab.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setActiveTabId(tab.id);
                }}
                className={`group h-8 px-3 rounded-t-md flex items-center gap-2 text-xs cursor-pointer select-none whitespace-nowrap shrink-0 border-t-2 transition-colors ${
                  isActive
                    ? `bg-[#0c0d11] text-white ${activeTabBorder} border-x border-white/[0.08]`
                    : "border-t-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-[#d4a853]" : "text-slate-500"}`} />
                <span className="max-w-[150px] truncate">{tab.label}</span>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => closeTab(tab.id, e)}
                    aria-label={`Cerrar pestaña ${tab.label}`}
                    className="p-0.5 rounded text-slate-500 hover:text-white hover:bg-white/10 opacity-70 group-hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setTemplatePickerOpen(true)}
            title="Crear nuevo artículo en una pestaña"
            className="h-7 w-7 rounded flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0 ml-1"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Main Active Viewport + Optional VVD Split-Screen Lore Companion */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-[#0c0d11]">
            {activeModule === "dashboard" && (
              <DashboardModule
                cards={cards}
                workspace={workspace}
                playerView={playerView}
                skin={skin}
                onOpenCard={handleOpenCard}
                onOpenModule={openModuleTab}
                onOpenTemplatePicker={() => setTemplatePickerOpen(true)}
                onCreateWithTemplate={handleCreateWithTemplate}
                onUpdateWorkspace={handleUpdateWorkspace}
              />
            )}

            {activeModule === "tarot-ai" && (
              <TarotAIModule
                articles={articles}
                cards={cards}
                workspace={workspace}
                skin={skin}
                pendingRequest={pendingTarotRequest}
                onConsumePendingRequest={() => setPendingTarotRequest(null)}
                onSyncWikiState={handleSyncWikiState}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "cards" && (
              <CardsModule
                cards={cards}
                workspace={workspace}
                selectedCardId={selectedCardId}
                playerView={playerView}
                skin={skin}
                onSelectCard={handleSelectCardInsideModule}
                onUpdateWorkspace={handleUpdateWorkspace}
                onPublishCardToWiki={handlePublishCardToWiki}
                onJumpToModule={openModuleTab}
                onOpenTemplatePicker={() => setTemplatePickerOpen(true)}
                onLaunchTarotAI={handleLaunchTarotAI}
              />
            )}

            {activeModule === "canvas" && (
              <CanvasModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "maps" && (
              <MapsModule
                cards={cards}
                workspace={workspace}
                playerView={playerView}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "chronicles" && (
              <ChroniclesModule
                cards={cards}
                workspace={workspace}
                playerView={playerView}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "timelines" && (
              <TimelineModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "calendars" && (
              <CalendarsModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "diplomacy" && (
              <DiplomacyModule
                cards={cards}
                workspace={workspace}
                playerView={playerView}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "campaign" && (
              <CampaignModule
                cards={cards}
                workspace={workspace}
                playerView={playerView}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "quill" && (
              <QuillModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "tables" && (
              <TablesModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "pages" && (
              <PagesModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "prompts" && (
              <PromptsModule
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onOpenCard={handleOpenCard}
              />
            )}

            {activeModule === "publish" && (
              <PublishModule
                cards={cards}
                workspace={workspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onPublishCardToWiki={handlePublishCardToWiki}
                onOpenCard={handleOpenCard}
                onLaunchTarotAI={handleLaunchTarotAI}
              />
            )}
          </main>

          {/* VVD Side-by-Side Split-Screen Lore Companion Pane */}
          {splitOpen && (
            <aside className="hidden md:flex w-88 border-l border-white/[0.08] bg-[#101218] flex-col min-h-0 shrink-0">
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                  <Columns2 className="w-3.5 h-3.5 text-[#6ee7e0]" />
                  <span>Referencia en Paralelo</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSplitOpen(false)}
                  aria-label="Cerrar panel dividido"
                  className="p-1 rounded text-slate-500 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 border-b border-white/[0.08] space-y-2 shrink-0">
                <input
                  type="text"
                  value={splitSearch}
                  onChange={(e) => setSplitSearch(e.target.value)}
                  placeholder="Cambiar tarjeta de referencia..."
                  className="w-full h-8 px-2.5 bg-[#090a0e] border border-white/[0.08] rounded-lg text-xs text-white"
                />
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                  {splitMatches.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSplitCardId(c.id)}
                      className={`px-2 py-1 rounded text-[11px] truncate max-w-[140px] cursor-pointer ${
                        splitCard?.id === c.id
                          ? "bg-white/12 text-white font-medium"
                          : "bg-white/[0.04] text-slate-400 hover:text-white"
                      }`}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {splitCard ? (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-[#d4a853]">{splitCard.subtitle}</p>
                        <h3 className="font-heading text-lg font-bold text-slate-50">
                          {splitCard.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenCard(splitCard.id)}
                        title="Abrir en pestaña principal"
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#6ee7e0] cursor-pointer shrink-0"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {splitCard.summary && (
                      <p className="text-xs text-slate-300 leading-relaxed">{splitCard.summary}</p>
                    )}

                    {Object.keys(splitCard.fields || {}).length > 0 && (
                      <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#0b0c10]">
                        {Object.entries(splitCard.fields).map(([k, v]) => {
                          if (!v) return null;
                          const refTarget = cardMap.get(v);
                          return (
                            <div key={k} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <span className="text-slate-500 truncate">{k}</span>
                              <span className="text-slate-200 font-medium truncate">
                                {refTarget ? refTarget.title : v}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {splitCard.body && (
                      <div className="p-3 rounded-lg bg-[#0b0c10] border border-white/[0.08] text-xs leading-relaxed">
                        <RichMentionText
                          text={splitCard.body}
                          cards={cards}
                          onOpenCard={(id) => setSplitCardId(id)}
                        />
                      </div>
                    )}

                    {!playerView && splitCard.gmSecret && (
                      <div className="p-3 rounded-lg bg-rose-950/25 border border-rose-500/25 space-y-1">
                        <p className="text-[11px] font-semibold text-rose-300 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Secreto del GM</span>
                        </p>
                        <p className="text-xs text-rose-100/90 leading-relaxed">{splitCard.gmSecret}</p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500">Selecciona una tarjeta para consultarla en paralelo.</p>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* World Anvil 12-Template Picker Modal */}
      <TemplatePickerModal
        open={templatePickerOpen}
        templates={workspace.templates}
        onClose={() => setTemplatePickerOpen(false)}
        onSelectTemplate={handleCreateWithTemplate}
      />

      {/* Quick Slide-Out Notebook Drawer */}
      <NotebookDrawer
        open={notebookOpen}
        onClose={() => setNotebookOpen(false)}
        workspace={workspace}
        playerView={playerView}
        onUpdateWorkspace={handleUpdateWorkspace}
        onPromoteToCard={handlePromoteNotebookToCard}
      />

      {/* Quick Command Search Modal */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Buscador global del estudio"
          onClick={() => setCommandOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-[#13151c] border border-white/15 rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={commandInputRef}
                type="text"
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="Buscar artículos, crónicas, statblocks, capítulos o eventos..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="text-xs font-mono text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
              {commandResults.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-slate-500">
                  Sin resultados para &ldquo;{commandQuery}&rdquo;.
                </p>
              ) : (
                commandResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.05] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">{item.title}</p>
                      <p className="text-xs text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                    <span className="text-[11px] font-mono text-[#d4a853] shrink-0">
                      {item.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Notice */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#13151c] border border-[#d4a853]/40 text-slate-100 text-xs font-medium rounded-lg shadow-2xl flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-[#d4a853] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
