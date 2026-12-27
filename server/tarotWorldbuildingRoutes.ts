import type { Express, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import type { WikiArticle, WikiCategory } from "../src/types.ts";

export interface ArticleBackupRecord {
  id: string;
  articleId: string;
  title: string;
  content: string;
  summary?: string;
  category?: string;
  tags?: string[];
  image_url?: string;
  infobox?: Record<string, any>;
  timeline_markers?: any[];
  createdAt: number;
  expiresAt: number;
}

export interface TarotWorldbuildingDeps {
  readArticles: () => Promise<WikiArticle[]>;
  writeArticles: (articles: WikiArticle[], retryCount?: number, githubToken?: string) => Promise<boolean>;
  readCategories: () => Promise<WikiCategory[]>;
  writeCategories: (categories: WikiCategory[], githubToken?: string) => Promise<boolean>;
  readBackups: () => Promise<ArticleBackupRecord[]>;
  createBackup: (oldArticle: WikiArticle) => Promise<ArticleBackupRecord>;
  sanitizeAndPersistArticleImages: (article: WikiArticle) => void;
  generateWithServerAi?: (systemInstruction: string, userPrompt: string) => Promise<string>;
}

export type TarotActionType =
  | "create_article"
  | "update_article"
  | "append_section"
  | "create_category"
  | "assign_category"
  | "delete_article";

export interface TarotActionProposal {
  id: string;
  type: TarotActionType;
  title: string;
  reason: string;
  risk: "low" | "medium" | "destructive";
  articleId?: string;
  articleSlug?: string;
  articleTitle?: string;
  category?: string;
  extraCategories?: string[];
  summary?: string;
  contentHtml?: string;
  sectionHeading?: string;
  sectionHtml?: string;
  tags?: string[];
  infobox?: Record<string, string>;
  categoryName?: string;
  categorySlug?: string;
  categoryDescription?: string;
  categoryColor?: string;
  parentCategorySlug?: string;
  assignArticleSlugs?: string[];
  sourceCardId?: string;
  currentSnapshot?: {
    id: string;
    slug: string;
    title: string;
    category: string;
    summary: string;
    contentLength: number;
    excerpt: string;
  };
}

export interface TarotCanonFinding {
  severity: "contradiction" | "missing_article" | "outdated" | "opportunity";
  title: string;
  detail: string;
  relatedArticleSlug?: string;
}

function getTarotGenAIClient(): GoogleGenAI | null {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENAI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ""
  ).trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function slugifyEs(value: string): string {
  return (
    String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `entrada-${Date.now()}`
  );
}

function stripHtmlText(html: string): string {
  return String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseJsonRobust<T>(rawText: string): T {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) {
    throw new Error("Tarot AI devolvió una respuesta vacía.");
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim()) as T;
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    }
    throw new Error("No se pudo interpretar el plan JSON devuelto por Tarot AI.");
  }
}

