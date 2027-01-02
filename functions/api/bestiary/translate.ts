import {
  CfPagesContext,
  corsPreflightResponse,
  generateEdgeAI,
  jsonResponse,
} from "../../../server/cfAiEngine";

export const onRequestOptions = async (): Promise<Response> => corsPreflightResponse();

export const onRequestPost = async (context: CfPagesContext): Promise<Response> => {
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const {
      index,
      name,
      name_es,
      lore,
      special_abilities,
      actions,
      bonus_actions,
      reactions,
      legendary_actions,
    } = body || {};

    if (!index || typeof index !== "string") {
      return jsonResponse({ error: "Falta el identificador de la criatura." }, 400);
    }

    const payload = {
      name_es: name_es || name || "",
      lore: lore || "",
      special_abilities: Array.isArray(special_abilities) ? special_abilities : [],
      actions: Array.isArray(actions) ? actions : [],
      bonus_actions: Array.isArray(bonus_actions) ? bonus_actions : [],
      reactions: Array.isArray(reactions) ? reactions : [],
      legendary_actions: Array.isArray(legendary_actions) ? legendary_actions : [],
    };

    const systemPrompt = `Eres un traductor oficial de Dungeons & Dragons 5e y 5.5e (2024) al español de España (castellano).
Traduce TODOS los campos del JSON recibido al castellano natural, literario y fiel a la terminología oficial de D&D en castellano (CD, tirada de salvación, daño contundente/perforante/cortante, pies, cono, línea, Multiataque, Resistencia legendaria, Presencia aterradora, etc.).
- Si "lore" está en inglés, tradúcelo íntegramente al castellano con tono enciclopédico de fantasía oscura. Si ya está en español, mejóralo ligeramente sin inventar datos.
- Conserva EXACTAMENTE la misma estructura JSON y el mismo número de elementos en cada array ({ "name": "...", "desc": "..." }).
- No uses asteriscos ni sintaxis markdown.
- Devuelve ÚNICAMENTE el objeto JSON válido.`;

    const { text } = await generateEdgeAI(
      context.env,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(payload) },
      ],
      { wantsJson: true, temperature: 0.2 }
    );

    let clean = text.trim();
    if (clean.startsWith("```json")) clean = clean.slice(7);
    else if (clean.startsWith("```")) clean = clean.slice(3);
    if (clean.endsWith("```")) clean = clean.slice(0, -3);

    return jsonResponse(JSON.parse(clean.trim()), 200);
  } catch (err: any) {
    console.error("[CF Bestiary Translate] Error:", err);
    return jsonResponse({ error: err?.message || "No se pudo traducir la ficha al castellano." }, 500);
  }
};
