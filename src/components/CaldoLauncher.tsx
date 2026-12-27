import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Clock,
  Globe,
  Layers,
  Maximize2,
  Network,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { syncFetch, getCachedArticles } from "../utils/syncArticles";
import shatteredHeroImg from "../assets/images/shattered_timelines_hero_1794997232255.jpg";
import shatteredCombatImg from "../assets/images/shattered_timelines_combat_1794997233087.jpg";
import shatteredMirrorsImg from "../assets/images/shattered_timelines_mirrors_1794997233932.jpg";
import dragopediaCaptureImg from "../assets/images/dragopedia_real_capture.png";

type ProjectKey = "dragopedia" | "shattered";

interface GalleryItem {
  id: string;
  project: "shattered" | "dragopedia";
  projectLabel: string;
  title: string;
  caption: string;
  src: string;
  fallbackGradient: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "st-hero",
    project: "shattered",
    projectLabel: "CdD: Shattered Timelines",
    title: "El Astrolabio Fracturado",
    caption: "Arte principal del proyecto. La ruptura de los espejos temporales sobre la ciudadela de obsidiana.",
    src: shatteredHeroImg,
    fallbackGradient: "from-slate-900 via-cyan-950 to-slate-950",
  },
  {
    id: "st-combat",
    project: "shattered",
    projectLabel: "CdD: Shattered Timelines",
    title: "Brecha en las Ruinas",
    caption: "Captura conceptual de combate frente a una fisura de maná temporal y un dragón sombrío.",
    src: shatteredCombatImg,
    fallbackGradient: "from-slate-950 via-sky-950 to-slate-900",
  },
  {
    id: "st-mirrors",
    project: "shattered",
    projectLabel: "CdD: Shattered Timelines",
    title: "Cámara de los Espejos Rotos",
    caption: "Reflejos de realidades paralelas entre Ávalon y Camelot dentro de los salones fracturados.",
    src: shatteredMirrorsImg,
    fallbackGradient: "from-slate-900 via-amber-950/40 to-slate-950",
  },
  {
    id: "dp-scriptorium",
    project: "dragopedia",
    projectLabel: "Dragopedia",
    title: "Inicio de Dragopedia",
    caption: "Captura real de la enciclopedia viva de Caldo de Dragón con mapa interactivo, categorías y buscador.",
    src: dragopediaCaptureImg,
    fallbackGradient: "from-slate-900 via-amber-950/50 to-slate-950",
  },
  {
    id: "dp-avalon",
    project: "dragopedia",
    projectLabel: "Dragopedia",
    title: "Cartografía Oficial de Ávalon",
    caption: "Captura del mapa interactivo de las Tierras Imperecederas con regiones y rutas explorables.",
    src: "/images/maps/avalon.jpg",
    fallbackGradient: "from-slate-900 via-emerald-950/40 to-slate-950",
  },
  {
    id: "dp-magias",
    project: "dragopedia",
    projectLabel: "Dragopedia",
    title: "Mandala de Magias Primordiales",
    caption: "Captura del grafo interactivo con los 6 Polos del Maná, la Magia Áurea y hechizos de 5e.",
    src: "/images/og/grafo-magias.png",
    fallbackGradient: "from-slate-900 via-indigo-950/50 to-slate-950",
  },
  {
    id: "dp-cosmos",
    project: "dragopedia",
    projectLabel: "Dragopedia",
    title: "Atlas Celeste y Compendio de Grafos",
    caption: "Vista de constelaciones y relaciones canónicas entre personajes, deidades y reinos.",
    src: "/images/og/grafo-hub.png",
    fallbackGradient: "from-slate-900 via-slate-800 to-slate-950",
  },
  {
    id: "dp-kaliria",
    project: "dragopedia",
    projectLabel: "Dragopedia",
    title: "Mapa de Kaliria",
    caption: "Relieve oficial de Kaliria integrado en el visor cartográfico con marcadores de campaña.",
    src: "/images/maps/kaliria.jpg",
    fallbackGradient: "from-slate-900 via-stone-900 to-slate-950",
  },
  {
    id: "dp-camelot",
    project: "dragopedia",
    projectLabel: "Dragopedia",
    title: "Ciudadela de Camelot",
    caption: "Ilustración oficial de localización perteneciente al archivo histórico de Ávalon.",
    src: "/images/uploads/Camelot-1791706272767_su17p.jpg",
    fallbackGradient: "from-slate-900 via-amber-950/30 to-slate-950",
  },
];

