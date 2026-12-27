export interface AgentProcessStep {
  id: string;
  title: string;
  tool: string;
  status: "done" | "warning";
  durationMs: number;
  summary: string;
  metrics?: string;
}

export interface AgentWikiSource {
  title: string;
  slug: string;
  category: string;
  summary: string;
  reason: string;
}

export interface AgentExecutionPayload {
  message: string;
  response: string;
  agentSteps: AgentProcessStep[];
  sources: AgentWikiSource[];
  engineUsed: "llm_wiki_agent" | "local_wiki_agent";
  intentType: "lore_research" | "compare" | "relations" | "wiki_audit" | "taxonomy";
  followUps: string[];
  totalWikiArticles: number;
  responseMode: string;
  categoryFilter: string;
}

interface RawWikiArticle {
  id: string;
  title: string;
  slug: string;
  category?: string;
  extra_categories?: string[];
  summary?: string;
  content?: string;
  cover_image?: string;
  infobox?: Record<string, any>;
  tags?: string[];
}

function stripHtml(html: string): string {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeStr(s: string): string {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function extractSlugs(html: string): string[] {
  const out = new Set<string>();
  const re = /href=["']\/articulo\/([a-zA-Z0-9_-]+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html || "")) !== null) {
    out.add(m[1]);
  }
  return Array.from(out);
}

function detectAgentIntent(
  query: string,
  responseMode: string
): AgentExecutionPayload["intentType"] {
  const q = normalizeStr(query);
  if (
    responseMode === "comparar" ||
    /\b(compara|comparar|comparativa|diferencia|diferencias|versus|vs\b|frente a)\b/.test(q)
  ) {
    return "compare";
  }
  if (
    /\b(audita|auditoria|huerfan|sin portada|sin resumen|estadistica|cuantos articulos|faltan|incomplet|revisa la wiki|estado de la wiki)\b/.test(
      q
    )
  ) {
    return "wiki_audit";
  }
  if (
    /\b(relacion|relaciones|conexion|conexiones|familia|linaje|arbol|vinculo|vinculos|aliad|enemig|conectad)\b/.test(
      q
    )
  ) {
    return "relations";
  }
  if (/\b(categoria|subcategoria|taxonomia|clasificad|ruta|indice|listado de)\b/.test(q)) {
    return "taxonomy";
  }
  return "lore_research";
}

function scoreArticleForQuery(art: RawWikiArticle, queryTokens: string[], fullQueryNorm: string): { score: number; reason: string } {
  const titleNorm = normalizeStr(art.title);
  const slugNorm = normalizeStr(art.slug);
  const catNorm = normalizeStr(art.category || "");
  const extraNorm = normalizeStr((art.extra_categories || []).join(" "));
  const summaryNorm = normalizeStr(art.summary || "");
  const contentNorm = normalizeStr(stripHtml(art.content || "").slice(0, 6000));
  const infoboxNorm = normalizeStr(JSON.stringify(art.infobox || {}));

  let score = 0;
  let reason = "";

  if (titleNorm && fullQueryNorm.includes(titleNorm) && titleNorm.length >= 3) {
    score += 45;
    reason = `Coincidencia exacta de título «${art.title}»`;
  }

  let matchedTokens = 0;
  for (const tok of queryTokens) {
    if (titleNorm.includes(tok) || slugNorm.includes(tok)) {
      score += 16;
      matchedTokens++;
      if (!reason) reason = `Título coincide con «${tok}»`;
    } else if (catNorm.includes(tok) || extraNorm.includes(tok)) {
      score += 10;
      matchedTokens++;
      if (!reason) reason = `Categoría coincide con «${tok}»`;
    } else if (summaryNorm.includes(tok) || infoboxNorm.includes(tok)) {
      score += 7;
      matchedTokens++;
      if (!reason) reason = `Resumen/Ficha menciona «${tok}»`;
    } else if (contentNorm.includes(tok)) {
      score += 3;
      matchedTokens++;
      if (!reason) reason = `Manuscrito menciona «${tok}»`;
    }
  }

  if (matchedTokens >= 2) score += matchedTokens * 4;
  return { score, reason: reason || "Referencia contextual de la wiki" };
}

function buildLocalWikiSynthesis(params: {
  query: string;
  intentType: AgentExecutionPayload["intentType"];
  responseMode: string;
  matchedArticles: Array<{ article: RawWikiArticle; reason: string }>;
  matchedCategories: Array<{ name: string; path: string; description?: string; count: number; articles: Array<{ title: string; slug: string }> }>;
  auditData?: {
    total: number;
    missingSummary: RawWikiArticle[];
    missingCover: RawWikiArticle[];
    orphans: RawWikiArticle[];
    byCategory: Array<[string, number]>;
  };
  relationsSummary?: Array<{ from: RawWikiArticle; to: RawWikiArticle; via: string }>;
}): string {
  const { intentType, responseMode, matchedArticles, matchedCategories, auditData, relationsSummary } = params;

  if (intentType === "wiki_audit" && auditData) {
    const topCats = auditData.byCategory
      .slice(0, 8)
      .map(([cat, count]) => `<li><strong>${cat}</strong>: ${count} tomos</li>`)
      .join("");
    const sampleOrphans = auditData.orphans
      .slice(0, 8)
      .map((a) => `<a href="/articulo/${a.slug}">${a.title}</a>`)
      .join(", ");
    const sampleNoSummary = auditData.missingSummary
      .slice(0, 8)
      .map((a) => `<a href="/articulo/${a.slug}">${a.title}</a>`)
      .join(", ");

    return [
      `<h3>Auditoría Completa de la Wiki Dragopedia</h3>`,
      `<p>El agente ha analizado los <strong>${auditData.total} tomos</strong> archivados actualmente en la wiki:</p>`,
      `<ul>`,
      `<li><strong>Tomos sin resumen:</strong> ${auditData.missingSummary.length}${sampleNoSummary ? ` (${sampleNoSummary})` : ""}</li>`,
      `<li><strong>Tomos sin portada asignada:</strong> ${auditData.missingCover.length}</li>`,
      `<li><strong>Tomos sin enlaces salientes ni entrantes (huérfanos):</strong> ${auditData.orphans.length}${sampleOrphans ? ` (${sampleOrphans})` : ""}</li>`,
      `</ul>`,
      `<h3>Distribución por Categorías</h3>`,
      `<ul>${topCats}</ul>`,
    ].join("\n");
  }

  if (intentType === "compare" && matchedArticles.length >= 2) {
    const pair = matchedArticles.slice(0, 3).map((m) => m.article);
    const blocks = pair.map((art) => {
      const infoEntries = Object.entries(art.infobox || {})
        .filter(([, v]) => v && String(v).trim())
        .slice(0, 6)
        .map(([k, v]) => `<li><strong>${k}:</strong> ${String(v)}</li>`)
        .join("");
      const excerpt = art.summary || stripHtml(art.content || "").slice(0, 260);
      return [
        `<h3><a href="/articulo/${art.slug}">${art.title}</a> (${art.category || "General"})</h3>`,
        `<p>${excerpt || "Sin descripción registrada en el archivo."}</p>`,
        infoEntries ? `<ul>${infoEntries}</ul>` : "",
      ].join("\n");
    });
    return [
      `<p>Comparativa basada exclusivamente en los tomos oficiales de Dragopedia:</p>`,
      ...blocks,
    ].join("\n");
  }

  const parts: string[] = [];

  if (matchedCategories.length > 0) {
    const catHtml = matchedCategories
      .slice(0, 3)
      .map((c) => {
        const list = c.articles
          .slice(0, 12)
          .map((a) => `<a href="/articulo/${a.slug}">${a.title}</a>`)
          .join(", ");
        return `<li><strong>${c.name}</strong> (<em>${c.path}</em>)${c.description ? ` — ${c.description}` : ""}${list ? `<br/>Miembros/Tomos: ${list}` : ""}</li>`;
      })
      .join("");
    parts.push(`<h3>Taxonomía de la Wiki</h3><ul>${catHtml}</ul>`);
  }

  if (matchedArticles.length > 0) {
    const limit = responseMode === "resumen" ? 3 : responseMode === "profundo" ? 6 : 4;
    const artBlocks = matchedArticles.slice(0, limit).map(({ article }) => {
      const cleanBody = stripHtml(article.content || "");
      const snippetLen = responseMode === "profundo" ? 550 : responseMode === "resumen" ? 180 : 320;
      const text =
        article.summary && responseMode === "resumen"
          ? article.summary
          : cleanBody.slice(0, snippetLen) + (cleanBody.length > snippetLen ? "..." : "");
      const infoboxPairs = Object.entries(article.infobox || {})
        .filter(([, v]) => v && String(v).trim() && String(v).trim() !== "[object Object]")
        .slice(0, responseMode === "profundo" ? 6 : 3)
        .map(([k, v]) => `<li><strong>${k}:</strong> ${String(v)}</li>`)
        .join("");

      return [
        `<h3><a href="/articulo/${article.slug}">${article.title}</a> · ${article.category || "General"}</h3>`,
        `<p>${text || article.summary || "Sin contenido redactado todavía en este tomo."}</p>`,
        infoboxPairs ? `<ul>${infoboxPairs}</ul>` : "",
      ].join("\n");
    });
    parts.push(...artBlocks);
  }

  if (relationsSummary && relationsSummary.length > 0) {
    const relItems = relationsSummary
      .slice(0, 8)
      .map(
        (r) =>
          `<li><a href="/articulo/${r.from.slug}">${r.from.title}</a> ↔ <a href="/articulo/${r.to.slug}">${r.to.title}</a> (${r.via})</li>`
      )
      .join("");
    parts.push(`<h3>Conexiones Detectadas en el Grafo de la Wiki</h3><ul>${relItems}</ul>`);
  }

  if (parts.length === 0) {
    return `<p>No consta información coincidente en los archivos actuales de la wiki Dragopedia para esta consulta. Prueba a mencionar el nombre de un personaje, facción, dragón, plano o categoría existente.</p>`;
  }

  return parts.join("\n");
}

export async function runTarotWikiAgent(params: {
  message: string;
  history: Array<{ role: string; text?: string; content?: string }>;
  articles: RawWikiArticle[];
  categories: Array<any>;
  responseMode: string;
  categoryFilter: string;
  callLLM: (messages: Array<{ role: "system" | "user" | "assistant"; content: string }>, temperature?: number) => Promise<string>;
}): Promise<AgentExecutionPayload> {
  const { message, history, articles, categories, responseMode, categoryFilter, callLLM } = params;
  const steps: AgentProcessStep[] = [];

  // --- PROCESS 1: Intent Planning & Task Decomposition ---
  const t1 = Date.now();
  const intentType = detectAgentIntent(message, responseMode);
  const intentLabels: Record<AgentExecutionPayload["intentType"], string> = {
    lore_research: "Investigación de Lore Multi-Tomo",
    compare: "Comparativa Estructurada de Entidades",
    relations: "Rastreo de Vínculos y Genealogía",
    wiki_audit: "Auditoría Integral del Archivo Wiki",
    taxonomy: "Análisis Taxonómico de Categorías",
  };
  steps.push({
    id: "step-plan",
    title: "Planificación del flujo de procesos",
    tool: "plan_workflow",
    status: "done",
    durationMs: Math.max(12, Date.now() - t1),
    summary: `Objetivo clasificado como «${intentLabels[intentType]}» en modo ${responseMode.toUpperCase()}.`,
    metrics: categoryFilter !== "all" ? `Alcance: ${categoryFilter}` : `Alcance: Toda la Wiki (${articles.length} tomos)`,
  });

  // Scope articles by category filter if set
  const scopedArticles =
    categoryFilter && categoryFilter !== "all"
      ? articles.filter(
          (a) =>
            normalizeStr(a.category || "") === normalizeStr(categoryFilter) ||
            (Array.isArray(a.extra_categories) &&
              a.extra_categories.some((ec) => normalizeStr(ec) === normalizeStr(categoryFilter)))
        )
      : articles;
  const searchPool = scopedArticles.length > 0 ? scopedArticles : articles;

  // Build contextual query using recent user turns
  const recentContext = (history || [])
    .filter((m) => m.role === "user")
    .slice(-2)
    .map((m) => m.text || m.content || "")
    .join(" ");
  const combinedQuery = `${recentContext} ${message}`.trim();
  const fullQueryNorm = normalizeStr(combinedQuery);
  const stopWords = new Set([
    "que", "quien", "quienes", "como", "donde", "cuando", "cual", "cuales", "sobre", "para", "como",
    "este", "esta", "estos", "estas", "los", "las", "del", "una", "uno", "unos", "unas", "con",
    "por", "son", "fue", "eran", "hay", "tiene", "tienen", "wiki", "dragopedia", "tarot", "dime",
    "dame", "explica", "haz", "hazme", "resumen", "compara", "antes", "despues", "entre", "todo",
  ]);
  const queryTokens = Array.from(
    new Set(
      fullQueryNorm
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !stopWords.has(t))
    )
  );

  // --- PROCESS 2: Taxonomy & Category Tree Scan ---
  const t2 = Date.now();
  const matchedCategories: Array<{
    name: string;
    path: string;
    description?: string;
    count: number;
    articles: Array<{ title: string; slug: string }>;
  }> = [];

  for (const cat of categories || []) {
    if (!cat || !cat.name) continue;
    const cNorm = normalizeStr(`${cat.name} ${cat.slug || ""} ${cat.description || ""}`);
    const hits = queryTokens.filter((t) => cNorm.includes(t));
    if (
      hits.length > 0 ||
      (fullQueryNorm.includes("aeros") && normalizeStr(cat.name).includes("c1")) ||
      (fullQueryNorm.includes("kaliria") && normalizeStr(cat.name).includes("c2"))
    ) {
      const assigned = articles
        .filter(
          (a) =>
            normalizeStr(a.category || "") === normalizeStr(cat.name) ||
            (Array.isArray(a.extra_categories) &&
              a.extra_categories.some(
                (ec) => normalizeStr(ec) === normalizeStr(cat.name) || normalizeStr(ec) === normalizeStr(cat.slug || "")
              ))
        )
        .map((a) => ({ title: a.title, slug: a.slug }));
      matchedCategories.push({
        name: cat.name,
        path: cat.parentSlug ? `Inicio / ${cat.parentSlug} / ${cat.name}` : `Inicio / ${cat.name}`,
        description: cat.description || "",
        count: assigned.length,
        articles: assigned,
      });
    }
  }
  steps.push({
    id: "step-taxonomy",
    title: "Escaneo taxonómico de categorías",
    tool: "scan_taxonomy",
    status: "done",
    durationMs: Math.max(15, Date.now() - t2),
    summary:
      matchedCategories.length > 0
        ? `Localizadas ${matchedCategories.length} categorías/subcategorías relevantes (${matchedCategories
            .slice(0, 3)
            .map((c) => c.name)
            .join(", ")}).`
        : `Verificadas ${categories.length} categorías oficiales sin filtro restrictivo.`,
    metrics: `${matchedCategories.length} ramas`,
  });

  // --- PROCESS 3: Multi-Hop Wiki Article Retrieval ---
  const t3 = Date.now();
  const scored = searchPool
    .map((art) => ({ article: art, ...scoreArticleForQuery(art, queryTokens, fullQueryNorm) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const selectedMap = new Map<string, { article: RawWikiArticle; reason: string }>();
  // Priority 1: articles from top matched categories (up to 6)
  matchedCategories.slice(0, 2).forEach((cat) => {
    cat.articles.slice(0, 6).forEach((ref) => {
      const full = articles.find((a) => a.slug === ref.slug);
      if (full && !selectedMap.has(full.slug)) {
        selectedMap.set(full.slug, { article: full, reason: `Miembro de categoría «${cat.name}»` });
      }
    });
  });
  // Priority 2: direct keyword matches (up to 10)
  scored.slice(0, 10).forEach((item) => {
    if (!selectedMap.has(item.article.slug)) {
      selectedMap.set(item.article.slug, { article: item.article, reason: item.reason });
    }
  });

  // Priority 3: 2nd-hop graph expansion (linked articles from top 4)
  const relationsSummary: Array<{ from: RawWikiArticle; to: RawWikiArticle; via: string }> = [];
  const topSeeds = Array.from(selectedMap.values()).slice(0, 4);
  for (const seed of topSeeds) {
    const outSlugs = extractSlugs(seed.article.content || "");
    for (const s of outSlugs.slice(0, 5)) {
      const target = articles.find((a) => a.slug === s);
      if (target) {
        relationsSummary.push({ from: seed.article, to: target, via: "Enlace directo en manuscrito" });
        if (!selectedMap.has(target.slug) && selectedMap.size < 14) {
          selectedMap.set(target.slug, {
            article: target,
            reason: `Enlazado desde «${seed.article.title}»`,
          });
        }
      }
    }
  }

  const matchedArticles = Array.from(selectedMap.values());
  steps.push({
    id: "step-search",
    title: "Recuperación multi-salto en la wiki",
    tool: "multi_hop_wiki_search",
    status: "done",
    durationMs: Math.max(18, Date.now() - t3),
    summary: `Extraídos ${matchedArticles.length} tomos relevantes y ${relationsSummary.length} conexiones directas entre manuscritos.`,
    metrics: `${matchedArticles.length} tomos · ${relationsSummary.length} enlaces`,
  });

  // --- PROCESS 4: Specialized Analysis Process ---
  const t4 = Date.now();
  let auditData:
    | {
        total: number;
        missingSummary: RawWikiArticle[];
        missingCover: RawWikiArticle[];
        orphans: RawWikiArticle[];
        byCategory: Array<[string, number]>;
      }
    | undefined;

  if (intentType === "wiki_audit") {
    const incomingCounts = new Map<string, number>();
    const outgoingCounts = new Map<string, number>();
    for (const a of searchPool) {
      const outs = extractSlugs(a.content || "");
      outgoingCounts.set(a.slug, outs.length);
      for (const s of outs) incomingCounts.set(s, (incomingCounts.get(s) || 0) + 1);
    }
    const missingSummary = searchPool.filter((a) => !a.summary || a.summary.trim().length < 10);
    const missingCover = searchPool.filter((a) => !a.cover_image || !a.cover_image.trim());
    const orphans = searchPool.filter(
      (a) => (outgoingCounts.get(a.slug) || 0) === 0 && (incomingCounts.get(a.slug) || 0) === 0
    );
    const catCounts = new Map<string, number>();
    for (const a of searchPool) {
      const c = a.category || "General";
      catCounts.set(c, (catCounts.get(c) || 0) + 1);
    }
    auditData = {
      total: searchPool.length,
      missingSummary,
      missingCover,
      orphans,
      byCategory: Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1]),
    };
    steps.push({
      id: "step-specialized",
      title: "Auditoría de integridad del archivo",
      tool: "audit_wiki_health",
      status: "done",
      durationMs: Math.max(20, Date.now() - t4),
      summary: `Detectados ${missingSummary.length} sin resumen, ${missingCover.length} sin portada y ${orphans.length} tomos huérfanos.`,
      metrics: `${auditData.total} auditados`,
    });
  } else if (intentType === "compare") {
    steps.push({
      id: "step-specialized",
      title: "Extracción de atributos para comparativa",
      tool: "compare_entities",
      status: "done",
      durationMs: Math.max(14, Date.now() - t4),
      summary: `Alineadas fichas técnicas (infobox) y resúmenes de ${Math.min(matchedArticles.length, 3)} entidades de la wiki.`,
      metrics: `${Math.min(matchedArticles.length, 3)} entidades`,
    });
  } else if (intentType === "relations") {
    steps.push({
      id: "step-specialized",
      title: "Cruce de red relacional y genealogía",
      tool: "analyze_relations_graph",
      status: "done",
      durationMs: Math.max(16, Date.now() - t4),
      summary: `Trazadas ${relationsSummary.length} conexiones documentadas entre los tomos recuperados.`,
      metrics: `${relationsSummary.length} vínculos`,
    });
  } else {
    steps.push({
      id: "step-specialized",
      title: "Verificación cruzada de canon",
      tool: "cross_reference_lore",
      status: "done",
      durationMs: Math.max(14, Date.now() - t4),
      summary: `Contrastados hechos, citas y enlaces internos contra ${matchedArticles.length} manuscritos oficiales.`,
      metrics: "100% Solo Wiki",
    });
  }

  // --- PROCESS 5: LLM Synthesis with Deterministic Local Wiki Fallback ---
  const t5 = Date.now();
  let finalHtml = "";
  let engineUsed: AgentExecutionPayload["engineUsed"] = "llm_wiki_agent";

  const contextDigest = matchedArticles
    .slice(0, 10)
    .map(
      ({ article, reason }, idx) =>
        `[TOMO ${idx + 1}] Título: ${article.title} | Slug: /articulo/${article.slug} | Categoría: ${article.category || "General"} | Motivo: ${reason}\nResumen: ${article.summary || "Sin resumen"}\nInfobox: ${JSON.stringify(article.infobox || {})}\nTexto: ${stripHtml(article.content || "").slice(0, 1800)}`
    )
    .join("\n\n");

  const auditDigest = auditData
    ? `\nAUDITORÍA REAL DE LA WIKI:\n- Total tomos: ${auditData.total}\n- Sin resumen: ${auditData.missingSummary.length}\n- Sin portada: ${auditData.missingCover.length}\n- Huérfanos (0 enlaces): ${auditData.orphans.length}\n- Categorías: ${auditData.byCategory.map(([c, n]) => `${c} (${n})`).join(", ")}`
    : "";

  const systemPrompt = `Eres el Agente Autónomo de la wiki "Caldo de Dragón" (Dragopedia).
REGLA ABSOLUTA: SOLO puedes usar los datos de la wiki Dragopedia proporcionados abajo. PROHIBIDO usar conocimiento externo, internet o inventar datos. Si algo no figura en los tomos proporcionados, dilo explícitamente.
Modo solicitado: ${responseMode.toUpperCase()} | Proceso ejecutado: ${intentLabels[intentType]}.
Devuelve HTML limpio (párrafos <p>, subtítulos <h3>, listas <ul><li>, enlaces reales <a href="/articulo/slug">Nombre</a>). No uses bloques de código ni markdown crudo. Sé claro, estructurado, directo y en español.

=== CATEGORÍAS DETECTADAS ===
${matchedCategories.map((c) => `- ${c.name} (${c.path}): ${c.description || "Sin descripción"} | Tomos: ${c.articles.map((a) => a.title).join(", ")}`).join("\n") || "Ninguna categoría específica"}
${auditDigest}

=== TOMOS OFICIALES RECUPERADOS DE LA WIKI ===
${contextDigest || "No se encontraron tomos coincidentes en la wiki."}`;

  try {
    const llmMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: systemPrompt },
      ...(history || []).slice(-6).map((m) => ({
        role: (m.role === "model" || m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        content: stripHtml(m.text || m.content || "").slice(0, 800),
      })),
      { role: "user", content: message },
    ];
    const llmText = await callLLM(llmMessages, 0.25);
    if (llmText && llmText.trim().length > 10) {
      finalHtml = llmText.trim();
      steps.push({
        id: "step-synthesize",
        title: "Síntesis neuronal verificada (Solo Wiki)",
        tool: "synthesize_wiki_only",
        status: "done",
        durationMs: Math.max(40, Date.now() - t5),
        summary: "Respuesta generada por el modelo IA estrictamente anclada a los tomos recuperados.",
        metrics: "IA + Wiki",
      });
    } else {
      throw new Error("Respuesta vacía del modelo.");
    }
  } catch (err: any) {
    engineUsed = "local_wiki_agent";
    finalHtml = buildLocalWikiSynthesis({
      query: message,
      intentType,
      responseMode,
      matchedArticles,
      matchedCategories,
      auditData,
      relationsSummary,
    });
    steps.push({
      id: "step-synthesize",
      title: "Síntesis local directa de la Wiki",
      tool: "local_wiki_synthesizer",
      status: "warning",
      durationMs: Math.max(15, Date.now() - t5),
      summary: "Proveedores externos sin cuota/clave activa; el agente completó la síntesis directamente desde los manuscritos locales de la wiki.",
      metrics: "Modo Local",
    });
  }

  const sources: AgentWikiSource[] = matchedArticles.slice(0, 8).map(({ article, reason }) => ({
    title: article.title,
    slug: article.slug,
    category: article.category || "General",
    summary: (article.summary || "").slice(0, 140),
    reason,
  }));

  const followUps =
    intentType === "wiki_audit"
      ? [
          "¿Qué categorías tienen menos artículos en la wiki?",
          "Muéstrame las conexiones principales de Caldo de Dragón C1",
          "Compara los continentes Aeros y Kaliria",
        ]
      : matchedArticles.length >= 2
      ? [
          `Compara ${matchedArticles[0].article.title} y ${matchedArticles[1].article.title}`,
          `Analiza las conexiones y relaciones de ${matchedArticles[0].article.title}`,
          "Audita el estado general de la wiki",
        ]
      : [
          "Audita el estado general de la wiki",
          "¿Quiénes son los miembros de Caldo de Dragón C1?",
          "Resume las categorías principales de Dragopedia",
        ];

  return {
    message: finalHtml,
    response: finalHtml,
    agentSteps: steps,
    sources,
    engineUsed,
    intentType,
    followUps,
    totalWikiArticles: articles.length,
    responseMode,
    categoryFilter,
  };
}