function selectRelevantArticles(
  articles: WikiArticle[],
  queryText: string,
  targetArticleIds?: string[],
  focusCard?: any,
  mode?: string
): WikiArticle[] {
  const selected = new Map<string, WikiArticle>();

  if (Array.isArray(targetArticleIds) && targetArticleIds.length > 0) {
    const idSet = new Set(targetArticleIds.map((x) => String(x)));
    for (const art of articles) {
      if (idSet.has(art.id) || idSet.has(art.slug)) {
        selected.set(art.id, art);
      }
    }
  }

  if (focusCard) {
    const match = articles.find(
      (a) =>
        (focusCard.linkedArticleId && a.id === focusCard.linkedArticleId) ||
        (focusCard.linkedArticleSlug && a.slug === focusCard.linkedArticleSlug) ||
        (focusCard.title && a.title.toLowerCase() === String(focusCard.title).toLowerCase())
    );
    if (match) selected.set(match.id, match);
  }

  if (mode === "enrich_stubs") {
    const stubs = [...articles]
      .filter((a) => stripHtmlText(a.content || "").length < 900)
      .sort((a, b) => stripHtmlText(a.content || "").length - stripHtmlText(b.content || "").length)
      .slice(0, 8);
    for (const s of stubs) selected.set(s.id, s);
  }

  const corpus = `${queryText || ""} ${focusCard?.title || ""} ${focusCard?.summary || ""} ${
    Array.isArray(focusCard?.tags) ? focusCard.tags.join(" ") : ""
  }`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const tokens = Array.from(
    new Set(
      corpus
        .split(/[^a-z0-9]+/)
        .filter(
          (t) =>
            t.length >= 4 &&
            ![
              "para",
              "como",
              "sobre",
              "wiki",
              "articulo",
              "articulos",
              "todos",
              "todas",
              "tarot",
              "worldbuilding",
              "estudio",
              "crea",
              "crear",
            ].includes(t)
        )
    )
  );

  if (tokens.length > 0) {
    const scored = articles
      .filter((a) => !selected.has(a.id))
      .map((a) => {
        const hay = `${a.title} ${a.slug} ${a.category} ${a.summary || ""} ${(a.tags || []).join(" ")} ${stripHtmlText(a.content || "").slice(0, 600)}`
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        let score = 0;
        for (const t of tokens) {
          if (a.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(t)) score += 6;
          else if (hay.includes(t)) score += 2;
        }
        return { art: a, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    for (const item of scored) selected.set(item.art.id, item.art);
  }

  if (selected.size < 4) {
    for (const art of articles.slice(0, 6)) {
      if (selected.size >= 6) break;
      selected.set(art.id, art);
    }
  }

  return Array.from(selected.values()).slice(0, 7);
}

const TAROT_PLAN_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Resumen claro en español de lo que Tarot AI analizó y propone hacer en la wiki.",
    },
    canonFindings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: {
            type: "string",
            enum: ["contradiction", "missing_article", "outdated", "opportunity"],
          },
          title: { type: "string" },
          detail: { type: "string" },
          relatedArticleSlug: { type: "string" },
        },
        required: ["severity", "title", "detail"],
      },
    },
    actions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          type: {
            type: "string",
            enum: [
              "create_article",
              "update_article",
              "append_section",
              "create_category",
              "assign_category",
              "delete_article",
            ],
          },
          title: { type: "string" },
          reason: { type: "string" },
          risk: { type: "string", enum: ["low", "medium", "destructive"] },
          articleId: { type: "string" },
          articleSlug: { type: "string" },
          articleTitle: { type: "string" },
          category: { type: "string" },
          extraCategories: { type: "array", items: { type: "string" } },
          summary: { type: "string" },
          contentHtml: { type: "string" },
          sectionHeading: { type: "string" },
          sectionHtml: { type: "string" },
          tags: { type: "array", items: { type: "string" } },
          infoboxPairs: {
            type: "array",
            items: {
              type: "object",
              properties: {
                key: { type: "string" },
                value: { type: "string" },
              },
              required: ["key", "value"],
            },
          },
          categoryName: { type: "string" },
          categorySlug: { type: "string" },
          categoryDescription: { type: "string" },
          categoryColor: { type: "string" },
          parentCategorySlug: { type: "string" },
          assignArticleSlugs: { type: "array", items: { type: "string" } },
          sourceCardId: { type: "string" },
        },
        required: ["id", "type", "title", "reason", "risk"],
      },
    },
  },
  required: ["summary", "canonFindings", "actions"],
};

