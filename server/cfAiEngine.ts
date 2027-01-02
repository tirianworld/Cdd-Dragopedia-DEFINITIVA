/**
 * Edge-compatible Multi-Provider AI Engine & Wiki RAG for Cloudflare Pages Functions.
 * Zero Node-only dependencies (pure Web Fetch API).
 */

export interface CfEnv {
  ASSETS?: { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
  AI?: { run(model: string, input: Record<string, any>): Promise<any> };
  GROQ_API_KEY?: string;
  GROQ_API_KEY_2?: string;
  GROQ_API_KEY_3?: string;
  GROQ_API_KEY_4?: string;
  GROQ_API_KEY_5?: string;
  GROQ_API_KEY_6?: string;
  CEREBRAS_API_KEY?: string;
  CEREBRAS_API_KEY_2?: string;
  CEREBRAS_API_KEY_3?: string;
  CEREBRAS_API_KEY_4?: string;
  MISTRAL_API_KEY?: string;
  MISTRAL_API_KEY_2?: string;
  MISTRAL_API_KEY_3?: string;
  MISTRAL_API_KEY_4?: string;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  [key: string]: any;
}

export interface CfPagesContext {
  request: Request;
  env: CfEnv;
  params?: Record<string, string>;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface WikiArticleLite {
  id?: string;
  slug?: string;
  title?: string;
  category?: string;
  summary?: string;
  content?: string;
  infobox?: Record<string, string>;
  tags?: string[];
  filters?: Record<string, string[]>;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Cache-Control": "no-store",
    },
  });
}

export function corsPreflightResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
    },
  });
}

function collectKeys(env: CfEnv, base: string, maxIdx = 6): string[] {
  const keys: string[] = [];
  const primary = typeof env[base] === "string" ? env[base].trim() : "";
  if (primary) keys.push(primary);
  for (let i = 2; i <= maxIdx; i++) {
    const val = typeof env[`${base}_${i}`] === "string" ? env[`${base}_${i}`].trim() : "";
    if (val && !keys.includes(val)) keys.push(val);
  }
  return keys;
}

async function callOpenAiCompatible(
  url: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  wantsJson: boolean,
  temperature: number
): Promise<string> {
  const payload: Record<string, any> = {
    model,
    messages,
    temperature,
    max_tokens: 2200,
  };
  if (wantsJson) {
    payload.response_format = { type: "json_object" };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data: any = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Respuesta vacía del modelo.");
  }
  return content.trim();
}

