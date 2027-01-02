import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Shield,
  Heart,
  Footprints,
  Sparkles,
  Swords,
  Crown,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Skull,
  Flame,
  Eye,
  Languages,
  SlidersHorizontal,
  X,
  BookOpen,
  Loader2,
  Wand2,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { playUiClick, playUiHover, playUiStep, playUiTab } from "../utils/uiSounds";
import { useVisualEditor } from "../context/VisualEditorContext";
import { BestiaryCreatorModal } from "./BestiaryCreatorModal";

export interface BestiaryEntryItem {
  name: string;
  desc: string;
}

export interface Dnd5eMonster {
  index: string;
  name: string;
  name_es: string;
  source?: string;
  source_name?: string;
  edition?: "5e" | "5.5e";
  size: string;
  size_es: string;
  type: string;
  type_es: string;
  subtype: string;
  alignment_es: string;
  ac: number;
  ac_desc: string;
  hp: number;
  hp_roll: string;
  speed_es: string;
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  saves_es: string[];
  skills_es: string[];
  vulnerabilities_es: string[];
  resistances_es: string[];
  immunities_es: string[];
  condition_immunities_es: string[];
  senses_es: string;
  languages_es: string;
  environment_es?: string[];
  cr: number;
  xp: number;
  desc: string;
  lore?: string;
  lore_is_en?: boolean;
  special_abilities: BestiaryEntryItem[];
  actions: BestiaryEntryItem[];
  bonus_actions?: BestiaryEntryItem[];
  reactions: BestiaryEntryItem[];
  legendary_actions: BestiaryEntryItem[];
  image_url: string;
  fallback_image_url?: string;
  isCustom?: boolean;
}

interface BestiaryCategoryMeta {
  key: string;
  label: string;
  description: string;
  featuredIndex: string;
  accent: string;
}

const BESTIARY_CATEGORIES: BestiaryCategoryMeta[] = [
  {
    key: "dragon",
    label: "Dragones",
    description: "Reptiles alados de poder primordial, desde crías hasta sierpes antiguas de escamas cromáticas y metálicas.",
    featuredIndex: "ancient-red-dragon",
    accent: "from-sky-500/25 via-cyan-500/10 to-transparent",
  },
  {
    key: "monstrosity",
    label: "Monstruosidades",
    description: "Bestias antinaturales nacidas de maldiciones, experimentos arcanos o leyendas ancestrales.",
    featuredIndex: "hydra",
    accent: "from-cyan-500/25 via-sky-500/10 to-transparent",
  },
  {
    key: "undead",
    label: "No-muertos",
    description: "Criaturas que desafían el descanso eterno mediante nigromancia, maldiciones o pura voluntad oscura.",
    featuredIndex: "lich",
    accent: "from-indigo-500/25 via-sky-500/10 to-transparent",
  },
  {
    key: "fiend",
    label: "Infernales",
    description: "Demonios abisales y diablos de los Nueve Infiernos forjados en la malicia de los Planos Inferiores.",
    featuredIndex: "balor",
    accent: "from-blue-500/25 via-cyan-500/10 to-transparent",
  },
  {
    key: "aberration",
    label: "Aberraciones",
    description: "Entidades alienígenas del Reino Lejano con mentes inescrutables y poderes psiónicos.",
    featuredIndex: "aboleth",
    accent: "from-cyan-400/25 via-indigo-500/10 to-transparent",
  },
  {
    key: "celestial",
    label: "Celestiales",
    description: "Mensajeros radiantes de los Planos Superiores, guardianes del orden, la luz y los juramentos divinos.",
    featuredIndex: "solar",
    accent: "from-sky-400/25 via-blue-500/10 to-transparent",
  },
  {
    key: "elemental",
    label: "Elementales",
    description: "Encarnaciones vivas de aire, tierra, fuego y agua invocadas desde los Planos Interiores.",
    featuredIndex: "fire-elemental",
    accent: "from-cyan-500/25 via-teal-500/10 to-transparent",
  },
  {
    key: "giant",
    label: "Gigantes",
    description: "Colosos titánicos que dominan montañas, glaciares, volcanes y tormentas desde eras primordiales.",
    featuredIndex: "storm-giant",
    accent: "from-sky-500/25 via-slate-500/10 to-transparent",
  },
  {
    key: "fey",
    label: "Hadas",
    description: "Seres feéricos de belleza engañosa y magia caprichosa ligados a los bosques salvajes y el Feywild.",
    featuredIndex: "unicorn",
    accent: "from-teal-400/25 via-cyan-500/10 to-transparent",
  },
  {
    key: "construct",
    label: "Autómatas",
    description: "Gólems, armaduras animadas y guardianes mecánicos imbuidos de chispa arcana.",
    featuredIndex: "iron-golem",
    accent: "from-slate-400/25 via-sky-500/10 to-transparent",
  },
  {
    key: "beast",
    label: "Bestias",
    description: "Fauna salvaje, depredadores gigantes y enjambres que habitan bosques, mares y cavernas.",
    featuredIndex: "tyrannosaurus-rex",
    accent: "from-sky-500/20 via-cyan-500/10 to-transparent",
  },
  {
    key: "humanoid",
    label: "Humanoides",
    description: "Pueblos, guerreros, magos, cultistas y bandidos que pueblan reinos, fronteras y mazmorras.",
    featuredIndex: "archmage",
    accent: "from-blue-400/25 via-sky-500/10 to-transparent",
  },
  {
    key: "plant",
    label: "Plantas",
    description: "Ents milenarios, hongos letales y flora consciente que defiende lo profundo de la espesura.",
    featuredIndex: "treant",
    accent: "from-teal-500/25 via-sky-500/10 to-transparent",
  },
  {
    key: "ooze",
    label: "Limos",
    description: "Organismos amorfos y corrosivos que se deslizan en silencio por criptas y galerías subterráneas.",
    featuredIndex: "gelatinous-cube",
    accent: "from-cyan-500/25 via-blue-500/10 to-transparent",
  },
];

const CATEGORY_BY_KEY = new Map(BESTIARY_CATEGORIES.map((c) => [c.key, c]));

const CR_TIERS = [
  { id: "all", label: "Todos los VD" },
  { id: "0-1", label: "VD 0 – 1" },
  { id: "2-4", label: "VD 2 – 4" },
  { id: "5-9", label: "VD 5 – 9" },
  { id: "10-15", label: "VD 10 – 15" },
  { id: "16+", label: "VD 16+" },
];

const SIZES_ES = ["Diminuto", "Pequeño", "Mediano", "Grande", "Enorme", "Colosal"];

function formatCR(cr: number): string {
  if (cr === 0.125) return "1/8";
  if (cr === 0.25) return "1/4";
  if (cr === 0.5) return "1/2";
  return String(cr);
}

function formatMod(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

function renderFormattedText(text: string): React.ReactNode {
  if (!text || !text.includes("*")) return text;
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={i} className="italic text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}

function matchesCrTier(cr: number, tier: string): boolean {
  if (tier === "all") return true;
  if (tier === "0-1") return cr <= 1;
  if (tier === "2-4") return cr >= 2 && cr <= 4;
  if (tier === "5-9") return cr >= 5 && cr <= 9;
  if (tier === "10-15") return cr >= 10 && cr <= 15;
  if (tier === "16+") return cr >= 16;
  return true;
}

// Reusable illustrated portrait with automatic official token fallback & Dracopedia emblem
function MonsterPortrait({
  src,
  fallbackSrc,
  alt,
  className = "",
  fallbackSize = "h-12 w-12",
}: {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackSize?: string;
}) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setStage(0);
  }, [src, fallbackSrc]);

  const activeSrc = stage === 0 ? src : stage === 1 ? fallbackSrc : undefined;

  if (!activeSrc || stage === 2) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-b from-[#0d1624] to-[#060a12] text-primary/35 ${className}`}
      >
        <Skull className={fallbackSize} />
        <span className="mt-2 text-[10px] font-heading uppercase tracking-[0.2em] text-slate-500 px-3 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (stage === 0 && fallbackSrc && fallbackSrc !== src) {
          setStage(1);
        } else {
          setStage(2);
        }
      }}
      className={className}
    />
  );
}