function ImageWithFallback({
  src,
  alt,
  className = "",
  fallbackGradient = "from-slate-900 via-slate-800 to-slate-950",
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackGradient?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${fallbackGradient} flex flex-col items-center justify-center p-6 text-center`}
      >
        <Compass className="w-8 h-8 text-[#d4a853]/70 mb-2" />
        <span className="text-xs font-medium text-slate-300 max-w-xs">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function CaldoLauncher() {
  const [activeProject, setActiveProject] = useState<ProjectKey>("shattered");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [articleCount, setArticleCount] = useState<number>(() => {
    const cached = getCachedArticles();
    return Array.isArray(cached) ? cached.length : 0;
  });

  // Notify / Waitlist form state for CdD: Shattered Timelines
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifyError, setNotifyError] = useState<string | null>(null);
  const [notifySaved, setNotifySaved] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem("cdd_shattered_waitlist_email"));
    } catch {
      return false;
    }
  });
  const [savedEmail, setSavedEmail] = useState<string>(() => {
    try {
      return localStorage.getItem("cdd_shattered_waitlist_email") || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    let active = true;
    syncFetch("/api/articles")
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data)) {
          setArticleCount(data.length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Lightbox keyboard navigation
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((idx) => (idx === null ? null : (idx + 1) % GALLERY_ITEMS.length));
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex]);

  const handleWaitlistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = notifyEmail.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setNotifyError("Introduce un correo electrónico válido.");
      return;
    }
    setNotifyError(null);
    try {
      localStorage.setItem("cdd_shattered_waitlist_email", trimmed);
    } catch {}
    setSavedEmail(trimmed);
    setNotifySaved(true);
    setNotifyEmail("");
  };

  const activeStage =
    activeProject === "shattered"
      ? {
          kicker: "Próximo lanzamiento · Caldo de Dragón",
          title: "CdD: Shattered Timelines",
          statusText: "COMING SOON",
          description:
            "Adéntrate en la fractura de las líneas temporales de Ávalon, Aeros y Kaliria. Un nuevo capítulo interactivo donde el flujo primordial se quiebra en espejos paralelos, decisiones irrevocables y combate táctico contra los ecos del pasado.",
          image: shatteredHeroImg,
          imageAlt: "Arte oficial de CdD: Shattered Timelines sobre la ciudadela de obsidiana",
          meta: [
            "Crónica Táctica & Narrativa",
            "Universo Caldo de Dragón",
            "En desarrollo activo",
          ],
        }
      : {
          kicker: "Disponible ahora · Archivo Oficial",
          title: "Dragopedia",
          statusText: "Disponible",
          description:
            "La enciclopedia viva y atlas interactivo de Caldo de Dragón. Explora cientos de crónicas canónicas, el Mandala de los 6 Polos del Maná, mapas cartográficos de Ávalon y Kaliria, y el compendio completo de hechizos.",
          image: dragopediaCaptureImg,
          imageAlt: "Captura real de la pantalla principal de Dragopedia",
          meta: [
            articleCount > 0 ? `${articleCount} crónicas registradas` : "Enciclopedia completa",
            "Atlas de Grafos & Mapas",
            "Acceso abierto",
          ],
        };

  const activeLightboxItem =
    lightboxIndex !== null && GALLERY_ITEMS[lightboxIndex] ? GALLERY_ITEMS[lightboxIndex] : null;

  return (
    <div
      className="min-h-screen bg-[#07090f] text-slate-100 selection:bg-[#d4a853]/30 selection:text-white"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#07090f]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand */}
          <Link
            to="/"
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853] rounded-md"
          >
            <img
              src="/images/logo_caldo_de_dragon.png"
              alt="Emblema de Caldo de Dragón"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span className="font-heading text-base sm:text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
              Caldo de Dragón
            </span>
          </Link>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#proyectos"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#d4a853] transition-colors whitespace-nowrap shrink-0"
            >
              Proyectos
            </a>
            <a
              href="#universo"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#d4a853] transition-colors whitespace-nowrap shrink-0"
            >
              Universo
            </a>
            <Link
              to="/worldbuilding"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#d4a853] transition-colors whitespace-nowrap shrink-0"
            >
              Worldbuilding
            </Link>
            <Link
              to="/grafos"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#d4a853] transition-colors whitespace-nowrap shrink-0"
            >
              Atlas de Grafos
            </Link>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <Link
              to="/dragopedia"
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07090f]"
            >
              Abrir Dragopedia
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Launcher Stage */}
        <section className="relative border-b border-white/10">
          <div className="max-w-[1320px] mx-auto px-6 py-10 lg:py-14">
            {/* Launcher Project Switcher Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div className="flex items-center gap-2 p-1 bg-[#0e131e] border border-white/10 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveProject("shattered")}
                  className={`px-4 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a7f9f7] ${
                    activeProject === "shattered"
                      ? "bg-[#172133] text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span>CdD: Shattered Timelines</span>
                  <span className="text-[11px] font-mono text-[#a7f9f7] font-medium">
                    COMING SOON
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProject("dragopedia")}
                  className={`px-4 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853] ${
                    activeProject === "dragopedia"
                      ? "bg-[#172133] text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span>Dragopedia</span>
                  <span className="text-[11px] font-mono text-[#d4a853] font-medium">
                    Disponible
                  </span>
                </button>
              </div>

              <div className="hidden sm:flex items-center gap-3 text-xs text-slate-400">
                <span>Portal Oficial de Caldo de Dragón</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-mono text-slate-300">
                  {articleCount > 0 ? `${articleCount} entradas de lore` : "Archivo Canónico"}
                </span>
              </div>
            </div>

            {/* Main 2-Column Hero Split (items-stretch for balanced height) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Info Column */}
              <div className="lg:col-span-5 flex flex-col justify-between bg-[#0b0f18] border border-white/10 rounded-2xl p-7 sm:p-9">
                <div className="space-y-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{activeStage.kicker}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-mono font-semibold ${
                        activeProject === "shattered" ? "text-[#a7f9f7]" : "text-[#d4a853]"
                      }`}
                    >
                      {activeStage.statusText}
                    </span>
                  </div>

                  <h1
                    className="font-heading font-bold text-slate-50 leading-[1.1] tracking-tight"
                    style={{
                      fontSize: "clamp(2.15rem, 3.6vw, 3.25rem)",
                      textWrap: "balance",
                    }}
                  >
                    {activeStage.title}
                  </h1>

                  <p className="text-[15px] sm:text-base text-slate-300 leading-relaxed max-w-[60ch]">
                    {activeStage.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 pt-1">
                    {activeStage.meta.map((item, idx) => (
                      <React.Fragment key={item}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{item}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Action Area (1 Primary CTA + clean secondary links) */}
                <div className="pt-8 mt-8 border-t border-white/10 space-y-4">
                  {activeProject === "shattered" ? (
                    <>
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href="#shattered-aviso"
                          className="px-5 py-3 min-h-[44px] bg-[#a7f9f7] hover:bg-[#c8fcfb] text-[#07090f] font-semibold text-sm rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a7f9f7]"
                        >
                          <Clock className="w-4 h-4" />
                          <span>Coming Soon · Recibir aviso</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setLightboxIndex(0)}
                          className="px-4 py-3 min-h-[44px] bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-medium text-sm rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Ver capturas</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400">
                        ¿Quieres explorar el lore mientras llega el lanzamiento?{" "}
                        <Link
                          to="/dragopedia"
                          className="text-[#d4a853] hover:underline underline-offset-4 font-medium"
                        >
                          Entrar en Dragopedia
                        </Link>
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to="/dragopedia"
                          className="px-5 py-3 min-h-[44px] bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] font-semibold text-sm rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>Entrar a Dragopedia</span>
                        </Link>
                        <Link
                          to="/grafos"
                          className="px-4 py-3 min-h-[44px] bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-medium text-sm rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                        >
                          <Network className="w-4 h-4 text-[#a7f9f7]" />
                          <span>Abrir Grafos</span>
                        </Link>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                        <Link to="/worldbuilding" className="text-[#a7f9f7] hover:text-white transition-colors font-medium">
                          Modo Worldbuilding
                        </Link>
                        <span aria-hidden="true">·</span>
                        <Link to="/mundo" className="hover:text-white transition-colors">
                          Mapa del Mundo
                        </Link>
                        <span aria-hidden="true">·</span>
                        <Link to="/spellbook" className="hover:text-white transition-colors">
                          Libro de Hechizos
                        </Link>
                        <span aria-hidden="true">·</span>
                        <Link to="/diario" className="hover:text-white transition-colors">
                          Diario del Cazador
                        </Link>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Right 16:9 Key Art Focal Frame */}
              <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-white/10 bg-[#0b0f18] min-h-[300px] sm:min-h-[380px] lg:min-h-[460px]">
                <ImageWithFallback
                  src={activeStage.image}
                  alt={activeStage.imageAlt}
                  className="w-full h-full object-cover object-center transition-opacity duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07090f]/90 via-[#07090f]/20 to-transparent pointer-events-none" />

                <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-slate-300 mb-1">
                      {activeProject === "shattered"
                        ? "CdD: Shattered Timelines · Arte Oficial"
                        : "Dragopedia · Archivo Canónico"}
                    </p>
                    <p className="text-sm sm:text-base font-medium text-white max-w-lg">
                      {activeProject === "shattered"
                        ? "Cuando las líneas temporales de Ávalon colisionan, cada decisión reescribe la historia."
                        : "Consulta artículos, cartografía en alta resolución y el mandala completo del maná."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const idx = GALLERY_ITEMS.findIndex(
                        (item) =>
                          item.id === (activeProject === "shattered" ? "st-hero" : "dp-scriptorium")
                      );
                      setLightboxIndex(idx >= 0 ? idx : 0);
                    }}
                    className="px-3.5 py-2 min-h-[40px] bg-black/60 hover:bg-black/80 text-white border border-white/20 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 backdrop-blur-sm"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Ampliar imagen</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Official Projects Showcase (Dragopedia & CdD: Shattered Timelines) */}
        <section id="proyectos" className="border-b border-white/10">
          <div className="max-w-[1320px] mx-auto px-6 py-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-mono text-[#d4a853] mb-2">
                  01. Catálogo Oficial
                </p>
                <h2
                  className="font-heading text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight"
                  style={{ textWrap: "balance" }}
                >
                  Proyectos del Universo Caldo de Dragón
                </h2>
              </div>
              <p className="text-sm text-slate-400 max-w-md">
                Accede directamente a la enciclopedia interactiva o explora el adelanto oficial de nuestro próximo título.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Featured Upcoming Card: CdD: Shattered Timelines */}
              <article className="lg:col-span-7 bg-[#0b0f18] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
                <div className="relative aspect-video overflow-hidden bg-[#0e1422]">
                  <ImageWithFallback
                    src={shatteredCombatImg}
                    alt="Captura conceptual de CdD: Shattered Timelines"
                    className="w-full h-full object-cover object-center transition-transform duration-300 hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f18] via-black/25 to-transparent pointer-events-none" />
                  <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between gap-4">
                    <span className="text-xs font-mono text-[#a7f9f7] tracking-wider font-semibold">
                      COMING SOON
                    </span>
                    <span className="text-xs text-slate-300">
                      Línea Temporal Alternativa · RPG Táctico
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Proyecto Principal</span>
                      <span aria-hidden="true">·</span>
                      <span>En Desarrollo</span>
                    </div>
                    <h3 className="font-heading text-2xl font-bold text-slate-50">
                      CdD: Shattered Timelines
                    </h3>
                    <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                      Una experiencia ambientada tras la fractura del Reloj Astral. Explora variantes divergentes de Ávalon, enfréntate a portadores de maná corrupto y toma decisiones que resuenan entre eras paralelas.
                    </p>
                  </div>

                  {/* Preview Thumbnails Strip */}
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { src: shatteredHeroImg, title: "Astrolabio Fracturado", id: "st-hero" },
                      { src: shatteredCombatImg, title: "Brecha en las Ruinas", id: "st-combat" },
                      { src: shatteredMirrorsImg, title: "Cámara de los Espejos", id: "st-mirrors" },
                    ].map((thumb) => (
                      <button
                        key={thumb.id}
                        type="button"
                        onClick={() => {
                          const idx = GALLERY_ITEMS.findIndex((g) => g.id === thumb.id);
                          setLightboxIndex(idx >= 0 ? idx : 0);
                        }}
                        className="group relative aspect-video rounded-lg overflow-hidden border border-white/10 hover:border-[#a7f9f7]/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a7f9f7]"
                        title={`Ver captura: ${thumb.title}`}
                      >
                        <ImageWithFallback
                          src={thumb.src}
                          alt={thumb.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </button>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                    <span className="text-xs font-mono text-slate-400">
                      Estado: Próximamente · Capturas conceptuales disponibles
                    </span>
                    <a
                      href="#shattered-aviso"
                      className="px-4 py-2 min-h-[40px] bg-[#162235] hover:bg-[#1e2d45] text-[#a7f9f7] border border-[#a7f9f7]/30 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Unirse al aviso</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>

              {/* Active Card: Dragopedia */}
              <article className="lg:col-span-5 bg-[#0b0f18] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
                <div className="relative aspect-video overflow-hidden bg-[#0e1422]">
                  <ImageWithFallback
                    src={dragopediaCaptureImg}
                    alt="Captura real de la pantalla principal de Dragopedia"
                    className="w-full h-full object-cover object-top transition-transform duration-300 hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f18] via-black/25 to-transparent pointer-events-none" />
                  <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between gap-4">
                    <span className="text-xs font-mono text-[#d4a853] font-semibold">
                      DISPONIBLE AHORA
                    </span>
                    <span className="text-xs text-slate-300">Enciclopedia Viva</span>
                  </div>
                </div>

                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Archivo Oficial</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {articleCount > 0 ? `${articleCount} Artículos` : "Lore Completo"}
                      </span>
                    </div>
                    <h3 className="font-heading text-2xl font-bold text-slate-50">
                      Dragopedia
                    </h3>
                    <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                      Todo el conocimiento canónico de Caldo de Dragón reunido en un solo lugar: personajes, deidades, dragones, el grafo de las 6 magias primordiales y los mapas interactivos del mundo.
                    </p>
                  </div>

                  {/* Quick module shortcuts */}
                  <div className="space-y-2 border-t border-white/10 pt-4">
                    <Link
                      to="/worldbuilding"
                      className="flex items-center justify-between py-2 text-sm text-slate-200 hover:text-white transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Layers className="w-4 h-4 text-[#a7f9f7]" />
                        <span>Modo Worldbuilding (Tarjetas, Lienzo, Mapas, Pluma)</span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </Link>
                    <Link
                      to="/grafos?tab=magias"
                      className="flex items-center justify-between py-2 text-sm text-slate-300 hover:text-white transition-colors border-t border-white/5"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#d4a853]" />
                        <span>Mandala de Magias Primordiales</span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </Link>
                    <Link
                      to="/mundo"
                      className="flex items-center justify-between py-2 text-sm text-slate-300 hover:text-white transition-colors border-t border-white/5"
                    >
                      <span className="flex items-center gap-2.5">
                        <Globe className="w-4 h-4 text-[#a7f9f7]" />
                        <span>Mapas Interactivos de Ávalon, Aeros y Kaliria</span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </Link>
                    <Link
                      to="/spellbook"
                      className="flex items-center justify-between py-2 text-sm text-slate-300 hover:text-white transition-colors border-t border-white/5"
                    >
                      <span className="flex items-center gap-2.5">
                        <Wand2 className="w-4 h-4 text-[#d4a853]" />
                        <span>Libro de Hechizos y Grimorio 5e</span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </Link>
                  </div>

                  <div className="pt-2">
                    <Link
                      to="/dragopedia"
                      className="w-full py-3 px-4 min-h-[44px] bg-[#d4a853] hover:bg-[#e3ba68] text-[#07090f] font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Iniciar Dragopedia</span>
                    </Link>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 3: Universe Pillars & Shattered Timelines Waitlist */}
        <section id="universo" className="border-b border-white/10">
          <div className="max-w-[1320px] mx-auto px-6 py-16 space-y-12">
            {/* Universe Snapshot Grid (4 clean stat columns) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-12 border-b border-white/10">
              <div className="space-y-1">
                <p className="text-2xl sm:text-3xl font-heading font-bold text-slate-50 tabular-nums">
                  {articleCount > 0 ? articleCount : "120+"}
                </p>
                <p className="text-xs sm:text-sm text-slate-400">
                  Crónicas y entradas de lore registradas en Dragopedia
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-2xl sm:text-3xl font-heading font-bold text-slate-50 tabular-nums">
                  3 Reinos
                </p>
                <p className="text-xs sm:text-sm text-slate-400">
                  Cartografía de Ávalon, Aeros y Kaliria con marcadores
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-2xl sm:text-3xl font-heading font-bold text-slate-50 tabular-nums">
                  6 Polos
                </p>
                <p className="text-xs sm:text-sm text-slate-400">
                  Escuelas primordiales de maná y Magia Áurea de 2ª generación
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-2xl sm:text-3xl font-heading font-bold text-[#a7f9f7] tabular-nums">
                  Coming Soon
                </p>
                <p className="text-xs sm:text-sm text-slate-400">
                  CdD: Shattered Timelines actualmente en desarrollo
                </p>
              </div>
            </div>

            {/* Shattered Timelines Coming Soon Notification Panel */}
            <div
              id="shattered-aviso"
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-[#0b0f18] border border-white/10 rounded-2xl p-7 sm:p-10"
            >
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono text-[#a7f9f7]">
                  <span>CdD: Shattered Timelines</span>
                  <span aria-hidden="true">·</span>
                  <span>COMING SOON</span>
                </div>
                <h2
                  className="font-heading text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight"
                  style={{ textWrap: "balance" }}
                >
                  Recibe novedades del lanzamiento de Shattered Timelines
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                  Registra tu correo para enterarte cuando publiquemos el primer tráiler jugable, diarios de desarrollo y acceso anticipado a las crónicas temporales.
                </p>
              </div>

              <div className="lg:col-span-5">
                {notifySaved ? (
                  <div className="p-5 rounded-xl bg-[#0e1a24] border border-[#a7f9f7]/30 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#a7f9f7]">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Aviso registrado correctamente</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Guardado para <span className="font-mono text-white">{savedEmail}</span>. Puedes explorar Dragopedia mientras tanto.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifySaved(false);
                        try {
                          localStorage.removeItem("cdd_shattered_waitlist_email");
                        } catch {}
                      }}
                      className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer pt-1"
                    >
                      Cambiar correo
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleWaitlistSubmit} noValidate className="space-y-3">
                    <label
                      htmlFor="waitlist-email"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Correo electrónico para avisos oficiales
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="waitlist-email"
                        type="email"
                        value={notifyEmail}
                        onChange={(e) => {
                          setNotifyEmail(e.target.value);
                          if (notifyError) setNotifyError(null);
                        }}
                        placeholder="tu@correo.com"
                        className="flex-1 min-h-[44px] px-3.5 py-2.5 text-sm bg-[#07090f] border border-white/15 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a7f9f7]"
                      />
                      <button
                        type="submit"
                        className="px-5 py-2.5 min-h-[44px] bg-[#a7f9f7] hover:bg-[#c8fcfb] text-[#07090f] text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Avisarme
                      </button>
                    </div>
                    {notifyError && (
                      <p className="text-xs text-rose-400" role="alert">
                        {notifyError}
                      </p>
                    )}
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Official Footer */}
      <footer className="bg-[#07090f]">
        <div className="max-w-[1320px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo_caldo_de_dragon.png"
              alt="Caldo de Dragón"
              referrerPolicy="no-referrer"
              className="w-6 h-6 object-contain"
            />
            <span className="font-heading text-sm font-bold text-slate-200">
              Caldo de Dragón
            </span>
            <span className="text-xs text-slate-500">·</span>
            <span className="text-xs text-slate-400">Portal Oficial del Universo</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-400">
            <Link to="/dragopedia" className="hover:text-white transition-colors">
              Dragopedia
            </Link>
            <Link to="/worldbuilding" className="hover:text-white transition-colors">
              Modo Worldbuilding
            </Link>
            <Link to="/grafos" className="hover:text-white transition-colors">
              Atlas de Grafos
            </Link>
            <Link to="/mundo" className="hover:text-white transition-colors">
              Mapas del Mundo
            </Link>
            <Link to="/spellbook" className="hover:text-white transition-colors">
              Libro de Hechizos
            </Link>
            <Link to="/diario" className="hover:text-white transition-colors">
              Diario del Cazador
            </Link>
          </div>
        </div>
      </footer>

      {/* Screenshot Lightbox Modal */}
      {activeLightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-[#0b0f18] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-2.5 text-xs">
                <span
                  className={`font-medium ${
                    activeLightboxItem.project === "shattered"
                      ? "text-[#a7f9f7]"
                      : "text-[#d4a853]"
                  }`}
                >
                  {activeLightboxItem.projectLabel}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-heading font-bold text-slate-100 text-sm">
                  {activeLightboxItem.title}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Cerrar imagen"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-video bg-black">
              <ImageWithFallback
                src={activeLightboxItem.src}
                alt={activeLightboxItem.title}
                fallbackGradient={activeLightboxItem.fallbackGradient}
                className="w-full h-full object-contain"
              />

              {GALLERY_ITEMS.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Captura anterior"
                    onClick={() =>
                      setLightboxIndex((idx) =>
                        idx === null
                          ? 0
                          : (idx - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-black/70 hover:bg-black/90 text-white border border-white/15 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Siguiente captura"
                    onClick={() =>
                      setLightboxIndex((idx) =>
                        idx === null ? 0 : (idx + 1) % GALLERY_ITEMS.length
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-black/70 hover:bg-black/90 text-white border border-white/15 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-4 text-xs text-slate-300">
              <p>{activeLightboxItem.caption}</p>
              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                {(lightboxIndex ?? 0) + 1} / {GALLERY_ITEMS.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
