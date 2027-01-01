import React, { useMemo, useState, useRef, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { playUiStep } from "../utils/uiSounds";
import { WikiArticle } from "../types";
import { getCategoryIcon, getCategoryColor } from "./Layout";
import { getSafeImageUrl, getProxiedFallbackUrl } from "../utils/imageUrl";
import { renderInlineMarkdown } from "../utils/inlineMarkdown";
import { getArticleExcerpt } from "../utils/articleExcerpt";
import { getRootCategoryForArticle } from "../utils/categoryHelper";
import { useCategories } from "../context/CategoryContext";
import { ArticleCard } from "./ArticleCard";
import { RecentlyUpdatedSection } from "./RecentlyUpdatedSection";
import { EditableText } from "./webbuilder/EditableText";

export type LoopShelfVariant =
  | "cards3"
  | "bentoLeft"
  | "bentoRight"
  | "compact6"
  | "cinematic2"
  | "poster4";

export interface LoopShelfSpec {
  variant: LoopShelfVariant;
  title?: string;
  editableKey?: string;
  editableDefault?: string;
  editableLabel?: string;
  accentBarClass?: string;
  accentGradientClass?: string;
  categories?: string[];
  mode?: "featured" | "recentUpdated" | "latest" | "themed";
}

function ShelfArtwork({
  article,
  themeColor,
  Icon,
  className,
}: {
  article: WikiArticle;
  themeColor: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  className: string;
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
      className="w-full h-full flex items-center justify-center bg-gradient-to-br from-secondary/80 via-secondary/35 to-card"
      style={{ borderTop: `3px solid ${themeColor}` }}
    >
      <Icon className="h-12 w-12 opacity-40" style={{ color: themeColor }} />
    </div>
  );
}

interface HomeLoopShelfProps {
  spec: LoopShelfSpec;
  allArticles: WikiArticle[];
  featuredArticles: WikiArticle[];
  featuredPool: WikiArticle[];
  latestArticles: WikiArticle[];
  excludeIds?: Set<string>;
  generation: number;
  subPage: number;
  cyclePrefix: string;
  disableEntranceAnimation?: boolean;
}

function sliceCircular<T>(list: T[], startIdx: number, count: number): T[] {
  if (list.length === 0) return [];
  if (list.length <= count) return list;
  const start = ((startIdx % list.length) + list.length) % list.length;
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    out.push(list[(start + i) % list.length]);
  }
  return out;
}