const CUSTOM_MONSTERS_LS_KEY = "bestiary_custom_monsters_v1";

function readLocalCustomMonsters(): Dnd5eMonster[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MONSTERS_LS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCustomMonsters(list: Dnd5eMonster[]): void {
  try {
    localStorage.setItem(CUSTOM_MONSTERS_LS_KEY, JSON.stringify(list));
  } catch {}
}

let cachedMonstersPromise: Promise<Dnd5eMonster[]> | null = null;

function loadAllMonsters(): Promise<Dnd5eMonster[]> {
  if (!cachedMonstersPromise) {
    cachedMonstersPromise = Promise.all([
      fetch("/data/dnd5e_monsters.json?v=es-lore-1").then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      }),
      fetch("/data/custom_monsters.json")
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ])
      .then(([official, diskCustom]) => {
        const map = new Map<string, Dnd5eMonster>();
        for (const m of Array.isArray(official) ? official : []) {
          map.set(m.index, m);
        }
        for (const m of Array.isArray(diskCustom) ? diskCustom : []) {
          if (m?.index) map.set(m.index, { ...m, isCustom: true });
        }
        for (const m of readLocalCustomMonsters()) {
          if (m?.index) map.set(m.index, { ...m, isCustom: true });
        }
        return Array.from(map.values()).sort((a, b) =>
          (a.name_es || a.name).localeCompare(b.name_es || b.name, "es")
        );
      })
      .catch((err) => {
        cachedMonstersPromise = null;
        throw err;
      });
  }
  return cachedMonstersPromise;
}

