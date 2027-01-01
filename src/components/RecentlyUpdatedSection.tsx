import React, { useMemo, useState, useRef, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUpRight, Clock, ChevronUp, ChevronDown } from "lucide-react";
import { playUiStep } from "../utils/uiSounds";
import { WikiArticle } from "../types";
import { getCategoryIcon, getCategoryColor } from "./Layout";
import { getSafeImageUrl, getProxiedFallbackUrl } from "../utils/imageUrl";
import { renderInlineMarkdown } from "../utils/inlineMarkdown";
import { getArticleExcerpt } from "../utils/articleExcerpt";
import { getRootCategoryForArticle } from "../utils/categoryHelper";
import { useCategories } from "../context/CategoryContext";
import { EditableText } from "./webbuilder/EditableText";

interface RecentlyUpdatedSectionProps {
  articles: WikiArticle[];
  excludeIds?: Set<string>;
  pageOffset?: number;
  disableEntranceAnimation?: boolean;
  /** Optional themed spotlight override for subsequent Home loop cycles */
  themeTitle?: string;
  filterCategories?: string[];
  actionLabel?: string;
  /** Flip bento so the 4-row ledger is on the left and the spotlight is on the right */
  mirrorLayout?: boolean;
}

function parseTimestamp(dateStr?: string): number {
  if (!dateStr) return 0;
  const t = Date.parse(dateStr);
  return Number.isNaN(t) ? 0 : t;
}

function formatUpdatedLabel(dateStr?: string): { short: string; full: string } {
  const ts = parseTimestamp(dateStr);
  if (!ts) return { short: "Reciente", full: "Fecha desconocida" };

  const date = new Date(ts);
  const full = date.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const now = Date.now();
  const diffMs = now - ts;
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs >= 0 && diffHours < 24) {
    return { short: "Hoy", full };
  }
  if (diffMs >= 0 && diffDays === 1) {
    return { short: "Ayer", full };
  }
  if (diffMs >= 0 && diffDays > 1 && diffDays <= 7) {
    return { short: `Hace ${diffDays}d`, full };
  }

  const short = date.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
  return { short, full };
}