function normalizePlanActions(
  rawActions: any[],
  articles: WikiArticle[],
  defaultSourceCardId?: string
): TarotActionProposal[] {
  if (!Array.isArray(rawActions)) return [];
  const byId = new Map(articles.map((a) => [a.id, a]));
  const bySlug = new Map(articles.map((a) => [(a.slug || "").toLowerCase(), a]));
  const byTitle = new Map(articles.map((a) => [(a.title || "").toLowerCase(), a]));

  return rawActions.slice(0, 12).map((raw, index) => {
    const type: TarotActionType = [
      "create_article",
      "update_article",
      "append_section",
      "create_category",
      "assign_category",
      "delete_article",
    ].includes(raw?.type)
      ? raw.type
      : raw?.contentHtml && !raw?.articleId
      ? "create_article"
      : "update_article";

    const matched =
      (raw?.articleId && byId.get(String(raw.articleId))) ||
      (raw?.articleSlug && bySlug.get(String(raw.articleSlug).toLowerCase())) ||
      (raw?.articleTitle && byTitle.get(String(raw.articleTitle).toLowerCase())) ||
      undefined;

    let infoboxObj: Record<string, string> | undefined;
    if (Array.isArray(raw?.infoboxPairs)) {
      infoboxObj = raw.infoboxPairs.reduce((acc: Record<string, string>, pair: any) => {
        if (pair?.key && pair?.value) acc[String(pair.key).trim()] = String(pair.value).trim();
        return acc;
      }, {});
    } else if (raw?.infobox && typeof raw.infobox === "object" && !Array.isArray(raw.infobox)) {
      infoboxObj = Object.entries(raw.infobox).reduce((acc: Record<string, string>, [k, v]) => {
        if (k && v) acc[String(k).trim()] = String(v).trim();
        return acc;
      }, {});
    }

    const cleanTitle = raw?.articleTitle
      ? String(raw.articleTitle)
      : matched?.title || (raw?.title ? String(raw.title) : undefined);

    const cleanSlug =
      matched?.slug ||
      (raw?.articleSlug ? slugifyEs(raw.articleSlug) : cleanTitle ? slugifyEs(cleanTitle) : undefined);

    const risk: "low" | "medium" | "destructive" =
      type === "delete_article"
        ? "destructive"
        : raw?.risk === "low" || raw?.risk === "medium" || raw?.risk === "destructive"
        ? raw.risk
        : type === "update_article"
        ? "medium"
        : "low";

    const proposal: TarotActionProposal = {
      id: String(raw?.id || `tarot-act-${Date.now()}-${index}`),
      type,
      title: String(raw?.title || cleanTitle || raw?.categoryName || `Acción ${index + 1}`),
      reason: String(raw?.reason || "Propuesta generada por Tarot AI."),
      risk,
      articleId: matched?.id || (raw?.articleId ? String(raw.articleId) : undefined),
      articleSlug: cleanSlug,
      articleTitle: cleanTitle,
      category: raw?.category ? String(raw.category) : matched?.category || "Personajes",
      extraCategories: Array.isArray(raw?.extraCategories)
        ? raw.extraCategories.map((x: any) => String(x)).filter(Boolean)
        : undefined,
      summary: raw?.summary !== undefined ? String(raw.summary) : undefined,
      contentHtml:
        raw?.contentHtml !== undefined
          ? String(raw.contentHtml)
          : raw?.content !== undefined
          ? String(raw.content)
          : undefined,
      sectionHeading: raw?.sectionHeading ? String(raw.sectionHeading) : undefined,
      sectionHtml: raw?.sectionHtml ? String(raw.sectionHtml) : undefined,
      tags: Array.isArray(raw?.tags) ? raw.tags.map((x: any) => String(x)).filter(Boolean) : undefined,
      infobox: infoboxObj && Object.keys(infoboxObj).length > 0 ? infoboxObj : undefined,
      categoryName: raw?.categoryName ? String(raw.categoryName) : undefined,
      categorySlug: raw?.categorySlug
        ? slugifyEs(raw.categorySlug)
        : raw?.categoryName
        ? slugifyEs(raw.categoryName)
        : undefined,
      categoryDescription: raw?.categoryDescription ? String(raw.categoryDescription) : undefined,
      categoryColor: raw?.categoryColor ? String(raw.categoryColor) : undefined,
      parentCategorySlug: raw?.parentCategorySlug ? String(raw.parentCategorySlug) : undefined,
      assignArticleSlugs: Array.isArray(raw?.assignArticleSlugs)
        ? raw.assignArticleSlugs.map((x: any) => String(x)).filter(Boolean)
        : undefined,
      sourceCardId: raw?.sourceCardId ? String(raw.sourceCardId) : defaultSourceCardId,
    };

    if (matched) {
      proposal.currentSnapshot = {
        id: matched.id,
        slug: matched.slug,
        title: matched.title,
        category: matched.category || "General",
        summary: matched.summary || "",
        contentLength: stripHtmlText(matched.content || "").length,
        excerpt: stripHtmlText(matched.content || "").slice(0, 320),
      };
    }

    return proposal;
  });
}