export function HomeLoopShelf({
  spec,
  allArticles,
  featuredArticles,
  featuredPool,
  latestArticles,
  excludeIds,
  generation,
  subPage,
  cyclePrefix,
  disableEntranceAnimation = false,
}: HomeLoopShelfProps) {
  const { mergedCategories } = useCategories();
  const isBento = spec.variant === "bentoLeft" || spec.variant === "bentoRight";
  const isPosterCarousel = spec.variant === "poster4";

  // Stepped 1-by-1 whole-card horizontal spring carousel state for poster4
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const maxIndexRef = useRef(0);
  const lastWheelTsRef = useRef(0);

  const count =
    spec.variant === "cinematic2"
      ? 2
      : spec.variant === "cards3"
      ? 3
      : spec.variant === "poster4"
      ? 4
      : 6;

  const items = useMemo(() => {
    if (isBento) return [];
    if (spec.mode === "featured" && generation === 0 && featuredArticles.length > 0) {
      return featuredArticles.slice(0, count);
    }
    if (spec.mode === "latest" && generation === 0 && latestArticles.length > 0) {
      return latestArticles.slice(0, count);
    }
    if (spec.categories && spec.categories.length > 0) {
      const targetSet = new Set(spec.categories.map((c) => c.toLowerCase().trim()));
      const matching = allArticles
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
      // For poster4 carousel, show ALL matching articles of this type so the user can step through the full collection!
      if (isPosterCarousel) {
        if (matching.length > 0) return matching;
        return featuredPool.slice(0, 12);
      }
      const pool = matching.length >= count ? matching : featuredPool;
      return sliceCircular(pool, subPage * count, count);
    }
    const basePool = spec.mode === "featured" ? featuredPool : allArticles;
    if (isPosterCarousel) {
      return basePool.slice(0, 16);
    }
    return sliceCircular(basePool, generation * count, count);
  }, [isBento, isPosterCarousel, spec, allArticles, featuredArticles, featuredPool, latestArticles, generation, subPage, count]);

  // Compute exact whole-card geometry so cards are NEVER clipped horizontally
  const carouselGap = 16;
  const visibleCount =
    viewportWidth >= 880 ? 4 : viewportWidth >= 600 ? 3 : viewportWidth >= 400 ? 2 : 1;
  const cardWidth =
    viewportWidth > 0
      ? (viewportWidth - carouselGap * (visibleCount - 1)) / visibleCount
      : 220;
  const stepPx = cardWidth + carouselGap;
  const maxIndex = Math.max(0, items.length - visibleCount);

  activeIndexRef.current = activeIndex;
  maxIndexRef.current = maxIndex;

  const canScrollLeft = activeIndex > 0;
  const canScrollRight = activeIndex < maxIndex;

  // Reset / clamp index when items or viewport change
  useEffect(() => {
    setActiveIndex((prev) => Math.min(prev, maxIndex));
  }, [maxIndex]);

  useEffect(() => {
    setActiveIndex(0);
  }, [spec.title, generation]);

  // Track viewport width accurately via ResizeObserver
  useEffect(() => {
    if (!isPosterCarousel) return;
    const el = viewportRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setViewportWidth(w);
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isPosterCarousel]);

  // 1-by-1 stepped mouse wheel handler (never traps vertical scroll at start/end)
  useEffect(() => {
    if (!isPosterCarousel) return;
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      const primaryDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(primaryDelta) < 10) return;

      const cur = activeIndexRef.current;
      const max = maxIndexRef.current;
      if (max <= 0) return;

      const goingNext = primaryDelta > 0;
      const goingPrev = primaryDelta < 0;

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
  }, [isPosterCarousel]);

  const scrollCarouselBy = useCallback((dir: -1 | 1) => {
    playUiStep(dir);
    setActiveIndex((prev) => {
      const max = maxIndexRef.current;
      return dir > 0 ? Math.min(prev + 1, max) : Math.max(prev - 1, 0);
    });
  }, []);

  // Bento variants delegate directly to RecentlyUpdatedSection (with optional mirrorLayout & themed filter)
  if (isBento) {
    return (
      <RecentlyUpdatedSection
        articles={allArticles}
        excludeIds={excludeIds}
        pageOffset={spec.categories ? subPage : generation}
        themeTitle={spec.title}
        filterCategories={spec.categories}
        mirrorLayout={spec.variant === "bentoRight"}
        disableEntranceAnimation={disableEntranceAnimation}
      />
    );
  }

  if (items.length === 0) return null;

  const barClass = spec.accentBarClass || "bg-primary";
  const gradClass = spec.accentGradientClass || "from-primary/35";

  const header = (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <span className={`w-[3px] h-5 rounded-full ${barClass} shrink-0`} />
        {spec.editableKey && !disableEntranceAnimation ? (
          <EditableText
            textKey={spec.editableKey}
            defaultValue={spec.editableDefault || spec.title || ""}
            as="h2"
            label={spec.editableLabel || "Título Sección"}
            className="font-heading font-semibold text-base sm:text-lg text-foreground tracking-[0.16em] uppercase shrink-0"
          />
        ) : (
          <h2 className="font-heading font-semibold text-base sm:text-lg text-foreground tracking-[0.16em] uppercase shrink-0">
            {spec.title || spec.editableDefault}
          </h2>
        )}
        <div className={`hidden sm:block flex-1 h-[1px] bg-gradient-to-r ${gradClass} via-border/60 to-transparent`} />
      </div>

      {isPosterCarousel && items.length > visibleCount && (
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground tracking-wider">
            {activeIndex + 1}–{Math.min(activeIndex + visibleCount, items.length)} / {items.length}
          </span>
          <div className="flex items-center gap-1 bg-secondary/40 border border-border/60 rounded-lg p-0.5">
            <button
              type="button"
              disabled={!canScrollLeft}
              onClick={() => scrollCarouselBy(-1)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Desplazar a la izquierda"
              aria-label="Desplazar carrusel a la izquierda"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canScrollRight}
              onClick={() => scrollCarouselBy(1)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Desplazar a la derecha"
              aria-label="Desplazar carrusel a la derecha"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <motion.section
      initial={disableEntranceAnimation ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {header}

      {/* Variant 1: Classic 3-column vertical cards */}
      {spec.variant === "cards3" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {items.map((article) => (
            <ArticleCard
              key={`${cyclePrefix}-${generation}-c3-${article.id}`}
              article={article}
              useRootCategory
            />
          ))}
        </div>
      )}

      {/* Variant 2: 2x3 compact horizontal cards */}
      {spec.variant === "compact6" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((article) => (
            <ArticleCard
              key={`${cyclePrefix}-${generation}-c6-${article.id}`}
              article={article}
              compact
              useRootCategory
            />
          ))}
        </div>
      )}

      {/* Variant 3: 2-Column Wide Cinematic Feature Banners */}
      {spec.variant === "cinematic2" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {items.map((article) => {
            const rootCat = getRootCategoryForArticle(article, mergedCategories);
            const color = getCategoryColor(rootCat);
            const Icon = getCategoryIcon(rootCat);
            return (
              <Link
                key={`${cyclePrefix}-${generation}-cin-${article.id}`}
                to={`/articulo/${article.slug}`}
                state={{ fromCategory: rootCat }}
                className="aaa-card-glint group relative rounded-2xl overflow-hidden border border-border/80 hover:border-primary/50 h-[250px] sm:h-[270px] flex flex-col justify-between transition-all duration-300 hover:shadow-2xl hover:shadow-black/45 hover:-translate-y-0.5 ring-1 ring-inset ring-white/[0.05] bg-card"
              >
                <div className="absolute inset-0 z-0 overflow-hidden">
                  <ShelfArtwork
                    article={article}
                    themeColor={color}
                    Icon={Icon}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060a0f] via-[#060a0f]/70 to-black/20" />
                  <div
                    className="absolute inset-x-0 top-0 h-[2px] opacity-65 group-hover:opacity-100 transition-opacity"
                    style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
                  />
                </div>

                <div className="relative z-10 p-5 flex items-center justify-between">
                  <span
                    className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md border backdrop-blur-md"
                    style={{ backgroundColor: `${color}26`, borderColor: `${color}88`, color }}
                  >
                    {rootCat}
                  </span>
                  <span className="h-8 w-8 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/80 group-hover:text-primary group-hover:border-primary/50 transition-colors">
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>

                <div className="relative z-10 p-5 sm:p-6 space-y-1.5 mt-auto">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-primary/90">
                    {article.category}
                  </span>
                  <h3 className="font-heading text-xl sm:text-2xl font-bold text-white group-hover:text-primary transition-colors line-clamp-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                    {article.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-300/90 line-clamp-2 leading-relaxed font-light max-w-xl">
                    {renderInlineMarkdown(getArticleExcerpt(article))}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Variant 4: Stepped 1-by-1 Whole-Card Juicy Spring Carousel (ALL matching articles, zero clipping) */}
      {spec.variant === "poster4" && (
        <div
          ref={viewportRef}
          className="relative overflow-hidden py-3 -my-3 select-none"
        >
          <motion.div
            animate={{ x: -(activeIndex * stepPx) }}
            transition={{
              type: "spring",
              stiffness: 320,
              damping: 26,
              mass: 0.72,
            }}
            className="flex will-change-transform"
            style={{ gap: `${carouselGap}px` }}
          >
            {items.map((article, idx) => {
              const rootCat = getRootCategoryForArticle(article, mergedCategories);
              const color = getCategoryColor(rootCat);
              const Icon = getCategoryIcon(rootCat);
              const isVisible = idx >= activeIndex && idx < activeIndex + visibleCount;

              return (
                <motion.div
                  key={`${cyclePrefix}-${generation}-pos-${article.id}`}
                  animate={{
                    opacity: isVisible ? 1 : 0.35,
                    scale: isVisible ? 1 : 0.94,
                  }}
                  transition={{
                    type: "spring",
                    stiffness: 340,
                    damping: 28,
                  }}
                  whileHover={{ y: -6, scale: 1.018 }}
                  style={{ width: `${cardWidth}px` }}
                  className="shrink-0"
                >
                  <Link
                    to={`/articulo/${article.slug}`}
                    state={{ fromCategory: rootCat }}
                    className="aaa-card-glint group relative rounded-2xl overflow-hidden border border-border/80 hover:border-primary/60 w-full h-[305px] sm:h-[322px] flex flex-col justify-between transition-colors duration-300 hover:shadow-2xl hover:shadow-black/50 ring-1 ring-inset ring-white/[0.05] bg-card"
                  >
                    <div className="absolute inset-0 z-0 overflow-hidden">
                      <ShelfArtwork
                        article={article}
                        themeColor={color}
                        Icon={Icon}
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#060a0f] via-[#060a0f]/60 to-black/15" />
                    </div>

                    <div className="relative z-10 p-3.5 flex items-center justify-between">
                      <span
                        className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider rounded border backdrop-blur-md"
                        style={{ backgroundColor: `${color}26`, borderColor: `${color}88`, color }}
                      >
                        {rootCat}
                      </span>
                    </div>

                    <div className="relative z-10 p-4 space-y-1.5 mt-auto">
                      <h3 className="font-heading text-base font-bold text-white group-hover:text-primary transition-colors line-clamp-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                        {article.title}
                      </h3>
                      <p className="text-[11.5px] text-slate-300/90 line-clamp-2 leading-relaxed font-light">
                        {renderInlineMarkdown(getArticleExcerpt(article))}
                      </p>
                      <div className="pt-2 flex items-center justify-between text-[10px] font-mono text-primary/90">
                        <span className="truncate">{article.category}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      )}
    </motion.section>
  );
}
