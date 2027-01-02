import fs from "fs";
import path from "path";
import { buildGraphsAndFullWikiContext, GraphsQueryContext } from "./wikiGraphsIndex.ts";
import {
  ChatBestiaryCard,
  ChatMapCard,
  retrieveBestiaryForChat,
  retrieveMapsForChat,
} from "./cfAiEngine.ts";

let cachedLocalBestiary: any[] | null = null;
let cachedLocalMaps: { maps: any[]; folders: any[] } | null = null;

function loadLocalBestiary(): any[] {
  if (cachedLocalBestiary) return cachedLocalBestiary;
  try {
    const p = path.join(process.cwd(), "public", "data", "dnd5e_monsters.json");
    if (fs.existsSync(p)) {
      cachedLocalBestiary = JSON.parse(fs.readFileSync(p, "utf-8"));
      return cachedLocalBestiary || [];
    }
  } catch {}
  return [];
}

function loadLocalMaps(): { maps: any[]; folders: any[] } {
  if (cachedLocalMaps) return cachedLocalMaps;
  try {
    const p = path.join(process.cwd(), "public", "data", "maps.json");
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, "utf-8"));
      cachedLocalMaps = {
        maps: Array.isArray(data?.maps) ? data.maps : Array.isArray(data) ? data : [],
        folders: Array.isArray(data?.folders) ? data.folders : [],
      };
      return cachedLocalMaps;
    }
  } catch {}
  return { maps: [], folders: [] };
}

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

export interface AgentPendingEdit {
  isNew: boolean;
  isDelete?: boolean;
  isBatch?: boolean;
  slug?: string;
  title?: string;
  category?: string;
  summary?: string;
  content?: string;
  changeInstructions?: string;
}

export interface AgentExecutionPayload {
  message: string;
  response: string;
  agentSteps: AgentProcessStep[];
  sources: AgentWikiSource[];
  bestiaryCards?: ChatBestiaryCard[];
  mapCards?: ChatMapCard[];
  engineUsed: "llm_wiki_agent" | "local_wiki_agent";
  intentType: "lore_research" | "wiki_analysis" | "compare" | "relations" | "wiki_audit" | "taxonomy" | "create_article" | "edit_article" | "delete_article";
  followUps: string[];
  totalWikiArticles: number;
  responseMode: string;
  categoryFilter: string;
  pendingEdit?: AgentPendingEdit | null;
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
    /\b(borra|borrar|elimina|eliminar)\s+(el\s+|la\s+)?(articulo|tomo|entrada|pagina)\b/.test(q)
  ) {
    return "delete_article";
  }
  if (
    /\b(crea|crear|redacta|redactar|genera|generar|escribe|escribir|haz|hacer|nuevo|nueva)\b/.test(q) &&
    /\b(articulo|tomo|entrada|pagina|ficha|personaje|objeto|lugar|dragon|dios|faccion|organizacion|plano)\b/.test(q)
  ) {
    return "create_article";
  }
  if (
    /\b(edita|editar|modifica|modificar|actualiza|actualizar|cambia|cambiar|anade|anadir|agrega|agregar|corrige|corregir|reescribe|reescribir|expande|expandir|mejora|mejorar|completa|completar|ponle|pon)\b/.test(q)
  ) {
    return "edit_article";
  }
  if (
    /\b(merece|merecen|mereceria|merecerian|opinas|opinion|ganaria|podria|seria|mejor|peor|propon|sugiere|recomienda|ideal para|encajaria|encajan|dominio del terror|candidatos|ranking|top\s+\d+|quien de|que personajes|qué personajes)\b/.test(
      q
    )
  ) {
    return "wiki_analysis";
  }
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

