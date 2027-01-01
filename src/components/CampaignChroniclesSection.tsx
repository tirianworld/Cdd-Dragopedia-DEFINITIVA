import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { WikiArticle } from "../types";
import { getCategoryIcon, getCategoryColor } from "./Layout";
import { getSafeImageUrl, getProxiedFallbackUrl } from "../utils/imageUrl";
import { renderInlineMarkdown } from "../utils/inlineMarkdown";
import { getArticleExcerpt } from "../utils/articleExcerpt";
import { getRootCategoryForArticle } from "../utils/categoryHelper";
import { useCategories } from "../context/CategoryContext";
import { EditableText } from "./webbuilder/EditableText";

interface CampaignChroniclesSectionProps {
  articles: WikiArticle[];
  instanceId?: string;
  activeCampaignId?: string;
  onCampaignChange?: (id: string) => void;
  pageOffset?: number;
  disableEntranceAnimation?: boolean;
}

interface CampaignConfig {
  id: string;
  name: string;
  realm: string;
  tagline: string;
}

const CAMPAIGNS: CampaignConfig[] = [
  {
    id: "consejo-omega",
    name: "El Resurgir del Consejo Omega",
    realm: "Aeros",
    tagline: "La gran crónica del Consejo Omega, sus héroes y las fuerzas primordiales de Aeros.",
  },
  {
    id: "doce-marcas",
    name: "Las Doce Marcas",
    realm: "Kaliria",
    tagline: "Los portadores de marca, reinos en guerra y leyendas ancestrales de Kaliria.",
  },
  {
    id: "fin-del-mundo",
    name: "En el Fin del Mundo",
    realm: "Avalon",
    tagline: "Los últimos bastiones, magias antiguas y misterios del continente de Avalon.",
  },
];

function CampaignCardImage({
  article,
  themeColor,
  Icon,
}: {
  article: WikiArticle;
  themeColor: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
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
        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
        style={{
          objectPosition: `${article.image_position_x ?? 50}% ${article.image_position_y ?? 50}%`,
        }}
      />
    );
  }

  return (
    <div
      className="w-full h-full flex items-center justify-center bg-gradient-to-br from-secondary/75 via-secondary/35 to-card"
      style={{ borderTop: `3px solid ${themeColor}` }}
    >
      <Icon className="h-9 w-9 opacity-75" style={{ color: themeColor }} />
    </div>
  );
}

