import { useEffect, useLayoutEffect, useState, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { WikiArticle, WikiCategory } from "../types";
import { getCategoryIcon } from "./Layout";
import { ArticleCard } from "./ArticleCard";
import { Library, FileText, FolderSync, Edit3, ChevronUp, ChevronDown, Minimize2, Maximize2, Flame, Compass, Plus, Sparkles, SlidersHorizontal, Upload, RotateCcw, Loader2, Network, BookOpen, ArrowUpRight } from "lucide-react";
import { TarotLogo } from "./TarotLogo";
import { useCategories, getGitHubAuthHeaders } from "../context/CategoryContext";
import { useVisualEditor } from "../context/VisualEditorContext";
import { useUIContent } from "../context/UIContentContext";
import { syncFetch, getCachedArticles } from "../utils/syncArticles";
import { LatestEventsPanel } from "./LatestEventsPanel";
import { WorldMapsBanner } from "./WorldMapsBanner";
import { CampaignChroniclesSection } from "./CampaignChroniclesSection";
import { HomeLoopShelf, LoopShelfSpec } from "./HomeLoopShelf";
import { EditableText } from "./webbuilder/EditableText";
import { CategoryQuickEditModal } from "./webbuilder/CategoryQuickEditModal";
import { CategoryReorderModal } from "./CategoryReorderModal";
import { AstralClockLogo } from "./AstralClockWatermark";
import { playUiStep } from "../utils/uiSounds";

export function Home() {
  const { isVisualEditMode, showToast } = useVisualEditor();
  const { getText, setMultipleTexts, resetText } = useUIContent();
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [showReorderModal, setShowReorderModal] = useState(false);
  const heroBannerInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingHeroBanner, setIsUploadingHeroBanner] = useState(false);

  const heroBannerImg = getText("banner.image.home_hero", "");
  const isHeroBannerTransparent = getText("banner.transparent.home_hero", "false") === "true";

  const handleHeroBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Selecciona una imagen válida desde tu PC.", "warning");
      return;
    }
    setIsUploadingHeroBanner(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      try {
        const res = await fetch("/api/banner-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getGitHubAuthHeaders(),
          },
          body: JSON.stringify({
            bannerKey: "home_hero",
            dataUrl,
            fit: "cover",
            transparent: "true",
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || "Error al subir imagen");
        const savedUrl = `${data.url}?t=${Date.now()}`;
        await setMultipleTexts({ 
          "banner.image.home_hero": savedUrl,
          "banner.transparent.home_hero": "true"
        });
        showToast("Imagen del banner principal guardada permanentemente con fondo transparente.", "success");
      } catch (err: any) {
        showToast(err?.message || "No se pudo guardar el banner.", "error");
      } finally {
        setIsUploadingHeroBanner(false);
        if (heroBannerInputRef.current) heroBannerInputRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleHeroTransparent = async () => {
    const nextVal = !isHeroBannerTransparent;
    try {
      await setMultipleTexts({ "banner.transparent.home_hero": nextVal ? "true" : "false" });
      await fetch("/api/banner-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getGitHubAuthHeaders(),
        },
        body: JSON.stringify({
          bannerKey: "home_hero",
          transparent: nextVal ? "true" : "false",
        }),
      });
      showToast(nextVal ? "Fondo transparente activado en el banner principal." : "Fondo con degradado activado.", "info");
    } catch {}
  };

  const handleResetHeroBanner = async () => {
    setIsUploadingHeroBanner(true);
    try {
      await fetch("/api/banner-image/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getGitHubAuthHeaders(),
        },
        body: JSON.stringify({ bannerKey: "home_hero" }),
      });
      await resetText("banner.image.home_hero");
      await resetText("banner.transparent.home_hero");
      showToast("Banner principal restablecido al fondo original.", "info");
    } catch {
      showToast("Error al restablecer el banner.", "error");
    } finally {
      setIsUploadingHeroBanner(false);
    }
  };

  const [allArticlesList, setAllArticlesList] = useState<WikiArticle[]>(() => {
    const cached = getCachedArticles();
    return Array.isArray(cached) ? cached : [];
  });
  const [featuredArticles, setFeaturedArticles] = useState<WikiArticle[]>(() => {
    const cached = getCachedArticles();
    if (!Array.isArray(cached) || cached.length === 0) return [];
    const featured = cached.filter((a: WikiArticle) => a.is_featured);
    return featured.length > 0 ? featured.slice(0, 3) : cached.slice(0, 3);
  });
  const [latestArticles, setLatestArticles] = useState<WikiArticle[]>(() => {
    const cached = getCachedArticles();
    return Array.isArray(cached) ? cached.slice(0, 6) : [];
  });
  const [categories, setCategories] = useState<WikiCategory[]>([]);
  const { mergedCategories } = useCategories();

  // Solo mostrar categorías principales (raíz), sin subcategorías ni subcategorías de subcategorías
  const rootCategories = mergedCategories.filter(
    (cat) => !cat.parentId && !cat.parentSlug
  );

  // Category 3-row wheel-stepped pagination state
  const [currentRow, setCurrentRow] = useState(0);
  const [numCols, setNumCols] = useState(4);
  const [cardHeight, setCardHeight] = useState(140);
  const categoryContainerRef = useRef<HTMLDivElement | null>(null);
  const categoryGridRef = useRef<HTMLDivElement | null>(null);
  const currentRowRef = useRef(0);
  const maxRowRef = useRef(0);
  const lastWheelTimeRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);

  const [isHomeCategoriesMinimized, setIsHomeCategoriesMinimized] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tarot_home_categories_minimized") === "true";
    } catch {
      return false;
    }
  });

  const toggleHomeCategoriesMinimized = () => {
    setIsHomeCategoriesMinimized((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tarot_home_categories_minimized", String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const updateCols = () => {
      if (window.innerWidth < 640) {
        setNumCols(1);
      } else if (window.innerWidth < 1024) {
        setNumCols(2);
      } else {
        setNumCols(4);
      }
    };
    updateCols();
    window.addEventListener("resize", updateCols);
    return () => window.removeEventListener("resize", updateCols);
  }, []);

  const totalCategoryRows = Math.ceil(rootCategories.length / numCols);
  const maxCategoryRow = Math.max(0, totalCategoryRows - 3);

  currentRowRef.current = currentRow;
  maxRowRef.current = maxCategoryRow;

  // Clamp currentRow when maxCategoryRow decreases
  useEffect(() => {
    if (currentRow > maxCategoryRow) {
      setCurrentRow(maxCategoryRow);
    }
  }, [maxCategoryRow, currentRow]);

  // Measure card height dynamically
  useEffect(() => {
    if (!categoryGridRef.current) return;
    const firstChild = categoryGridRef.current.firstElementChild as HTMLElement;
    if (firstChild && firstChild.offsetHeight > 0) {
      setCardHeight(firstChild.offsetHeight);
    }
  }, [rootCategories.length, numCols]);

  // Native wheel and touch event handling to step row by row cleanly without scrollbars
  useEffect(() => {
    const el = categoryContainerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 15) return;

      const now = Date.now();
      const isDown = e.deltaY > 0;
      const isUp = e.deltaY < 0;

      if (isDown && currentRowRef.current < maxRowRef.current) {
        e.preventDefault();
        if (now - lastWheelTimeRef.current > 260) {
          lastWheelTimeRef.current = now;
          playUiStep(1);
          setCurrentRow((r) => {
            const next = Math.min(r + 1, maxRowRef.current);
            currentRowRef.current = next;
            return next;
          });
        }
        return;
      }

      if (isUp && currentRowRef.current > 0) {
        e.preventDefault();
        if (now - lastWheelTimeRef.current > 260) {
          lastWheelTimeRef.current = now;
          playUiStep(-1);
          setCurrentRow((r) => {
            const next = Math.max(r - 1, 0);
            currentRowRef.current = next;
            return next;
          });
        }
        return;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null) return;
      const deltaY = touchStartYRef.current - e.touches[0].clientY;
      const now = Date.now();

      if (Math.abs(deltaY) > 35) {
        if (deltaY > 0 && currentRowRef.current < maxRowRef.current) {
          e.preventDefault();
          if (now - lastWheelTimeRef.current > 260) {
            lastWheelTimeRef.current = now;
            touchStartYRef.current = e.touches[0].clientY;
            setCurrentRow((r) => Math.min(r + 1, maxRowRef.current));
          }
        } else if (deltaY < 0 && currentRowRef.current > 0) {
          e.preventDefault();
          if (now - lastWheelTimeRef.current > 260) {
            lastWheelTimeRef.current = now;
            touchStartYRef.current = e.touches[0].clientY;
            setCurrentRow((r) => Math.max(r - 1, 0));
          }
        }
      }
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, []);

  const populateArticles = (articles: WikiArticle[]) => {
    const safeArticles = Array.isArray(articles) ? articles.filter(a => a && a.id) : [];
    setAllArticlesList(safeArticles);
    const featured = safeArticles.filter((a: WikiArticle) => a.is_featured);
    setFeaturedArticles(featured.length > 0 ? featured.slice(0, 3) : safeArticles.slice(0, 3));
    setLatestArticles(safeArticles.slice(0, 6));
  };

  useEffect(() => {
    // Initial fetch in background
    Promise.all([
      syncFetch("/api/articles").then((res) => res.json()).catch(() => []),
      fetch("/api/categories").then((res) => res.json()).catch(() => [])
    ])
      .then(([allArticles, fetchedCategories]) => {
        populateArticles(allArticles);
        setCategories(Array.isArray(fetchedCategories) ? fetchedCategories : []);
      })
      .catch((err) => {
        console.error("Error loading home page content:", err);
      });

    // Listen to background sync updates
    const handleUpdate = () => {
      const fresh = getCachedArticles();
      if (fresh.length > 0) {
        populateArticles(fresh);
      }
    };
    window.addEventListener("wiki-articles-updated", handleUpdate);
    return () => window.removeEventListener("wiki-articles-updated", handleUpdate);
  }, []);

  const gap = 16;
  const visibleRows = Math.min(3, totalCategoryRows);
  const containerHeight = cardHeight * visibleRows + gap * Math.max(0, visibleRows - 1);
  const rowStep = cardHeight + gap;

  const latestArticleIds = useMemo(
    () => new Set(latestArticles.map((a) => a.id)),
    [latestArticles]
  );

  // Synced campaign tab across both loop cycles so heights stay 100% pixel-identical
  const [activeCampaignId, setActiveCampaignId] = useState<string>("consejo-omega");

  // Generation counter: Cycle A shows `loopGeneration`, Cycle B shows `loopGeneration + 1` (fresh articles every loop!)
  const [loopGeneration, setLoopGeneration] = useState<number>(0);
  const pendingScrollShiftRef = useRef<number>(0);

  // Full ranked pool for Featured rotation across loops (featured first, then illustrated standout entries)
  const featuredPool = useMemo(() => {
    if (allArticlesList.length === 0) return featuredArticles;
    const featured = allArticlesList.filter((a) => a.is_featured);
    const featuredIds = new Set(featured.map((a) => a.id));
    const others = allArticlesList
      .filter((a) => !featuredIds.has(a.id) && a.image_url && a.image_url.trim())
      .sort((a, b) => (b.content?.length || 0) - (a.content?.length || 0));
    const pool = [...featured, ...others];
    return pool.length > 0 ? pool : allArticlesList;
  }, [allArticlesList, featuredArticles]);

  // Varied Netflix-style editorial loop recipes:
  // Every loop rotates both the lore theme AND the visual layout distribution!
  const LOOP_RECIPES: LoopShelfSpec[][] = useMemo(
    () => [
      // Loop 0 (Portada clásica): 3 verticales → Bento (izq) → 6 compactas
      [
        {
          variant: "cards3",
          mode: "featured",
          editableKey: "home.featured.title",
          editableDefault: "Artículos Destacados",
          editableLabel: "Título Destacados",
          accentBarClass: "bg-amber-400",
          accentGradientClass: "from-amber-400/35",
        },
        {
          variant: "bentoLeft",
          mode: "recentUpdated",
        },
        {
          variant: "compact6",
          mode: "latest",
          editableKey: "home.latest.title",
          editableDefault: "Últimos Artículos Añadidos",
          editableLabel: "Título Últimos Artículos",
        },
      ],
      // Loop 1 (Clases y Reinos): 4 Posters Netflix → 2 Banners Cinemáticos → Bento Invertido (der)
      [
        {
          variant: "poster4",
          title: "Clases Lanzadoras de Conjuros",
          categories: ["Lanzadores de Conjuros"],
        },
        {
          variant: "cinematic2",
          title: "Reinos y Asentamientos",
          categories: ["Reinos", "Asentamientos"],
          accentBarClass: "bg-amber-400",
          accentGradientClass: "from-amber-400/35",
        },
        {
          variant: "bentoRight",
          title: "Clases Marciales y Híbridas",
          categories: ["Marciales", "Híbridas y Especiales"],
        },
      ],
      // Loop 2 (Magia y Enclaves): Bento (izq) → 4 Posters Netflix → 6 Compactas
      [
        {
          variant: "bentoLeft",
          title: "Magias Primordiales",
          categories: ["Magias Primordiales"],
        },
        {
          variant: "poster4",
          title: "Artes y Disciplinas Mágicas",
          categories: ["Artes y Disciplinas Mágicas"],
          accentBarClass: "bg-amber-400",
          accentGradientClass: "from-amber-400/35",
        },
        {
          variant: "compact6",
          title: "Mazmorras y Enclaves Peligrosos",
          categories: ["Mazmorras", "Lugares"],
        },
      ],
      // Loop 3 (Cosmología y Planos): 2 Banners Cinemáticos → Bento Invertido (der) → 3 Verticales
      [
        {
          variant: "cinematic2",
          title: "Planos Exteriores",
          categories: ["Planos Exteriores"],
        },
        {
          variant: "bentoRight",
          title: "Planos Interiores",
          categories: ["Planos Interiores"],
        },
        {
          variant: "cards3",
          title: "Planos Transitivos y Ecos",
          categories: ["Planos Transitivos y Ecos"],
          accentBarClass: "bg-amber-400",
          accentGradientClass: "from-amber-400/35",
        },
      ],
      // Loop 4 (Divinidad, Reliquias y Metales): 4 Posters → 6 Compactas → 2 Banners Cinemáticos
      [
        {
          variant: "poster4",
          title: "Ascendidos y Deidades",
          categories: ["Ascendidos", "Dioses"],
          accentBarClass: "bg-amber-400",
          accentGradientClass: "from-amber-400/35",
        },
        {
          variant: "compact6",
          title: "Reliquias, Armas y Artefactos",
          categories: ["Artefactos y Reliquias", "Armas y Armaduras"],
        },
        {
          variant: "cinematic2",
          title: "Materiales y Metales Legendarios",
          categories: ["Materiales y Metales"],
        },
      ],
      // Loop 5 (Revisiones, Híbridas y Personajes): Bento Invertido (der) → 3 Verticales → 4 Posters
      [
        {
          variant: "bentoRight",
          mode: "recentUpdated",
        },
        {
          variant: "cards3",
          title: "Clases Híbridas y Especiales",
          categories: ["Híbridas y Especiales"],
          accentBarClass: "bg-amber-400",
          accentGradientClass: "from-amber-400/35",
        },
        {
          variant: "poster4",
          title: "Figuras y Personajes del Mundo",
          categories: ["Personajes"],
        },
      ],
    ],
    []
  );

  const recipeA = LOOP_RECIPES[loopGeneration % LOOP_RECIPES.length];
  const recipeB = LOOP_RECIPES[(loopGeneration + 1) % LOOP_RECIPES.length];
  const subPageA = Math.floor(loopGeneration / LOOP_RECIPES.length);
  const subPageB = Math.floor((loopGeneration + 1) / LOOP_RECIPES.length);

  // 2-cycle pixel-seamless infinite loop below Hero & Maps:
  // - Each loop promotes `loopGeneration` so Cycle B always has fresh, different articles.
  // - Scrolling up ALWAYS takes at most 1 cycle to return to Hero & Maps.
  const cycleARef = useRef<HTMLDivElement | null>(null);
  const cycleBRef = useRef<HTMLDivElement | null>(null);
  const lastScrollYRef = useRef<number>(0);

  useLayoutEffect(() => {
    const shift = pendingScrollShiftRef.current;
    if (shift > 0) {
      pendingScrollShiftRef.current = 0;
      const targetY = Math.max(0, window.scrollY - shift);
      document.documentElement.scrollTop = targetY;
      document.body.scrollTop = targetY;
      lastScrollYRef.current = targetY;
    }
  }, [loopGeneration]);

  useEffect(() => {
    if (isVisualEditMode) return;

    const handleSeamlessLoop = () => {
      const currentY = window.scrollY;
      const scrollingDown = currentY > lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      if (!scrollingDown || pendingScrollShiftRef.current > 0) return;

      const cycleA = cycleARef.current;
      const cycleB = cycleBRef.current;
      if (!cycleA || !cycleB) return;

      const cycleHeight = cycleB.offsetTop - cycleA.offsetTop;
      // Once smoothly inside Cycle B, promote Cycle B -> Cycle A & shift scrollTop before paint (0-frame flash)
      if (cycleHeight > 500 && currentY >= cycleB.offsetTop + 120) {
        pendingScrollShiftRef.current = cycleHeight;
        setLoopGeneration((g) => g + 1);
      }
    };

    window.addEventListener("scroll", handleSeamlessLoop, { passive: true });
    return () => window.removeEventListener("scroll", handleSeamlessLoop);
  }, [isVisualEditMode]);

  const renderHeroBanner = (isLoopClone = false) => (
    <motion.section
      initial={isLoopClone ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-[#0c1820] to-secondary/40 p-6 sm:p-8 md:p-10 shadow-2xl shadow-black/40 ring-1 ring-inset ring-white/[0.06]"
    >
      {/* Top specular highlight */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/60 to-transparent z-20" />

      {/* Ambient arcane radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-primary/10 blur-3xl aaa-aura-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-12 w-72 h-72 rounded-full bg-amber-500/[0.06] blur-3xl aaa-aura-pulse"
      />

      {/* Subtle floating arcane embers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-[1]">
        <span className="aaa-ember absolute bottom-6 left-[14%] w-1.5 h-1.5 rounded-full bg-primary/50 blur-[0.5px]" style={{ ["--ember-duration" as any]: "6.5s", ["--ember-delay" as any]: "0s" }} />
        <span className="aaa-ember absolute bottom-10 left-[38%] w-1 h-1 rounded-full bg-amber-300/50" style={{ ["--ember-duration" as any]: "8s", ["--ember-delay" as any]: "1.4s" }} />
        <span className="aaa-ember absolute bottom-4 left-[62%] w-1.5 h-1.5 rounded-full bg-primary/40 blur-[0.5px]" style={{ ["--ember-duration" as any]: "7.2s", ["--ember-delay" as any]: "2.6s" }} />
        <span className="aaa-ember absolute bottom-12 left-[80%] w-1 h-1 rounded-full bg-cyan-200/50" style={{ ["--ember-duration" as any]: "5.8s", ["--ember-delay" as any]: "0.9s" }} />
      </div>

      {/* Custom uploaded Hero Banner Background Image (if set) */}
      {heroBannerImg && (
        <div className="absolute inset-0 pointer-events-none select-none z-0">
          <img
            src={heroBannerImg}
            alt="Fondo del Banner de Bienvenida"
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover object-center ${
              isHeroBannerTransparent ? "opacity-90" : "opacity-40"
            }`}
          />
          {!isHeroBannerTransparent && (
            <div className="absolute inset-0 bg-gradient-to-r from-card/95 via-card/80 to-card/50" />
          )}
        </div>
      )}

      {/* Edit Mode PC Upload Controls for Hero Banner */}
      {!isLoopClone && isVisualEditMode && (
        <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 flex-wrap justify-end">
          <input
            ref={heroBannerInputRef}
            type="file"
            accept="image/*"
            onChange={handleHeroBannerUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploadingHeroBanner}
            onClick={() => heroBannerInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-card/95 hover:bg-primary text-foreground hover:text-primary-foreground border border-primary/50 shadow-lg backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
            title="Subir imagen desde tu PC para el fondo del banner de bienvenida"
          >
            {isUploadingHeroBanner ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>Guardando...</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5 text-primary" />
                <span>Reemplazar banner desde PC</span>
              </>
            )}
          </button>
          {heroBannerImg && (
            <>
              <button
                type="button"
                onClick={handleToggleHeroTransparent}
                className={`px-2.5 py-1.5 rounded-xl border shadow-lg backdrop-blur-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer ${
                  isHeroBannerTransparent
                    ? "bg-teal-500/20 text-teal-300 border-teal-500/50"
                    : "bg-card/95 text-muted-foreground hover:text-foreground border-border/80"
                }`}
                title="Alternar fondo transparente"
              >
                <span>{isHeroBannerTransparent ? "Fondo: Transparente" : "Fondo: Degradado"}</span>
              </button>
              <button
                type="button"
                disabled={isUploadingHeroBanner}
                onClick={handleResetHeroBanner}
                className="px-2.5 py-1.5 rounded-xl bg-card/95 hover:bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-lg backdrop-blur-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer"
                title="Quitar imagen personalizada y restaurar fondo original"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Original</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Decorative background watermark with slowly rotating Astral Clock */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 180, repeat: Infinity, ease: "linear" }}
        className="absolute -right-24 -bottom-24 sm:-right-32 sm:-bottom-32 md:-right-40 md:-bottom-40 pointer-events-none select-none text-muted-foreground/15 dark:text-primary/[0.12]"
        aria-hidden="true"
      >
        <AstralClockLogo
          className="w-72 h-72 sm:w-96 sm:h-96 md:w-[480px] md:h-[480px]"
        />
      </motion.div>

      <div className="relative z-10 max-w-3xl space-y-5">
        <motion.div
          initial={isLoopClone ? false : { opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="inline-flex items-center gap-3 text-primary/90 text-[11px] font-semibold tracking-[0.24em] uppercase font-heading"
        >
          <span className="w-6 h-[1px] bg-primary/70" />
          <span>Enciclopedia Oficial de Caldo de Dragón</span>
        </motion.div>

        <motion.div
          initial={isLoopClone ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.16 }}
        >
          <EditableText
            textKey="home.hero.title"
            defaultValue="Bienvenidos a la Dracopedia"
            as={isLoopClone ? "div" : "h1"}
            label="Título de Bienvenida"
            className="font-heading text-3xl sm:text-4xl md:text-[2.9rem] font-extrabold text-foreground tracking-[0.06em] leading-tight drop-shadow-[0_2px_16px_rgba(0,0,0,0.55)]"
          />
        </motion.div>

        <motion.div
          initial={isLoopClone ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.24 }}
        >
          <EditableText
            textKey="home.hero.subtitle"
            defaultValue="La enciclopedia definitiva del universo de Caldo de Dragón. Explora deidades primordiales, héroes de leyenda, dragones mitológicos, órdenes sagradas y reliquias arcanas del Mundo."
            as="p"
            label="Subtítulo de Bienvenida"
            className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed font-light max-w-2xl"
          />
        </motion.div>

        {/* Clean AAA Typographic Metrics & Actions */}
        <motion.div
          initial={isLoopClone ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.32 }}
          className="pt-2 space-y-4"
        >
          <div className="flex flex-wrap items-center gap-5 text-xs border-y border-border/50 py-2.5 w-fit">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-base font-bold text-foreground tracking-tight">{allArticlesList.length}</span>
              <EditableText
                textKey="home.hero.articlesSuffix"
                defaultValue="artículos"
                label="Texto Artículos"
                className="text-[10px] font-heading uppercase tracking-[0.18em] text-muted-foreground"
              />
            </div>
            <span className="h-3.5 w-[1px] bg-border/70" />
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-base font-bold text-foreground tracking-tight">{rootCategories.length}</span>
              <EditableText
                textKey="home.hero.categoriesSuffix"
                defaultValue="categorías"
                label="Texto Categorías"
                className="text-[10px] font-heading uppercase tracking-[0.18em] text-muted-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/nuevo"
              className="aaa-shimmer-btn inline-flex items-center px-5 py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-[11px] font-heading font-bold uppercase tracking-[0.14em] shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <span>Nuevo artículo</span>
            </Link>

            <Link
              to="/mundo"
              className="inline-flex items-center px-4 py-2.5 rounded-lg bg-secondary/75 hover:bg-secondary border border-border/80 hover:border-primary/45 text-foreground text-[11px] font-heading font-semibold uppercase tracking-[0.14em] transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer backdrop-blur-sm"
            >
              <span>Explorar Mundo 3D</span>
            </Link>

            <Link
              to="/grafo"
              className="inline-flex items-center px-4 py-2.5 rounded-lg bg-secondary/50 hover:bg-secondary/80 border border-border/70 hover:border-primary/40 text-foreground/90 text-[11px] font-heading font-semibold uppercase tracking-[0.14em] transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer backdrop-blur-sm"
            >
              <span>Atlas de Grafos</span>
            </Link>

            <Link
              to="/spellbook"
              className="inline-flex items-center px-4 py-2.5 rounded-lg bg-secondary/50 hover:bg-secondary/80 border border-border/70 hover:border-primary/40 text-foreground/90 text-[11px] font-heading font-semibold uppercase tracking-[0.14em] transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer backdrop-blur-sm"
            >
              <span>Grimorio</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </motion.section>
  );

  return (
    <div className="p-6 lg:p-8 space-y-12">
      {/* Category Quick Edit Modal in Visual Mode */}
      {editingCategory && (
        <CategoryQuickEditModal
          category={editingCategory}
          onClose={() => setEditingCategory(null)}
        />
      )}

      {/* Global Category Reorder Modal */}
      <CategoryReorderModal
        isOpen={showReorderModal}
        onClose={() => setShowReorderModal(false)}
      />

      {/* 1. Banner de Bienvenidos a la Dracopedia (Siempre arriba, no loopea) */}
      {renderHeroBanner(false)}

      {/* 2. Banner de los Mapas (Siempre arriba, no loopea) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <WorldMapsBanner />
      </motion.div>

      {/* 3. Panel de Últimos Acontecimientos / Novedades de Campañas (Siempre arriba, no loopea) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <LatestEventsPanel articles={allArticlesList} />
      </motion.div>

      {/* Explore by Category */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="w-[3px] h-5 rounded-full bg-primary shrink-0" />
            <EditableText
              textKey="home.explore.title"
              defaultValue="Explorar por Categoría"
              as="h2"
              label="Título Sección Categorías"
              className="font-heading font-semibold text-base sm:text-lg text-foreground tracking-[0.16em] uppercase shrink-0"
            />
            <div className="hidden sm:block flex-1 h-[1px] bg-gradient-to-r from-primary/35 via-border/60 to-transparent" />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isHomeCategoriesMinimized && maxCategoryRow > 0 && (
              <div className="flex items-center gap-1 mr-1 bg-secondary/40 border border-border/60 rounded-lg p-0.5">
                <button
                  type="button"
                  disabled={currentRow <= 0}
                  onClick={() => {
                    playUiStep(-1);
                    setCurrentRow((r) => Math.max(0, r - 1));
                  }}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  title="Fila anterior"
                  aria-label="Fila anterior de categorías"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <span className="text-[10px] font-mono text-muted-foreground px-1">
                  {currentRow + 1}/{maxCategoryRow + 1}
                </span>
                <button
                  type="button"
                  disabled={currentRow >= maxCategoryRow}
                  onClick={() => {
                    playUiStep(1);
                    setCurrentRow((r) => Math.min(maxCategoryRow, r + 1));
                  }}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  title="Siguiente fila"
                  aria-label="Siguiente fila de categorías"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Toggle minimize button */}
            <button
              type="button"
              onClick={toggleHomeCategoriesMinimized}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-border/60 bg-secondary/40 hover:bg-secondary/70 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title={isHomeCategoriesMinimized ? "Desplegar categorías de Lore" : "Minimizar categorías de Lore"}
              aria-label={isHomeCategoriesMinimized ? "Desplegar categorías" : "Minimizar categorías"}
            >
              {isHomeCategoriesMinimized ? (
                <>
                  <Maximize2 className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline font-medium">Desplegar</span>
                </>
              ) : (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline font-medium">Minimizar</span>
                </>
              )}
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {isHomeCategoriesMinimized ? (
            <motion.div
              key="categories-minimized"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              onClick={toggleHomeCategoriesMinimized}
              className="cursor-pointer bg-card/50 border border-border/60 hover:border-primary/50 rounded-xl p-3 sm:p-4 flex items-center justify-between transition-all group shadow-sm hover:shadow"
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                  Categorías de lore minimizadas ({rootCategories.length} disponibles)
                </span>
                <div className="flex items-center gap-1.5 overflow-hidden opacity-75 group-hover:opacity-100 transition-opacity">
                  {rootCategories.slice(0, 8).map((c) => {
                    const CatIcon = c.icon;
                    return (
                      <span
                        key={c.slug}
                        className="h-7 w-7 rounded-lg flex items-center justify-center bg-secondary/60 border border-border/40 shrink-0"
                        title={c.name}
                      >
                        <CatIcon className="h-3.5 w-3.5" style={{ color: c.color }} />
                      </span>
                    );
                  })}
                  {rootCategories.length > 8 && (
                    <span className="text-[10px] text-muted-foreground font-mono bg-secondary/50 px-1.5 py-0.5 rounded border border-border/30">
                      +{rootCategories.length - 8}
                    </span>
                  )}
                </div>
              </div>
              <span className="text-xs text-primary font-medium flex items-center gap-1 shrink-0 group-hover:underline">
                Desplegar <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </motion.div>
          ) : (
            /* Categories container: exactly 3 rows high, NO visible container styling, NO scrollbar */
            <motion.div
              key="categories-expanded"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              ref={categoryContainerRef}
              className="relative overflow-hidden w-full select-none pt-2 -mt-2 pb-2"
              style={{ height: `${containerHeight + 16}px` }}
            >
              <div
                ref={categoryGridRef}
                style={{
                  transform: `translateY(-${currentRow * rowStep}px)`,
                  transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)"
                }}
                className="flex flex-wrap justify-center gap-4"
              >
                {rootCategories.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <div
                      key={cat.slug}
                      className="relative group w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(25%-0.75rem)] shrink-0"
                    >
                      <Link
                        to={`/categoria/${cat.slug}`}
                        className={`aaa-card-glint block bg-gradient-to-br from-card via-card to-secondary/20 border border-border/75 rounded-xl p-4 sm:p-5 hover:border-primary/50 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-black/30 h-[140px] flex flex-col justify-between relative overflow-hidden ${
                          isVisualEditMode ? "ring-1 ring-primary/20 hover:ring-primary/60" : ""
                        }`}
                      >
                        {/* Top subtle accent hairline */}
                        <div
                          className="absolute inset-x-0 top-0 h-[2px] opacity-40 group-hover:opacity-100 transition-opacity"
                          style={{ background: `linear-gradient(90deg, transparent, ${cat.color}, transparent)` }}
                        />

                        <div>
                          <div className="flex items-center justify-between mb-2.5">
                            <span
                              className="w-2 h-2 rounded-full transition-transform duration-300 group-hover:scale-125"
                              style={{ backgroundColor: cat.color, boxShadow: `0 0 10px ${cat.color}88` }}
                            />
                            {isVisualEditMode && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditingCategory(cat);
                                }}
                                className="text-[10px] font-semibold text-primary bg-primary/15 hover:bg-primary/25 px-2 py-0.5 rounded-full flex items-center gap-1 border border-primary/20 cursor-pointer"
                                title={`Editar ${cat.name}`}
                              >
                                <Edit3 className="h-2.5 w-2.5" />
                                Editar
                              </button>
                            )}
                          </div>
                          <h3 className="font-heading text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors tracking-[0.12em] uppercase line-clamp-1">
                            {cat.name}
                          </h3>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2 leading-relaxed font-light">
                          {cat.description || "Categoría mística de la enciclopedia de Caldo de Dragón."}
                        </p>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* 5. Crónicas por Campaña (Siempre arriba, no loopea) */}
      <CampaignChroniclesSection
        articles={allArticlesList}
        instanceId="home-static"
        activeCampaignId={activeCampaignId}
        onCampaignChange={setActiveCampaignId}
      />

      {/* Primary Loopable Article Feed (Cycle A — varied layouts & themes per loop) */}
      <div ref={cycleARef} className="space-y-12">
        {recipeA.map((spec, idx) => (
          <HomeLoopShelf
            key={`cycle-a-shelf-${idx}`}
            spec={spec}
            allArticles={allArticlesList}
            featuredArticles={featuredArticles}
            featuredPool={featuredPool}
            latestArticles={latestArticles}
            excludeIds={latestArticleIds}
            generation={loopGeneration}
            subPage={subPageA}
            cyclePrefix="a"
          />
        ))}
      </div>

      {/* Seamless Loop Cycle B (next varied layout & theme; recycles silently on downward scroll) */}
      {!isVisualEditMode && (
        <div ref={cycleBRef} className="space-y-12">
          {recipeB.map((spec, idx) => (
            <HomeLoopShelf
              key={`cycle-b-shelf-${idx}`}
              spec={spec}
              allArticles={allArticlesList}
              featuredArticles={featuredArticles}
              featuredPool={featuredPool}
              latestArticles={latestArticles}
              excludeIds={latestArticleIds}
              generation={loopGeneration + 1}
              subPage={subPageB}
              cyclePrefix="b"
              disableEntranceAnimation
            />
          ))}
        </div>
      )}
    </div>
  );
}
