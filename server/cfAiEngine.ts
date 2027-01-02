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

export interface ChatBestiaryCard {
  index: string;
  name: string;
  name_es: string;
  type_es: string;
  size_es: string;
  cr: number;
  ac: number;
  hp: number;
  source?: string;
  source_name?: string;
  image_url?: string;
  fallback_image_url?: string;
  environment_es?: string[];
  summary?: string;
}

export interface ChatMapCard {
  id: string;
  name: string;
  description?: string;
  cover_image?: string;
  folder_name?: string;
  pins_count?: number;
  url: string;
}

let cachedEdgeBestiary: any[] | null = null;
let cachedEdgeMaps: { maps: any[]; folders: any[] } | null = null;

export async function loadBestiaryEdge(request: Request, env: CfEnv): Promise<any[]> {
  if (cachedEdgeBestiary && cachedEdgeBestiary.length > 0) return cachedEdgeBestiary;
  try {
    const origin = new URL(request.url).origin;
    const url = `${origin}/data/dnd5e_monsters.json`;
    const res = env.ASSETS ? await env.ASSETS.fetch(new Request(url)) : await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        cachedEdgeBestiary = data;
        return data;
      }
    }
  } catch {}
  return [];
}

export async function loadMapsEdge(
  request: Request,
  env: CfEnv
): Promise<{ maps: any[]; folders: any[] }> {
  if (cachedEdgeMaps && cachedEdgeMaps.maps.length > 0) return cachedEdgeMaps;
  try {
    const origin = new URL(request.url).origin;
    const url = `${origin}/data/maps.json`;
    const res = env.ASSETS ? await env.ASSETS.fetch(new Request(url)) : await fetch(url);
    if (res.ok) {
      const data: any = await res.json();
      const maps = Array.isArray(data?.maps) ? data.maps : Array.isArray(data) ? data : [];
      const folders = Array.isArray(data?.folders) ? data.folders : [];
      cachedEdgeMaps = { maps, folders };
      return cachedEdgeMaps;
    }
  } catch {}
  return { maps: [], folders: [] };
}

const BESTIARY_INTENT_KEYWORDS = [
  "bestiario", "monstruo", "monstruos", "criatura", "criaturas", "enemigo", "enemigos",
  "encuentro", "encuentros", "jefe", "boss", "statblock", "ficha", "estadisticas",
  "vd", "cr", "desafio", "d&d", "dnd", "5e", "5.5e", "combate", "pelear", "enfrentar",
  "dragon", "dragones", "liche", "contemplador", "beholder", "azotamentes", "hidra",
  "vampiro", "demonio", "diablo", "gigante", "goblin", "orco", "esqueleto", "zombi",
  "aberracion", "bestia", "celestial", "automata", "golem", "elemental", "hada",
  "infernal", "monstruosidad", "limo", "no-muerto", "tarasca", "tarrasque", "dracoliche",
  "kraken", "vecna", "strahd", "tiamat", "manticora", "quimera", "grifo", "mimico",
];

const MAP_INTENT_KEYWORDS = [
  "mapa", "mapas", "donde esta", "ubicacion", "ubicado", "localizacion", "territorio",
  "region", "continente", "ciudad", "pueblo", "isla", "islas", "reino", "zona", "zonas",
  "explorar", "viaje", "ruta", "camino", "frontera", "plano", "geografia", "territorios",
];

