import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Home } from "./components/Home";
import { ArticleView } from "./components/ArticleView";
import { CategoryView } from "./components/CategoryView";
import { SearchView } from "./components/SearchView";
import { BulkImportProvider } from "./context/BulkImportContext";
import { CategoryProvider } from "./context/CategoryContext";
import { LanguageProvider } from "./context/LanguageContext";
import { VisualEditorProvider } from "./context/VisualEditorContext";
import { UIContentProvider } from "./context/UIContentContext";
import { FloatingMapProvider } from "./context/FloatingMapContext";
import { FloatingMapContainer } from "./components/FloatingMapContainer";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { PageSkeleton } from "./components/WikiSkeleton";

// Lazy-loaded heavy routes for fast initial load & code splitting
const ArticleEditor = lazy(() => import("./components/ArticleEditor").then((m) => ({ default: m.ArticleEditor })));
const WorldGraph = lazy(() => import("./components/WorldGraph").then((m) => ({ default: m.WorldGraph })));
const WorldMap = lazy(() => import("./components/WorldMap").then((m) => ({ default: m.WorldMap })));
const TarotAnalyzer = lazy(() => import("./components/TarotAnalyzer").then((m) => ({ default: m.TarotAnalyzer })));
const TarotChatbot = lazy(() => import("./components/TarotChatbot").then((m) => ({ default: m.TarotChatbot })));
const FilterManager = lazy(() => import("./components/FilterManager").then((m) => ({ default: m.FilterManager })));
const DiarioCazador = lazy(() => import("./components/DiarioCazador").then((m) => ({ default: m.DiarioCazador })));
const SpellbookView = lazy(() => import("./components/SpellbookView").then((m) => ({ default: m.SpellbookView })));
const BestiaryView = lazy(() => import("./components/BestiaryView").then((m) => ({ default: m.BestiaryView })));
const CaldoDragonApp = lazy(() => import("./components/CaldoDragonApp").then((m) => ({ default: m.CaldoDragonApp })));
const ForjaMapasApp = lazy(() => import("./components/ForjaMapasApp").then((m) => ({ default: m.ForjaMapasApp })));
const DMSanctum = lazy(() => import("./components/DMSanctum").then((m) => ({ default: m.DMSanctum })));

export default function App() {
  return (
    <ErrorBoundary fallbackTitle="Ha ocurrido un error en la aplicación">
      <BrowserRouter>
        <LanguageProvider>
          <CategoryProvider>
            <BulkImportProvider>
              <VisualEditorProvider>
                <UIContentProvider>
                  <FloatingMapProvider>
                    <FloatingMapContainer />
                    <Suspense fallback={<PageSkeleton />}>
                      <Routes>
                        <Route path="/tarot-chat" element={<TarotChatbot standalone={true} />} />
                        <Route path="/*" element={
                          <Layout>
                            <Suspense fallback={<PageSkeleton />}>
                              <Routes>
                                <Route path="/" element={<Home />} />
                                <Route path="/dragopedia" element={<Home />} />
                                <Route path="/dracopedia" element={<Home />} />
                                <Route path="/articulo/:slug" element={<ArticleView />} />
                                <Route path="/articulos/:slug" element={<ArticleView />} />
                                <Route path="/wiki/:slug" element={<ArticleView />} />
                                <Route path="/wiki/articulo/:slug" element={<ArticleView />} />
                                <Route path="/tomo/:slug" element={<ArticleView />} />
                                <Route path="/tomos/:slug" element={<ArticleView />} />
                                <Route path="/entry/:slug" element={<ArticleView />} />
                                <Route path="/post/:slug" element={<ArticleView />} />
                                <Route path="/p/:slug" element={<ArticleView />} />
                                <Route path="/categoria/:slug" element={<CategoryView />} />
                                <Route path="/buscar" element={<SearchView />} />
                                <Route path="/nuevo" element={<ArticleEditor />} />
                                <Route path="/editar/:slug" element={<ArticleEditor />} />
                                <Route path="/grafo" element={<WorldGraph />} />
                                <Route path="/grafos" element={<WorldGraph />} />
                                <Route path="/mundo" element={<WorldMap />} />
                                <Route path="/bestiario" element={<BestiaryView />} />
                                <Route path="/bestiario/:index" element={<BestiaryView />} />
                                <Route path="/spellbook" element={<SpellbookView />} />
                                <Route path="/hechizos" element={<SpellbookView />} />
                                <Route path="/libro-de-hechizos" element={<SpellbookView />} />
                                <Route path="/filtros" element={<FilterManager />} />
                                <Route path="/tarot-ai" element={<TarotAnalyzer />} />
                                <Route path="/diario" element={<DiarioCazador />} />
                                <Route path="/caldo-app" element={<CaldoDragonApp />} />
                                <Route path="/forja-mapas" element={<ForjaMapasApp />} />
                                <Route path="/dm-sanctum" element={<DMSanctum />} />
                                <Route path="/dm" element={<DMSanctum />} />
                              </Routes>
                            </Suspense>
                          </Layout>
                        } />
                      </Routes>
                    </Suspense>
                  </FloatingMapProvider>
                </UIContentProvider>
              </VisualEditorProvider>
            </BulkImportProvider>
          </CategoryProvider>
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