export function BestiaryView() {
  const { isVisualEditMode } = useVisualEditor();
  const { index: routeMonsterIndex } = useParams<{ index?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [monsters, setMonsters] = useState<Dnd5eMonster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingMonster, setEditingMonster] = useState<Dnd5eMonster | null>(null);

  // Filters
  const activeTab = searchParams.get("tipo") || (routeMonsterIndex ? "" : "inicio");
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [crTier, setCrTier] = useState("all");
  const [sizeFilter, setSizeFilter] = useState("all");
  const [editionFilter, setEditionFilter] = useState<"all" | "5.5e" | "5e">("all");
  const [bookFilter, setBookFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"name" | "cr-asc" | "cr-desc">("name");
  const [visibleCount, setVisibleCount] = useState(48);

  // Tarot AI Semantic Search state
  const [aiSearchInput, setAiSearchInput] = useState("");
  const [aiSearchLoading, setAiSearchLoading] = useState(false);
  const [aiSearchError, setAiSearchError] = useState<string | null>(null);
  const [aiSearchResponse, setAiSearchResponse] = useState<{
    query: string;
    summary: string;
    results: { index: string; match_score: number; reason: string }[];
  } | null>(null);

  // Optional live Spanish AI translation for statblock descriptions (when server is available)
  const [aiTranslated, setAiTranslated] = useState<Record<string, any>>({});
  const [translatingIndex, setTranslatingIndex] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    loadAllMonsters()
      .then((data) => {
        if (mounted) {
          setMonsters(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError("No se pudo cargar el compendio de criaturas de D&D 5e.");
          setLoading(false);
          console.error("[BestiaryView] Error loading monsters:", err);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Scroll to top when changing monster or category
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [routeMonsterIndex, activeTab]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(48);
  }, [activeTab, searchQuery, crTier, sizeFilter, editionFilter, bookFilter, sortBy]);

  const availableBooks = useMemo(() => {
    const counts = new Map<string, { code: string; name: string; count: number }>();
    for (const m of monsters) {
      const code = m.source || "MM";
      const cur = counts.get(code);
      if (cur) cur.count += 1;
      else counts.set(code, { code, name: m.source_name || code, count: 1 });
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [monsters]);

  const monsterByIndex = useMemo(() => {
    const map = new Map<string, Dnd5eMonster>();
    for (const m of monsters) map.set(m.index, m);
    return map;
  }, [monsters]);

  const countsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of monsters) {
      counts[m.type] = (counts[m.type] || 0) + 1;
    }
    return counts;
  }, [monsters]);

  const selectedMonster = routeMonsterIndex ? monsterByIndex.get(routeMonsterIndex) || null : null;

  // Determine effective nav highlight (if viewing a monster detail, highlight its creature family!)
  const highlightedNavKey = selectedMonster
    ? selectedMonster.type
    : activeTab || "inicio";

  // Filtered list for category / todos / search mode
  const isShowingGrid =
    !selectedMonster &&
    (activeTab !== "inicio" ||
      searchQuery.trim().length > 0 ||
      editionFilter !== "all" ||
      bookFilter !== "all");

  const filteredMonsters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = monsters.filter((m) => {
      if (activeTab && activeTab !== "inicio" && activeTab !== "todos" && m.type !== activeTab) {
        return false;
      }
      if (!matchesCrTier(m.cr, crTier)) return false;
      if (sizeFilter !== "all" && m.size_es !== sizeFilter) return false;
      if (editionFilter !== "all" && m.edition !== editionFilter) return false;
      if (bookFilter !== "all" && m.source !== bookFilter) return false;
      if (q) {
        const hay = `${m.name_es} ${m.name} ${m.type_es} ${m.size_es} ${m.alignment_es} ${m.source || ""} ${m.source_name || ""} vd ${formatCR(m.cr)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "name") {
      sorted.sort((a, b) => a.name_es.localeCompare(b.name_es, "es"));
    } else if (sortBy === "cr-asc") {
      sorted.sort((a, b) => a.cr - b.cr || a.name_es.localeCompare(b.name_es, "es"));
    } else if (sortBy === "cr-desc") {
      sorted.sort((a, b) => b.cr - a.cr || a.name_es.localeCompare(b.name_es, "es"));
    }
    return sorted;
  }, [monsters, activeTab, crTier, sizeFilter, editionFilter, bookFilter, searchQuery, sortBy]);

  const displayedMonsters = useMemo(
    () => filteredMonsters.slice(0, visibleCount),
    [filteredMonsters, visibleCount]
  );

  // Siblings & related creatures for detail page
  const { prevMonster, nextMonster, relatedMonsters } = useMemo(() => {
    if (!selectedMonster) {
      return { prevMonster: null, nextMonster: null, relatedMonsters: [] };
    }
    const sameType = monsters
      .filter((m) => m.type === selectedMonster.type)
      .sort((a, b) => a.name_es.localeCompare(b.name_es, "es"));
    const idx = sameType.findIndex((m) => m.index === selectedMonster.index);
    const prev = idx > 0 ? sameType[idx - 1] : null;
    const next = idx >= 0 && idx < sameType.length - 1 ? sameType[idx + 1] : null;

    const related = sameType
      .filter((m) => m.index !== selectedMonster.index)
      .sort((a, b) => Math.abs(a.cr - selectedMonster.cr) - Math.abs(b.cr - selectedMonster.cr))
      .slice(0, 4);

    return { prevMonster: prev, nextMonster: next, relatedMonsters: related };
  }, [selectedMonster, monsters]);

  const selectCategoryTab = (key: string) => {
    playUiTab();
    setAiSearchResponse(null);
    setAiSearchError(null);
    if (key === "inicio") {
      setSearchInput("");
      setSearchQuery("");
      setCrTier("all");
      setSizeFilter("all");
      setEditionFilter("all");
      setBookFilter("all");
      navigate("/bestiario");
    } else {
      navigate(`/bestiario?tipo=${encodeURIComponent(key)}`);
    }
  };

  const handleNormalSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    playUiClick();
    setAiSearchResponse(null);
    setAiSearchError(null);
    const trimmed = searchInput.trim();
    setSearchQuery(trimmed);
    if (trimmed && activeTab === "inicio") {
      navigate(`/bestiario?tipo=todos&q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleClearNormalSearch = () => {
    playUiClick();
    setSearchInput("");
    setSearchQuery("");
  };

  const handleTarotAISearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = aiSearchInput.trim();
    if (q.length < 3 || aiSearchLoading) return;
    playUiClick();
    setAiSearchLoading(true);
    setAiSearchError(null);
    try {
      const res = await fetch("/api/bestiary/ai-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Error HTTP ${res.status}`);
      }
      const data = await res.json();
      setAiSearchResponse(data);
    } catch (err: any) {
      setAiSearchError(
        err?.message || "Tarot AI no está disponible en este momento para búsqueda semántica."
      );
    } finally {
      setAiSearchLoading(false);
    }
  };

  const openMonster = (m: Dnd5eMonster) => {
    playUiClick();
    navigate(`/bestiario/${m.index}`);
  };

  const handleTranslateWithAI = async (monster: Dnd5eMonster) => {
    if (translatingIndex === monster.index || aiTranslated[monster.index]) return;
    const cacheKey = `bestiary_es_v1_${monster.index}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        setAiTranslated((prev) => ({ ...prev, [monster.index]: parsed }));
        return;
      }
    } catch {}

    setTranslatingIndex(monster.index);
    try {
      const res = await fetch("/api/bestiary/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          index: monster.index,
          name: monster.name,
          name_es: monster.name_es,
          lore: monster.lore || monster.desc || "",
          special_abilities: monster.special_abilities,
          actions: monster.actions,
          bonus_actions: monster.bonus_actions || [],
          reactions: monster.reactions,
          legendary_actions: monster.legendary_actions,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiTranslated((prev) => ({ ...prev, [monster.index]: data }));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch {}
      }
    } catch {
      // Static mode fallback: keep deterministic Spanish baseline gracefully
    } finally {
      setTranslatingIndex((cur) => (cur === monster.index ? null : cur));
    }
  };

  const handleSaveCustomMonster = async (monster: Dnd5eMonster) => {
    const tagged: Dnd5eMonster = { ...monster, isCustom: true };
    // Save to localStorage immediately (works on static caldodedragon.es too)
    const curLocal = readLocalCustomMonsters().filter((m) => m.index !== tagged.index);
    writeLocalCustomMonsters([tagged, ...curLocal]);
    // Also persist to local server disk when available
    try {
      await fetch("/api/bestiary/monsters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tagged),
      });
    } catch {}
    cachedMonstersPromise = null;
    setMonsters((prev) => {
      const next = prev.filter((m) => m.index !== tagged.index);
      next.push(tagged);
      next.sort((a, b) => (a.name_es || a.name).localeCompare(b.name_es || b.name, "es"));
      return next;
    });
    // Mark as already Spanish so auto-translate doesn't overwrite custom Spanish prose
    setAiTranslated((prev) => ({
      ...prev,
      [tagged.index]: {
        name_es: tagged.name_es,
        lore: tagged.lore,
        special_abilities: tagged.special_abilities,
        actions: tagged.actions,
        bonus_actions: tagged.bonus_actions,
        reactions: tagged.reactions,
        legendary_actions: tagged.legendary_actions,
      },
    }));
    navigate(`/bestiario/${tagged.index}`);
  };

  const handleDeleteCustomMonster = async (monster: Dnd5eMonster) => {
    if (!window.confirm(`¿Eliminar "${monster.name_es}" del Bestiario?`)) return;
    playUiClick();
    const curLocal = readLocalCustomMonsters().filter((m) => m.index !== monster.index);
    writeLocalCustomMonsters(curLocal);
    try {
      await fetch(`/api/bestiary/monsters/${encodeURIComponent(monster.index)}`, {
        method: "DELETE",
      });
    } catch {}
    cachedMonstersPromise = null;
    setMonsters((prev) => prev.filter((m) => m.index !== monster.index));
    navigate("/bestiario");
  };

  // Automatically translate opened monster's lore & statblock to Castilian Spanish (with localStorage cache)
  useEffect(() => {
    if (!selectedMonster) return;
    if (selectedMonster.isCustom || selectedMonster.source === "CDD") return;
    if (aiTranslated[selectedMonster.index]) return;
    handleTranslateWithAI(selectedMonster);
  }, [selectedMonster?.index]);

  // Horizontal 1-by-1 whole-tab wheel carousel for category nav bar
  const navTabs = useMemo(
    () => [
      { key: "inicio", label: "Inicio" },
      { key: "todos", label: "Todos" },
      ...BESTIARY_CATEGORIES.map((c) => ({ key: c.key, label: c.label })),
    ],
    []
  );
  const navViewportRef = useRef<HTMLDivElement | null>(null);
  const navItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const navWheelLockRef = useRef<number>(0);
  const [navIdx, setNavIdx] = useState(0);
  const [navMetrics, setNavMetrics] = useState<{
    offsets: number[];
    widths: number[];
    viewportW: number;
    maxIdx: number;
  }>({ offsets: [], widths: [], viewportW: 0, maxIdx: 0 });

  const measureNav = useCallback(() => {
    const vp = navViewportRef.current;
    if (!vp) return;
    const viewportW = vp.clientWidth;
    const offsets: number[] = [];
    const widths: number[] = [];
    navTabs.forEach((_, i) => {
      const el = navItemRefs.current[i];
      offsets.push(el ? el.offsetLeft : 0);
      widths.push(el ? el.offsetWidth : 0);
    });
    const totalW = offsets.length > 0 ? offsets[offsets.length - 1] + widths[widths.length - 1] : 0;
    let maxIdx = 0;
    if (totalW > viewportW && offsets.length > 0) {
      maxIdx = offsets.length - 1;
      for (let i = 0; i < offsets.length; i++) {
        if (totalW - offsets[i] <= viewportW + 2) {
          maxIdx = i;
          break;
        }
      }
    }
    setNavMetrics({ offsets, widths, viewportW, maxIdx });
    setNavIdx((cur) => Math.min(cur, maxIdx));
  }, [navTabs]);

  useEffect(() => {
    measureNav();
    const ro = new ResizeObserver(() => measureNav());
    if (navViewportRef.current) ro.observe(navViewportRef.current);
    window.addEventListener("resize", measureNav);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measureNav);
    };
  }, [measureNav]);

  const stepNav = useCallback(
    (dir: 1 | -1) => {
      setNavIdx((cur) => {
        const next = Math.max(0, Math.min(navMetrics.maxIdx, cur + dir));
        if (next !== cur) {
          playUiStep(dir);
        }
        return next;
      });
    },
    [navMetrics.maxIdx]
  );

  // Attach non-passive wheel listener so mouse wheel scrolls 1 full tab at a time horizontally
  useEffect(() => {
    const vp = navViewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (navMetrics.maxIdx <= 0) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 4) return;
      e.preventDefault();
      const now = performance.now();
      if (now - navWheelLockRef.current < 130) return;
      navWheelLockRef.current = now;
      stepNav(delta > 0 ? 1 : -1);
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, [navMetrics.maxIdx, stepNav]);

  // Keep active tab visible in viewport when navigating via URL or cards
  useEffect(() => {
    const activeIndex = navTabs.findIndex((t) => t.key === highlightedNavKey);
    if (activeIndex < 0 || navMetrics.offsets.length === 0) return;
    setNavIdx((cur) => {
      const curStart = navMetrics.offsets[cur] || 0;
      const tabLeft = navMetrics.offsets[activeIndex] || 0;
      const tabRight = tabLeft + (navMetrics.widths[activeIndex] || 0);
      if (tabLeft < curStart) {
        return Math.min(activeIndex, navMetrics.maxIdx);
      }
      if (tabRight > curStart + navMetrics.viewportW) {
        for (let i = cur + 1; i <= navMetrics.maxIdx; i++) {
          if (tabRight <= (navMetrics.offsets[i] || 0) + navMetrics.viewportW) {
            return i;
          }
        }
        return navMetrics.maxIdx;
      }
      return cur;
    });
  }, [highlightedNavKey, navTabs, navMetrics]);

  // Compute exact whole-item clip width so no tab is ever sliced in half at the right edge
  const navTranslateX = -(navMetrics.offsets[navIdx] || 0);
  const navClipWidth = useMemo(() => {
    if (navMetrics.viewportW <= 0 || navMetrics.offsets.length === 0) return undefined;
    const startX = navMetrics.offsets[navIdx] || 0;
    let lastFittingRight = 0;
    for (let i = navIdx; i < navMetrics.offsets.length; i++) {
      const relRight = navMetrics.offsets[i] + navMetrics.widths[i] - startX;
      if (relRight <= navMetrics.viewportW + 1) {
        lastFittingRight = relRight;
      } else {
        break;
      }
    }
    return lastFittingRight > 0 ? lastFittingRight : undefined;
  }, [navIdx, navMetrics]);

  const activeCategoryMeta = CATEGORY_BY_KEY.get(activeTab);

  // Merge optional AI-translated descriptions into detail view
  const detailTranslated = selectedMonster ? aiTranslated[selectedMonster.index] : null;
  const detailNameEs: string = detailTranslated?.name_es || selectedMonster?.name_es || "";
  const detailLore: string =
    detailTranslated?.lore || selectedMonster?.lore || selectedMonster?.desc || "";
  const detailSpecialAbilities: BestiaryEntryItem[] =
    detailTranslated?.special_abilities || selectedMonster?.special_abilities || [];
  const detailActions: BestiaryEntryItem[] =
    detailTranslated?.actions || selectedMonster?.actions || [];
  const detailBonusActions: BestiaryEntryItem[] =
    detailTranslated?.bonus_actions || selectedMonster?.bonus_actions || [];
  const detailReactions: BestiaryEntryItem[] =
    detailTranslated?.reactions || selectedMonster?.reactions || [];
  const detailLegendaryActions: BestiaryEntryItem[] =
    detailTranslated?.legendary_actions || selectedMonster?.legendary_actions || [];

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)] w-full bg-[#05080f] text-slate-100 pb-20">
      {/* Subtle atmospheric dark-fantasy mist backdrop */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(56, 189, 248, 0.09), transparent 65%), radial-gradient(ellipse 60% 40% at 50% 100%, rgba(15, 23, 42, 0.8), transparent 70%)",
        }}
      />

      {/* ===== TOP BESTIARIO HEADER BANNER (inspired by Viaje a Nadsgar, styled in Dracopedia) ===== */}
      <header className="relative z-10 border-b border-primary/15 bg-gradient-to-b from-[#070d18] via-[#09111f] to-[#060b14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-6">
          <div className="relative flex flex-col items-center text-center">
            {/* Flanking decorative creature silhouettes (desktop) */}
            <button
              type="button"
              onClick={() => selectCategoryTab("dragon")}
              onMouseEnter={() => playUiHover()}
              title="Explorar Dragones"
              className="hidden lg:flex items-center gap-3 absolute left-0 top-1/2 -translate-y-1/2 group px-3 py-2 rounded-xl border border-primary/15 bg-[#0b1322]/70 hover:border-primary/40 hover:bg-primary/10 transition-all"
            >
              <div className="w-11 h-11 rounded-lg overflow-hidden border border-primary/20 bg-[#070c16] shrink-0">
                <MonsterPortrait
                  src="https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/bestiary/MM/Red%20Dragon.webp"
                  alt="Dragones"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  fallbackSize="h-5 w-5"
                />
              </div>
              <div className="text-left">
                <p className="text-[10px] font-heading uppercase tracking-[0.18em] text-primary/80">
                  Sierpes
                </p>
                <p className="text-xs font-heading text-slate-200 group-hover:text-primary transition-colors">
                  Dragones ({countsByType["dragon"] || 43})
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => selectCategoryTab("monstrosity")}
              onMouseEnter={() => playUiHover()}
              title="Explorar Monstruosidades"
              className="hidden lg:flex items-center gap-3 absolute right-0 top-1/2 -translate-y-1/2 group px-3 py-2 rounded-xl border border-primary/15 bg-[#0b1322]/70 hover:border-primary/40 hover:bg-primary/10 transition-all"
            >
              <div className="text-right">
                <p className="text-[10px] font-heading uppercase tracking-[0.18em] text-primary/80">
                  Bestias de Leyenda
                </p>
                <p className="text-xs font-heading text-slate-200 group-hover:text-primary transition-colors">
                  Monstruosidades ({countsByType["monstrosity"] || 39})
                </p>
              </div>
              <div className="w-11 h-11 rounded-lg overflow-hidden border border-primary/20 bg-[#070c16] shrink-0">
                <MonsterPortrait
                  src="https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/bestiary/MM/Hydra.webp"
                  alt="Monstruosidades"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  fallbackSize="h-5 w-5"
                />
              </div>
            </button>

            {/* Center Emblem & Title */}
            <p className="text-[11px] font-heading uppercase tracking-[0.32em] text-primary/90 mb-1.5">
              Compendio Oficial D&amp;D 5e &amp; 5.5e
            </p>
            <Link
              to="/bestiario"
              onClick={() => {
                playUiTab();
                setSearchInput("");
                setSearchQuery("");
                setCrTier("all");
                setSizeFilter("all");
                setEditionFilter("all");
                setBookFilter("all");
                setAiSearchResponse(null);
                setAiSearchError(null);
              }}
              className="group inline-block"
            >
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-[0.12em] uppercase text-slate-100 group-hover:text-primary transition-colors">
                El Bestiario
              </h1>
              <div className="mt-2 mx-auto h-[2px] w-44 sm:w-64 bg-gradient-to-r from-transparent via-primary/80 to-transparent" />
            </Link>
            <p className="mt-2.5 text-xs sm:text-sm text-slate-400 tracking-wide">
              {monsters.length > 0 ? `${monsters.length.toLocaleString("es-ES")} criaturas oficiales` : "3.930 criaturas oficiales"} · {availableBooks.length || 115} libros y expansiones · 14 familias
            </p>
            {isVisualEditMode && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    setEditingMonster(null);
                    setCreatorOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/20 hover:bg-primary/30 border border-primary/50 text-xs font-heading uppercase tracking-[0.16em] text-primary shadow-md shadow-primary/10 transition-all"
                >
                  <Plus className="h-4 w-4" />
                  Nuevo Monstruo (A mano / Tarot AI)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ===== HORIZONTAL CATEGORY NAVIGATION BAR (1-by-1 Whole-Tab Wheel Carousel) ===== */}
        <nav
          aria-label="Familias del Bestiario"
          className="border-t border-white/5 bg-[#050911]/90 backdrop-blur-md"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center gap-2 py-2">
            {navMetrics.maxIdx > 0 && (
              <button
                type="button"
                aria-label="Desplazar familias a la izquierda"
                disabled={navIdx <= 0}
                onClick={() => stepNav(-1)}
                className="shrink-0 p-1 rounded-md border border-white/10 bg-[#0b1220] text-slate-300 hover:border-primary/40 hover:text-primary disabled:opacity-25 disabled:pointer-events-none transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            )}

            <div
              ref={navViewportRef}
              className="relative flex-1 min-w-0 overflow-hidden select-none"
            >
              <div
                className="overflow-hidden mx-auto transition-[max-width] duration-200"
                style={navClipWidth ? { maxWidth: `${navClipWidth}px` } : undefined}
              >
                <motion.div
                  className="flex items-center gap-1 w-max"
                  animate={{ x: navTranslateX }}
                  transition={{ type: "spring", stiffness: 380, damping: 32, mass: 0.75 }}
                >
                  {navTabs.map((tab, idx) => {
                    const isActive = highlightedNavKey === tab.key;
                    return (
                      <button
                        key={tab.key}
                        ref={(el) => {
                          navItemRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => selectCategoryTab(tab.key)}
                        onMouseEnter={() => playUiHover()}
                        className={`relative shrink-0 px-3 py-1.5 rounded-md text-[11px] font-heading uppercase tracking-[0.12em] transition-colors ${
                          isActive
                            ? "text-primary font-semibold bg-primary/10"
                            : "text-slate-400 hover:text-slate-100 hover:bg-white/5"
                        }`}
                      >
                        {tab.label}
                        {isActive && (
                          <motion.span
                            layoutId="bestiary-nav-underline"
                            className="absolute left-2 right-2 -bottom-0.5 h-[2px] bg-primary rounded-full"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          />
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              </div>
            </div>

            {navMetrics.maxIdx > 0 && (
              <button
                type="button"
                aria-label="Desplazar familias a la derecha"
                disabled={navIdx >= navMetrics.maxIdx}
                onClick={() => stepNav(1)}
                className="shrink-0 p-1 rounded-md border border-white/10 bg-[#0b1220] text-slate-300 hover:border-primary/40 hover:text-primary disabled:opacity-25 disabled:pointer-events-none transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </nav>
      </header>

      {/* ===== MAIN CONTENT ===== */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 text-slate-400">
            <Loader2 className="h-8 w-8 text-primary animate-spin mb-3" />
            <p className="font-heading text-xs uppercase tracking-[0.2em]">
              Abriendo tomos del Bestiario…
            </p>
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto my-16 p-6 rounded-2xl border border-red-500/30 bg-red-950/20 text-center">
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        ) : selectedMonster ? (
          /* =====================================================================
             DEDICATED CREATURE DETAIL VIEW (/bestiario/:index)
             ===================================================================== */
          <AnimatePresence mode="wait">
            <motion.article
              key={selectedMonster.index}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="space-y-8"
            >
              {/* Top breadcrumb + Prev/Next */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => selectCategoryTab(selectedMonster.type)}
                  onMouseEnter={() => playUiHover()}
                  className="inline-flex items-center gap-2 text-xs font-heading uppercase tracking-[0.14em] text-slate-400 hover:text-primary transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver a {CATEGORY_BY_KEY.get(selectedMonster.type)?.label || selectedMonster.type_es}
                </button>

                <div className="flex items-center gap-2">
                  {isVisualEditMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          playUiClick();
                          setEditingMonster(selectedMonster);
                          setCreatorOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/35 bg-primary/15 text-xs font-heading uppercase tracking-wider text-primary hover:bg-primary/25 transition-all"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      {(selectedMonster.isCustom || selectedMonster.source === "CDD") && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomMonster(selectedMonster)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/35 bg-red-500/10 text-xs font-heading uppercase tracking-wider text-red-300 hover:bg-red-500/20 transition-all"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Eliminar
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    disabled={!prevMonster}
                    onClick={() => prevMonster && openMonster(prevMonster)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-[#0b111b]/80 text-xs text-slate-300 hover:border-primary/40 hover:text-primary disabled:opacity-35 disabled:pointer-events-none transition-all"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline max-w-[140px] truncate">
                      {prevMonster?.name_es || "Anterior"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextMonster}
                    onClick={() => nextMonster && openMonster(nextMonster)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-[#0b111b]/80 text-xs text-slate-300 hover:border-primary/40 hover:text-primary disabled:opacity-35 disabled:pointer-events-none transition-all"
                  >
                    <span className="hidden sm:inline max-w-[140px] truncate">
                      {nextMonster?.name_es || "Siguiente"}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Main Translucent Bestiary Plate */}
              <div className="rounded-2xl border border-primary/20 bg-[#0a101b]/90 backdrop-blur-md shadow-2xl shadow-black/50 overflow-hidden">
                {/* Creature Title Header */}
                <div className="px-6 sm:px-10 pt-8 pb-6 border-b border-white/10 text-center bg-gradient-to-b from-primary/[0.06] to-transparent">
                  <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1 rounded-full border border-primary/25 bg-primary/10 text-primary text-[11px] font-heading uppercase tracking-[0.18em] mb-3">
                    <span>{selectedMonster.type_es}</span>
                    <span className="opacity-40">·</span>
                    <span>VD {formatCR(selectedMonster.cr)}</span>
                    <span className="opacity-40">·</span>
                    <span>{selectedMonster.xp.toLocaleString("es-ES")} PX</span>
                    {selectedMonster.source_name && (
                      <>
                        <span className="opacity-40">·</span>
                        <span className="text-slate-200">{selectedMonster.source_name}</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-semibold uppercase tracking-[0.1em] text-slate-50">
                    {detailNameEs}
                  </h2>

                  <p className="mt-2 text-sm text-slate-400">
                    {selectedMonster.name_es !== selectedMonster.name && (
                      <span className="italic text-slate-500 mr-2">({selectedMonster.name})</span>
                    )}
                    <span>
                      {selectedMonster.type_es} {selectedMonster.size_es.toLowerCase()}
                      {selectedMonster.subtype ? ` (${selectedMonster.subtype})` : ""},{" "}
                      {selectedMonster.alignment_es.toLowerCase()}
                    </span>
                  </p>
                </div>

                {/* 2-Column Magazine + Statblock Body */}
                <div className="p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* LEFT COLUMN: Framed Illustration + Vitals + 6 Ability Scores */}
                  <div className="lg:col-span-5 space-y-6">
                    {/* Framed Portrait */}
                    <div className="relative rounded-xl overflow-hidden border-2 border-primary/25 bg-[#070c15] shadow-lg shadow-black/60">
                      <MonsterPortrait
                        src={selectedMonster.image_url}
                        fallbackSrc={selectedMonster.fallback_image_url}
                        alt={selectedMonster.name_es}
                        className="w-full aspect-[4/3] object-contain bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.09),#070c15_75%)] p-3 drop-shadow-[0_12px_24px_rgba(0,0,0,0.7)]"
                        fallbackSize="h-16 w-16"
                      />
                    </div>

                    {/* Combat Vitals */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-white/10 bg-[#0d1524]/80 p-3.5 text-center">
                        <Shield className="h-4 w-4 text-primary mx-auto mb-1" />
                        <div className="text-xl font-heading font-bold text-slate-100">
                          {selectedMonster.ac}
                        </div>
                        <div className="text-[10px] font-heading uppercase tracking-[0.14em] text-slate-400">
                          CA
                        </div>
                        {selectedMonster.ac_desc && (
                          <div className="mt-0.5 text-[10px] text-slate-500 truncate">
                            {selectedMonster.ac_desc}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-white/10 bg-[#0d1524]/80 p-3.5 text-center">
                        <Heart className="h-4 w-4 text-primary mx-auto mb-1" />
                        <div className="text-xl font-heading font-bold text-slate-100">
                          {selectedMonster.hp}
                        </div>
                        <div className="text-[10px] font-heading uppercase tracking-[0.14em] text-slate-400">
                          PG
                        </div>
                        {selectedMonster.hp_roll && (
                          <div className="mt-0.5 text-[10px] text-slate-500 truncate">
                            {selectedMonster.hp_roll}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-white/10 bg-[#0d1524]/80 p-3.5 text-center">
                        <Crown className="h-4 w-4 text-primary mx-auto mb-1" />
                        <div className="text-xl font-heading font-bold text-slate-100">
                          {formatCR(selectedMonster.cr)}
                        </div>
                        <div className="text-[10px] font-heading uppercase tracking-[0.14em] text-slate-400">
                          Desafío
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500 truncate">
                          {selectedMonster.xp.toLocaleString("es-ES")} PX
                        </div>
                      </div>
                    </div>

                    {/* Speed Bar */}
                    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0d1524]/70 px-4 py-3 text-xs text-slate-300">
                      <Footprints className="h-4 w-4 text-primary shrink-0" />
                      <div>
                        <span className="font-heading uppercase tracking-wider text-[10px] text-slate-400 block">
                          Velocidad
                        </span>
                        <span>{selectedMonster.speed_es}</span>
                      </div>
                    </div>

                    {/* 6 Ability Scores */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-2.5">
                      {[
                        { label: "FUE", val: selectedMonster.str },
                        { label: "DES", val: selectedMonster.dex },
                        { label: "CON", val: selectedMonster.con },
                        { label: "INT", val: selectedMonster.int },
                        { label: "SAB", val: selectedMonster.wis },
                        { label: "CAR", val: selectedMonster.cha },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl border border-primary/15 bg-[#080f1c] py-2.5 px-2 text-center"
                        >
                          <div className="text-[10px] font-heading uppercase tracking-[0.16em] text-primary/80">
                            {stat.label}
                          </div>
                          <div className="text-lg font-heading font-semibold text-slate-100 mt-0.5">
                            {stat.val}
                          </div>
                          <div className="text-xs font-medium text-slate-400">
                            ({formatMod(stat.val)})
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Creature Lore Panel directly beneath the 6 ability scores */}
                    {detailLore && (
                      <section className="rounded-xl border border-primary/15 bg-[#080f1c]/90 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-primary/15 pb-2">
                          <h3 className="flex items-center gap-2 font-heading text-xs uppercase tracking-[0.18em] text-primary">
                            <BookOpen className="h-3.5 w-3.5" />
                            Trasfondo y Lore
                          </h3>
                          {translatingIndex === selectedMonster.index && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-primary/80">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Traduciendo…
                            </span>
                          )}
                        </div>
                        <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                          {detailLore
                            .split(/\n{2,}/)
                            .filter((p) => p.trim().length > 0)
                            .map((para, idx) => (
                              <p key={idx}>{renderFormattedText(para.trim())}</p>
                            ))}
                        </div>
                      </section>
                    )}
                  </div>

                  {/* RIGHT COLUMN: Attributes + Lore + Traits + Actions + Legendary */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* Optional lore description */}
                    {selectedMonster.desc && (
                      <p className="text-sm sm:text-base leading-relaxed text-slate-300 border-l-2 border-primary/40 pl-4 italic">
                        {selectedMonster.desc}
                      </p>
                    )}

                    {/* Combat Traits & Senses */}
                    <div className="rounded-xl border border-white/10 bg-[#0d1524]/60 p-4 sm:p-5 space-y-2.5 text-sm">
                      {selectedMonster.saves_es.length > 0 && (
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90">
                            Tiradas de salvación:
                          </span>
                          <span className="text-slate-300">{selectedMonster.saves_es.join(", ")}</span>
                        </div>
                      )}
                      {selectedMonster.skills_es.length > 0 && (
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90">
                            Habilidades:
                          </span>
                          <span className="text-slate-300">{selectedMonster.skills_es.join(", ")}</span>
                        </div>
                      )}
                      {selectedMonster.vulnerabilities_es.length > 0 && (
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-heading text-xs uppercase tracking-wider text-amber-400/90">
                            Vulnerabilidades al daño:
                          </span>
                          <span className="text-slate-300">
                            {selectedMonster.vulnerabilities_es.join(", ")}
                          </span>
                        </div>
                      )}
                      {selectedMonster.resistances_es.length > 0 && (
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90">
                            Resistencias al daño:
                          </span>
                          <span className="text-slate-300">
                            {selectedMonster.resistances_es.join(", ")}
                          </span>
                        </div>
                      )}
                      {selectedMonster.immunities_es.length > 0 && (
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90">
                            Inmunidades al daño:
                          </span>
                          <span className="text-slate-300">
                            {selectedMonster.immunities_es.join(", ")}
                          </span>
                        </div>
                      )}
                      {selectedMonster.condition_immunities_es.length > 0 && (
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90">
                            Inmunidades a estados:
                          </span>
                          <span className="text-slate-300">
                            {selectedMonster.condition_immunities_es.join(", ")}
                          </span>
                        </div>
                      )}
                      {selectedMonster.senses_es && (
                        <div className="flex items-start gap-2">
                          <Eye className="h-4 w-4 text-primary/80 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-heading text-xs uppercase tracking-wider text-primary/90 mr-1.5">
                              Sentidos:
                            </span>
                            <span className="text-slate-300">{selectedMonster.senses_es}</span>
                          </div>
                        </div>
                      )}
                      <div className="flex items-start gap-2">
                        <Languages className="h-4 w-4 text-primary/80 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90 mr-1.5">
                            Idiomas:
                          </span>
                          <span className="text-slate-300">{selectedMonster.languages_es}</span>
                        </div>
                      </div>
                      {selectedMonster.environment_es && selectedMonster.environment_es.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="font-heading text-xs uppercase tracking-wider text-primary/90 mr-1">
                            Hábitat:
                          </span>
                          {selectedMonster.environment_es.map((env) => (
                            <span
                              key={env}
                              className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-[11px] text-slate-300"
                            >
                              {env}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Translation status indicator */}
                    {translatingIndex === selectedMonster.index && (
                      <div className="flex justify-end">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/20 bg-primary/10 text-[11px] font-heading uppercase tracking-wider text-primary">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Traduciendo ficha al castellano…
                        </span>
                      </div>
                    )}

                    {/* Special Abilities */}
                    {detailSpecialAbilities.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="flex items-center gap-2 font-heading text-sm uppercase tracking-[0.18em] text-primary border-b border-primary/20 pb-2">
                          <Sparkles className="h-4 w-4" />
                          Rasgos Especiales
                        </h3>
                        <div className="space-y-3">
                          {detailSpecialAbilities.map((ab, i) => (
                            <div key={i} className="text-sm leading-relaxed text-slate-300">
                              <span className="font-semibold text-slate-100">{ab.name}. </span>
                              <span>{renderFormattedText(ab.desc)}</span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Actions */}
                    {detailActions.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="flex items-center gap-2 font-heading text-sm uppercase tracking-[0.18em] text-primary border-b border-primary/20 pb-2">
                          <Swords className="h-4 w-4" />
                          Acciones
                        </h3>
                        <div className="space-y-3">
                          {detailActions.map((act, i) => (
                            <div key={i} className="text-sm leading-relaxed text-slate-300">
                              <span className="font-semibold text-slate-100">{act.name}. </span>
                              <span>{renderFormattedText(act.desc)}</span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Bonus Actions (D&D 5.5e / 2024) */}
                    {detailBonusActions.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="flex items-center gap-2 font-heading text-sm uppercase tracking-[0.18em] text-primary border-b border-primary/20 pb-2">
                          <Sparkles className="h-4 w-4" />
                          Acciones Adicionales
                        </h3>
                        <div className="space-y-3">
                          {detailBonusActions.map((ba, i) => (
                            <div key={i} className="text-sm leading-relaxed text-slate-300">
                              <span className="font-semibold text-slate-100">{ba.name}. </span>
                              <span>{renderFormattedText(ba.desc)}</span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Reactions */}
                    {detailReactions.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="flex items-center gap-2 font-heading text-sm uppercase tracking-[0.18em] text-primary border-b border-primary/20 pb-2">
                          <Flame className="h-4 w-4" />
                          Reacciones
                        </h3>
                        <div className="space-y-3">
                          {detailReactions.map((r, i) => (
                            <div key={i} className="text-sm leading-relaxed text-slate-300">
                              <span className="font-semibold text-slate-100">{r.name}. </span>
                              <span>{renderFormattedText(r.desc)}</span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Legendary Actions */}
                    {detailLegendaryActions.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="flex items-center gap-2 font-heading text-sm uppercase tracking-[0.18em] text-primary border-b border-primary/20 pb-2">
                          <Crown className="h-4 w-4" />
                          Acciones Legendarias
                        </h3>
                        <div className="space-y-3">
                          {detailLegendaryActions.map((la, i) => (
                            <div key={i} className="text-sm leading-relaxed text-slate-300">
                              <span className="font-semibold text-slate-100">{la.name}. </span>
                              <span>{renderFormattedText(la.desc)}</span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                </div>
              </div>

              {/* Related Creatures Shelf */}
              {relatedMonsters.length > 0 && (
                <section className="space-y-4">
                  <h3 className="font-heading text-xs uppercase tracking-[0.22em] text-slate-400">
                    Criaturas emparentadas
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {relatedMonsters.map((rel) => (
                      <button
                        key={rel.index}
                        type="button"
                        onClick={() => openMonster(rel)}
                        onMouseEnter={() => playUiHover()}
                        className="group text-left rounded-xl border border-white/10 bg-[#0b111b]/85 hover:border-primary/40 overflow-hidden transition-all"
                      >
                        <div className="aspect-[4/3] bg-[#070c15] overflow-hidden relative">
                          <MonsterPortrait
                            src={rel.image_url}
                            fallbackSrc={rel.fallback_image_url}
                            alt={rel.name_es}
                            className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
                            fallbackSize="h-9 w-9"
                          />
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#05080f]/85 border border-primary/25 text-[10px] font-heading text-primary">
                            VD {formatCR(rel.cr)}
                          </span>
                        </div>
                        <div className="p-3">
                          <p className="font-heading text-xs uppercase tracking-wider text-slate-100 group-hover:text-primary underline decoration-primary/30 underline-offset-4 truncate transition-colors">
                            {rel.name_es}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            {rel.size_es} · CA {rel.ac} · PG {rel.hp}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </motion.article>
          </AnimatePresence>
        ) : !isShowingGrid ? (
          /* =====================================================================
             INICIO — VISUAL CATEGORY SHOWCASE (inspired by Viaje a Nadsgar Home)
             ===================================================================== */
          <motion.div
            key="bestiary-home"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-8"
          >
            {/* Intro Plate + Quick Search */}
            <div className="rounded-2xl border border-primary/15 bg-[#0a101b]/80 backdrop-blur-md p-6 sm:p-8 text-center max-w-4xl mx-auto">
              <p className="text-sm sm:text-base leading-relaxed text-slate-300">
                Bienvenido al <span className="text-primary font-medium">Bestiario Oficial de la Dracopedia</span>.
                Aquí descansan catalogadas todas las criaturas oficiales de <span className="text-slate-100">Dungeons &amp; Dragons 5e y 5.5e</span> incluyendo todos los libros de expansión y aventuras oficiales,
                clasificadas por familia para facilitar la consulta durante las campañas de Kaliria y Caldo de Dragón.
                Selecciona una familia o busca cualquier criatura directamente por su nombre o libro.
              </p>

              {/* Dual Search Bars: 1) Normal Search (on Enter / Button) + 2) Tarot AI Semantic Search */}
              <div className="mt-6 max-w-2xl mx-auto space-y-3">
                {/* 1. Normal Search (submits on Enter or button — no jumping on first letter!) */}
                <form onSubmit={handleNormalSearchSubmit} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Buscar por nombre o libro (ej. Vecna, Tiamat, Contemplador, Dragón rojo…)"
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#050911] border border-white/10 focus:border-primary/50 focus:outline-none text-sm text-slate-100 placeholder:text-slate-500 transition-colors"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={handleClearNormalSearch}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="shrink-0 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-heading uppercase tracking-[0.14em] text-slate-200 transition-colors"
                  >
                    Buscar
                  </button>
                </form>

                {/* 2. Tarot AI Semantic Search */}
                <form onSubmit={handleTarotAISearch} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <Sparkles className="h-4 w-4 text-primary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={aiSearchInput}
                      onChange={(e) => setAiSearchInput(e.target.value)}
                      placeholder="Buscar con Tarot AI: ej. un dragón que le guste la magia y viva bajo el mar o en costas…"
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#071120] border border-primary/30 focus:border-primary/70 focus:outline-none text-sm text-slate-100 placeholder:text-slate-400/80 transition-colors shadow-inner shadow-primary/5"
                    />
                    {aiSearchInput && !aiSearchLoading && (
                      <button
                        type="button"
                        onClick={() => {
                          setAiSearchInput("");
                          setAiSearchResponse(null);
                          setAiSearchError(null);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={aiSearchLoading || aiSearchInput.trim().length < 3}
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary/20 hover:bg-primary/30 border border-primary/45 text-xs font-heading uppercase tracking-[0.14em] text-primary transition-colors disabled:opacity-45 disabled:pointer-events-none"
                  >
                    {aiSearchLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analizando…
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-3.5 w-3.5" />
                        Tarot AI
                      </>
                    )}
                  </button>
                </form>

                {aiSearchError && (
                  <p className="text-xs text-red-400 text-left px-1">{aiSearchError}</p>
                )}
              </div>
            </div>

            {/* Tarot AI Semantic Search Results Showcase */}
            {aiSearchResponse && (
              <section className="rounded-2xl border border-primary/30 bg-[#08101e]/95 p-5 sm:p-6 space-y-5 shadow-xl shadow-black/40">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-primary/15 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-2 text-[11px] font-heading uppercase tracking-[0.2em] text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                      Búsqueda Semántica · Tarot AI
                    </div>
                    <h2 className="mt-1 font-heading text-lg sm:text-xl text-slate-100">
                      «{aiSearchResponse.query}»
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-slate-400">
                      {renderFormattedText(aiSearchResponse.summary)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      setAiSearchResponse(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 hover:border-primary/40 text-xs text-slate-300 hover:text-primary transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cerrar resultados IA
                  </button>
                </div>

                {aiSearchResponse.results.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-6">
                    Tarot AI no encontró coincidencias exactas. Prueba reformulando la descripción.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {aiSearchResponse.results.map((item) => {
                      const m = monsterByIndex.get(item.index);
                      if (!m) return null;
                      return (
                        <button
                          key={m.index}
                          type="button"
                          onClick={() => openMonster(m)}
                          onMouseEnter={() => playUiHover()}
                          className="group flex flex-col text-left rounded-xl border border-primary/20 bg-[#0b1424]/90 hover:border-primary/60 overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                        >
                          <div className="flex items-center gap-3.5 p-3.5 border-b border-white/5">
                            <div className="w-16 h-16 rounded-lg bg-[#060b14] border border-white/10 overflow-hidden shrink-0">
                              <MonsterPortrait
                                src={m.image_url}
                                fallbackSrc={m.fallback_image_url}
                                alt={m.name_es}
                                className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform"
                                fallbackSize="h-6 w-6"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-heading text-xs sm:text-sm uppercase tracking-wider text-slate-100 group-hover:text-primary truncate">
                                  {m.name_es}
                                </h3>
                                <span className="shrink-0 px-1.5 py-0.5 rounded bg-primary/15 border border-primary/30 text-[10px] font-heading text-primary">
                                  {item.match_score}%
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-400 truncate">
                                {m.type_es} · VD {formatCR(m.cr)} · {m.source || "D&D"}
                              </p>
                            </div>
                          </div>
                          <p className="p-3.5 text-xs leading-relaxed text-slate-300 flex-1">
                            {renderFormattedText(item.reason)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 4-Column Visual Category Grid (Signature Reference Site Layout) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {BESTIARY_CATEGORIES.map((cat) => {
                const count = countsByType[cat.key] || 0;
                const featured = monsterByIndex.get(cat.featuredIndex);
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => selectCategoryTab(cat.key)}
                    onMouseEnter={() => playUiHover()}
                    className="group relative flex flex-col text-left rounded-2xl border border-white/10 bg-[#0a101b]/90 hover:border-primary/45 overflow-hidden transition-all duration-300 hover:-translate-y-1 shadow-lg shadow-black/40"
                  >
                    {/* Underlined Category Title above Artwork (Classic Reference Vibe) */}
                    <div className="px-4 pt-4 pb-2.5 flex items-center justify-between gap-2 border-b border-white/5">
                      <h2 className="min-w-0 truncate font-heading text-xs sm:text-sm uppercase tracking-[0.11em] text-slate-100 group-hover:text-primary underline decoration-primary/40 underline-offset-4 transition-colors">
                        {cat.label}
                      </h2>
                      <span className="shrink-0 text-[11px] font-heading text-primary/80 bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
                        {count}
                      </span>
                    </div>

                    {/* Portrait Artwork */}
                    <div className="relative aspect-[4/3] w-full bg-[#060b14] overflow-hidden">
                      <div
                        className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${cat.accent} opacity-50 group-hover:opacity-80 transition-opacity`}
                      />
                      <MonsterPortrait
                        src={featured?.image_url}
                        alt={cat.label}
                        className="w-full h-full object-contain p-3 drop-shadow-[0_10px_20px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform duration-500"
                        fallbackSize="h-12 w-12"
                      />
                    </div>

                    {/* Description */}
                    <div className="p-4 flex-1 flex flex-col justify-between bg-[#080e18]">
                      <p className="text-xs leading-relaxed text-slate-400 line-clamp-3">
                        {cat.description}
                      </p>
                      <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-heading uppercase tracking-wider text-primary/80 group-hover:text-primary">
                        Explorar familia
                        <ChevronRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          /* =====================================================================
             CATEGORY / ALL CREATURES 4-COLUMN GRID VIEW
             ===================================================================== */
          <motion.div
            key={`grid-${activeTab}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {/* Category Heading & Intro */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-semibold uppercase tracking-[0.12em] text-primary">
                  {activeCategoryMeta
                    ? activeCategoryMeta.label
                    : searchQuery.trim()
                    ? `Resultados: "${searchQuery.trim()}"`
                    : "Todas las Criaturas"}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
                  {activeCategoryMeta
                    ? activeCategoryMeta.description
                    : "Catálogo completo de criaturas oficiales de D&D 5e ordenadas alfabéticamente o por Valor de Desafío."}
                </p>
              </div>
              <div className="text-xs font-heading uppercase tracking-[0.16em] text-slate-400 shrink-0">
                {filteredMonsters.length}{" "}
                {filteredMonsters.length === 1 ? "criatura" : "criaturas"}
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="rounded-xl border border-white/10 bg-[#0a101b]/85 p-3.5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
              {/* Search (submits on Enter or button) */}
              <form onSubmit={handleNormalSearchSubmit} className="flex items-center gap-2 flex-1">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Filtrar por nombre o libro y pulsar Enter…"
                    className="w-full pl-9 pr-8 py-2 rounded-lg bg-[#050911] border border-white/10 focus:border-primary/50 focus:outline-none text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={handleClearNormalSearch}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="shrink-0 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-heading uppercase tracking-wider text-slate-200 transition-colors"
                >
                  Buscar
                </button>
              </form>

              {/* CR Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-slate-500 text-xs mr-1">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </div>
                <select
                  value={crTier}
                  onChange={(e) => {
                    playUiClick();
                    setCrTier(e.target.value);
                  }}
                  aria-label="Filtrar por Valor de Desafío"
                  className="px-3 py-2 rounded-lg bg-[#050911] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none"
                >
                  {CR_TIERS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>

                {/* Edition Filter */}
                <select
                  value={editionFilter}
                  onChange={(e) => {
                    playUiClick();
                    setEditionFilter(e.target.value as any);
                  }}
                  aria-label="Filtrar por Edición"
                  className="px-3 py-2 rounded-lg bg-[#050911] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none"
                >
                  <option value="all">5e + 5.5e</option>
                  <option value="5.5e">Solo 5.5e (2024+)</option>
                  <option value="5e">Solo 5e</option>
                </select>

                {/* Expansion Book Filter */}
                <select
                  value={bookFilter}
                  onChange={(e) => {
                    playUiClick();
                    setBookFilter(e.target.value);
                  }}
                  aria-label="Filtrar por Libro o Expansión"
                  className="px-3 py-2 rounded-lg bg-[#050911] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none max-w-[220px]"
                >
                  <option value="all">Todos los libros ({availableBooks.length})</option>
                  {availableBooks.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name} ({b.count})
                    </option>
                  ))}
                </select>

                {/* Size Filter */}
                <select
                  value={sizeFilter}
                  onChange={(e) => {
                    playUiClick();
                    setSizeFilter(e.target.value);
                  }}
                  aria-label="Filtrar por Tamaño"
                  className="px-3 py-2 rounded-lg bg-[#050911] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none"
                >
                  <option value="all">Todos los tamaños</option>
                  {SIZES_ES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                {/* Sort */}
                <select
                  value={sortBy}
                  onChange={(e) => {
                    playUiClick();
                    setSortBy(e.target.value as any);
                  }}
                  aria-label="Ordenar criaturas"
                  className="px-3 py-2 rounded-lg bg-[#050911] border border-white/10 text-xs text-slate-200 focus:border-primary/50 focus:outline-none"
                >
                  <option value="name">Orden: A – Z</option>
                  <option value="cr-asc">Orden: VD Ascendente</option>
                  <option value="cr-desc">Orden: VD Descendente</option>
                </select>

                {(searchQuery || crTier !== "all" || sizeFilter !== "all" || editionFilter !== "all" || bookFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      setSearchInput("");
                      setSearchQuery("");
                      setCrTier("all");
                      setSizeFilter("all");
                      setEditionFilter("all");
                      setBookFilter("all");
                    }}
                    className="px-2.5 py-2 rounded-lg border border-primary/25 text-xs text-primary hover:bg-primary/10 transition-colors"
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            {/* 4-Column Creature Card Grid */}
            {filteredMonsters.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0a101b]/70 py-16 text-center space-y-3">
                <BookOpen className="h-8 w-8 text-slate-600 mx-auto" />
                <p className="text-sm text-slate-400">
                  No se encontraron criaturas con esos criterios.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCrTier("all");
                    setSizeFilter("all");
                  }}
                  className="px-4 py-1.5 rounded-lg bg-primary/15 border border-primary/30 text-xs font-heading uppercase tracking-wider text-primary hover:bg-primary/25 transition-colors"
                >
                  Ver todas en esta sección
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                  {displayedMonsters.map((m) => (
                    <button
                      key={m.index}
                      type="button"
                      onClick={() => openMonster(m)}
                      onMouseEnter={() => playUiHover()}
                      className="group flex flex-col text-left rounded-2xl border border-white/10 bg-[#0a101b]/90 hover:border-primary/45 overflow-hidden transition-all duration-300 hover:-translate-y-1 shadow-lg shadow-black/40"
                    >
                      {/* Underlined Creature Name Top (Reference Site Signature) */}
                      <div className="px-4 pt-3.5 pb-2 border-b border-white/5 flex items-baseline justify-between gap-2">
                        <h3 className="min-w-0 font-heading text-xs sm:text-sm uppercase tracking-[0.1em] text-slate-100 group-hover:text-primary underline decoration-primary/35 underline-offset-4 truncate transition-colors">
                          {m.name_es}
                        </h3>
                        <span className="shrink-0 text-[10px] font-heading uppercase tracking-wider text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded">
                          VD {formatCR(m.cr)}
                        </span>
                      </div>

                      {/* Portrait */}
                      <div className="relative aspect-[4/3] w-full bg-[#060b14] overflow-hidden">
                        <MonsterPortrait
                          src={m.image_url}
                          fallbackSrc={m.fallback_image_url}
                          alt={m.name_es}
                          className="w-full h-full object-contain p-2.5 drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform duration-500"
                          fallbackSize="h-10 w-10"
                        />
                        {m.source && (
                          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-[#05080f]/80 border border-white/10 text-[9px] font-heading uppercase tracking-wider text-slate-400">
                            {m.source}
                          </span>
                        )}
                      </div>

                      {/* Footer Meta */}
                      <div className="px-4 py-2.5 bg-[#080e18] border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="truncate">
                          {m.type_es} · {m.size_es}
                        </span>
                        <span className="shrink-0 text-slate-500 font-medium">
                          CA {m.ac} · PG {m.hp}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Progressive Load More Bar */}
                {filteredMonsters.length > visibleCount && (
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        playUiClick();
                        setVisibleCount((c) => c + 48);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-primary/15 border border-primary/35 hover:bg-primary/25 text-xs font-heading uppercase tracking-[0.16em] text-primary transition-colors"
                    >
                      Cargar más criaturas ({visibleCount} de {filteredMonsters.length.toLocaleString("es-ES")})
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </main>

      {/* Secret Edit Mode: Create / Edit Monster Modal (Manual + Tarot AI) */}
      <BestiaryCreatorModal
        isOpen={creatorOpen}
        onClose={() => {
          setCreatorOpen(false);
          setEditingMonster(null);
        }}
        onSaveMonster={handleSaveCustomMonster}
        editingMonster={editingMonster}
      />
    </div>
  );
}

export default BestiaryView;