function UpdatedArticleImage({
  article,
  themeColor,
  Icon,
  className,
  iconClassName,
}: {
  article: WikiArticle;
  themeColor: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  className: string;
  iconClassName?: string;
}) {
  const [proxyAttempted, setProxyAttempted] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const baseSafeUrl = useMemo(() => getSafeImageUrl(article.image_url), [article.image_url]);

  const safeImageUrl = useMemo(() => {
    if (imgFailed || !baseSafeUrl) return null;
    if (
      proxyAttempted &&
      article.image_url &&
      !baseSafeUrl.includes("/api/proxy-image") &&
      article.image_url.startsWith("http")
    ) {
      return getProxiedFallbackUrl(article.image_url);
    }
    return baseSafeUrl;
  }, [imgFailed, baseSafeUrl, proxyAttempted, article.image_url]);

  const handleImageError = () => {
    if (
      !proxyAttempted &&
      article.image_url?.startsWith("http") &&
      safeImageUrl &&
      !safeImageUrl.includes("/api/proxy-image")
    ) {
      setProxyAttempted(true);
    } else {
      setImgFailed(true);
    }
  };

  if (safeImageUrl) {
    return (
      <img
        src={safeImageUrl}
        alt={article.title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={handleImageError}
        className={className}
        style={{
          objectPosition: `${article.image_position_x ?? 50}% ${article.image_position_y ?? 50}%`,
        }}
      />
    );
  }

  return (
    <div
      className="w-full h-full flex items-center justify-center bg-gradient-to-br from-secondary/80 via-secondary/40 to-card"
      style={{ borderTop: `3px solid ${themeColor}` }}
    >
      <Icon className={iconClassName || "h-7 w-7 opacity-80"} style={{ color: themeColor }} />
    </div>
  );
}

export function RecentlyUpdatedSection({
  articles,
  excludeIds,
  pageOffset = 0,
  disableEntranceAnimation = false,
  themeTitle,
  filterCategories,
  actionLabel,
  mirrorLayout = false,
}: RecentlyUpdatedSectionProps) {
  const { mergedCategories } = useCategories();
  const isThemedMode = Boolean(themeTitle && filterCategories && filterCategories.length > 0);

  const bentoRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [spotlightOffset, setSpotlightOffset] = useState(0);
  const [isBentoHovered, setIsBentoHovered] = useState(false);
  const activeIndexRef = useRef(0);
  const maxIndexRef = useRef(0);
  const lastWheelTsRef = useRef(0);

  const ROW_HEIGHT = 104;
  const VISIBLE_FEED_ROWS = 4;

  const fullPool = useMemo(() => {
    if (!Array.isArray(articles) || articles.length === 0) return [];

    if (isThemedMode && filterCategories) {
      const targetSet = new Set(filterCategories.map((c) => c.toLowerCase().trim()));
      const matching = articles
        .filter((a) => {
          if (!a?.id) return false;
          const cat = (a.category || "").toLowerCase().trim();
          const extra = Array.isArray(a.extra_categories)
            ? a.extra_categories.some((ec) => targetSet.has((ec || "").toLowerCase().trim()))
            : false;
          return targetSet.has(cat) || extra;
        })
        .sort((a, b) => {
          const score = (art: WikiArticle) =>
            ((art.image_url || "").trim() ? 5000 : 0) +
            (art.is_featured ? 1500 : 0) +
            Math.min((art.content || "").length, 6000);
          return score(b) - score(a);
        });

      if (matching.length <= 5 || pageOffset === 0) return matching;
      const start = (Math.max(0, pageOffset) * 5) % matching.length;
      return [...matching.slice(start), ...matching.slice(0, start)];
    }

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;

    // 1. Prioritize existing articles updated meaningfully after creation and not already in "Últimos Añadidos"
    const revisedExisting = articles
      .filter((a) => {
        if (!a?.id || !a.updated_date) return false;
        if (excludeIds?.has(a.id)) return false;
        const upd = parseTimestamp(a.updated_date);
        const crt = parseTimestamp(a.created_date);
        return upd > 0 && (!crt || upd - crt > ONE_DAY_MS);
      })
      .sort((a, b) => parseTimestamp(b.updated_date) - parseTimestamp(a.updated_date));

    // 2. Fallback pool to top up if fewer than 5 qualify
    const pickedIds = new Set(revisedExisting.map((a) => a.id));
    const fallback = articles
      .filter((a) => a?.id && a.updated_date && !pickedIds.has(a.id) && !excludeIds?.has(a.id))
      .sort((a, b) => parseTimestamp(b.updated_date) - parseTimestamp(a.updated_date));

    const pool = [...revisedExisting, ...fallback].slice(0, 20);
    if (pool.length <= 5 || pageOffset === 0) return pool;

    const start = (Math.max(0, pageOffset) * 5) % pool.length;
    return [...pool.slice(start), ...pool.slice(0, start)];
  }, [articles, excludeIds, pageOffset, isThemedMode, filterCategories]);

  const maxIndex = Math.max(0, fullPool.length - (VISIBLE_FEED_ROWS + 1));
  activeIndexRef.current = activeIndex;
  maxIndexRef.current = maxIndex;

  useEffect(() => {
    setActiveIndex((prev) => Math.min(prev, maxIndex));
  }, [maxIndex]);

  useEffect(() => {
    setActiveIndex(0);
    setSpotlightOffset(0);
  }, [themeTitle, pageOffset]);

  // Reset auto-rotation offset when user manually steps the Bento list
  useEffect(() => {
    setSpotlightOffset(0);
  }, [activeIndex]);

  // Smooth auto-rotation of the big Spotlight card across the visible/pool items (pauses on hover)
  const spotlightPoolSize = Math.min(fullPool.length, 5);
  useEffect(() => {
    if (spotlightPoolSize <= 1 || isBentoHovered) return;
    const timer = window.setInterval(() => {
      setSpotlightOffset((prev) => (prev + 1) % spotlightPoolSize);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [spotlightPoolSize, isBentoHovered]);

  // 1-by-1 stepped mouse wheel over the Bento section (never traps vertical scroll at ends)
  useEffect(() => {
    const el = bentoRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 10) return;
      const cur = activeIndexRef.current;
      const max = maxIndexRef.current;
      if (max <= 0) return;

      const goingNext = e.deltaY > 0;
      const goingPrev = e.deltaY < 0;

      if ((goingNext && cur < max) || (goingPrev && cur > 0)) {
        e.preventDefault();
        const now = Date.now();
        if (now - lastWheelTsRef.current >= 165) {
          lastWheelTsRef.current = now;
          playUiStep(goingNext ? 1 : -1);
          setActiveIndex((prev) => {
            const next = goingNext ? Math.min(prev + 1, max) : Math.max(prev - 1, 0);
            activeIndexRef.current = next;
            return next;
          });
        }
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [fullPool.length]);

  const stepBento = useCallback((dir: -1 | 1) => {
    playUiStep(dir);
    setActiveIndex((prev) => {
      const max = maxIndexRef.current;
      return dir > 0 ? Math.min(prev + 1, max) : Math.max(prev - 1, 0);
    });
  }, []);

  if (fullPool.length === 0) return null;

  const safeIdx = Math.min(activeIndex, maxIndex);
  const spotlightIdx =
    fullPool.length > 0 ? (safeIdx + (spotlightOffset % Math.max(1, spotlightPoolSize))) % fullPool.length : 0;
  const lead = fullPool[spotlightIdx];
  const ledgerItems = fullPool.slice(1);
  const visibleRowsCount = Math.min(VISIBLE_FEED_ROWS, ledgerItems.length);
  const ledgerHeight = visibleRowsCount * ROW_HEIGHT;

  const leadCategory = getRootCategoryForArticle(lead, mergedCategories);
  const leadColor = getCategoryColor(leadCategory);
  const LeadIcon = getCategoryIcon(leadCategory);
  const leadTime = formatUpdatedLabel(lead.updated_date);

  return (
    <motion.section
      initial={disableEntranceAnimation ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="w-[3px] h-5 rounded-full bg-primary shrink-0" />
          {isThemedMode && themeTitle ? (
            <h2 className="font-heading font-semibold text-base sm:text-lg text-foreground tracking-[0.16em] uppercase shrink-0">
              {themeTitle}
            </h2>
          ) : (
            <EditableText
              textKey="home.updated.title"
              defaultValue="Recién Actualizados"
              as="h2"
              label="Título Recién Actualizados"
              className="font-heading font-semibold text-base sm:text-lg text-foreground tracking-[0.16em] uppercase shrink-0"
            />
          )}
          <div className="hidden sm:block flex-1 h-[1px] bg-gradient-to-r from-primary/35 via-border/60 to-transparent" />
        </div>

        {maxIndex > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground tracking-wider">
              {safeIdx + 1}–{Math.min(safeIdx + 5, fullPool.length)} / {fullPool.length}
            </span>
            <div className="flex items-center gap-1 bg-secondary/40 border border-border/60 rounded-lg p-0.5">
              <button
                type="button"
                disabled={safeIdx <= 0}
                onClick={() => stepBento(-1)}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Artículo anterior"
                aria-label="Anterior en la lista"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={safeIdx >= maxIndex}
                onClick={() => stepBento(1)}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Siguiente artículo"
                aria-label="Siguiente en la lista"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Asymmetric Editorial Bento: Hero Spotlight (5 cols) + Stepped 4-Row Spring Ledger (7 cols) */}
      <div
        ref={bentoRef}
        onMouseEnter={() => setIsBentoHovered(true)}
        onMouseLeave={() => setIsBentoHovered(false)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch select-none"
      >
        {/* Lead Spotlight Card (silky overlapping crossfade / dissolve between articles) */}
        <div
          className={`lg:col-span-5 relative rounded-2xl overflow-hidden border border-border/80 hover:border-primary/50 min-h-[340px] lg:h-[416px] transition-all duration-300 hover:shadow-2xl hover:shadow-black/45 ring-1 ring-inset ring-white/[0.05] bg-card ${
            mirrorLayout ? "lg:order-2" : "lg:order-1"
          }`}
        >
          <AnimatePresence mode="sync" initial={false}>
            <motion.div
              key={lead.id}
              initial={{ opacity: 0, scale: 1.035 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 w-full h-full"
            >
              <Link
                to={`/articulo/${lead.slug}`}
                state={{ fromCategory: leadCategory }}
                className="aaa-card-glint group relative w-full h-full flex flex-col justify-between"
              >
                {/* Full-bleed background artwork */}
                <div className="absolute inset-0 z-0 overflow-hidden">
                  <UpdatedArticleImage
                    article={lead}
                    themeColor={leadColor}
                    Icon={LeadIcon}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    iconClassName="h-16 w-16 opacity-30"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060a0f] via-[#060a0f]/75 to-black/25" />
                  <div
                    className="absolute inset-x-0 top-0 h-[2px] opacity-70 group-hover:opacity-100 transition-opacity"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${leadColor}, transparent)`,
                    }}
                  />
                </div>

                {/* Top overlay category badge */}
                <div className="relative z-10 p-5 flex items-center justify-end">
                  <span
                    className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md border backdrop-blur-md shadow-sm"
                    style={{
                      backgroundColor: `${leadColor}26`,
                      borderColor: `${leadColor}88`,
                      color: leadColor,
                    }}
                  >
                    {leadCategory}
                  </span>
                </div>

                {/* Bottom overlay editorial content */}
                <div className="relative z-10 p-5 sm:p-6 space-y-3 mt-auto">
                  <h3 className="font-heading text-xl sm:text-2xl font-bold text-white group-hover:text-primary transition-colors leading-snug drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                    {lead.title}
                  </h3>

                  <p className="text-xs sm:text-[13px] text-slate-300/90 leading-relaxed line-clamp-3 font-light">
                    {renderInlineMarkdown(getArticleExcerpt(lead))}
                  </p>

                  <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-400 font-mono">
                      <Clock className="h-3.5 w-3.5 text-primary/80" />
                      <span>{leadTime.full}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-heading font-semibold uppercase tracking-[0.12em] text-primary group-hover:translate-x-0.5 transition-transform">
                      <span>{actionLabel || (isThemedMode ? "Explorar tomo" : "Leer revisión")}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>
          </AnimatePresence>

          {/* Subtle rotation indicator dots (top-left) */}
          {spotlightPoolSize > 1 && (
            <div className="absolute top-5 left-5 z-20 flex items-center gap-1.5">
              {Array.from({ length: spotlightPoolSize }).map((_, dotIdx) => {
                const isDotActive = dotIdx === spotlightOffset % spotlightPoolSize;
                return (
                  <button
                    key={`spot-dot-${dotIdx}`}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSpotlightOffset(dotIdx);
                    }}
                    aria-label={`Ver destacado ${dotIdx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-500 cursor-pointer ${
                      isDotActive
                        ? "w-5 bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.75)]"
                        : "w-1.5 bg-white/30 hover:bg-white/60"
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Stepped 4-Row Spring Ledger (always 4 exact whole rows, zero clipping) */}
        <div
          className={`lg:col-span-7 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card/95 to-secondary/15 overflow-hidden ring-1 ring-inset ring-white/[0.04] shadow-lg shadow-black/20 ${
            mirrorLayout ? "lg:order-1" : "lg:order-2"
          }`}
          style={{ height: `${ledgerHeight}px` }}
        >
          <motion.div
            animate={{ y: -(safeIdx * ROW_HEIGHT) }}
            transition={{
              type: "spring",
              stiffness: 320,
              damping: 26,
              mass: 0.72,
            }}
            className="divide-y divide-border/50 will-change-transform"
          >
            {ledgerItems.map((article, rowIdx) => {
              const rootCat = getRootCategoryForArticle(article, mergedCategories);
              const color = getCategoryColor(rootCat);
              const Icon = getCategoryIcon(rootCat);
              const time = formatUpdatedLabel(article.updated_date);
              const isVisibleRow = rowIdx >= safeIdx && rowIdx < safeIdx + VISIBLE_FEED_ROWS;

              return (
                <motion.div
                  key={article.id}
                  animate={{ opacity: isVisibleRow ? 1 : 0.25 }}
                  transition={{ duration: 0.22 }}
                  style={{ height: `${ROW_HEIGHT}px` }}
                  className="overflow-hidden"
                >
                  <Link
                    to={`/articulo/${article.slug}`}
                    state={{ fromCategory: rootCat }}
                    className="group relative flex items-center gap-4 px-4 sm:px-5 h-full hover:bg-secondary/35 transition-colors"
                  >
                    {/* Left subtle category hover bar */}
                    <span
                      className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ backgroundColor: color }}
                    />

                {/* Thumbnail */}
                <div className="relative w-16 h-16 sm:w-24 sm:h-[74px] rounded-xl overflow-hidden border border-border/70 shrink-0 bg-secondary/40">
                  <UpdatedArticleImage
                    article={article}
                    themeColor={color}
                    Icon={Icon}
                    className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
                    iconClassName="h-6 w-6 opacity-80"
                  />
                </div>

                {/* Editorial text */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                    <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider" style={{ color }}>
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      {rootCat}
                    </span>
                    <span className="text-border">•</span>
                    <span
                      title={isThemedMode ? article.category : `Actualizado el ${time.full}`}
                      className="font-mono text-primary/90 tracking-tight"
                    >
                      {isThemedMode ? article.category : `Actualizado · ${time.short}`}
                    </span>
                  </div>

                  <h4 className="font-heading text-sm sm:text-[15px] font-bold text-foreground group-hover:text-primary transition-colors truncate">
                    {article.title}
                  </h4>

                  <p className="text-xs text-muted-foreground line-clamp-1 sm:line-clamp-2 leading-relaxed font-light">
                    {renderInlineMarkdown(getArticleExcerpt(article))}
                  </p>
                </div>

                {/* Subtle action indicator */}
                <div className="hidden sm:flex h-8 w-8 rounded-full border border-border/60 bg-secondary/30 items-center justify-center text-muted-foreground group-hover:border-primary/50 group-hover:text-primary group-hover:bg-primary/10 transition-all shrink-0">
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </Link>
            </motion.div>
          );
        })}
          </motion.div>
        </div>
      </div>
    </motion.section>
  );
}