export function CampaignChroniclesSection({
  articles,
  instanceId = "0",
  activeCampaignId: controlledCampaignId,
  onCampaignChange,
  pageOffset = 0,
  disableEntranceAnimation = false,
}: CampaignChroniclesSectionProps) {
  const [internalCampaignId, setInternalCampaignId] = useState<string>(CAMPAIGNS[0].id);
  const activeCampaignId = controlledCampaignId ?? internalCampaignId;
  const setActiveCampaignId = (id: string) => {
    setInternalCampaignId(id);
    onCampaignChange?.(id);
  };
  const { mergedCategories } = useCategories();

  const campaignData = useMemo(() => {
    const map: Record<string, { total: number; top4: WikiArticle[] }> = {};
    const safeArticles = Array.isArray(articles) ? articles : [];

    for (const camp of CAMPAIGNS) {
      const target = camp.name.toLowerCase();
      const matching = safeArticles.filter((a) => {
        const list = a?.filters?.campaña;
        if (!Array.isArray(list)) return false;
        return list.some((v) => typeof v === "string" && v.toLowerCase() === target);
      });

      // Score articles to highlight the 4 most iconic, campaign-specific, well-illustrated entries
      const ranked = [...matching].sort((a, b) => {
        const score = (art: WikiArticle) => {
          let s = 0;
          const campCount = Array.isArray(art.filters?.campaña) ? art.filters!.campaña!.length : 1;
          // Strongly prefer articles exclusive to this campaign so each tab showcases distinct lore
          if (campCount === 1) s += 12000;
          else if (campCount === 2) s += 3000;
          if (art.image_url && art.image_url.trim()) s += 5000;
          if (art.is_featured) s += 2000;
          s += Math.min((art.content || "").length, 6000);
          if (art.summary && art.summary.trim().length > 40) s += 400;
          return s;
        };
        return score(b) - score(a);
      });

      let top4: WikiArticle[];
      if (ranked.length <= 4) {
        top4 = ranked;
      } else {
        const start = (Math.max(0, pageOffset) * 4) % ranked.length;
        top4 = [];
        for (let i = 0; i < 4; i++) {
          top4.push(ranked[(start + i) % ranked.length]);
        }
      }

      map[camp.id] = {
        total: matching.length,
        top4,
      };
    }

    return map;
  }, [articles, pageOffset]);

  const activeCampaign = CAMPAIGNS.find((c) => c.id === activeCampaignId) || CAMPAIGNS[0];
  const activeEntry = campaignData[activeCampaign.id] || { total: 0, top4: [] };

  const hasAnyCampaignArticles = CAMPAIGNS.some((c) => (campaignData[c.id]?.total || 0) > 0);
  if (!hasAnyCampaignArticles) return null;

  return (
    <motion.section
      initial={disableEntranceAnimation ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="w-[3px] h-5 rounded-full bg-primary shrink-0" />
          <EditableText
            textKey="home.campaigns.title"
            defaultValue="Crónicas por Campaña"
            as="h2"
            label="Título Crónicas por Campaña"
            className="font-heading font-semibold text-base sm:text-lg text-foreground tracking-[0.16em] uppercase shrink-0"
          />
          <div className="hidden sm:block flex-1 h-[1px] bg-gradient-to-r from-primary/35 via-border/60 to-transparent" />
        </div>

        <Link
          to={`/buscar?campana=${encodeURIComponent(activeCampaign.name)}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-heading font-semibold uppercase tracking-[0.14em] text-primary hover:text-primary/80 transition-colors shrink-0 group"
        >
          <span>Ver toda la saga ({activeEntry.total})</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>

      {/* Animated Campaign Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Seleccionar campaña"
          className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-card/85 border border-border/75 backdrop-blur-sm"
        >
          {CAMPAIGNS.map((camp) => {
            const isActive = camp.id === activeCampaign.id;
            const count = campaignData[camp.id]?.total || 0;
            return (
              <button
                key={camp.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCampaignId(camp.id)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-heading font-semibold tracking-[0.08em] transition-colors cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`home-campaign-active-tab-${instanceId}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-primary/14 border border-primary/35 shadow-sm shadow-primary/10"
                  />
                )}
                <span className="relative z-10">{camp.name}</span>
                <span
                  className={`relative z-10 text-[10px] font-mono px-1.5 py-0.2 rounded ${
                    isActive
                      ? "bg-primary/20 text-primary"
                      : "bg-secondary/70 text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground/85 font-light hidden xl:block">
          <span className="text-primary/90 font-mono uppercase text-[10px] tracking-widest mr-2">
            {activeCampaign.realm}
          </span>
          {activeCampaign.tagline}
        </p>
      </div>

      {/* 4-Column Campaign Poster Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeCampaign.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {activeEntry.top4.map((article) => {
            const rootCat = getRootCategoryForArticle(article, mergedCategories);
            const color = getCategoryColor(rootCat);
            const Icon = getCategoryIcon(rootCat);

            return (
              <Link
                key={article.id}
                to={`/articulo/${article.slug}`}
                state={{ fromCategory: rootCat }}
                className="aaa-card-glint group relative rounded-xl overflow-hidden border border-border/80 hover:border-primary/50 bg-gradient-to-b from-card to-card/95 flex flex-col h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/35 ring-1 ring-inset ring-white/[0.04]"
              >
                {/* Artwork */}
                <div className="relative h-44 w-full overflow-hidden border-b border-border/70 bg-secondary/30">
                  <CampaignCardImage article={article} themeColor={color} Icon={Icon} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <span
                    className="absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border backdrop-blur-md"
                    style={{
                      backgroundColor: `${color}26`,
                      borderColor: `${color}88`,
                      color,
                    }}
                  >
                    {rootCat}
                  </span>
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-sm font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                      {article.title}
                    </h3>
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed font-light">
                      {renderInlineMarkdown(getArticleExcerpt(article))}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-border/40 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                    <span className="uppercase tracking-wider text-primary/85">
                      {activeCampaign.realm}
                    </span>
                    <span className="inline-flex items-center gap-0.5 group-hover:text-primary transition-colors">
                      Explorar <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </motion.section>
  );
}
