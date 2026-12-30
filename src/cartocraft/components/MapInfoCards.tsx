import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { X, Compass, BookOpen, ScrollText, ArrowUpRight, GripHorizontal, Skull } from "lucide-react";
import { Map as CartoMap, Marker } from "../types";
import { MapScaleInfo } from "../utils/travelPlanner";
import { getMonstersForMap, ThreatTier } from "../utils/zoneBestiary";

const THREAT_BADGE_STYLES: Record<ThreatTier, string> = {
  Bajo: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Medio: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Alto: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  Jefe: "bg-rose-500/20 text-rose-300 border-rose-500/40",
};

interface WikiArticleRecord {
  id?: string;
  slug?: string;
  title?: string;
  category?: string;
  summary?: string;
  content?: string;
  infobox?: Record<string, string>;
  tags?: string[];
  image_url?: string;
  filters?: {
    continente?: string[];
    plano?: string[];
    criatura?: string[];
  };
}

interface MapInfoCardsProps {
  isOpen: boolean;
  activeMap: CartoMap | null;
  allMaps: CartoMap[];
  markers: Marker[];
  mapScale: MapScaleInfo;
  onNavigateToMap: (mapId: string) => void;
  onSelectMarker: (marker: Marker) => void;
  onAllDismissed: () => void;
}

