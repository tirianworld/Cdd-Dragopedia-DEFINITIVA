import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { WikiArticle } from "../types";
import { ArticleCard } from "./ArticleCard";
import { Search, ArrowLeft, BookOpen } from "lucide-react";
import { syncFetch, getCachedArticles } from "../utils/syncArticles";
import { useCategories } from "../context/CategoryContext";

export function SearchView() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  const initialCampana = searchParams.get("campana") || searchParams.get("campaña") || "";
  const { mergedCategories } = useCategories();
  
  const filterByQuery = (allArticles: WikiArticle[], q: string) => {
    const safeArticles = Array.isArray(allArticles) ? allArticles.filter(a => a && a.id) : [];
    if (!q.trim()) return safeArticles;
    const lowerQuery = q.toLowerCase();
    return safeArticles.filter((a: WikiArticle) => {
      if (!a) return false;
      const titleMatch = (a.title && typeof a.title === "string") ? a.title.toLowerCase().includes(lowerQuery) : false;
      const summaryMatch = (a.summary && typeof a.summary === "string") ? a.summary.toLowerCase().includes(lowerQuery) : false;
      const contentMatch = (a.content && typeof a.content === "string") ? a.content.toLowerCase().includes(lowerQuery) : false;
      const tagMatch = Array.isArray(a.tags) ? a.tags.some((t) => t && typeof t === "string" && t.toLowerCase().includes(lowerQuery)) : false;
      return titleMatch || summaryMatch || contentMatch || tagMatch;
    });
  };

  const [articles, setArticles] = useState<WikiArticle[]>(() => {
    const cached = getCachedArticles();
    return filterByQuery(cached, query);
  });

  // Selectable filters state
  const [selCategoria, setSelCategoria] = useState("");
  const [selCampana, setSelCampana] = useState(initialCampana);
  const [selContinente, setSelContinente] = useState("");
  const [selPlano, setSelPlano] = useState("");
  const [selCriatura, setSelCriatura] = useState("");
  const [sortBy, setSortBy] = useState("created_newest");
  const [availableFilters, setAvailableFilters] = useState<Record<string, string[]>>({
    campaña: [],
    continente: [],
    plano: [],
    criatura: []
  });

  useEffect(() => {
    setSelCategoria("");
    setSelCampana(initialCampana);
    setSelContinente("");
    setSelPlano("");
    setSelCriatura("");

    const cached = getCachedArticles();
    if (cached.length > 0) {
      setArticles(filterByQuery(cached, query));
    }

    Promise.all([
      syncFetch("/api/articles").then((res) => res.json()).catch(() => []),
      fetch("/api/filter-categories").then((res) => res.json()).catch(() => ({ campaña: [], continente: [], plano: [], criatura: [] }))
    ])
      .then(([allArticles, filterData]) => {
        setArticles(filterByQuery(allArticles, query));
        setAvailableFilters(filterData || { campaña: [], continente: [], plano: [], criatura: [] });
      })
      .catch((err) => {
        console.error("Error running global search:", err);
      });

    const handleUpdate = () => {
      const fresh = getCachedArticles();
      if (fresh.length > 0) {
        setArticles(filterByQuery(fresh, query));
      }
    };
    window.addEventListener("wiki-articles-updated", handleUpdate);
    return () => window.removeEventListener("wiki-articles-updated", handleUpdate);
  }, [query, initialCampana]);

  // Live client-side filter
  const filteredArticles = (Array.isArray(articles) ? articles : []).filter((a) => {
    if (!a) return false;
    // Categoría filter
    if (selCategoria) {
      const target = selCategoria.toLowerCase().trim();
      const artCat = (a.category || "").toLowerCase().trim();
      const extraMatch = Array.isArray(a.extra_categories)
        ? a.extra_categories.some((ec) => (ec || "").toLowerCase().trim() === target)
        : false;
      if (artCat !== target && !extraMatch) return false;
    }

    // Campaña filter
    if (selCampana) {
      const hasCampana = a.filters?.campaña?.some((v: string) => v && typeof v === "string" && v.toLowerCase() === selCampana.toLowerCase());
      if (!hasCampana) return false;
    }

    // Continente filter
    if (selContinente) {
      const hasContinente = a.filters?.continente?.some((v: string) => v && typeof v === "string" && v.toLowerCase() === selContinente.toLowerCase());
      if (!hasContinente) return false;
    }

    // Plano filter
    if (selPlano) {
      const hasPlano = a.filters?.plano?.some((v: string) => v.toLowerCase() === selPlano.toLowerCase());
      if (!hasPlano) return false;
    }

    // Criatura filter
    if (selCriatura) {
      const hasCriatura = a.filters?.criatura?.some((v: string) => v.toLowerCase() === selCriatura.toLowerCase()) ||
                          a.filters?.entidad?.some((v: string) => v.toLowerCase() === selCriatura.toLowerCase());
      if (!hasCriatura) return false;
    }

    return true;
  });

  // Sort articles based on selection
  const sortedArticles = [...filteredArticles].sort((a, b) => {
    if (sortBy === "created_newest") {
      const dateA = a.created_date ? new Date(a.created_date).getTime() : 0;
      const dateB = b.created_date ? new Date(b.created_date).getTime() : 0;
      return dateB - dateA;
    }
    if (sortBy === "created_oldest") {
      const dateA = a.created_date ? new Date(a.created_date).getTime() : 0;
      const dateB = b.created_date ? new Date(b.created_date).getTime() : 0;
      return dateA - dateB;
    }
    if (sortBy === "name_asc") {
      return a.title.localeCompare(b.title);
    }
    if (sortBy === "name_desc") {
      return b.title.localeCompare(a.title);
    }
    return 0;
  });

  const hasActiveFilters = Boolean(selCategoria || selCampana || selContinente || selPlano || selCriatura);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
        <Link to="/dragopedia" className="hover:text-foreground transition-colors">Inicio</Link>
        <span className="opacity-40">/</span>
        <span className="text-primary font-semibold uppercase tracking-wider text-[10px]">Búsqueda Global</span>
      </div>

      {/* AAA Editorial Search Hero */}
      <header className="relative bg-gradient-to-b from-[#0b101c] to-[#070a12] border border-white/[0.09] rounded-2xl p-5 sm:p-6 shadow-2xl overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-4 h-px bg-primary/60" />
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-primary font-semibold">
                Archivo de la Dracopedia
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-wide text-foreground">
              {query ? `Resultados para "${query}"` : "Búsqueda Global"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Explora y filtra todos los manuscritos registrados de Caldo de Dragón.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-right">
              <span className="block font-mono text-lg font-bold text-foreground leading-none tabular-nums">
                {sortedArticles.length}
              </span>
              <span className="block text-[9px] font-heading uppercase tracking-[0.18em] text-muted-foreground mt-1">
                Coincidencias
              </span>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelCategoria("");
                  setSelCampana("");
                  setSelContinente("");
                  setSelPlano("");
                  setSelCriatura("");
                }}
                className="h-10 px-3.5 rounded-xl bg-secondary/70 hover:bg-secondary border border-border text-[11px] font-medium text-foreground transition-colors cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      </header>

      {/* AAA Dropdown Filters */}
      <div className="bg-card/80 backdrop-blur-md border border-border/80 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 shadow-sm">
        <div className="space-y-1.5">
          <label className="text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-[0.14em] block">Categoría</label>
          <select
            value={selCategoria}
            onChange={(e) => setSelCategoria(e.target.value)}
            className="w-full h-9 px-2.5 bg-secondary/70 border border-border/80 rounded-lg text-foreground focus:outline-none focus:border-primary/50 text-xs transition-all"
          >
            <option value="">Todas las categorías</option>
            {mergedCategories.map((cat) => (
              <option key={cat.id || cat.slug} value={cat.name}>
                {cat.parentId || cat.parentSlug ? `— ${cat.name}` : cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-[0.14em] block">Campaña</label>
          <select
            value={selCampana}
            onChange={(e) => setSelCampana(e.target.value)}
            className="w-full h-9 px-2.5 bg-secondary/70 border border-border/80 rounded-lg text-foreground focus:outline-none focus:border-primary/50 text-xs transition-all"
          >
            <option value="">Todas las campañas</option>
            {(availableFilters.campaña || []).map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-[0.14em] block">Continente</label>
          <select
            value={selContinente}
            onChange={(e) => setSelContinente(e.target.value)}
            className="w-full h-9 px-2.5 bg-secondary/70 border border-border/80 rounded-lg text-foreground focus:outline-none focus:border-primary/50 text-xs transition-all"
          >
            <option value="">Todos los continentes</option>
            {(availableFilters.continente || []).map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-[0.14em] block">Plano</label>
          <select
            value={selPlano}
            onChange={(e) => setSelPlano(e.target.value)}
            className="w-full h-9 px-2.5 bg-secondary/70 border border-border/80 rounded-lg text-foreground focus:outline-none focus:border-primary/50 text-xs transition-all"
          >
            <option value="">Todos los planos</option>
            {(availableFilters.plano || []).map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-[0.14em] block">Criatura / Especie</label>
          <select
            value={selCriatura}
            onChange={(e) => setSelCriatura(e.target.value)}
            className="w-full h-9 px-2.5 bg-secondary/70 border border-border/80 rounded-lg text-foreground focus:outline-none focus:border-primary/50 text-xs transition-all"
          >
            <option value="">Todas las criaturas</option>
            {(availableFilters.criatura || []).map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-[0.14em] block">Ordenar Por</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full h-9 px-2.5 bg-secondary/70 border border-border/80 rounded-lg text-primary focus:outline-none focus:border-primary/50 text-xs transition-all font-medium"
          >
            <option value="created_newest">Más nuevos</option>
            <option value="created_oldest">Más antiguos</option>
            <option value="name_asc">Nombre (A - Z)</option>
            <option value="name_desc">Nombre (Z - A)</option>
          </select>
        </div>
      </div>

      {sortedArticles.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedArticles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-card/30 rounded-2xl border border-border/70 max-w-lg mx-auto mt-8">
          <Search className="h-9 w-9 text-muted-foreground/45 mx-auto mb-3" />
          <h3 className="font-heading font-semibold text-sm text-foreground">Sin resultados</h3>
          <p className="text-xs text-muted-foreground mt-2 px-6 leading-relaxed">
            No se encontraron crónicas o manuscritos que coincidan con la búsqueda de <strong className="text-foreground">"{query}"</strong> o los filtros activos. Intenta cambiar los desplegables o buscar términos como "Glimmerstone" o "Aeros".
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link 
              to="/dragopedia"
              className="px-4 py-1.5 text-xs bg-secondary hover:bg-secondary/80 border border-border text-foreground font-medium rounded-md transition-all"
            >
              Volver al Inicio
            </Link>
            <Link 
              to="/nuevo"
              className="px-4 py-1.5 text-xs bg-primary/25 hover:bg-primary/35 text-primary border border-primary/30 font-semibold rounded-md transition-all"
            >
              Crear Nuevo Artículo
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