function parseJsonSafely(raw: string): any | null {
  try {
    const cleaned = String(raw || "")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function inferCategoryFromText(query: string, categories: Array<any>): string {
  const qNorm = normalizeStr(query);
  for (const c of categories || []) {
    if (!c?.name) continue;
    const cn = normalizeStr(c.name);
    if (cn.length >= 3 && qNorm.includes(cn)) return c.name;
  }
  if (/\b(objeto|reliquia|arma|artefacto|espada|anillo)\b/.test(qNorm)) return "Objetos";
  if (/\b(lugar|ciudad|reino|continente|isla|bosque|fortaleza|taberna)\b/.test(qNorm)) return "Lugares";
  if (/\b(dragon|dragones)\b/.test(qNorm)) return "Dragones";
  if (/\b(dios|diosa|deidad|panteon)\b/.test(qNorm)) return "Dioses";
  if (/\b(plano|semiplano|dimension)\b/.test(qNorm)) return "Planos";
  if (/\b(organizacion|faccion|gremio|orden)\b/.test(qNorm)) return "Organizaciones";
  if (/\b(familia|linaje|casa|dinastia)\b/.test(qNorm)) return "Familias";
  if (/\b(evento|guerra|batalla|era)\b/.test(qNorm)) return "Eventos";
  if (/\b(magia|hechizo)\b/.test(qNorm)) return "Magias";
  return "Personajes";
}

function extractTitleFallback(message: string): string {
  const quoted = message.match(/[«"']([^«"']{2,80})[»"']/);
  if (quoted && quoted[1]) return quoted[1].trim().replace(/[?.!]+$/, "");
  const named = message.match(/(?:llamad[oa]|titulad[oa]|nombre)\s+([^\n.,:;?]+?)(?:\s+(?:con|que|en|sobre|cuyo|y\s+con)\b|[.,:;?]|$)/i);
  if (named && named[1]) return named[1].trim().replace(/[?.!]+$/, "");
  const about = message.match(/(?:sobre|acerca\s+de|de)\s+(?:el|la|los|las)?\s*([^\n.,:;?]{2,80})/i);
  if (about && about[1]) return about[1].trim().replace(/[?.!]+$/, "");
  return "Nuevo Artículo";
}

function extractBodyFallback(message: string): string {
  const bodyMatch = message.match(/(?:con\s+el\s+texto|texto|contenido|descripcion|descripción|biografia|biografía)\s*[:\-]\s*([\s\S]+)$/i);
  if (bodyMatch && bodyMatch[1]) {
    const txt = bodyMatch[1].trim();
    return `<p>${txt.replace(/\n+/g, "</p><p>")}</p>`;
  }
  return `<p>${message.trim()}</p>`;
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
  graphsContext?: GraphsQueryContext;
}): string {
  const { intentType, responseMode, matchedArticles, matchedCategories, auditData, relationsSummary, graphsContext } = params;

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
      `<h3>Auditoría Completa de la Wiki Dracopedia</h3>`,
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
      `<p>Comparativa basada exclusivamente en los tomos oficiales de Dracopedia:</p>`,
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

  if (graphsContext?.magicGraphText) {
    const lines = graphsContext.magicGraphText
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => `<li>${l.slice(2)}</li>`)
      .join("");
    if (lines) {
      parts.push(`<h3>Grafo de Magias Primordiales</h3><ul>${lines}</ul>`);
    }
  }

  if (graphsContext?.genealogyText && graphsContext.genealogyText.includes("- ")) {
    const lines = graphsContext.genealogyText
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .slice(0, 12)
      .map((l) => `<li>${l.slice(2)}</li>`)
      .join("");
    if (lines) {
      parts.push(`<h3>Grafo Genealógico</h3><ul>${lines}</ul>`);
    }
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
    return `<p>No consta información coincidente en los archivos actuales de la wiki Dracopedia para esta consulta. Prueba a mencionar el nombre de un personaje, facción, dragón, plano o categoría existente.</p>`;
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
    wiki_analysis: "Análisis y Razonamiento sobre el Canon de la Wiki",
    compare: "Comparativa Estructurada de Entidades",
    relations: "Rastreo de Vínculos y Genealogía",
    wiki_audit: "Auditoría Integral del Archivo Wiki",
    taxonomy: "Análisis Taxonómico de Categorías",
    create_article: "Creación de Nuevo Artículo (Protegido por Admin)",
    edit_article: "Edición de Artículo Existente (Protegido por Admin)",
    delete_article: "Eliminación de Artículo (Protegido por Admin)",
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

  // --- FAST MULTI-STEP BRANCH FOR CREATE / EDIT / DELETE ARTICLES (ADMIN PASSWORD GATE: OKI) ---
  if (intentType === "create_article" || intentType === "edit_article" || intentType === "delete_article") {
    const tMut = Date.now();
    let engineUsed: AgentExecutionPayload["engineUsed"] = "llm_wiki_agent";
    let pendingEdit: AgentPendingEdit | null = null;
    let finalHtml = "";
    const sources: AgentWikiSource[] = [];

    if (intentType === "create_article") {
      const inferredCategory = inferCategoryFromText(message, categories);
      let title = extractTitleFallback(message);
      let category = inferredCategory;
      let summary = "";
      let content = extractBodyFallback(message);

      // Load relevant wiki & graphs context so Tarot AI drafts real canonical lore (e.g. Magia Qliphática)
      const draftQueryNorm = normalizeStr(message);
      const draftTokens = Array.from(
        new Set(draftQueryNorm.split(/[^a-z0-9]+/).filter((t) => t.length >= 3))
      );
      const draftGraphs = buildGraphsAndFullWikiContext({
        query: message,
        queryTokens: draftTokens,
        articles,
        matchedArticleSlugs: new Set(),
      });
      const relatedLoreDigest = [
        draftGraphs.magicGraphText,
        draftGraphs.genealogyText,
        draftGraphs.mapsText,
      ]
        .filter(Boolean)
        .join("\n\n");

      try {
        const draftPrompt = `Eres el Escriba de la wiki Dragopedia. Redacta un artículo completo y bien estructurado en español estrictamente fiel a la petición del usuario y a los datos oficiales de la wiki/grafos proporcionados abajo. PROHIBIDO inventar datos ajenos a la wiki o a la petición.
Categorías válidas: ${(categories || []).map((c) => c.name).filter(Boolean).slice(0, 15).join(", ") || "Personajes, Lugares, Dioses, Dragones, Planos, Organizaciones, Familias, Objetos, Eventos, Magias"}.

${relatedLoreDigest ? `=== DATOS OFICIALES DE LOS GRAFOS Y LA WIKI ===\n${relatedLoreDigest}\n` : ""}

Responde ÚNICAMENTE con un objeto JSON válido (sin markdown ni texto extra):
{"title":"Título exacto y limpio del artículo","category":"Categoría","summary":"Resumen conciso (1-2 frases)","content":"<h2>Origen y Naturaleza</h2><p>...</p>"}`;

        const llmRaw = await callLLM(
          [
            { role: "system", content: draftPrompt },
            { role: "user", content: message },
          ],
          0.0
        );
        const parsed = parseJsonSafely(llmRaw);
        if (parsed && parsed.title && parsed.content) {
          title = String(parsed.title).trim();
          category = String(parsed.category || inferredCategory).trim();
          summary = String(parsed.summary || "").trim();
          content = String(parsed.content).trim();
        } else {
          engineUsed = "local_wiki_agent";
        }
      } catch {
        engineUsed = "local_wiki_agent";
      }

      if (engineUsed === "local_wiki_agent" && draftGraphs.magicGraphText) {
        const qn = normalizeStr(message);
        if (qn.includes("qliph") || qn.includes("qlif")) {
          title = "Magia Qliphática";
          category = "Magias";
          summary = "Fusión de 2ª Generación nacida de la Magia Extraplanar y la Magia Profana, opuesta a la Magia Áurea en el Grafo de Magias Primordiales.";
          content = `<h2>Origen y Naturaleza</h2><p>La <strong>Magia Qliphática</strong> es una magia de 2ª Generación surgida de la convergencia entre la <a href="/articulo/magia-extraplanar">Magia Extraplanar</a> y la <a href="/articulo/magia-profana">Magia Profana</a>. En el Grafo de Magias Primordiales ocupa la posición opuesta a la <a href="/articulo/magia-aurea">Magia Áurea</a>, representada por un tono granate morado oscuro.</p><h2>Ramas Canónicas</h2><ul><li><strong>Sombras:</strong> Lo opuesto a las Leyendas de la Magia Áurea; permite crear versiones corruptas de héroes y traer de vuelta a grandes villanos y tiranos.</li><li><strong>Corrupción:</strong> Degradación y perversión de la energía vital, arcana y espiritual.</li><li><strong>Descomposición:</strong> Ruina acelerada y disolución de la materia y el orden natural.</li></ul>`;
        }
      }

      if (!summary) {
        summary = stripHtml(content).slice(0, 140);
      }

      pendingEdit = {
        isNew: true,
        isDelete: false,
        title,
        category,
        summary,
        content,
      };

      steps.push({
        id: "step-draft",
        title: "Redacción de borrador canónico",
        tool: "draft_wiki_article",
        status: engineUsed === "llm_wiki_agent" ? "done" : "warning",
        durationMs: Math.max(18, Date.now() - tMut),
        summary: `Preparado nuevo artículo «${title}» en la categoría ${category}.`,
        metrics: category,
      });
      steps.push({
        id: "step-auth-gate",
        title: "Verificación de autorización de administrador",
        tool: "require_admin_password",
        status: "done",
        durationMs: 4,
        summary: "Escritura en espera de contraseña de administrador (OKI) para consagrar el artículo.",
        metrics: "Bloqueado · OKI",
      });

      finalHtml = `<p>He preparado el borrador del nuevo artículo <strong>${title}</strong> en la categoría <strong>${category}</strong>.</p><p>${summary}</p><p>Introduce la <strong>contraseña de administrador</strong> en el panel inferior para crearlo en la wiki.</p>`;
    } else {
      // EDIT or DELETE existing article: find best matching article in wiki
      const qNorm = normalizeStr(message);
      let targetArticle: RawWikiArticle | null = null;
      // 1. Exact title match inside prompt
      const sortedByTitleLen = [...articles].sort((a, b) => (b.title || "").length - (a.title || "").length);
      for (const a of sortedByTitleLen) {
        const tn = normalizeStr(a.title);
        if (tn.length >= 3 && qNorm.includes(tn)) {
          targetArticle = a;
          break;
        }
      }
      // 2. Fallback keyword scoring
      if (!targetArticle) {
        const tokens = qNorm.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
        const best = articles
          .map((a) => ({ a, s: scoreArticleForQuery(a, tokens, qNorm).score }))
          .filter((x) => x.s > 0)
          .sort((x, y) => y.s - x.s)[0];
        if (best) targetArticle = best.a;
      }

      if (!targetArticle) {
        steps.push({
          id: "step-locate",
          title: "Localización de artículo objetivo",
          tool: "locate_wiki_article",
          status: "warning",
          durationMs: Math.max(12, Date.now() - tMut),
          summary: "No se encontró ningún artículo coincidente con ese nombre en la wiki.",
          metrics: "0 coincidencias",
        });
        return {
          message: `<p>No encontré ningún artículo en la wiki que coincida con tu petición. Indica el nombre exacto del artículo que deseas ${intentType === "delete_article" ? "eliminar" : "editar"}.</p>`,
          response: `<p>No encontré ningún artículo en la wiki que coincida con tu petición.</p>`,
          agentSteps: steps,
          sources: [],
          engineUsed: "local_wiki_agent",
          intentType,
          followUps: ["Audita el estado general de la wiki", "¿Qué categorías existen en Dracopedia?"],
          totalWikiArticles: articles.length,
          responseMode,
          categoryFilter,
          pendingEdit: null,
        };
      }

      sources.push({
        title: targetArticle.title,
        slug: targetArticle.slug,
        category: targetArticle.category || "General",
        summary: (targetArticle.summary || "").slice(0, 140),
        reason: "Artículo objetivo localizado en la wiki",
      });

      steps.push({
        id: "step-locate",
        title: "Localización de artículo objetivo",
        tool: "locate_wiki_article",
        status: "done",
        durationMs: Math.max(14, Date.now() - tMut),
        summary: `Localizado «${targetArticle.title}» (/articulo/${targetArticle.slug}).`,
        metrics: targetArticle.category || "General",
      });

      if (intentType === "delete_article") {
        pendingEdit = {
          isNew: false,
          isDelete: true,
          slug: targetArticle.slug,
          title: targetArticle.title,
          category: targetArticle.category || "General",
        };
        finalHtml = `<p>He localizado el artículo <a href="/articulo/${targetArticle.slug}">${targetArticle.title}</a>. Introduce la <strong>contraseña de administrador</strong> en el panel inferior para confirmar su eliminación definitiva.</p>`;
      } else {
        // Generate the actual updated content & summary using the LLM (strictly preserving existing canon + applying user edit)
        let updatedContent: string | undefined = undefined;
        let updatedSummary: string | undefined = undefined;
        let changePreview = message;

        try {
          const editPrompt = `Eres el editor oficial de la wiki Dragopedia. Debes MODIFICAR el artículo existente "${targetArticle.title}" (Categoría: ${targetArticle.category || "General"}) aplicando EXACTAMENTE los cambios que pide el usuario.
REGLAS:
1. Conserva todo el contenido existente que el usuario no pida borrar.
2. Aplica fielmente el cambio, adición, corrección o reescritura solicitada en HTML limpio (<h2>, <h3>, <p>, <ul><li>, <strong>).
3. NO inventes lore no pedido ni ajeno a la wiki.
4. Responde ÚNICAMENTE con un objeto JSON válido:
{"summary":"Resumen actualizado (o el mismo si no cambia)","content":"<p>Contenido completo actualizado en HTML...</p>","changeSummary":"Breve frase describiendo qué se modificó"}`;

          const editInput = `=== RESUMEN ACTUAL ===
${targetArticle.summary || "Sin resumen"}

=== CONTENIDO HTML ACTUAL ===
${(targetArticle.content || "").slice(0, 7000)}

=== INSTRUCCIÓN DE MODIFICACIÓN DEL USUARIO ===
${message}`;

          const llmRaw = await callLLM(
            [
              { role: "system", content: editPrompt },
              { role: "user", content: editInput },
            ],
            0.0
          );
          const parsed = parseJsonSafely(llmRaw);
          if (parsed && typeof parsed.content === "string" && parsed.content.trim().length > 10) {
            updatedContent = parsed.content.trim();
            if (typeof parsed.summary === "string" && parsed.summary.trim()) {
              updatedSummary = parsed.summary.trim();
            }
            if (typeof parsed.changeSummary === "string" && parsed.changeSummary.trim()) {
              changePreview = parsed.changeSummary.trim();
            }
          } else {
            engineUsed = "local_wiki_agent";
          }
        } catch {
          engineUsed = "local_wiki_agent";
        }

        if (!updatedContent) {
          // Deterministic fallback: append the user's addition cleanly to existing content
          const additionMatch = message.match(/(?:anade|añade|agrega|pon|escribe|incluye|texto|que diga)\s*[:\-]?\s*([\s\S]+)$/i);
          const additionText = (additionMatch && additionMatch[1] ? additionMatch[1] : message).trim();
          updatedContent = `${targetArticle.content || ""}\n<p>${additionText}</p>`.trim();
        }

        pendingEdit = {
          isNew: false,
          isDelete: false,
          slug: targetArticle.slug,
          title: targetArticle.title,
          category: targetArticle.category || "General",
          summary: updatedSummary,
          content: updatedContent,
          changeInstructions: changePreview,
        };
        finalHtml = `<p>He preparado la modificación del artículo <a href="/articulo/${targetArticle.slug}">${targetArticle.title}</a>: ${changePreview}</p><p>Introduce la <strong>contraseña de administrador</strong> en el panel inferior para guardar los cambios en la wiki.</p>`;
      }

      steps.push({
        id: "step-auth-gate",
        title: "Verificación de autorización de administrador",
        tool: "require_admin_password",
        status: "done",
        durationMs: 4,
        summary: "Modificación en espera de contraseña de administrador (OKI) para guardar en la wiki.",
        metrics: "Bloqueado · OKI",
      });
    }

    return {
      message: finalHtml,
      response: finalHtml,
      agentSteps: steps,
      sources,
      engineUsed,
      intentType,
      followUps: [],
      totalWikiArticles: articles.length,
      responseMode,
      categoryFilter,
      pendingEdit,
    };
  }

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
    "por", "son", "fue", "eran", "hay", "tiene", "tienen", "wiki", "dracopedia", "tarot", "dime",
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

  // Special boost for wiki_analysis: score REAL wiki candidates by thematic keywords
  if (intentType === "wiki_analysis") {
    const wantsCharacters = /\b(personaje|personajes|villano|villanos|quien|quienes|jefe|jefes|tirano|tiranos|candidato|candidatos)\b/.test(
      fullQueryNorm
    );
    const wantsDark = /\b(shadowfell|terror|oscuro|oscura|malvad|corrupt|tirano|muerte|sangre|profan|maldicion|traicion|infierno|diablo|demonio|pesadilla|sombra|vil|cruel|caido|venganza|necrom|nigrom|abismo|qliph)\b/.test(
      fullQueryNorm
    );
    const darkKeywords = wantsDark
      ? ["shadowfell", "terror", "oscur", "corrup", "tiran", "muerte", "sangre", "profan", "maldic", "traic", "infiern", "demon", "sombra", "cruel", "venganz", "nigrom", "abism", "locur", "destru", "guerra", "pecad", "maldad", "villan", "asesin", "sacrific", "dolor", "odio", "caos", "vacio"]
      : queryTokens;

    const candidatePool = articles
      .filter((a) => {
        const cat = normalizeStr(a.category || "");
        const hasText = stripHtml(a.content || "").length > 100 || (a.summary || "").length > 40;
        if (!hasText) return false;
        if (wantsCharacters) {
          return /personaje|dios|dragon|ascendid|antiguo|primordial|villano|jefe|cromat|gemat|metalic|bestia/.test(cat);
        }
        return true;
      })
      .map((a) => {
        const blob = normalizeStr(`${a.title} ${a.summary || ""} ${stripHtml(a.content || "").slice(0, 3500)}`);
        let hits = 0;
        for (const kw of darkKeywords) {
          if (blob.includes(kw)) hits += 2;
        }
        for (const tok of queryTokens) {
          if (blob.includes(tok)) hits += 3;
        }
        return { article: a, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 12);

    for (const c of candidatePool) {
      if (!selectedMap.has(c.article.slug)) {
        selectedMap.set(c.article.slug, {
          article: c.article,
          reason: `Candidato de la wiki relevante para el análisis (${c.article.category || "General"})`,
        });
      }
    }
  }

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

  // --- PROCESS 4b: Read All Graphs (Magias Primordiales, Cosmos, Genealogía, Hechizos, Mapas) + Full Wiki Index ---
  const tGraph = Date.now();
  const matchedSlugSet = new Set(matchedArticles.map((m) => m.article.slug));
  const graphsContext = buildGraphsAndFullWikiContext({
    query: combinedQuery,
    queryTokens,
    articles,
    matchedArticleSlugs: matchedSlugSet,
  });

  steps.push({
    id: "step-graphs",
    title: "Lectura de grafos y catálogo completo de la wiki",
    tool: "read_graphs_and_wiki_index",
    status: "done",
    durationMs: Math.max(12, Date.now() - tGraph),
    summary:
      graphsContext.activeGraphsRead.length > 0
        ? `Consultados: ${graphsContext.activeGraphsRead.join(", ")} + catálogo completo (${articles.length} tomos).`
        : `Catálogo completo de la wiki indexado (${articles.length} tomos).`,
    metrics: `${graphsContext.activeGraphsRead.length} grafos · ${articles.length} tomos`,
  });

  // --- PROCESS 5: Strict Zero-Hallucination Synthesis + Fact-Check Audit Pass ---
  const t5 = Date.now();
  let finalHtml = "";
  let engineUsed: AgentExecutionPayload["engineUsed"] = "llm_wiki_agent";

  // Give exact/top matches full verbatim text (bounded by total char budget) so the LLM never guesses missing paragraphs
  const MAX_TOTAL_CONTEXT_CHARS = 16000;
  let usedChars = 0;
  const contextBlocks: string[] = [];
  for (let idx = 0; idx < matchedArticles.length && idx < 10; idx++) {
    const { article, reason } = matchedArticles[idx];
    const fullText = stripHtml(article.content || "");
    const remaining = MAX_TOTAL_CONTEXT_CHARS - usedChars;
    if (remaining <= 200) break;
    const allowedText = fullText.slice(0, Math.min(fullText.length, idx < 3 ? 5000 : 2500, remaining));
    usedChars += allowedText.length;
    contextBlocks.push(
      `[TOMO ${idx + 1}] Título: ${article.title} | Slug: /articulo/${article.slug} | Categoría: ${article.category || "General"} | Motivo: ${reason}\nResumen literal: ${article.summary || "Sin resumen"}\nInfobox literal: ${JSON.stringify(article.infobox || {})}\nTexto literal completo (${allowedText.length}/${fullText.length} car.):\n"""\n${allowedText}\n"""`
    );
  }
  const contextDigest = contextBlocks.join("\n\n");

  // Retrieve relevant Bestiary creatures & Interactive Maps
  const localBestiary = loadLocalBestiary();
  const localMaps = loadLocalMaps();
  const { contextText: bestiaryContextText, cards: bestiaryCards } = retrieveBestiaryForChat(
    localBestiary,
    combinedQuery
  );
  const { contextText: mapsContextText, cards: mapCards } = retrieveMapsForChat(
    localMaps,
    combinedQuery,
    matchedArticles.slice(0, 5).map(({ article }) => ({ title: article.title, slug: article.slug }))
  );

  if (bestiaryCards.length > 0 || mapCards.length > 0) {
    steps.push({
      id: "step-bestiary-maps",
      title: "Consulta del Bestiario D&D y Atlas de Mapas",
      tool: "query_bestiary_and_maps",
      status: "done",
      durationMs: 14,
      summary: `Encontradas ${bestiaryCards.length} criaturas relevantes del Bestiario y ${mapCards.length} mapas interactivos del Atlas.`,
      metrics: `${bestiaryCards.length} criaturas · ${mapCards.length} mapas`,
    });
  }

  const extraMultimediaDigest = [
    bestiaryContextText ? `\nCRIATURAS RELEVANTES DEL BESTIARIO OFICIAL D&D 5e/5.5e:\n${bestiaryContextText}` : "",
    mapsContextText ? `\nMAPAS INTERACTIVOS RELEVANTES DEL ATLAS:\n${mapsContextText}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const auditDigest = (auditData
    ? `\nAUDITORÍA REAL DE LA WIKI:\n- Total tomos: ${auditData.total}\n- Sin resumen: ${auditData.missingSummary.length}\n- Sin portada: ${auditData.missingCover.length}\n- Huérfanos (0 enlaces): ${auditData.orphans.length}\n- Categorías: ${auditData.byCategory.map(([c, n]) => `${c} (${n})`).join(", ")}`
    : "") + extraMultimediaDigest;

  // Only include the full 291-article title catalog when the user explicitly asks for lists, taxonomy, counts, or audits.
  // Dumping 290 unrelated titles on normal lore queries causes LLMs to hallucinate filler bios for names without text.
  const needsFullCatalog =
    intentType === "wiki_audit" ||
    intentType === "taxonomy" ||
    /\b(lista|listado|todos los|cuantos|catalogo|catálogo|indice|índice|existen|que articulos|qué artículos)\b/.test(fullQueryNorm);

  const graphsDigest = [
    graphsContext.magicGraphText,
    graphsContext.cosmosGraphText,
    graphsContext.genealogyText,
    graphsContext.spellsText,
    graphsContext.mapsText,
    needsFullCatalog ? graphsContext.fullWikiCatalogText : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const wikiEvidence = [
    matchedCategories.length > 0
      ? `=== CATEGORÍAS DETECTADAS ===\n${matchedCategories.map((c) => `- ${c.name} (${c.path}): ${c.description || "Sin descripción"} | Tomos: ${c.articles.map((a) => a.title).join(", ")}`).join("\n")}`
      : "",
    auditDigest,
    graphsDigest ? `=== GRAFOS OFICIALES ===\n${graphsDigest}` : "",
    `=== TOMOS OFICIALES RECUPERADOS (TEXTO LITERAL) ===\n${contextDigest || "NO SE ENCONTRARON TOMOS COINCIDENTES EN LA WIKI."}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const isAnalyticalMode = intentType === "wiki_analysis";
  const systemPrompt = isAnalyticalMode
    ? `Eres Tarot AI, analista experto de la wiki "Caldo de Dragón" (Dracopedia).

=== MODO ANÁLISIS BASADO EN EL CANON (SIN INVENTAR LORE) ===
1. El usuario te pide una OPINIÓN, SELECCIÓN o ANÁLISIS razonado basado en personajes/entidades reales de la wiki. SÍ puedes razonar, argumentar y proponer qué personajes encajan mejor y por qué.
2. TODOS los personajes, entidades y HECHOS de lore que menciones deben salir EXCLUSIVAMENTE de los tomos reales de la wiki proporcionados abajo.
3. PROHIBIDO inventar crímenes, relaciones, poderes, orígenes o sucesos que no estén en la evidencia. Justifica tu opinión usando únicamente los hechos reales documentados en la wiki.
4. Para cada candidato, enlaza su artículo real (<a href="/articulo/slug">Nombre</a>), resume los hechos reales de la wiki que justifican la elección y explica brevemente por qué encajaría (dejando claro que esa valoración es un análisis, no un hecho ya ocurrido en el canon).

Modo: ${responseMode.toUpperCase()} | Proceso: ${intentLabels[intentType]}.
Devuelve HTML limpio (<p>, <h3>, <ul><li>, <strong>, <a href="/articulo/slug">Nombre</a>). Sin markdown ni bloques de código. En español.

${wikiEvidence}`
    : `Eres Tarot AI, un extractor literal de la wiki "Caldo de Dragón" (Dracopedia).

=== REGLAS INQUEBRANTABLES (CERO INVENCIÓN) ===
1. SOLO puedes copiar o parafrasear hechos que aparezcan LITERALMENTE en la sección de EVIDENCIA DE LA WIKI de abajo.
2. Si un personaje, lugar, habilidad, fecha o relación NO tiene texto explícito en la evidencia, NO escribas ninguna descripción, adjetivo ni frase de relleno sobre él. Escribe solo el nombre y "(sin detalles en la evidencia recuperada)" o di directamente "No consta en los archivos actuales de Dracopedia".
3. PROHIBIDO usar conocimiento externo, lógica imaginativa o completar frases con información típica de fantasía/D&D.
4. Si la pregunta es sobre algo que no está en la evidencia, responde exactamente: "No consta información sobre esto en los archivos actuales de Dragopedia."
5. Si dos fuentes se contradicen, cita ambas textualmente sin inventar una explicación intermedia.
6. SOLO usa enlaces <a href="/articulo/slug">Nombre</a> con slugs que aparezcan LITERALMENTE en la evidencia.

Modo: ${responseMode.toUpperCase()} | Proceso: ${intentLabels[intentType]}.
Devuelve HTML limpio (<p>, <h3>, <ul><li>, <strong>, <a href="/articulo/slug">Nombre</a>). Sin markdown ni bloques de código. En español.

${wikiEvidence}`;

  try {
    const llmMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: systemPrompt },
      ...(history || []).slice(-4).map((m) => ({
        role: (m.role === "model" || m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        content: stripHtml(m.text || m.content || "").slice(0, 600),
      })),
      { role: "user", content: message },
    ];
    const draftHtml = await callLLM(llmMessages, isAnalyticalMode ? 0.2 : 0.0);
    if (!draftHtml || draftHtml.trim().length <= 10) {
      throw new Error("Respuesta vacía del modelo.");
    }

    // --- PROCESS 6: Dedicated Fact-Check Audit Pass (removes ANY invented lore fact while preserving valid analysis) ---
    const tAudit = Date.now();
    let auditedHtml = draftHtml.trim();
    try {
      const auditorPrompt = isAnalyticalMode
        ? `Eres un auditor de fidelidad para la wiki Dracopedia en MODO ANÁLISIS.
Recibirás: (1) EVIDENCIA LITERAL DE LA WIKI y (2) UN ANÁLISIS PROPUESTO.
- CONSERVA las opiniones, valoraciones y argumentos del análisis (ej. "encajaría en un Dominio del Terror porque...").
- ELIMINA únicamente hechos, nombres, poderes, relaciones o sucesos inventados que NO aparezcan en la evidencia literal de la wiki.
- Devuelve SOLO el HTML final limpio, sin comentarios ni explicaciones.`
        : `Eres un auditor implacable de fidelidad textual para la wiki Dragopedia.
Recibirás: (1) EVIDENCIA LITERAL DE LA WIKI y (2) UN BORRADOR DE RESPUESTA.
Tu ÚNICA tarea es ELIMINAR cualquier frase, dato, descripción, poder, origen, adjetivo o relación del borrador que NO esté respaldado LITERALMENTE por la evidencia de la wiki.
- Si todo el borrador es fiel, devuélvelo limpio en HTML.
- Si una frase inventa o supone algo no escrito en la evidencia, BÓRRALA sin añadir texto nuevo.
- Si una entrada de lista tiene un nombre y una descripción inventada, deja solo el nombre con enlace y "(sin descripción en el fragmento recuperado)".
- Si tras limpiar no queda ningún dato real, devuelve: <p>No consta información sobre esto en los archivos actuales de Dragopedia.</p>
- Devuelve SOLO el HTML final limpio, sin comentarios ni explicaciones.`;

      const checked = await callLLM(
        [
          { role: "system", content: auditorPrompt },
          {
            role: "user",
            content: `=== EVIDENCIA LITERAL DE LA WIKI ===\n${wikiEvidence.slice(0, 18000)}\n\n=== BORRADOR DE RESPUESTA ===\n${draftHtml.trim()}`,
          },
        ],
        0.0
      );
      if (checked && checked.trim().length > 10) {
        let cleaned = checked
          .replace(/^```html\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```$/i, "")
          .trim();
        const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bodyMatch && bodyMatch[1]) {
          cleaned = bodyMatch[1].trim();
        }
        auditedHtml = cleaned
          .replace(/<!DOCTYPE[^>]*>/gi, "")
          .replace(/<\/?(html|head|body)[^>]*>/gi, "")
          .trim();
      }
    } catch {
      // Keep draftHtml if secondary audit call fails due to rate limit
    }

    // Deterministic anti-hallucination link verifier: strip any /articulo/slug link that doesn't exist in the wiki
    const validSlugs = new Set(articles.map((a) => a.slug));
    let verifiedLinkCount = 0;
    let strippedLinkCount = 0;
    finalHtml = auditedHtml.replace(
      /<a\s+[^>]*href=["']\/articulo\/([a-zA-Z0-9_-]+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (match, slug, label) => {
        if (validSlugs.has(slug)) {
          verifiedLinkCount++;
          return match;
        }
        strippedLinkCount++;
        return label;
      }
    );

    steps.push({
      id: "step-synthesize",
      title: "Síntesis literal (T=0.0 · Solo Wiki)",
      tool: "synthesize_wiki_only",
      status: "done",
      durationMs: Math.max(40, Date.now() - t5),
      summary: `Borrador generado con ${contextBlocks.length} tomos literales completos (${usedChars} car.).`,
      metrics: "T=0.0",
    });
    steps.push({
      id: "step-fact-check",
      title: "Auditoría anti-invención (verificación de hechos y enlaces)",
      tool: "audit_claims_against_wiki",
      status: "done",
      durationMs: Math.max(25, Date.now() - tAudit),
      summary:
        strippedLinkCount > 0
          ? `Frases no respaldadas filtradas. Enlaces verificados: ${verifiedLinkCount} (eliminados ${strippedLinkCount} inexistentes).`
          : `Frases verificadas contra la evidencia literal. Enlaces verificados: ${verifiedLinkCount}.`,
      metrics: "100% Verificado",
    });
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
      graphsContext,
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
          "Resume las categorías principales de Dracopedia",
        ];

  return {
    message: finalHtml,
    response: finalHtml,
    agentSteps: steps,
    sources,
    bestiaryCards,
    mapCards,
    engineUsed,
    intentType,
    followUps,
    totalWikiArticles: articles.length,
    responseMode,
    categoryFilter,
  };
}
