import {
  CfPagesContext,
  corsPreflightResponse,
  generateEdgeAI,
  jsonResponse,
} from "../../../server/cfAiEngine";

let cachedMonsters: any[] | null = null;

async function loadMonstersEdge(context: CfPagesContext): Promise<any[]> {
  if (cachedMonsters && cachedMonsters.length > 0) return cachedMonsters;
  const origin = new URL(context.request.url).origin;
  const url = `${origin}/data/dnd5e_monsters.json`;
  const res = context.env.ASSETS
    ? await context.env.ASSETS.fetch(new Request(url))
    : await fetch(url);
  if (res.ok) {
    const parsed = await res.json();
    if (Array.isArray(parsed)) {
      cachedMonsters = parsed;
      return parsed;
    }
  }
  return [];
}

function stripJsonFences(text: string): string {
  let s = (text || "").trim();
  if (s.startsWith("```json")) s = s.slice(7);
  else if (s.startsWith("```")) s = s.slice(3);
  if (s.endsWith("```")) s = s.slice(0, -3);
  return s.trim();
}

export const onRequestOptions = async (): Promise<Response> => corsPreflightResponse();

export const onRequestPost = async (context: CfPagesContext): Promise<Response> => {
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const query = String(body?.query || "").trim();
    if (!query || query.length < 3) {
      return jsonResponse({ error: "Describe con un poco más de detalle la criatura que buscas." }, 400);
    }

    const allMonsters = await loadMonstersEdge(context);
    if (allMonsters.length === 0) {
      return jsonResponse({ error: "No se pudo cargar el catálogo del bestiario." }, 500);
    }

    // Stage 1: Extract structured intent & bilingual search terms
    const extractPrompt = `Consulta del usuario buscando un monstruo de D&D 5e/5.5e:
"${query}"

Extrae criterios de búsqueda en JSON estricto con este esquema:
{
  "types": ["dragon" | "aberration" | "beast" | "celestial" | "construct" | "elemental" | "fey" | "fiend" | "giant" | "humanoid" | "monstrosity" | "ooze" | "plant" | "undead"],
  "environments": ["Costa", "Submarino", "Montaña", "Bosque", "Desierto", "Pantano", "Ártico", "Infraoscuridad", "Urbano", "Planar", "Colinas", "Pradera"],
  "cr_min": null,
  "cr_max": null,
  "keywords_en": ["hasta 14 palabras clave en inglés sobre lore, conjuros, velocidad o rasgos"],
  "keywords_es": ["hasta 10 palabras clave en español"]
}
Si el usuario no especifica tipo o hábitat, deja ese array vacío []. Devuelve SOLO JSON válido.`;

    let intent: any = { types: [], environments: [], cr_min: null, cr_max: null, keywords_en: [], keywords_es: [] };
    try {
      const { text } = await generateEdgeAI(
        context.env,
        [{ role: "user", content: extractPrompt }],
        { wantsJson: true, temperature: 0.1 }
      );
      intent = { ...intent, ...JSON.parse(stripJsonFences(text)) };
    } catch {}

    const wantedTypes = new Set((intent.types || []).map((t: string) => String(t).toLowerCase()));
    const wantedEnvs = new Set((intent.environments || []).map((e: string) => String(e).toLowerCase()));
    const kws = Array.from(
      new Set(
        [
          ...(intent.keywords_en || []),
          ...(intent.keywords_es || []),
          ...query.toLowerCase().split(/\s+/).filter((w) => w.length >= 4),
        ]
          .map((w: string) => String(w).toLowerCase().trim())
          .filter(Boolean)
      )
    ).slice(0, 28);

    // Stage 2: Score all monsters
    const scored = allMonsters.map((m) => {
      let score = 0;
      if (wantedTypes.size > 0) {
        score += wantedTypes.has(String(m.type || "").toLowerCase()) ? 40 : -15;
      }
      const mEnvs = (m.environment_es || []).map((e: string) => e.toLowerCase());
      for (const we of wantedEnvs) {
        if (mEnvs.includes(we)) score += 22;
      }
      if (typeof intent.cr_min === "number" && m.cr >= intent.cr_min) score += 8;
      if (typeof intent.cr_max === "number" && m.cr <= intent.cr_max) score += 8;

      const abilitiesText = [
        ...(m.special_abilities || []),
        ...(m.actions || []),
        ...(m.bonus_actions || []),
        ...(m.legendary_actions || []),
      ]
        .map((a: any) => `${a.name || ""} ${(a.desc || "").slice(0, 160)}`)
        .join(" ")
        .toLowerCase();

      const fullHay = `${m.name} ${m.name_es} ${m.subtype || ""} ${m.speed_es || ""} ${m.lore || ""} ${abilitiesText}`.toLowerCase();
      for (const kw of kws) {
        if (fullHay.includes(kw)) score += kw.length >= 6 ? 7 : 4;
      }
      if (m.image_url) score += 3;
      if (m.lore && m.lore.length > 180) score += 3;
      return { m, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const topCandidates = scored.slice(0, 36).map(({ m }) => ({
      index: m.index,
      name_es: m.name_es,
      name: m.name,
      type_es: m.type_es,
      cr: m.cr,
      source: m.source_name || m.source,
      speed_es: m.speed_es,
      environment_es: m.environment_es || [],
      lore: (m.lore || "").slice(0, 300),
      abilities: [
        ...(m.special_abilities || []).map((x: any) => x.name),
        ...(m.actions || []).slice(0, 4).map((x: any) => x.name),
      ].slice(0, 8),
    }));

    // Stage 3: Semantic reranking
    const rerankPrompt = `Eres Tarot AI, archivista del Bestiario de D&D 5e y 5.5e de la Dracopedia.
El usuario busca: "${query}"

Elige los 6 a 12 monstruos que MEJOR encajen con la petición del usuario (evita repetir 4 edades del mismo dragón si hay especies distintas relevantes; prioriza variedad y precisión).

Candidatos:
${JSON.stringify(topCandidates)}

Devuelve estrictamente un JSON válido en castellano natural (sin asteriscos ni markdown):
{
  "summary": "Breve frase de 1 línea explicando qué perfil de criaturas seleccionó Tarot AI.",
  "results": [
    {
      "index": "index-exacto-del-candidato",
      "match_score": 95,
      "reason": "1-2 frases concisas en castellano explicando por qué encaja según su lore, hábitat y poderes."
    }
  ]
}`;

    const { text: rerankText } = await generateEdgeAI(
      context.env,
      [{ role: "user", content: rerankPrompt }],
      { wantsJson: true, temperature: 0.25 }
    );

    const parsed = JSON.parse(stripJsonFences(rerankText));
    return jsonResponse(
      {
        query,
        summary: parsed.summary || `Resultados de Tarot AI para "${query}".`,
        results: Array.isArray(parsed.results) ? parsed.results : [],
      },
      200
    );
  } catch (err: any) {
    console.error("[CF Bestiary AI Search] Error:", err);
    return jsonResponse({ error: err?.message || "Tarot AI no pudo completar la búsqueda semántica." }, 500);
  }
};