async function runTarotPlanner(
  params: {
    instruction: string;
    mode: string;
    articles: WikiArticle[];
    categories: WikiCategory[];
    worldContext: any;
    focusCard?: any;
    targetArticleIds?: string[];
    includeGmSecrets?: boolean;
  },
  deps: TarotWorldbuildingDeps
) {
  const relevantArticles = selectRelevantArticles(
    params.articles,
    params.instruction,
    params.targetArticleIds,
    params.focusCard,
    params.mode
  );

  const wikiIndex = params.articles.slice(0, 110).map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    category: a.category,
    len: stripHtmlText(a.content || "").length,
  }));

  const detailedArticles = relevantArticles.map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    category: a.category,
    extra_categories: a.extra_categories || [],
    summary: a.summary || "",
    tags: a.tags || [],
    infobox: a.infobox || {},
    contentExcerpt: (a.content || "").slice(0, 1200),
  }));

  const categoryIndex = params.categories.slice(0, 50).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentSlug: c.parentSlug || null,
  }));

  const sanitizedFocusCard = params.focusCard
    ? {
        id: params.focusCard.id,
        title: params.focusCard.title,
        typeId: params.focusCard.typeId,
        subtitle: params.focusCard.subtitle,
        summary: params.focusCard.summary,
        body: String(params.focusCard.body || "").slice(0, 2000),
        fields: params.focusCard.fields || {},
        tags: params.focusCard.tags || [],
        linkedArticleId: params.focusCard.linkedArticleId,
        linkedArticleSlug: params.focusCard.linkedArticleSlug,
        ...(params.includeGmSecrets && params.focusCard.gmSecret
          ? { gmSecret: params.focusCard.gmSecret }
          : {}),
      }
    : null;

  const systemInstruction = `Eres Tarot AI, el archivista arcano y arquitecto editorial oficial de Dragopedia (enciclopedia del universo "Caldo de Dragón").
Trabajas integrado dentro del Estudio de Worldbuilding y propones cambios reales y estructurados sobre los artículos y categorías de la wiki Dragopedia.

REGLAS CRÍTICAS DE CANON Y FORMATO:
1. FIDELIDAD AL CANON: Respeta estrictamente el lore existente de Caldo de Dragón presente en los artículos y en el contexto del Estudio.
2. PRIVACIDAD GM: Nunca publiques secretos privados de GM en artículos públicos salvo que el usuario lo autorice expresamente.
3. HTML ENCICLOPÉDICO LIMPIO: Todo "contentHtml" o "sectionHtml" debe estar en español impecable, con tono enciclopédico inmersivo de fantasía (estilo Dragopedia), usando etiquetas HTML semánticas limpias (<h2>, <h3>, <p>, <ul>, <li>, <strong>, <em>, <blockquote>). Cuando menciones otros artículos existentes de la wiki, enlázalos con <a href="/articulo/SLUG">Nombre</a> usando los slugs reales del índice proporcionado.
4. PRESERVAR CONTENIDO EXISTENTE:
   - Usa "create_article" cuando el usuario pida crear un artículo nuevo o convertir una tarjeta del Estudio en entrada de wiki (incluye al menos 3 secciones <h2> bien desarrolladas, summary, category, tags e infoboxPairs).
   - Usa "append_section" para añadir una sección nueva a un artículo largo existente SIN sobrescribir su texto anterior.
   - Usa "update_article" para enriquecer un artículo corto o actualizar resumen/infobox/contenido completo.
   - Usa "create_category" o "assign_category" para organizar categorías.
   - Usa "delete_article" SOLO si el usuario pide explícitamente eliminar un artículo.
5. FORMATO JSON OBLIGATORIO: Responde ÚNICAMENTE con un objeto JSON válido (sin texto fuera del JSON, sin bloques markdown) con exactamente esta estructura:
{
  "summary": "Resumen claro en español de lo que analizaste y propones hacer",
  "canonFindings": [
    {
      "severity": "contradiction | missing_article | outdated | opportunity",
      "title": "Título breve",
      "detail": "Explicación",
      "relatedArticleSlug": "slug-opcional"
    }
  ],
  "actions": [
    {
      "id": "act-1",
      "type": "create_article | update_article | append_section | create_category | assign_category | delete_article",
      "title": "Título corto de la acción",
      "reason": "Por qué se realiza este cambio",
      "risk": "low | medium | destructive",
      "articleId": "id si ya existe",
      "articleSlug": "slug-en-minusculas",
      "articleTitle": "Título del artículo",
      "category": "Categoría principal existente en Dragopedia",
      "extraCategories": [],
      "summary": "Resumen de 1-2 frases del artículo",
      "contentHtml": "<h2>Introducción</h2><p>...</p>",
      "sectionHeading": "Solo para append_section",
      "sectionHtml": "Solo para append_section",
      "tags": ["etiqueta1", "etiqueta2"],
      "infoboxPairs": [{ "key": "Tipo", "value": "Valor" }],
      "categoryName": "Solo para create_category / assign_category",
      "categorySlug": "Solo para create_category / assign_category",
      "categoryDescription": "Solo para create_category",
      "assignArticleSlugs": []
    }
  ]
}`;

  const promptPayload = {
    modo: params.mode,
    instruccionUsuario: params.instruction,
    tarjetaEnFoco: sanitizedFocusCard,
    contextoWorldbuilding: params.worldContext || {},
    categoriasActuales: categoryIndex,
    indiceArticulosWiki: wikiIndex,
    articulosRelevantesConContenido: detailedArticles,
  };

  const userInput = `Analiza el contexto de Worldbuilding y la wiki Dragopedia actual y genera el plan JSON de acciones reales sobre la wiki.\n\nDATOS:\n${JSON.stringify(
    promptPayload
  )}`;

  let rawText = "";
  const geminiClient = getTarotGenAIClient();

  if (geminiClient) {
    try {
      const interaction = await geminiClient.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction: systemInstruction,
        input: userInput,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: TAROT_PLAN_RESPONSE_SCHEMA,
        },
      } as any);
      rawText = (interaction as any).output_text || "";
    } catch (geminiErr: any) {
      console.warn(
        "[Tarot Worldbuilding] Gemini Interactions API falló, usando orquestador de Tarot AI del servidor:",
        geminiErr?.message || geminiErr
      );
    }
  }

  if (!rawText && deps.generateWithServerAi) {
    rawText = await deps.generateWithServerAi(systemInstruction, userInput);
  }

  if (!rawText) {
    throw new Error(
      "Ningún proveedor de IA configurado pudo responder en este momento. Inténtalo de nuevo en unos segundos."
    );
  }

  const parsed = parseJsonRobust<{
    summary?: string;
    canonFindings?: TarotCanonFinding[];
    actions?: any[];
  }>(rawText);

  let normalizedActions = normalizePlanActions(
    parsed.actions || [],
    params.articles,
    sanitizedFocusCard?.id
  );

  if (normalizedActions.length === 0 && (parsed as any).articleTitle && ((parsed as any).contentHtml || (parsed as any).content)) {
    normalizedActions = normalizePlanActions([parsed], params.articles, sanitizedFocusCard?.id);
  }

  return {
    summary:
      parsed.summary ||
      "Tarot AI completó el análisis del Estudio de Worldbuilding y preparó propuestas para Dragopedia.",
    canonFindings: Array.isArray(parsed.canonFindings) ? parsed.canonFindings.slice(0, 10) : [],
    actions: normalizedActions,
    analyzedArticlesCount: detailedArticles.length,
    totalWikiArticles: params.articles.length,
  };
}

