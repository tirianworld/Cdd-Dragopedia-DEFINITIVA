import {
  CfPagesContext,
  corsPreflightResponse,
  generateEdgeAI,
  jsonResponse,
} from "../../../server/cfAiEngine";

function extractJsonObject(raw: string): any {
  try {
    return JSON.parse(raw.trim());
  } catch {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // continue
      }
    }
    const first = raw.indexOf("{");
    const last = raw.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(raw.slice(first, last + 1));
    }
    throw new Error("No se pudo parsear JSON de la ruta IA.");
  }
}

export const onRequestOptions = () => corsPreflightResponse();

export const onRequestPost = async (context: CfPagesContext): Promise<Response> => {
  let body: any = {};
  try {
    body = await context.request.json();
    const {
      mapName = "Mapa desconocido",
      mapType = "Región",
      mapScaleWidth,
      isPlanar = false,
      avoidedWater = false,
      pointA,
      pointB,
      distancePct = 0,
      distanceKm = 0,
      landPct = 100,
      waterPct = 0,
      selectedMode = "auto",
      nearbyLocations = [],
      fallbackEstimate = null,
    } = body || {};

    if (!pointA || !pointB) {
      return jsonResponse({ success: false, error: "Faltan los puntos A y B." }, 400);
    }

    const modeNames: Record<string, string> = {
      auto: "Automático (IA elige lo óptimo según terreno/mar)",
      foot: "A pie",
      horse: "Caballo",
      wagon: "Carreta / Diligencia",
      ship: "Barco",
      air: "Montura aérea / Aeronave",
      portal: "Portal mágico (instantáneo)",
    };

    const systemPrompt = `Eres un navegador cartográfico experto para campañas de fantasía (D&D / Dracopedia).
Calcula una estimación realista de tiempo y transporte entre dos puntos de un mapa usando el terreno detectado (tierra vs mar) y el medio de transporte pedido.
Responde SIEMPRE con un objeto JSON válido con esta estructura exacta:
{
  "recommendedMode": "ship" | "horse" | "wagon" | "foot" | "air" | "portal",
  "recommendedLabel": "Nombre corto del transporte o combinación",
  "estimatedTime": "Ej: 6 días y 8 horas o Instantáneo (1-5 min)",
  "estimatedDistanceKm": 820,
  "summary": "1-2 frases concisas justificando la ruta entre A y B.",
  "segments": [
    { "mode": "horse" | "wagon" | "foot" | "ship" | "air" | "portal", "label": "Etiqueta corta", "duration": "Ej: 2 días", "detail": "Descripción breve del tramo" }
  ],
  "hazards": "1 frase breve con consejo o riesgo de viaje según el terreno."
}`;

    const userPrompt = `Mapa: "${mapName}" (Tipo detectado: ${mapType}${
      mapScaleWidth ? `, ancho aprox: ${mapScaleWidth}` : ""
    })
Escala planar casi infinita: ${isPlanar ? "SÍ" : "NO"}
Rodeo terrestre evitando agua (sin barco): ${avoidedWater ? "SÍ — NO menciones barco" : "NO"}
Punto A: ${pointA.label ? `${pointA.label} ` : ""}(${Number(pointA.x).toFixed(1)}%, ${Number(
      pointA.y
    ).toFixed(1)}%)
Punto B: ${pointB.label ? `${pointB.label} ` : ""}(${Number(pointB.x).toFixed(1)}%, ${Number(
      pointB.y
    ).toFixed(1)}%)
Distancia real de la ruta: ${Number(distancePct).toFixed(1)}% (${
      isPlanar
        ? "escala casi infinita ∞"
        : Number(distanceKm) < 1
        ? `~${Math.round(Number(distanceKm) * 1000)} m`
        : `~${Number(distanceKm).toFixed(1)} km`
    })
Terreno de la ruta trazada: ${landPct}% tierra, ${waterPct}% mar/agua
Transporte seleccionado: ${modeNames[selectedMode] || modeNames.auto}
Lugares cercanos: ${
      Array.isArray(nearbyLocations) && nearbyLocations.length > 0
        ? nearbyLocations.slice(0, 6).join(", ")
        : "Ninguno"
    }
Genera el cálculo de viaje en español.`;

    const { text } = await generateEdgeAI(
      context.env,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { wantsJson: true, temperature: 0.25 }
    );

    const parsed = extractJsonObject(text);
    return jsonResponse({
      success: true,
      source: "ai",
      estimate: {
        recommendedMode: parsed.recommendedMode || fallbackEstimate?.recommendedMode || "horse",
        recommendedLabel: parsed.recommendedLabel || fallbackEstimate?.recommendedLabel || "Caballo",
        estimatedTime: parsed.estimatedTime || fallbackEstimate?.estimatedTime || "—",
        estimatedDistanceKm:
          typeof parsed.estimatedDistanceKm === "number" && Number.isFinite(parsed.estimatedDistanceKm)
            ? Math.round(parsed.estimatedDistanceKm)
            : Math.round(Number(distanceKm) || 0),
        distanceLabel: isPlanar ? "Casi infinita (∞)" : undefined,
        isPlanar: Boolean(isPlanar),
        summary: parsed.summary || fallbackEstimate?.summary || "",
        segments:
          Array.isArray(parsed.segments) && parsed.segments.length > 0
            ? parsed.segments.slice(0, 4)
            : fallbackEstimate?.segments || [],
        hazards: parsed.hazards || fallbackEstimate?.hazards || "",
        isAi: true,
      },
    });
  } catch {
    return jsonResponse({
      success: true,
      source: "local",
      estimate: body?.fallbackEstimate || null,
    });
  }
};