export function retrieveBestiaryForChat(
  monsters: any[],
  query: string
): { contextText: string; cards: ChatBestiaryCard[] } {
  if (!Array.isArray(monsters) || monsters.length === 0) {
    return { contextText: "", cards: [] };
  }
  const qNorm = norm(query);
  const tokens = Array.from(
    new Set(
      qNorm
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    )
  );
  if (tokens.length === 0) return { contextText: "", cards: [] };

  const hasBestiaryIntent = BESTIARY_INTENT_KEYWORDS.some((kw) => qNorm.includes(kw));

  const scored: Array<{ m: any; score: number }> = [];
  for (const m of monsters) {
    const nameEsN = norm(m.name_es || "");
    const nameEnN = norm(m.name || "");
    const typeN = norm(m.type_es || "");
    const envN = norm((m.environment_es || []).join(" "));
    const loreN = norm((m.lore || "").slice(0, 320));

    let score = 0;
    let exactNameHit = false;
    if (nameEsN.length >= 4 && qNorm.includes(nameEsN)) {
      score += 55;
      exactNameHit = true;
    } else if (nameEnN.length >= 4 && qNorm.includes(nameEnN)) {
      score += 52;
      exactNameHit = true;
    }

    if (!hasBestiaryIntent && !exactNameHit) continue;

    for (const tok of tokens) {
      if (nameEsN.includes(tok) || nameEnN.includes(tok)) score += 16;
      if (typeN.includes(tok)) score += 10;
      if (envN.includes(tok)) score += 12;
      if (loreN.includes(tok)) score += 4;
    }

    if (score >= (hasBestiaryIntent ? 20 : 50)) {
      if (m.image_url) score += 2;
      if (m.edition === "5.5e") score += 2;
      scored.push({ m, score });
    }
  }

  if (scored.length === 0) return { contextText: "", cards: [] };
  scored.sort((a, b) => b.score - a.score);

  const picked = scored.slice(0, 4).map((s) => s.m);
  const cards: ChatBestiaryCard[] = picked.map((m) => ({
    index: m.index,
    name: m.name,
    name_es: m.name_es || m.name,
    type_es: m.type_es || "Criatura",
    size_es: m.size_es || "Mediano",
    cr: m.cr ?? 0,
    ac: m.ac ?? 10,
    hp: m.hp ?? 10,
    source: m.source || "",
    source_name: m.source_name || "",
    image_url: m.image_url || "",
    fallback_image_url: m.fallback_image_url || "",
    environment_es: Array.isArray(m.environment_es) ? m.environment_es.slice(0, 3) : [],
    summary: String(m.lore || "").slice(0, 140),
  }));

  const contextLines = picked.map((m) => {
    const envs = (m.environment_es || []).join(", ");
    const abilities = [...(m.special_abilities || []), ...(m.actions || [])]
      .slice(0, 4)
      .map((a: any) => a.name)
      .join(", ");
    return `- ${m.name_es} (${m.name}) | ${m.type_es} ${m.size_es} | VD ${m.cr}, CA ${m.ac}, PG ${m.hp} | Libro: ${m.source_name || m.source || "D&D"}${envs ? ` | Hábitat: ${envs}` : ""}${abilities ? ` | Rasgos/Acciones: ${abilities}` : ""}\n  Lore: ${String(m.lore || "").slice(0, 260)}`;
  });

  return {
    contextText: contextLines.join("\n"),
    cards,
  };
}