export function registerTarotWorldbuildingRoutes(app: Express, deps: TarotWorldbuildingDeps) {
  // 1. Plan Tarot AI actions from Worldbuilding onto Dragopedia Wiki
  app.post("/api/worldbuilding/tarot/plan", async (req: Request, res: Response) => {
    try {
      const {
        instruction = "",
        mode = "command",
        worldContext = {},
        focusCard = null,
        targetArticleIds = [],
        includeGmSecrets = false,
      } = req.body || {};

      const cleanInstruction = String(instruction || "").trim();
      if (!cleanInstruction && mode === "command") {
        return res.status(400).json({ error: "Escribe una instrucción para Tarot AI." });
      }

      const modeInstructions: Record<string, string> = {
        propagate_lore:
          "Analiza los eventos cronológicos, tratados diplomáticos, tarjetas y notas del Estudio de Worldbuilding y propón actualizaciones concretas (append_section / update_article) en los artículos de Dragopedia afectados para que la wiki refleje fielmente el estado actual del mundo.",
        audit_canon:
          "Compara las tarjetas, eras, tratados y facciones del Estudio de Worldbuilding contra los artículos reales de Dragopedia. Detecta contradicciones, entidades importantes sin artículo propio o resúmenes desactualizados, y propón correcciones accionables.",
        sync_cards:
          "Identifica tarjetas del Estudio de Worldbuilding que aún no están publicadas en la wiki o que tienen lore nuevo y conviértelas en artículos enciclopédicos completos de Dragopedia (create_article / update_article).",
        enrich_stubs:
          "Analiza los artículos más cortos o incompletos de Dragopedia y propón expansiones enciclopédicas ricas y fieles al canon usando el contexto del Estudio de Worldbuilding.",
        reorganize_wiki:
          "Revisa las categorías y la distribución de artículos de Dragopedia y propón mejoras de taxonomía (create_category / assign_category) para que el universo esté mejor organizado.",
      };

      const effectiveInstruction = cleanInstruction || modeInstructions[mode] || modeInstructions.audit_canon;
      const [articles, categories] = await Promise.all([deps.readArticles(), deps.readCategories()]);

      const plan = await runTarotPlanner(
        {
          instruction: effectiveInstruction,
          mode,
          articles,
          categories,
          worldContext,
          focusCard,
          targetArticleIds: Array.isArray(targetArticleIds) ? targetArticleIds : [],
          includeGmSecrets: Boolean(includeGmSecrets),
        },
        deps
      );

      res.json(plan);
    } catch (err: any) {
      console.error("[Tarot Worldbuilding Plan] Error:", err);
      res.status(500).json({
        error: err?.message || "Tarot AI no pudo generar el plan de cambios para la wiki.",
      });
    }
  });

  // 2. Focused single-card / single-article Tarot AI action
  app.post("/api/worldbuilding/tarot/card-action", async (req: Request, res: Response) => {
    try {
      const {
        card,
        operation = "card_to_wiki_article",
        extraInstruction = "",
        worldContext = {},
        includeGmSecrets = false,
      } = req.body || {};

      if (!card || !card.title) {
        return res.status(400).json({ error: "Se requiere una tarjeta válida del Estudio." });
      }

      const opPrompts: Record<string, string> = {
        card_to_wiki_article: `Convierte la tarjeta "${card.title}" del Estudio de Worldbuilding en un artículo enciclopédico completo y estructurado para Dragopedia (create_article o update_article si ya existe). Incluye infobox con sus campos estructurados, resumen preciso, etiquetas y enlaces a otros artículos reales de la wiki.`,
        enrich_linked_article: `Sincroniza y enriquece el artículo vinculado de Dragopedia correspondiente a "${card.title}" incorporando los campos, notas y relaciones nuevas de la tarjeta sin perder el lore existente.`,
        propagate_card_lore: `Usando la información de la tarjeta "${card.title}", detecta qué otros artículos existentes de Dragopedia deberían mencionar o reflejar cambios relacionados con esta entidad y propón actualizaciones coordinadas (append_section o update_article).`,
        check_card_canon: `Compara la tarjeta "${card.title}" contra toda la wiki Dragopedia para detectar contradicciones, datos desactualizados o artículos relacionados que deban armonizarse, y propón las correcciones exactas.`,
      };

      const instruction = [opPrompts[operation] || opPrompts.card_to_wiki_article, extraInstruction]
        .filter(Boolean)
        .join("\nInstrucción adicional del creador: ");

      const [articles, categories] = await Promise.all([deps.readArticles(), deps.readCategories()]);

      const plan = await runTarotPlanner(
        {
          instruction,
          mode: operation,
          articles,
          categories,
          worldContext,
          focusCard: card,
          targetArticleIds: card.linkedArticleId ? [card.linkedArticleId] : [],
          includeGmSecrets: Boolean(includeGmSecrets),
        },
        deps
      );

      res.json(plan);
    } catch (err: any) {
      console.error("[Tarot Worldbuilding Card Action] Error:", err);
      res.status(500).json({
        error: err?.message || "Tarot AI no pudo procesar la acción para esta tarjeta.",
      });
    }
  });

  // 3. Execute approved Tarot AI actions atomically against Dragopedia articles & categories
  app.post("/api/worldbuilding/tarot/execute", async (req: Request, res: Response) => {
    try {
      const token = req.headers["x-github-token"] as string | undefined;
      const { actions } = req.body || {};

      if (!Array.isArray(actions) || actions.length === 0) {
        return res.status(400).json({ error: "No hay acciones seleccionadas para aplicar." });
      }

      const articles = await deps.readArticles();
      const categories = await deps.readCategories();

      let articlesModified = false;
      let categoriesModified = false;

      const results: Array<{
        actionId: string;
        type: TarotActionType;
        status: "applied" | "skipped" | "error";
        message: string;
        articleId?: string;
        articleSlug?: string;
        articleTitle?: string;
        backupId?: string;
        categorySlug?: string;
        sourceCardId?: string;
      }> = [];

      const nowIso = new Date().toISOString();

      for (const act of actions as TarotActionProposal[]) {
        try {
          if (act.type === "create_article") {
            const title = String(act.articleTitle || act.title || "").trim();
            if (!title) {
              results.push({
                actionId: act.id,
                type: act.type,
                status: "error",
                message: "Falta el título del artículo a crear.",
              });
              continue;
            }
            const slug = slugifyEs(act.articleSlug || title);
            const existingIdx = articles.findIndex(
              (a) => a.slug.toLowerCase() === slug.toLowerCase() || (act.articleId && a.id === act.articleId)
            );

            if (existingIdx !== -1) {
              const oldArt = articles[existingIdx];
              const bak = await deps.createBackup(oldArt);
              const mergedArticle: WikiArticle = {
                ...oldArt,
                title,
                summary: act.summary || oldArt.summary,
                category: act.category || oldArt.category || "Personajes",
                extra_categories: act.extraCategories?.length
                  ? Array.from(new Set([...(oldArt.extra_categories || []), ...act.extraCategories]))
                  : oldArt.extra_categories,
                tags: act.tags?.length ? Array.from(new Set([...(oldArt.tags || []), ...act.tags])) : oldArt.tags,
                infobox: act.infobox ? { ...(oldArt.infobox || {}), ...act.infobox } : oldArt.infobox,
                content:
                  act.contentHtml && act.contentHtml.trim().length > 80
                    ? act.contentHtml.trim()
                    : oldArt.content,
                updated_date: nowIso,
              };
              deps.sanitizeAndPersistArticleImages(mergedArticle);
              articles[existingIdx] = mergedArticle;
              articlesModified = true;
              results.push({
                actionId: act.id,
                type: "update_article",
                status: "applied",
                message: `Artículo existente "${mergedArticle.title}" actualizado y respaldado.`,
                articleId: mergedArticle.id,
                articleSlug: mergedArticle.slug,
                articleTitle: mergedArticle.title,
                backupId: bak.id,
                sourceCardId: act.sourceCardId,
              });
            } else {
              const newArticle: WikiArticle = {
                id: act.articleId || `art-tarot-${slug}-${Date.now()}`,
                title,
                slug,
                summary: act.summary || "",
                content: act.contentHtml || `<p>${act.summary || title}</p>`,
                category: act.category || "Personajes",
                extra_categories: act.extraCategories || [],
                tags: act.tags || [],
                image_url: "",
                infobox: act.infobox || {},
                created_date: nowIso,
                updated_date: nowIso,
              };
              deps.sanitizeAndPersistArticleImages(newArticle);
              articles.unshift(newArticle);
              articlesModified = true;
              results.push({
                actionId: act.id,
                type: act.type,
                status: "applied",
                message: `Nuevo artículo "${newArticle.title}" creado en Dragopedia.`,
                articleId: newArticle.id,
                articleSlug: newArticle.slug,
                articleTitle: newArticle.title,
                sourceCardId: act.sourceCardId,
              });
            }
          } else if (act.type === "update_article" || act.type === "append_section") {
            const idx = articles.findIndex(
              (a) =>
                (act.articleId && a.id === act.articleId) ||
                (act.articleSlug && a.slug.toLowerCase() === act.articleSlug.toLowerCase()) ||
                (act.articleTitle && a.title.toLowerCase() === act.articleTitle.toLowerCase())
            );
            if (idx === -1) {
              results.push({
                actionId: act.id,
                type: act.type,
                status: "error",
                message: `No se encontró el artículo "${act.articleTitle || act.articleSlug || act.articleId}" en la wiki.`,
              });
              continue;
            }
            const oldArt = articles[idx];
            const bak = await deps.createBackup(oldArt);

            let nextContent = oldArt.content || "";
            if (act.type === "append_section") {
              const heading = act.sectionHeading ? `<h2>${act.sectionHeading}</h2>` : "";
              const body = (act.sectionHtml || act.contentHtml || "").trim();
              if (body) {
                const block = body.toLowerCase().includes("<h2") ? body : `${heading}\n${body}`;
                nextContent = `${nextContent}\n\n${block}`.trim();
              }
            } else if (act.contentHtml && act.contentHtml.trim().length > 0) {
              if (oldArt.content && oldArt.content.length > 600 && act.contentHtml.trim().length < 220) {
                nextContent = `${oldArt.content}\n\n${act.contentHtml.trim()}`;
              } else {
                nextContent = act.contentHtml.trim();
              }
            }

            const updatedArt: WikiArticle = {
              ...oldArt,
              title: act.articleTitle ? String(act.articleTitle) : oldArt.title,
              summary: act.summary !== undefined && act.summary.trim() ? act.summary.trim() : oldArt.summary,
              category: act.category || oldArt.category,
              extra_categories: act.extraCategories?.length
                ? Array.from(new Set([...(oldArt.extra_categories || []), ...act.extraCategories]))
                : oldArt.extra_categories,
              tags: act.tags?.length ? Array.from(new Set([...(oldArt.tags || []), ...act.tags])) : oldArt.tags,
              infobox: act.infobox ? { ...(oldArt.infobox || {}), ...act.infobox } : oldArt.infobox,
              content: nextContent,
              updated_date: nowIso,
            };
            deps.sanitizeAndPersistArticleImages(updatedArt);
            articles[idx] = updatedArt;
            articlesModified = true;

            results.push({
              actionId: act.id,
              type: act.type,
              status: "applied",
              message:
                act.type === "append_section"
                  ? `Sección añadida a "${updatedArt.title}" (copia de seguridad creada).`
                  : `Artículo "${updatedArt.title}" actualizado (copia de seguridad creada).`,
              articleId: updatedArt.id,
              articleSlug: updatedArt.slug,
              articleTitle: updatedArt.title,
              backupId: bak.id,
              sourceCardId: act.sourceCardId,
            });
          } else if (act.type === "create_category" || act.type === "assign_category") {
            const catName = String(act.categoryName || act.category || "").trim();
            if (!catName) {
              results.push({
                actionId: act.id,
                type: act.type,
                status: "error",
                message: "Falta el nombre de la categoría.",
              });
              continue;
            }
            const catSlug = slugifyEs(act.categorySlug || catName);
            const existingCatIdx = categories.findIndex(
              (c) =>
                c.slug.toLowerCase() === catSlug.toLowerCase() ||
                c.name.toLowerCase() === catName.toLowerCase()
            );

            let savedCat: WikiCategory;
            if (existingCatIdx !== -1) {
              categories[existingCatIdx] = {
                ...categories[existingCatIdx],
                description: act.categoryDescription || categories[existingCatIdx].description,
                color: act.categoryColor || categories[existingCatIdx].color,
              };
              savedCat = categories[existingCatIdx];
            } else {
              const parentCat = act.parentCategorySlug
                ? categories.find(
                    (c) =>
                      c.slug.toLowerCase() === act.parentCategorySlug!.toLowerCase() ||
                      c.name.toLowerCase() === act.parentCategorySlug!.toLowerCase()
                  )
                : undefined;
              savedCat = {
                id: `cat-tarot-${catSlug}-${Date.now()}`,
                name: catName,
                slug: catSlug,
                description: act.categoryDescription || `Categoría creada por Tarot AI para ${catName}.`,
                color: act.categoryColor || "#d4a853",
                icon: "Sparkles",
                parentId: parentCat?.id || null,
                parentSlug: parentCat?.slug || null,
              };
              categories.push(savedCat);
              categoriesModified = true;
            }

            let assignedCount = 0;
            const slugsToAssign = Array.isArray(act.assignArticleSlugs)
              ? act.assignArticleSlugs
              : act.articleSlug
              ? [act.articleSlug]
              : [];

            if (slugsToAssign.length > 0) {
              const slugSet = new Set(slugsToAssign.map((s) => s.toLowerCase()));
              for (let i = 0; i < articles.length; i++) {
                const a = articles[i];
                if (slugSet.has((a.slug || "").toLowerCase()) || slugSet.has((a.id || "").toLowerCase())) {
                  const extras = Array.isArray(a.extra_categories) ? [...a.extra_categories] : [];
                  if (a.category && !extras.includes(a.category)) extras.push(a.category);
                  if (!extras.includes(savedCat.name)) extras.push(savedCat.name);
                  articles[i] = {
                    ...a,
                    extra_categories: extras,
                    updated_date: nowIso,
                  };
                  assignedCount++;
                  articlesModified = true;
                }
              }
            }

            results.push({
              actionId: act.id,
              type: act.type,
              status: "applied",
              message:
                assignedCount > 0
                  ? `Categoría "${savedCat.name}" guardada y vinculada a ${assignedCount} artículo(s).`
                  : `Categoría "${savedCat.name}" creada en Dragopedia.`,
              categorySlug: savedCat.slug,
            });
          } else if (act.type === "delete_article") {
            const idx = articles.findIndex(
              (a) =>
                (act.articleId && a.id === act.articleId) ||
                (act.articleSlug && a.slug.toLowerCase() === act.articleSlug.toLowerCase())
            );
            if (idx === -1) {
              results.push({
                actionId: act.id,
                type: act.type,
                status: "skipped",
                message: "El artículo ya no existía en la wiki.",
              });
              continue;
            }
            const removed = articles[idx];
            const bak = await deps.createBackup(removed);
            articles.splice(idx, 1);
            articlesModified = true;
            results.push({
              actionId: act.id,
              type: act.type,
              status: "applied",
              message: `Artículo "${removed.title}" eliminado (respaldado para deshacer).`,
              articleId: removed.id,
              articleSlug: removed.slug,
              articleTitle: removed.title,
              backupId: bak.id,
            });
          }
        } catch (actionErr: any) {
          results.push({
            actionId: act.id,
            type: act.type,
            status: "error",
            message: actionErr?.message || "Error al ejecutar acción.",
          });
        }
      }

      if (articlesModified) {
        await deps.writeArticles(articles, 0, token);
      }
      if (categoriesModified) {
        await deps.writeCategories(categories, token);
      }

      res.json({
        success: true,
        results,
        appliedCount: results.filter((r) => r.status === "applied").length,
        articles: articlesModified ? articles : undefined,
        categories: categoriesModified ? categories : undefined,
      });
    } catch (err: any) {
      console.error("[Tarot Worldbuilding Execute] Error:", err);
      res.status(500).json({
        error: err?.message || "No se pudieron aplicar los cambios de Tarot AI a la wiki.",
      });
    }
  });

  // 4. Undo a Tarot AI execution item (restore backup or remove newly created article)
  app.post("/api/worldbuilding/tarot/undo", async (req: Request, res: Response) => {
    try {
      const token = req.headers["x-github-token"] as string | undefined;
      const { type, articleId, backupId } = req.body || {};

      const articles = await deps.readArticles();
      const backups = await deps.readBackups();

      if (type === "create_article" && articleId) {
        const nextArticles = articles.filter((a) => a.id !== articleId);
        if (nextArticles.length === articles.length) {
          return res.status(404).json({ error: "Artículo no encontrado para deshacer." });
        }
        await deps.writeArticles(nextArticles, 0, token);
        return res.json({
          success: true,
          message: "Artículo recién creado eliminado correctamente.",
          articles: nextArticles,
        });
      }

      if (backupId) {
        const backup = backups.find((b) => b.id === backupId);
        if (!backup) {
          return res.status(404).json({ error: "No se encontró la copia de seguridad para restaurar." });
        }
        const idx = articles.findIndex((a) => a.id === backup.articleId);
        const restored: WikiArticle = {
          ...(idx !== -1 ? articles[idx] : ({} as WikiArticle)),
          id: backup.articleId,
          slug: idx !== -1 ? articles[idx].slug : slugifyEs(backup.title),
          title: backup.title,
          content: backup.content,
          summary: backup.summary || "",
          category: backup.category || "Personajes",
          tags: backup.tags || [],
          image_url: backup.image_url || "",
          infobox: backup.infobox || {},
          timeline_markers: backup.timeline_markers,
          updated_date: new Date().toISOString(),
        };
        if (idx !== -1) {
          articles[idx] = restored;
        } else {
          articles.unshift(restored);
        }
        await deps.writeArticles(articles, 0, token);
        return res.json({
          success: true,
          message: `Artículo "${restored.title}" restaurado a su estado anterior.`,
          restoredArticle: restored,
          articles,
        });
      }

      return res.status(400).json({ error: "No hay respaldo disponible para deshacer esta acción." });
    } catch (err: any) {
      console.error("[Tarot Worldbuilding Undo] Error:", err);
      res.status(500).json({ error: err?.message || "Error al deshacer el cambio de Tarot AI." });
    }
  });
}
