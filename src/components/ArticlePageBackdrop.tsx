import React from "react";
import { WikiArticle } from "../types";

interface ArticlePageBackdropProps {
  article: WikiArticle;
}

interface BackdropConfig {
  borderUrl: string;
  watermarkUrl: string;
}

const PLAYER_BACKDROPS: Record<string, BackdropConfig> = {
  "arlem-diaz": {
    borderUrl: "/images/backdrops/arlem-border.webp?v=2",
    watermarkUrl: "/images/backdrops/arlem-watermark.webp?v=2",
  },
  "pepe-loux": {
    borderUrl: "/images/backdrops/pepe-loux-border.webp",
    watermarkUrl: "/images/backdrops/pepe-loux-watermark.webp",
  },
  "edacorn": {
    borderUrl: "/images/backdrops/edacorn-border.webp",
    watermarkUrl: "/images/backdrops/edacorn-watermark.webp",
  },
  "chispo-deez": {
    borderUrl: "/images/backdrops/chispo-deez-border.webp",
    watermarkUrl: "/images/backdrops/chispo-deez-watermark.webp",
  },
  "cohryn": {
    borderUrl: "/images/backdrops/chispo-deez-border.webp",
    watermarkUrl: "/images/backdrops/cohryn-watermark.webp",
  },
  "magordito": {
    borderUrl: "/images/backdrops/pepe-loux-border.webp",
    watermarkUrl: "/images/backdrops/magordito-watermark.webp",
  },
  "prometeo": {
    borderUrl: "/images/backdrops/edacorn-border.webp",
    watermarkUrl: "/images/backdrops/prometeo-watermark.webp",
  },
};

function getBackdropConfig(article?: WikiArticle | null): BackdropConfig | null {
  if (!article) return null;
  const slug = (article.slug || "").toLowerCase().trim();
  if (slug && PLAYER_BACKDROPS[slug]) return PLAYER_BACKDROPS[slug];
  if (article.id === "art-1783383487225") return PLAYER_BACKDROPS["arlem-diaz"];
  if (article.id === "art-1783383097223") return PLAYER_BACKDROPS["pepe-loux"];
  if (article.id === "art-1783383696074") return PLAYER_BACKDROPS["edacorn"];
  if (article.id === "art-1783383623438") return PLAYER_BACKDROPS["chispo-deez"];
  if (article.id === "art-cohryn-expedicion-moonhaven") return PLAYER_BACKDROPS["cohryn"];
  if (article.id === "art-1783384186757") return PLAYER_BACKDROPS["magordito"];
  if (article.id === "art-1783383170809") return PLAYER_BACKDROPS["prometeo"];
  return null;
}

export function hasArticleBackdrop(article?: WikiArticle | null): boolean {
  return getBackdropConfig(article) !== null;
}

/**
 * Bespoke AI-generated dark-blue tone-on-tone ornamental backdrop & watermark for player articles.
 * Uses CSS 9-slice `border-image` flush to the outer edges so all article content sits cleanly inside.
 */
export function ArticlePageBackdrop({ article }: ArticlePageBackdropProps) {
  const cfg = getBackdropConfig(article);
  if (!cfg) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Very subtle deep midnight-blue ambient depth along outer edges */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(28,52,82,0.04) 0%, transparent 55%), linear-gradient(90deg, rgba(24,45,72,0.035) 0%, transparent 10%, transparent 90%, rgba(24,45,72,0.035) 100%)",
        }}
      />

      {/* 9-Slice Generated Ornamental Border Frame */}
      <div
        className="absolute inset-0 opacity-[0.13]"
        style={{
          borderStyle: "solid",
          borderWidth: "74px 62px",
          borderImageSource: `url('${cfg.borderUrl}')`,
          borderImageSlice: "225 190",
          borderImageRepeat: "round",
        }}
      />

      {/* Floating Centered Heraldic Watermark */}
      <div className="sticky top-[16vh] flex justify-center items-center w-full h-0 overflow-visible">
        <div
          className="translate-y-[30vh] w-[380px] h-[380px] sm:w-[480px] sm:h-[480px] lg:w-[540px] lg:h-[540px] opacity-[0.08] bg-center bg-contain bg-no-repeat"
          style={{
            backgroundImage: `url('${cfg.watermarkUrl}')`,
          }}
        />
      </div>
    </div>
  );
}