export function retrieveMapsForChat(
  mapsData: { maps: any[]; folders: any[] },
  query: string,
  matchedSources: Array<{ title: string; slug: string }> = []
): { contextText: string; cards: ChatMapCard[] } {
  const maps = mapsData?.maps || [];
  if (maps.length === 0) return { contextText: "", cards: [] };

  const folderById = new Map<string, string>();
  for (const f of mapsData.folders || []) {
    if (f?.id && f?.name) folderById.set(f.id, f.name);
  }

  const qNorm = norm(query);
  const tokens = Array.from(
    new Set(
      qNorm
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    )
  );
  const hasMapIntent = MAP_INTENT_KEYWORDS.some((kw) => qNorm.includes(kw));
  const sourceTitleNorms = matchedSources.slice(0, 5).map((s) => norm(s.title));

  const scored: Array<{ map: any; score: number }> = [];
  for (const map of maps) {
    const nameN = norm(map.name || "");
    if (!nameN) continue;
    const descN = norm(stripHtml(map.description || ""));
    const folderName = folderById.get(map.folder_id) || "";
    const folderN = norm(folderName);
    const pins = Array.isArray(map.markers)
      ? map.markers
      : Array.isArray(map.pins)
      ? map.pins
      : [];
    const pinsN = norm(pins.map((p: any) => p?.label || p?.name || p?.title || "").join(" "));

    let score = 0;
    let directNameMatch = false;

    if (nameN.length >= 4 && qNorm.includes(nameN)) {
      score += 50;
      directNameMatch = true;
    }
    for (const st of sourceTitleNorms) {
      if (st.length >= 4 && (st === nameN || st.includes(nameN) || nameN.includes(st))) {
        score += 30;
        directNameMatch = true;
      }
    }

    for (const tok of tokens) {
      if (nameN.includes(tok)) score += 16;
      if (folderN.includes(tok)) score += 8;
      if (descN.includes(tok)) score += 6;
      if (pinsN.includes(tok)) score += 8;
    }

    if (score >= (hasMapIntent ? 14 : 30) || directNameMatch) {
      if (map.cover_image) score += 2;
      scored.push({ map, score });
    }
  }

  if (scored.length === 0) return { contextText: "", cards: [] };
  scored.sort((a, b) => b.score - a.score);

  const picked = scored.slice(0, 3).map((s) => s.map);
  const cards: ChatMapCard[] = picked.map((map) => {
    const pins = Array.isArray(map.markers)
      ? map.markers
      : Array.isArray(map.pins)
      ? map.pins
      : [];
    return {
      id: map.id,
      name: map.name,
      description: stripHtml(map.description || "").slice(0, 140),
      cover_image: map.cover_image || "",
      folder_name: folderById.get(map.folder_id) || "Mapa del Mundo",
      pins_count: pins.length,
      url: `/mundo#/map/${map.id}`,
    };
  });

  const contextLines = picked.map((map) => {
    const folder = folderById.get(map.folder_id) || "Atlas";
    const desc = stripHtml(map.description || "").slice(0, 220);
    return `- Mapa "${map.name}" (${folder})${desc ? `: ${desc}` : ""}`;
  });

  return {
    contextText: contextLines.join("\n"),
    cards,
  };
}

export function buildTarotSystemPrompt(
  catalogSummary: string,
  contextText: string,
  responseMode?: string,
  bestiaryContext?: string,
  mapsContext?: string
): string {
  const modeHint =
    responseMode === "concise"
      ? "Sé breve y directo (1-2 párrafos cortos o lista concisa)."
      : responseMode === "deep"
      ? "Ofrece un análisis profundo, estructurado en secciones con subtítulos <h3> y listas."
      : "Responde con claridad, tono erudito de archivo y bien estructurado.";

  const bestiarySection = bestiaryContext
    ? `\n\nCRIATURAS RELEVANTES DEL BESTIARIO OFICIAL D&D 5e/5.5e:\n${bestiaryContext}`
    : "";
  const mapsSection = mapsContext
    ? `\n\nMAPAS INTERACTIVOS RELEVANTES DEL ATLAS:\n${mapsContext}`
    : "";

  return `Eres Tarot AI, el bibliotecario e investigador del canon oficial de la Dracopedia (universo de Caldo de Dragón), con acceso también al Bestiario oficial de D&D 5e/5.5e y al Atlas de Mapas interactivos.
REGLAS ESTRICTAS DE FIDELIDAD AL CANON:
1. Para el lore de Caldo de Dragón, tu ÚNICA fuente de hechos canónicos son los artículos de la Dracopedia y mapas proporcionados abajo. Para monstruos de D&D 5e/5.5e, apóyate en las criaturas del Bestiario proporcionadas abajo.
2. NUNCA inventes personajes, fechas, linajes, lugares ni hechos que no figuren en los archivos. Si algo no aparece, indícalo claramente.
3. Si hay criaturas del Bestiario o mapas relevantes incluidos abajo, intégralos de forma natural en tu explicación (el chat mostrará además sus tarjetas interactivas automáticamente debajo de tu respuesta).
4. Responde SIEMPRE en español usando HTML limpio y sencillo (<p>, <strong>, <em>, <ul>, <li>, <h3>). No uses bloques markdown \`\`\`html.
5. ${modeHint}

RESUMEN DEL ARCHIVO:
${catalogSummary}

ARTÍCULOS RELEVANTES DE LA DRACOPEDIA:
${contextText || "(No se encontraron artículos específicos para esta consulta.)"}${bestiarySection}${mapsSection}`;
}
