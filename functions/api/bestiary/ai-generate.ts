import {
  CfPagesContext,
  corsPreflightResponse,
  generateEdgeAI,
  jsonResponse,
  loadBestiaryEdge,
  loadWikiArticlesEdge,
  retrieveWikiContext,
} from "../../../server/cfAiEngine";

function stripJsonFences(text: string): string {
  let s = (text || "").trim();
  if (s.startsWith("```json")) s = s.slice(7);
  else if (s.startsWith("```")) s = s.slice(3);
  if (s.endsWith("```")) s = s.slice(0, -3);
  return s.trim();
}

const CR_XP: Record<number, number> = {
  0: 10, 0.125: 25, 0.25: 50, 0.5: 100,
  1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800,
  6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900,
  11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000,
  16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000,
  21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000,
  26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000,
};

export const onRequestOptions = async (): Promise<Response> => corsPreflightResponse();

export const onRequestPost = async (context: CfPagesContext): Promise<Response> => {
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const description = String(body?.description || "").trim();
    const targetType = String(body?.type || "").trim().toLowerCase();
    const targetCrRaw = body?.cr;
    const targetCr =
      targetCrRaw !== undefined && targetCrRaw !== "" && !Number.isNaN(Number(targetCrRaw))
        ? Number(targetCrRaw)
        : null;

    if (!description || description.length < 5) {
      return jsonResponse({ error: "Describe la criatura que quieres crear (al menos una frase)." }, 400);
    }

    const [allMonsters, wikiArticles] = await Promise.all([
      loadBestiaryEdge(context.request, context.env),
      loadWikiArticlesEdge(context.request, context.env),
    ]);
    const { contextText: wikiContextText, sources: wikiSources } = retrieveWikiContext(
      wikiArticles,
      description,
      "all"
    );
    const wikiSnippet = wikiContextText ? wikiContextText.slice(0, 6500) : "";
    const words = description
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);

    const scored = allMonsters.map((m) => {
      let score = 0;
      if (targetType && String(m.type || "").toLowerCase() === targetType) score += 35;
      if (targetCr !== null) {
        const diff = Math.abs((Number(m.cr) || 0) - targetCr);
        if (diff === 0) score += 25;
        else if (diff <= 2) score += 15;
        else if (diff <= 4) score += 6;
      }
      const hay = `${m.name_es || ""} ${m.name || ""} ${m.type_es || ""} ${(m.environment_es || []).join(" ")} ${(m.lore || "").slice(0, 260)}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      for (const w of words) {
        if (hay.includes(w)) score += 6;
      }
      if (m.edition === "5.5e") score += 4;
      return { m, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const refs = scored.slice(0, 6).map(({ m }) => ({
      name: m.name_es || m.name,
      type: m.type,
      size_es: m.size_es,
      cr: m.cr,
      ac: m.ac,
      hp: m.hp,
      hp_roll: m.hp_roll,
      speed_es: m.speed_es,
      stats: { str: m.str, dex: m.dex, con: m.con, int: m.int, wis: m.wis, cha: m.cha },
      saves_es: m.saves_es,
      actions: (m.actions || []).slice(0, 3),
      special_abilities: (m.special_abilities || []).slice(0, 2),
      legendary_actions: (m.legendary_actions || []).slice(0, 2),
    }));

    const systemPrompt = `Eres un diseñador oficial de monstruos de Dungeons & Dragons 5.5e (2024) en castellano y archivista del universo Caldo de Dragón (Dracopedia).
A partir de la descripción del usuario, de los artículos canónicos de la Dracopedia adjuntos (si los hay) y de los monstruos oficiales de referencia adjuntos (para calibrar con exactitud CA, PG, dados de golpe, atributos, bonificadores al ataque, CD de salvación, daño por asalto y acciones legendarias según el VD), crea una ficha completa, fiel a las reglas de D&D 5.5e, fiel al lore canónico de los artículos de la wiki proporcionados y 100% en castellano (sin asteriscos ni markdown).

Devuelve ESTRICTAMENTE un objeto JSON válido con este esquema exacto:
{
  "name_es": "Nombre evocador en castellano",
  "name": "Nombre en inglés o igual si es propio",
  "type": "dragon" | "aberration" | "beast" | "celestial" | "construct" | "elemental" | "fey" | "fiend" | "giant" | "humanoid" | "monstrosity" | "ooze" | "plant" | "undead",
  "size_es": "Diminuto" | "Pequeño" | "Mediano" | "Grande" | "Enorme" | "Colosal",
  "alignment_es": "ej. Caótico malvado",
  "cr": 8,
  "ac": 17,
  "ac_desc": "armadura natural",
  "hp": 142,
  "hp_roll": "15d10 + 60",
  "speed_es": "Caminar 30 pies, Vuelo 60 pies",
  "str": 18, "dex": 14, "con": 18, "int": 12, "wis": 14, "cha": 16,
  "saves_es": ["CON +7", "SAB +5"],
  "skills_es": ["Percepción +8", "Sigilo +5"],
  "vulnerabilities_es": [],
  "resistances_es": ["frío"],
  "immunities_es": ["veneno"],
  "condition_immunities_es": ["Envenenado"],
  "senses_es": "Visión en la oscuridad 120 pies, Percepción pasiva 18",
  "languages_es": "Común, Dracónico",
  "environment_es": ["Costa", "Submarino"],
  "lore": "2 párrafos ricos en castellano describiendo origen, comportamiento, ecología y leyendas de la criatura.",
  "special_abilities": [{ "name": "Nombre", "desc": "Descripción mecánica precisa en castellano." }],
  "actions": [{ "name": "Multiataque", "desc": "..." }],
  "bonus_actions": [{ "name": "Acción adicional", "desc": "..." }],
  "reactions": [],
  "legendary_actions": []
}`;

    const userPrompt = `DESCRIPCIÓN DE LA CRIATURA DESEADA:
"${description}"
${targetType ? `Tipo preferido: ${targetType}` : ""}
${targetCr !== null ? `Valor de Desafío (VD) objetivo: ${targetCr}` : ""}

ARTÍCULOS RELEVANTES DE LA DRACOPEDIA (usa este lore canónico para el trasfondo, nombres, lugares, facciones y temática de habilidades):
${wikiSnippet || "(Ningún artículo específico mencionado.)"}

MONSTRUOS OFICIALES SIMILARES DE REFERENCIA (calibración D&D 5e/5.5e):
${JSON.stringify(refs)}`;

    const { text, engineUsed } = await generateEdgeAI(
      context.env,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { wantsJson: true, temperature: 0.35 }
    );

    const parsed = JSON.parse(stripJsonFences(text));
    const crNum = Number(parsed.cr) || 1;
    parsed.cr = crNum;
    parsed.xp = CR_XP[crNum] ?? Math.round(crNum * 1000);

    return jsonResponse({
      monster: parsed,
      referenceMonsters: refs.map((r) => `${r.name} (VD ${r.cr})`),
      referenceArticles: wikiSources.slice(0, 6).map((s) => s.title),
      engineUsed,
    });
  } catch (err: any) {
    console.error("[CF Bestiary AI Generate] Error:", err);
    return jsonResponse({ error: err?.message || "Tarot AI no pudo generar la criatura." }, 500);
  }
};