function normalizeText(raw: string): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function cleanWikiText(raw: string): string {
  return (raw || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[*_#`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWholeWord(haystack: string, needle: string): boolean {
  if (!needle || needle.length < 3) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`, "i");
  return re.test(haystack);
}

/**
 * Distinguishes articles belonging to Drangleic Alternativo (Avalon)
 * such as Morgana and Gravatax from Kaliria's original Drangleic.
 */
function isAltDrangleicArticle(article: WikiArticleRecord): boolean {
  const titleNorm = normalizeText(article.title || "");
  if (titleNorm.includes("drangleic alternativ") || titleNorm === "morgana" || titleNorm.includes("gravatax")) {
    return true;
  }
  const textNorm = normalizeText(`${article.summary || ""} ${(article.content || "").slice(0, 1800)}`);
  return (
    /drangleic\s+alternativ[oa]/.test(textNorm) ||
    /version\s+alternativa\s+de\s+drangleic/.test(textNorm)
  );
}

const MAP_WIKI_ALIASES: Record<string, string[]> = {
  "mundo conocido": ["planos", "kaliria", "aeros", "avalon"],
  "planos interiores": ["planos", "plano del fuego", "plano del polvo"],
  "semiplano del polvo": ["plano del polvo"],
  "quasiplano forestal": ["feywild", "planos"],
  "svartalnheim": ["glimmerstone", "svartal", "gran reino enano de thorin"],
  "kaanil": ["las islas de kaanil", "kaanil nah"],
  "laberinto de cristal": ["laberinto de cristales"],
  "el santa maria": ["el santa maria"],
  "lothric/lordran": ["lothric", "lordran"],
  "zona de drangleic": ["drangleic"],
  "drangleic alternativo": ["drangleic alternativo"],
  "ciudad drangleic alternativo": ["drangleic alternativo"],
  "castillo de drangleic 1": ["drangleic"],
  "palacio dranglric 2": ["drangleic"],
  "bastion de la guardia de drangleic": ["drangleic"],
  "alcantarillas de lothric": ["lothric"],
  "castillo de lothric": ["lothric"],
  "granjas de boletaria": ["boletaria"],
  "svartal inferior": ["svartal"],
  "iglesia luna oscura svartal": ["svartal"],
};

function extractBestExcerpt(article: WikiArticleRecord, maxChars = 230): string {
  const sum = cleanWikiText(article.summary || "");
  const body = cleanWikiText(article.content || "");
  const source = sum.length >= 45 ? sum : body || sum;
  if (!source) return "";
  if (source.length <= maxChars) return source;
  const cut = source.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 110 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function extractInfoboxPairs(article: WikiArticleRecord): Array<{ label: string; value: string }> {
  const raw = article.infobox;
  if (!raw || typeof raw !== "object") return [];
  const skip = new Set(["nombre", "categoria", "categoría", "descripción", "descripcion", "imagen", "image"]);
  const out: Array<{ label: string; value: string }> = [];
  for (const [k, v] of Object.entries(raw)) {
    if (skip.has(normalizeText(k))) continue;
    const val = cleanWikiText(String(v || ""));
    if (!val || val.length < 2) continue;
    out.push({
      label: k.trim(),
      value: val.length > 86 ? `${val.slice(0, 83).trim()}…` : val,
    });
    if (out.length >= 4) break;
  }
  return out;
}

// Separate independent popup anchors around the map edges (keeps map center unobstructed!)
const POPUP_SLOTS: Array<{
  posClass: string;
  initial: { opacity: number; x: number; y: number; scale: number };
  exit: { opacity: number; x: number; y: number; scale: number };
}> = [
  {
    // Popup 1: Top-left
    posClass: "fixed top-[4.6rem] left-4 sm:left-6",
    initial: { opacity: 0, x: -24, y: -12, scale: 0.94 },
    exit: { opacity: 0, x: -28, y: -10, scale: 0.9 },
  },
  {
    // Popup 2: Top-right (Monstruos de la zona)
    posClass: "fixed top-[4.6rem] right-4 sm:right-6",
    initial: { opacity: 0, x: 24, y: -12, scale: 0.94 },
    exit: { opacity: 0, x: 28, y: -10, scale: 0.9 },
  },
  {
    // Popup 3: Bottom-left
    posClass: "fixed bottom-5 left-4 sm:left-6",
    initial: { opacity: 0, x: -24, y: 16, scale: 0.94 },
    exit: { opacity: 0, x: -28, y: 16, scale: 0.9 },
  },
  {
    // Popup 4: Bottom-right
    posClass: "fixed bottom-5 right-4 sm:right-6",
    initial: { opacity: 0, x: 24, y: 16, scale: 0.94 },
    exit: { opacity: 0, x: 28, y: 16, scale: 0.9 },
  },
];

export default function MapInfoCards({
  isOpen,
  activeMap,
  allMaps,
  mapScale,
  onNavigateToMap,
  onAllDismissed,
}: MapInfoCardsProps) {
  const navigate = useNavigate();
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [wikiArticles, setWikiArticles] = useState<WikiArticleRecord[]>([]);

  useEffect(() => {
    if (isOpen) {
      setDismissedIds([]);
    }
  }, [isOpen, activeMap?.id]);

  useEffect(() => {
    if (!isOpen || wikiArticles.length > 0) return;
    fetch("/data/articles.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.articles)
          ? data.articles
          : [];
        if (list.length > 0) setWikiArticles(list);
      })
      .catch(() => {
        // ignore if offline
      });
  }, [isOpen, wikiArticles.length]);

  const parentMap = useMemo(
    () => (activeMap?.parent_map_id ? allMaps.find((m) => m.id === activeMap.parent_map_id) || null : null),
    [activeMap?.parent_map_id, allMaps]
  );

  const { primaryArticle, relatedArticles } = useMemo<{
    primaryArticle: WikiArticleRecord | null;
    relatedArticles: WikiArticleRecord[];
  }>(() => {
    if (!activeMap?.name || wikiArticles.length === 0) {
      return { primaryArticle: null, relatedArticles: [] };
    }

    const mapNorm = normalizeText(activeMap.name);
    const aliases = MAP_WIKI_ALIASES[mapNorm] || [];
    const isAltDrangleicMap = mapNorm.includes("drangleic alternativo");
    const isRegularDrangleicMap = mapNorm.includes("drangleic") && !isAltDrangleicMap;

    // 1. Exact title match
    let primary =
      wikiArticles.find((a) => normalizeText(a.title || "") === mapNorm) || null;

    // 2. Alias exact title match
    if (!primary && aliases.length > 0) {
      for (const alias of aliases) {
        const hit = wikiArticles.find((a) => normalizeText(a.title || "") === alias);
        if (hit) {
          primary = hit;
          break;
        }
      }
    }

    // 3. Whole-word title inclusion (safe: >= 5 chars, respecting Drangleic vs Drangleic Alternativo)
    if (!primary && mapNorm.length >= 5) {
      primary =
        wikiArticles.find((a) => {
          if (isRegularDrangleicMap && isAltDrangleicArticle(a)) return false;
          const t = normalizeText(a.title || "");
          return t.length >= 5 && (hasWholeWord(t, mapNorm) || hasWholeWord(mapNorm, t));
        }) || null;
    }

    const related: WikiArticleRecord[] = [];
    const seenIds = new Set<string>(primary?.id ? [primary.id] : []);

    // Special priority for Drangleic Alternativo (Avalon): ALWAYS surface Morgana & Gravatax first!
    if (isAltDrangleicMap) {
      const priorityAlt = wikiArticles.filter(
        (a) => !seenIds.has(a.id || a.title || "") && isAltDrangleicArticle(a)
      );
      for (const a of priorityAlt) {
        const key = a.id || a.title || "";
        seenIds.add(key);
        related.push(a);
        if (related.length >= 5) break;
      }
    }

    // Include alias exact articles (e.g., Kaliria, Aeros, Avalon for Mundo Conocido)
    for (const alias of aliases) {
      const hit = wikiArticles.find((a) => normalizeText(a.title || "") === alias);
      if (hit && !seenIds.has(hit.id || hit.title || "")) {
        seenIds.add(hit.id || hit.title || "");
        related.push(hit);
      }
    }

    const searchTerms = [
      ...(mapNorm.length >= 5 && mapNorm !== "mundo conocido" && mapNorm !== "planos interiores"
        ? [mapNorm]
        : []),
      ...aliases,
    ];

    if (related.length < 5 && searchTerms.length > 0) {
      for (const a of wikiArticles) {
        const key = a.id || a.title || "";
        if (!key || seenIds.has(key)) continue;

        // Strictly keep Morgana, Gravatax & other Drangleic Alternativo articles out of Kaliria's Drangleic
        if (isRegularDrangleicMap && isAltDrangleicArticle(a)) continue;

        const tNorm = normalizeText(a.title || "");
        const sNorm = normalizeText(`${a.summary || ""} ${(a.content || "").slice(0, 1400)}`);
        const matched = searchTerms.some(
          (term) => term.length >= 5 && (hasWholeWord(tNorm, term) || hasWholeWord(sNorm, term))
        );
        if (matched) {
          seenIds.add(key);
          related.push(a);
          if (related.length >= 5) break;
        }
      }
    }

    return { primaryArticle: primary, relatedArticles: related.slice(0, 5) };
  }, [activeMap?.name, wikiArticles]);

  const cards = useMemo(() => {
    if (!activeMap) return [];
    const list: Array<{
      id: string;
      eyebrow: string;
      title: string;
      accent: string;
      icon: React.ReactNode;
      body: React.ReactNode;
    }> = [];

    // Popup 1: Main Zone Lore (from Wiki)
    const wikiExcerpt = primaryArticle ? extractBestExcerpt(primaryArticle, 240) : "";
    const descriptionText =
      wikiExcerpt ||
      activeMap.description?.trim() ||
      (parentMap
        ? `Zona perteneciente a ${parentMap.name}. No hay un artículo exacto con este nombre en la Dragopedia todavía.`
        : "Atlas del mundo de Caldo de Dragón.");

    const primarySlug = primaryArticle?.slug || primaryArticle?.id;

    list.push({
      id: "lore",
      eyebrow: primaryArticle?.category
        ? `${primaryArticle.category} · ${mapScale.label}`
        : `${mapScale.label} · ${mapScale.widthLabel}`,
      title:
        primaryArticle && normalizeText(primaryArticle.title || "") === normalizeText(activeMap.name)
          ? primaryArticle.title || activeMap.name
          : activeMap.name,
      accent: "text-primary",
      icon: <Compass className="h-3.5 w-3.5 text-primary" strokeWidth={1.9} />,
      body: (
        <div className="space-y-2.5">
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">{descriptionText}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-muted-foreground/85">
              <span className="px-2 py-0.5 rounded-md bg-secondary/70 border border-border/60">
                {mapScale.widthLabel}
              </span>
              {parentMap && (
                <button
                  type="button"
                  onClick={() => onNavigateToMap(parentMap.id)}
                  className="px-2 py-0.5 rounded-md bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary transition-colors cursor-pointer"
                >
                  ↑ {parentMap.name}
                </button>
              )}
            </div>
            {primarySlug && (
              <button
                type="button"
                onClick={() => navigate(`/articulo/${encodeURIComponent(primarySlug)}`)}
                className="inline-flex items-center gap-1 text-[10px] font-heading font-semibold uppercase tracking-[0.14em] text-primary hover:text-foreground transition-colors cursor-pointer"
              >
                <span>Leer wiki</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      ),
    });

    // Popup 2: Zone Monsters & Creatures Bestiary (Top-Right)
    const zoneMonsters = getMonstersForMap(
      activeMap.name,
      parentMap?.name || null,
      wikiArticles
    );
    if (zoneMonsters.length > 0) {
      list.push({
        id: "monsters",
        eyebrow: "Bestiario de la zona",
        title: "Monstruos y criaturas",
        accent: "text-rose-300",
        icon: <Skull className="h-3.5 w-3.5 text-rose-300" strokeWidth={1.9} />,
        body: (
          <div className="space-y-1.5 max-h-[230px] overflow-y-auto pr-0.5">
            {zoneMonsters.map((m) => {
              const isClickable = Boolean(m.wikiSlug);
              const content = (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-foreground group-hover:text-rose-200 truncate transition-colors inline-flex items-center gap-1">
                      <span className="truncate">{m.name}</span>
                      {isClickable && (
                        <ArrowUpRight className="h-2.5 w-2.5 shrink-0 text-rose-300/80" />
                      )}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">
                        {m.type}
                      </span>
                      <span
                        className={`px-1.5 py-[1px] rounded text-[8.5px] font-mono uppercase tracking-wider border ${THREAT_BADGE_STYLES[m.threat]}`}
                      >
                        {m.threat}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground/85 leading-snug mt-0.5 line-clamp-2">
                    {m.note}
                  </p>
                </>
              );

              if (isClickable && m.wikiSlug) {
                return (
                  <button
                    key={m.name}
                    type="button"
                    onClick={() => navigate(`/articulo/${encodeURIComponent(m.wikiSlug!)}`)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-secondary/45 hover:bg-secondary/85 border border-border/60 hover:border-rose-400/40 transition-colors cursor-pointer group"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={m.name}
                  className="px-2.5 py-1.5 rounded-lg bg-secondary/35 border border-border/50 group"
                >
                  {content}
                </div>
              );
            })}
          </div>
        ),
      });
    }

    // Popup 3: Wiki Infobox Facts
    const infoboxPairs = primaryArticle ? extractInfoboxPairs(primaryArticle) : [];
    if (infoboxPairs.length > 0) {
      list.push({
        id: "facts",
        eyebrow: "Ficha de la Dragopedia",
        title: primaryArticle?.title || activeMap.name,
        accent: "text-amber-300",
        icon: <ScrollText className="h-3.5 w-3.5 text-amber-300" strokeWidth={1.9} />,
        body: (
          <dl className="space-y-1.5">
            {infoboxPairs.map((pair) => (
              <div
                key={pair.label}
                className="flex items-start justify-between gap-3 text-[11px] border-b border-border/40 pb-1 last:border-b-0 last:pb-0"
              >
                <dt className="text-muted-foreground/80 shrink-0 max-w-[44%] truncate">
                  {pair.label}
                </dt>
                <dd className="text-foreground/90 text-right leading-snug">{pair.value}</dd>
              </div>
            ))}
          </dl>
        ),
      });
    }

    // Popup 3: Related Wiki Articles
    if (relatedArticles.length > 0) {
      list.push({
        id: "related-wiki",
        eyebrow: "Archivos relacionados",
        title: "Artículos de la zona",
        accent: "text-emerald-300",
        icon: <BookOpen className="h-3.5 w-3.5 text-emerald-300" strokeWidth={1.9} />,
        body: (
          <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-0.5">
            {relatedArticles.map((art) => {
              const slug = art.slug || art.id;
              const mini = extractBestExcerpt(art, 86);
              return (
                <button
                  key={art.id || art.title}
                  type="button"
                  onClick={() => slug && navigate(`/articulo/${encodeURIComponent(slug)}`)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-secondary/45 hover:bg-secondary/85 border border-border/60 hover:border-primary/40 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-foreground group-hover:text-primary truncate transition-colors">
                      {art.title}
                    </span>
                    {art.category && (
                      <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground shrink-0">
                        {art.category}
                      </span>
                    )}
                  </div>
                  {mini && (
                    <p className="text-[10px] text-muted-foreground/85 line-clamp-1 mt-0.5">
                      {mini}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        ),
      });
    }

    return list;
  }, [activeMap, mapScale, parentMap, primaryArticle, relatedArticles, navigate, onNavigateToMap]);

  const visibleCards = cards.filter((c) => !dismissedIds.includes(c.id));

  const dismissCard = (id: string) => {
    setDismissedIds((prev) => {
      const next = [...prev, id];
      const remaining = cards.filter((c) => !next.includes(c.id));
      if (remaining.length === 0) {
        onAllDismissed();
      }
      return next;
    });
  };

  return (
    <AnimatePresence>
      {isOpen &&
        activeMap &&
        visibleCards.map((card, idx) => {
          const slot = POPUP_SLOTS[idx % POPUP_SLOTS.length];
          return (
            <motion.article
              key={`${activeMap.id}-${card.id}`}
              drag
              dragMomentum={false}
              initial={slot.initial}
              animate={{
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                transition: {
                  type: "spring",
                  stiffness: 340,
                  damping: 26,
                  delay: idx * 0.07,
                },
              }}
              exit={{
                ...slot.exit,
                transition: { duration: 0.2, ease: "easeIn" },
              }}
              className={`${slot.posClass} z-[42] w-[308px] max-w-[calc(100vw-2rem)] rounded-xl bg-card/92 backdrop-blur-xl border border-border/80 shadow-[0_18px_46px_rgba(0,0,0,0.58)] overflow-hidden text-foreground`}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

              <div className="p-3.5">
                <div className="flex items-start justify-between gap-2 mb-2 cursor-grab active:cursor-grabbing">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="mt-0.5 shrink-0">{card.icon}</span>
                    <div className="min-w-0">
                      <span
                        className={`block font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold truncate ${card.accent}`}
                      >
                        {card.eyebrow}
                      </span>
                      <h3 className="font-heading text-xs font-bold uppercase tracking-[0.1em] text-foreground truncate leading-snug mt-0.5">
                        {card.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <GripHorizontal className="h-3 w-3 text-muted-foreground/40 hidden sm:block" />
                    <motion.button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => dismissCard(card.id)}
                      whileHover={{ rotate: 90, scale: 1.12 }}
                      whileTap={{ scale: 0.88 }}
                      transition={{ type: "spring", stiffness: 420, damping: 20 }}
                      aria-label={`Cerrar tarjeta ${card.title}`}
                      title="Cerrar tarjeta"
                      className="w-6 h-6 rounded-full bg-secondary/50 hover:bg-secondary border border-border/70 hover:border-primary/40 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3 w-3" strokeWidth={2.2} />
                    </motion.button>
                  </div>
                </div>

                {card.body}
              </div>
            </motion.article>
          );
        })}
    </AnimatePresence>
  );
}