async function callGemini(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  wantsJson: boolean,
  temperature: number
): Promise<string> {
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const body: Record<string, any> = {
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: 2400,
      ...(wantsJson ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data: any = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts.map((p: any) => p?.text || "").join("").trim()
    : "";
  if (!text) {
    throw new Error("Respuesta vacía de Gemini.");
  }
  return text;
}

export async function generateEdgeAI(
  env: CfEnv,
  messages: ChatMessage[],
  options?: { wantsJson?: boolean; temperature?: number }
): Promise<{ text: string; engineUsed: string }> {
  const wantsJson = Boolean(options?.wantsJson);
  const temperature = options?.temperature ?? 0.25;
  const errors: string[] = [];

  // 1. Cloudflare Workers AI FIRST (built-in edge LLM — fast, reliable, zero external 401/402/429)
  if (env.AI && typeof env.AI.run === "function") {
    for (const cfModel of [
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      "@cf/meta/llama-3.1-8b-instruct-fast",
    ]) {
      try {
        const res: any = await env.AI.run(cfModel, {
          messages,
          temperature,
          max_tokens: 2048,
        });
        const text =
          typeof res?.response === "string"
            ? res.response.trim()
            : typeof res?.choices?.[0]?.message?.content === "string"
            ? res.choices[0].message.content.trim()
            : res?.response && typeof res.response === "object"
            ? JSON.stringify(res.response)
            : "";
        if (text) {
          return { text, engineUsed: `Cloudflare AI · ${cfModel.split("/").pop()}` };
        }
      } catch (err: any) {
        errors.push(`WorkersAI(${cfModel}): ${err?.message || err}`);
      }
    }
  }

  // 2. Mistral (all rotated keys — secondary fallback)
  for (const key of collectKeys(env, "MISTRAL_API_KEY", 4)) {
    for (const model of ["mistral-small-latest", "mistral-medium-latest"]) {
      try {
        const text = await callOpenAiCompatible(
          "https://api.mistral.ai/v1/chat/completions",
          key,
          model,
          messages,
          wantsJson,
          temperature
        );
        return { text, engineUsed: `Mistral · ${model}` };
      } catch (err: any) {
        errors.push(`Mistral(${model}): ${err?.message || err}`);
        if (String(err?.message || "").includes("401") || String(err?.message || "").includes("429")) break;
      }
    }
  }

  // 3. Gemini (only if a real AIza key is set)
  for (const key of collectKeys(env, "GEMINI_API_KEY", 2)) {
    if (!key.startsWith("AIza")) continue;
    try {
      const text = await callGemini(key, "gemini-2.5-flash", messages, wantsJson, temperature);
      return { text, engineUsed: "Gemini · 2.5 Flash" };
    } catch (err: any) {
      errors.push(`Gemini: ${err?.message || err}`);
    }
  }

  // 4. Groq (all rotated keys)
  for (const key of collectKeys(env, "GROQ_API_KEY", 6)) {
    for (const model of ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"]) {
      try {
        const text = await callOpenAiCompatible(
          "https://api.groq.com/openai/v1/chat/completions",
          key,
          model,
          messages,
          wantsJson,
          temperature
        );
        return { text, engineUsed: `Groq · ${model}` };
      } catch (err: any) {
        errors.push(`Groq(${model}): ${err?.message || err}`);
        if (String(err?.message || "").includes("401")) break;
      }
    }
  }

  // 5. Cerebras (all rotated keys)
  for (const key of collectKeys(env, "CEREBRAS_API_KEY", 4)) {
    try {
      const text = await callOpenAiCompatible(
        "https://api.cerebras.ai/v1/chat/completions",
        key,
        "llama-3.3-70b",
        messages,
        wantsJson,
        temperature
      );
      return { text, engineUsed: "Cerebras · llama-3.3-70b" };
    } catch (err: any) {
      errors.push(`Cerebras: ${err?.message || err}`);
    }
  }

  // 6. OpenAI
  for (const key of collectKeys(env, "OPENAI_API_KEY", 2)) {
    try {
      const text = await callOpenAiCompatible(
        "https://api.openai.com/v1/chat/completions",
        key,
        "gpt-4o-mini",
        messages,
        wantsJson,
        temperature
      );
      return { text, engineUsed: "OpenAI · gpt-4o-mini" };
    } catch (err: any) {
      errors.push(`OpenAI: ${err?.message || err}`);
    }
  }

  if (errors.length === 0) {
    throw new Error(
      "No hay claves de IA configuradas en Cloudflare Pages. Añade GROQ_API_KEY, GEMINI_API_KEY, CEREBRAS_API_KEY, MISTRAL_API_KEY u OPENAI_API_KEY en Settings → Variables and Secrets."
    );
  }

  throw new Error(`Todos los proveedores de IA fallaron (${errors.slice(0, 3).join(" | ")})`);
}

function norm(str: string): string {
  return (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function stripHtml(raw: string): string {
  return (raw || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set([
  "para", "como", "sobre", "entre", "desde", "hasta", "donde", "quien", "quienes",
  "cual", "cuales", "cuando", "porque", "tiene", "tienen", "puede", "pueden",
  "esta", "este", "estos", "estas", "todo", "toda", "todos", "todas", "unas",
  "unos", "pero", "sino", "mas", "menos", "wiki", "dracopedia", "caldo", "dragon",
  "dime", "cuentame", "explica", "hablame", "personaje", "personajes", "articulo",
]);

export async function loadWikiArticlesEdge(
  request: Request,
  env: CfEnv
): Promise<WikiArticleLite[]> {
  try {
    const dataUrl = new URL("/data/articles.json", request.url);
    const res = env.ASSETS
      ? await env.ASSETS.fetch(dataUrl)
      : await fetch(dataUrl);
    if (!res.ok) return [];
    const data: any = await res.json();
    return Array.isArray(data)
      ? data
      : Array.isArray(data?.articles)
      ? data.articles
      : [];
  } catch {
    return [];
  }
}

export function retrieveWikiContext(
  articles: WikiArticleLite[],
  query: string,
  categoryFilter?: string
): {
  contextText: string;
  sources: Array<{ id: string; slug: string; title: string; category: string }>;
  catalogSummary: string;
} {
  const qNorm = norm(query);
  const tokens = Array.from(
    new Set(
      qNorm
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    )
  );

  const catNorm = categoryFilter && categoryFilter !== "all" ? norm(categoryFilter) : "";

  const pool = catNorm
    ? articles.filter((a) => norm(a.category || "").includes(catNorm))
    : articles;

  const scored = pool.map((art) => {
    const titleN = norm(art.title || "");
    const catN = norm(art.category || "");
    const sumN = norm(stripHtml(art.summary || ""));
    const bodyN = norm(stripHtml((art.content || "").slice(0, 2600)));
    const tagsN = norm((art.tags || []).join(" "));

    let score = 0;
    if (titleN && qNorm.includes(titleN) && titleN.length >= 4) score += 35;
    for (const tok of tokens) {
      if (titleN.includes(tok)) score += 12;
      if (catN.includes(tok)) score += 5;
      if (tagsN.includes(tok)) score += 5;
      if (sumN.includes(tok)) score += 4;
      if (bodyN.includes(tok)) score += 2;
    }

    // Boost characters/villains/lore if user asks analytical questions about characters
    if (
      (qNorm.includes("personaje") || qNorm.includes("villano") || qNorm.includes("dominio")) &&
      (catN.includes("personaje") || catN.includes("ascendido") || catN.includes("dios") || catN.includes("antiguo"))
    ) {
      score += 4;
    }

    return { art, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((s) => s.score > 0).slice(0, 12);
  const selected = top.length > 0 ? top.map((t) => t.art) : pool.slice(0, 8);

  const catCounts: Record<string, number> = {};
  for (const a of articles) {
    const c = a.category || "Otros";
    catCounts[c] = (catCounts[c] || 0) + 1;
  }
  const catalogSummary = `Total de artículos en la Dracopedia: ${articles.length}. Categorías: ${Object.entries(
    catCounts
  )
    .map(([k, v]) => `${k} (${v})`)
    .join(", ")}.`;

  let charBudget = 18000;
  const blocks: string[] = [];
  const sources: Array<{ id: string; slug: string; title: string; category: string }> = [];

  for (const art of selected) {
    const title = art.title || "Sin título";
    const category = art.category || "Wiki";
    const summary = stripHtml(art.summary || "");
    const body = stripHtml(art.content || "").slice(0, 1500);
    const block = `### ${title} [${category}]\nResumen: ${summary}\nContenido: ${body}`;
    if (charBudget - block.length < 0 && blocks.length >= 3) break;
    blocks.push(block);
    charBudget -= block.length;
    sources.push({
      id: art.id || title,
      slug: art.slug || art.id || title,
      title,
      category,
    });
  }

  return {
    contextText: blocks.join("\n\n"),
    sources,
    catalogSummary,
  };
}

export function buildTarotSystemPrompt(
  catalogSummary: string,
  contextText: string,
  responseMode?: string
): string {
  const modeHint =
    responseMode === "concise"
      ? "Sé breve y directo (1-2 párrafos cortos o lista concisa)."
      : responseMode === "deep"
      ? "Ofrece un análisis profundo, estructurado en secciones con subtítulos <h3> y listas."
      : "Responde con claridad, tono erudito de archivo y bien estructurado.";

  return `Eres Tarot AI, el bibliotecario e investigador del canon oficial de la Dracopedia (universo de Caldo de Dragón).
REGLAS ESTRICTAS DE FIDELIDAD AL CANON:
1. Tu ÚNICA fuente de hechos canónicos son los artículos de la Dracopedia proporcionados abajo.
2. NUNCA inventes personajes, fechas, linajes, lugares ni hechos que no figuren en los artículos. Si algo no aparece en el archivo, indícalo claramente.
3. Si el usuario hace una pregunta analítica, comparativa o hipotética sobre personajes/entidades reales de la wiki (por ejemplo, qué personajes de la wiki merecerían un dominio del terror o comparativas entre ellos), SÍ puedes razonar y responder apoyándote EXCLUSIVAMENTE en los hechos reales de esos personajes presentes en los artículos.
4. Responde SIEMPRE en español usando HTML limpio y sencillo (<p>, <strong>, <em>, <ul>, <li>, <h3>). No uses bloques markdown \`\`\`html.
5. ${modeHint}

RESUMEN DEL ARCHIVO:
${catalogSummary}

ARTÍCULOS RELEVANTES DE LA DRACOPEDIA:
${contextText || "(No se encontraron artículos específicos para esta consulta.)"}`;
}
