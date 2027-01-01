import type { Express, Request, Response } from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";

// Resilience helper to extract JSON from LLM output (with or without markdown wrappers)
function extractJSON(text: string) {
  try {
    return JSON.parse(text.trim());
  } catch (e) {
    // Try finding JSON code block
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (match) {
      try {
        return JSON.parse(match[1].trim());
      } catch (innerE) {
        // continue
      }
    }
    // Try finding the first '{' and last '}'
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(text.substring(firstBrace, lastBrace + 1));
      } catch (innerE2) {
        // continue
      }
    }
    throw new Error("No se pudo analizar la respuesta de la IA como JSON: " + text.substring(0, 100) + "...");
  }
}

function persistLocalMapsJson(mapsData: Record<string, any>) {
  const payload = JSON.stringify(mapsData, null, 2);
  const targets = [
    path.join(process.cwd(), "public", "data", "maps.json"),
    path.join(process.cwd(), "src", "data", "maps.json"),
  ];
  for (const targetPath of targets) {
    try {
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tempPath = `${targetPath}.tmp.${Date.now()}`;
      fs.writeFileSync(tempPath, payload, "utf-8");
      fs.renameSync(tempPath, targetPath);
    } catch (err) {
      console.warn(`[CartoCraft] Could not write ${targetPath}:`, err);
    }
  }
}

function readLocalMapsJson(): any | null {
  const candidates = [
    path.join(process.cwd(), "public", "data", "maps.json"),
    path.join(process.cwd(), "src", "data", "maps.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, "utf-8"));
      } catch (err) {
        console.warn(`[CartoCraft] Error reading ${p}:`, err);
      }
    }
  }
  return null;
}

async function resolveImageBuffer(imageUrl: string): Promise<{ imageBuffer: Buffer; mimeType: string }> {
  let mimeType = "image/jpeg";
  if (imageUrl.startsWith("data:")) {
    const match = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new Error("Formato de imagen base64 no válido.");
    }
    return { mimeType: match[1], imageBuffer: Buffer.from(match[2], "base64") };
  }

  // Resolve local /images/... assets directly from public/ on disk
  if (imageUrl.startsWith("/")) {
    const cleanRel = decodeURIComponent(imageUrl.split("?")[0]).replace(/^\/+/, "");
    const localPath = path.resolve(process.cwd(), "public", cleanRel);
    const publicRoot = path.resolve(process.cwd(), "public");
    if (localPath.startsWith(publicRoot) && fs.existsSync(localPath)) {
      const ext = path.extname(localPath).toLowerCase();
      if (ext === ".png") mimeType = "image/png";
      else if (ext === ".webp") mimeType = "image/webp";
      else if (ext === ".gif") mimeType = "image/gif";
      return { mimeType, imageBuffer: fs.readFileSync(localPath) };
    }
  }

  const fetchResponse = await fetch(imageUrl);
  if (!fetchResponse.ok) {
    throw new Error(`No se pudo descargar la imagen del mapa desde ${imageUrl}`);
  }
  const arrayBuffer = await fetchResponse.arrayBuffer();
  const contentType = fetchResponse.headers.get("content-type");
  if (contentType) mimeType = contentType;
  return { mimeType, imageBuffer: Buffer.from(arrayBuffer) };
}

export interface CartocraftRouteOptions {
  generateText?: (messages: any[], wantsJson: boolean, temperature?: number) => Promise<string>;
}

export function registerCartocraftRoutes(app: Express, options?: CartocraftRouteOptions) {
  app.post("/api/generate-ambient-effect", async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ success: false, error: "Falta el prompt de generación." });
      }

      const geminiKey = process.env.GEMINI_API_KEY;
      const cerebrasKey = process.env.CEREBRAS_API_KEY;
      const mistralKey = process.env.MISTRAL_API_KEY;

      if (!geminiKey && !cerebrasKey && !mistralKey) {
        return res.status(500).json({ 
          success: false, 
          error: "Claves de API ausentes. Por favor configure GEMINI_API_KEY, CEREBRAS_API_KEY o MISTRAL_API_KEY en Settings > Secrets." 
        });
      }

      const systemInstruction = `Eres un diseñador técnico experto en sistemas de partículas avanzadas estilo Unity 6 VFX / Shuriken y efectos ambientales para mapas y videojuegos de rol.
Tu objetivo es traducir la descripción del usuario en una configuración completa, coherente y espectacular del motor de partículas Unity 6.

Debes configurar minuciosamente todos los módulos de Unity 6:
1. MÓDULO PRINCIPAL:
   - "unity_enabled": true
   - "duration": duración del ciclo (3 a 10s)
   - "looping": true
   - "start_lifetime_min" y "start_lifetime_max": tiempo de vida en segundos (ej. 2.0 a 6.0)
   - "start_speed_min" y "start_speed_max": velocidad inicial (ej. 0.5 a 4.0)
   - "start_size_min" y "start_size_max": tamaño inicial en px (ej. 4 a 28)
   - "start_rotation_min", "start_rotation_max" (0 a 360) y "start_rotation_speed" (-180 a 180 deg/s)
   - "start_color": color principal hex (ej. '#ff6600', '#00e5ff', '#a855f7')
   - "start_color_2": color secundario hex para variación aleatoria (ej. '#ffcc00', '#ffffff')
   - "gravity_modifier": gravedad/flotabilidad (-1.5 para humo/fuego que asciende, 0 para esporas/espacio, 1.2 para lluvia/nieve/gotas que caen)
   - "simulation_speed": multiplicador (0.8 a 1.8)
   - "max_particles": límite máximo (50 a 300)

2. EMISIÓN (Emission):
   - "rate_over_time": partículas por segundo (15 a 120)
   - "burst_count": partículas por ráfaga (0 para continuo, o 10-30 para explosiones/pulsos)
   - "burst_interval": intervalo entre ráfagas en segundos (1.0 a 5.0)

3. FORMA / EMISOR (Shape):
   - "emitter_shape": uno de:
     - "box" (pantalla completa o caja para lluvia, nieve, polvo cósmico, niebla global)
     - "cone" (cono direccional para fuegos, fuentes de vapor, proyectiles, antorchas)
     - "circle" (radial para portales, fuentes místicas, explosiones de energía)
     - "point" (punto concentrado para orbes, fuegos fatuos, vórtices)
     - "edge" (borde superior para lluvia/hojas, borde inferior para burbujas/humo)
   - "emitter_x": posición X porcentual (0 a 100, 50 para centro)
   - "emitter_y": posición Y porcentual (0 a 100, 50 para centro)
   - "emitter_radius": radio del emisor en % (1 a 40)
   - "emitter_angle": ángulo de disparo en grados (ej. 270 para hacia arriba, 90 para hacia abajo, 0 para hacia la derecha)
   - "emitter_spread": apertura del cono en grados (10 a 120)

4. VELOCIDAD, FUERZAS Y TURBULENCIA / NOISE:
   - "velocity_x": velocidad horizontal constante (-3 a 3)
   - "velocity_y": velocidad vertical constante (-3 a 3)
   - "orbital_velocity": velocidad de vórtice/rotación alrededor del centro (-3 a 3, ej. 1.5 para remolino)
   - "radial_velocity": velocidad radial hacia afuera (+1 a +4) o hacia adentro (-1 a -3 para absorción de portal)
   - "drag": resistencia del aire (0.01 a 0.25)
   - "noise_enabled": booleano (true para humo, esporas, fuego, magia orgánica)
   - "noise_strength": fuerza de la turbulencia (0.5 a 6.0)
   - "noise_frequency": frecuencia del ruido (0.5 a 3.0)
   - "noise_speed": velocidad de oscilación del ruido (0.5 a 2.5)

5. COLOR Y ALFA A LO LARGO DE LA VIDA (Color over Lifetime):
   - "color_over_lifetime_enabled": true
   - "end_color": color al morir (ej. '#330000' para fuego que se apaga, '#001133' para hielo, o '#ffffff00' para desvanecimiento)
   - "alpha_curve": "fade_in_out" (nace opaca, vive, se desvanece), "fade_out" (desvanecimiento continuo), "bell" (curva suave), "pulse" (titilante), "constant"
   - "blend_mode": "additive" (para fuego, chispas, magia, resplandores brillantes), "screen" (para escarcha, hologramas), "normal" (para hojas, ceniza, humo opaco)

6. TAMAÑO A LO LARGO DE LA VIDA (Size over Lifetime):
   - "size_curve": "grow" (humo, vapor, ondas expansivas), "shrink" (ascuas, chispas que se extinguen), "bell" (partículas que crecen y encogen suavemente), "pulse", "constant"

7. RENDERIZADOR, FORMA Y ESTELAS (Renderer & Trails):
   - "render_mode": "glow_orb" | "spark" | "ember" | "smoke_blob" | "rain_streak" | "snowflake" | "star" | "crystal" | "leaf" | "petal" | "rune" | "bubble" | "feather" | "emoji" | "creature"
   - "glow_intensity": intensidad de resplandor bloom (0 a 5.0)
   - "has_trail": true si deja estela luminosa
   - "trail_length": 3 a 18
   - "trail_color": hex para la estela (ej. '#ffaa00')
   - "collision_mode": "floor_splash" (crea ondas y salpicaduras en el suelo para lluvias/gotas), "floor_bounce" (rebote), "color_mask_avoid", "none"

8. SI ES CRIATURA / FAUNA ("render_mode": "creature" o "custom_shape": "creature"):
   - "creature_body": "quadruped" | "winged" | "insect" | "serpentine" | "ghostly" | "spherical"
   - "creature_legs": 0 a 8
   - "creature_wings": 0 a 4
   - "creature_tail": booleano
   - "creature_glow": booleano

Retorna ÚNICAMENTE un objeto JSON válido con estas claves (custom_name, custom_emoji, etc.) sin texto adicional.`;

      const userMessage = `Diseña el sistema de partículas Unity 6 completo para este ambiente: "${prompt}"`;
      
      let responseText = "";
      let usedProvider = "";

      // 1. Try Gemini API first (Official GoogleGenAI with gemini-3.7-flash)
      if (geminiKey) {
        try {
          console.log("Generando efecto ambiental Unity 6 con Gemini API (gemini-3.7-flash)...");
          const ai = new GoogleGenAI({
            apiKey: geminiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              }
            }
          });

          const geminiResponse = await ai.models.generateContent({
            model: "gemini-3.7-flash",
            contents: userMessage,
            config: {
              systemInstruction: systemInstruction,
              responseMimeType: "application/json",
            }
          });

          responseText = geminiResponse.text || "";
          if (responseText) {
            usedProvider = "Google Gemini 3.7 Flash";
          }
        } catch (geminiErr) {
          console.warn("Fallo en Gemini API, probando proveedores alternativos:", geminiErr);
        }
      }

      // 2. Try Cerebras if Gemini was not available or errored
      if (!responseText && cerebrasKey) {
        const modelCandidates = [
          "llama-3.3-70b",
          "llama3.3-70b",
          "llama-3.3-70b-instruct",
          "llama3.1-70b",
          "llama3.1-8b"
        ];

        for (const modelCandidate of modelCandidates) {
          try {
            console.log(`Intentando generación con Cerebras AI (${modelCandidate})...`);
            const response = await fetch("https://api.cerebras.ai/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${cerebrasKey.trim()}`
              },
              body: JSON.stringify({
                model: modelCandidate,
                messages: [
                  { role: "system", content: systemInstruction },
                  { role: "user", content: userMessage }
                ],
                temperature: 0.3
              })
            });

            if (response.ok) {
              const data: any = await response.json();
              responseText = data.choices?.[0]?.message?.content || "";
              if (responseText) {
                usedProvider = `Cerebras (${modelCandidate})`;
                break;
              }
            }
          } catch (err) {
            console.warn(`Error Cerebras ${modelCandidate}:`, err);
          }
        }
      }

      // 3. Try Mistral fallback
      if (!responseText && mistralKey) {
        try {
          console.log("Intentando generación con Mistral AI...");
          const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${mistralKey.trim()}`
            },
            body: JSON.stringify({
              model: "mistral-large-latest",
              messages: [
                { role: "system", content: systemInstruction },
                { role: "user", content: userMessage }
              ],
              temperature: 0.3
            })
          });

          if (response.ok) {
            const data: any = await response.json();
            responseText = data.choices?.[0]?.message?.content || "";
            if (responseText) {
              usedProvider = "Mistral AI";
            }
          }
        } catch (err) {
          console.warn("Fallo de red o llamada a Mistral:", err);
        }
      }

      if (!responseText) {
        throw new Error(
          "La solicitud a la IA falló. Comprueba que las claves de API (GEMINI_API_KEY, CEREBRAS_API_KEY o MISTRAL_API_KEY) estén configuradas en Settings."
        );
      }

      console.log(`Efecto de partículas Unity 6 generado exitosamente usando ${usedProvider}.`);
      const effectConfig = extractJSON(responseText);
      res.json({ success: true, effect: effectConfig, provider: usedProvider });
    } catch (err: any) {
      console.error("Error generating custom effect:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/detect-moving-parts", async (req, res) => {
    try {
      const { imageUrl, provider = "cerebras", prompt = "" } = req.body;
      if (!imageUrl || typeof imageUrl !== "string") {
        return res.status(400).json({ success: false, error: "Falta la URL o base64 de la imagen del mapa." });
      }

      console.log(`Generación de animación global de 30 fotogramas solicitada con proveedor: ${provider}. Prompt: "${prompt}"`);

      // Verify the correct API Key exists based on selected provider
      if (provider === "mistral") {
        if (!process.env.MISTRAL_API_KEY) {
          return res.status(400).json({
            success: false,
            error: "Falta la clave de API MISTRAL_API_KEY. Por favor, configure MISTRAL_API_KEY en Settings > Secrets en el menú lateral."
          });
        }
      } else {
        // cerebras
        if (!process.env.CEREBRAS_API_KEY) {
          return res.status(400).json({
            success: false,
            error: "Falta la clave de API CEREBRAS_API_KEY. Por favor, configure CEREBRAS_API_KEY en Settings > Secrets en el menú lateral."
          });
        }
      }

      let aiAnimationLayers: any[] = [];
      let aiGlobalAdjustments: any = {
        brightness_30_frames: Array(30).fill(1.0),
        contrast_30_frames: Array(30).fill(1.0),
        hue_rotate_30_frames: Array(30).fill(0),
        shake_x_30_frames: Array(30).fill(0),
        shake_y_30_frames: Array(30).fill(0)
      };

      const systemPrompt = `You are an expert cartographer, visual artist, and fantasy battle map animator.
Your task is to analyze the fantasy/RPG/sci-fi battle map and generate a looping 30-frame global animation configuration based on the user's prompt: "${prompt || "Haz que el mapa cobre vida con efectos ambientales y de iluminación mágicos"}"

You are strictly forbidden from asking the user to manually select areas or pick coordinates. Instead, you must automatically generate suitable global or coordinate-based animation layers and global adjustment values for exactly 30 frames that will loop seamlessly.

The response MUST be a JSON object containing two properties:
1. "ai_animation_layers": An array of up to 4 animation layer objects. Each layer has:
   - "name": elegant Spanish name (e.g. "Vórtice de Portal Místico", "Flujo de Lava Ardiente", "Efecto Centelleante", "Relámpagos en Tormenta", "Humo de Combate", "Lluvia de Ceniza")
   - "type": must be one of: "portal_vortex", "lava_flow", "fire_embers", "storm_lightning", "mist_smoke", "water_ripples", "glowing_runes", "custom_glow", "color_shift", "rain_particles", "snow_particles"
   - "color": primary color hex code (e.g. "#ff3300" for lava, "#00f0ff" for portal/ice, "#ffffff" for lightning/rain)
   - "secondary_color": secondary color hex code (optional, e.g. "#ffaa00", "#10ff70")
   - "opacity": general layer opacity between 0.1 and 1.0 (defaults to 0.7)
   - "blend_mode": blending mode. Must be one of: "screen", "overlay", "color-dodge", "multiply", "source-over"
   - "coordinates": array of coordinate objects [{"x": 45, "y": 50}] where this effect is centered (percentage 0-100 relative to map size). If empty/null, it is assumed to be global or covering the map.
   - "radius": effect radius in percentage (e.g., 5 to 30) (optional)
   - "particle_count": number of particles to draw (e.g. 20 to 120) (optional)
   - "glow_intensity": glow boost factor (e.g. 0.5 to 2.0) (optional)
   - "frame_values": An array of EXACTLY 30 numbers representing progress, rotation, scale, or offsets per frame (values typically from 0.0 to 1.0). The list MUST loop seamlessly (i.e. index 29 must loop smoothly back to index 0).

2. "ai_global_adjustments": An object representing full-screen adjustments for the 30 frames:
   - "brightness_30_frames": An array of EXACTLY 30 numbers. Normal is 1.0. For lightning flashes or flickering, use values up to 1.4, or down to 0.8. Must loop seamlessly.
   - "contrast_30_frames": An array of EXACTLY 30 numbers. Normal is 1.0. Must loop seamlessly.
   - "hue_rotate_30_frames": An array of EXACTLY 30 numbers representing degrees of hue shift (0 to 360). Must loop seamlessly.
   - "shake_x_30_frames": An array of EXACTLY 30 numbers representing screen shake offset in pixels on the X-axis (e.g. -6 to 6). Must loop seamlessly.
   - "shake_y_30_frames": An array of EXACTLY 30 numbers representing screen shake offset in pixels on the Y-axis (e.g. -6 to 6). Must loop seamlessly.

You MUST respond with a valid JSON object matching this schema. Do not output anything other than raw, valid JSON. No markdown formatting (like \`\`\`json).`;

      if (provider === "mistral") {
        console.log("Iniciando descarga/procesamiento de imagen de mapa para Mistral Vision...");
        const { imageBuffer, mimeType } = await resolveImageBuffer(imageUrl);
        const base64Image = imageBuffer.toString("base64");

        console.log("Invocando a Mistral AI (pixtral-12b-2409) para rediseño y animación global de 30 frames...");
        const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.MISTRAL_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "pixtral-12b-2409",
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: systemPrompt
                  },
                  {
                    type: "image_url",
                    image_url: {
                      url: `data:${mimeType};base64,${base64Image}`
                    }
                  }
                ]
              }
            ],
            response_format: { type: "json_object" }
          })
        });

        if (!response.ok) {
          const errMsg = await response.text();
          throw new Error(`Mistral API Error (${response.status}): ${errMsg}`);
        }

        const data: any = await response.json();
        const responseText = data.choices?.[0]?.message?.content || "{}";
        console.log("Respuesta recibida de Mistral:", responseText);
        const parsed = extractJSON(responseText);
        aiAnimationLayers = parsed.ai_animation_layers || [];
        aiGlobalAdjustments = parsed.ai_global_adjustments || aiGlobalAdjustments;
      } else {
        // Cerebras (Llama-3.1 text-based ultra-fast calculation)
        console.log("Invocando a Cerebras AI (llama3.1-8b) para diseño de animación global de 30 frames...");
        const response = await fetch("https://api.cerebras.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.CEREBRAS_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "llama3.1-8b",
            messages: [
              {
                role: "system",
                content: systemPrompt
              },
              {
                role: "user",
                content: `Indicación del usuario sobre lo que desea animar de forma global en 30 fotogramas: "${prompt || "Efecto de tormenta eléctrica mística y ascuas flotantes"}"`
              }
            ],
            response_format: { type: "json_object" }
          })
        });

        if (!response.ok) {
          const errMsg = await response.text();
          throw new Error(`Cerebras API Error (${response.status}): ${errMsg}`);
        }

        const data: any = await response.json();
        const responseText = data.choices?.[0]?.message?.content || "{}";
        console.log("Respuesta recibida de Cerebras:", responseText);
        const parsed = extractJSON(responseText);
        aiAnimationLayers = parsed.ai_animation_layers || [];
        aiGlobalAdjustments = parsed.ai_global_adjustments || aiGlobalAdjustments;
      }

      res.json({
        success: true,
        ai_animation_layers: aiAnimationLayers,
        ai_global_adjustments: aiGlobalAdjustments
      });
    } catch (err: any) {
      console.error("Error al generar animación global con IA:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/detect-elements", async (req, res) => {
    try {
      const { imageUrl } = req.body;
      if (!imageUrl || typeof imageUrl !== "string") {
        return res.status(400).json({ success: false, error: "Falta la URL o base64 de la imagen del mapa." });
      }

      console.log("Iniciando análisis detallado de elementos del mapa...");

      const { imageBuffer, mimeType } = await resolveImageBuffer(imageUrl);
      const base64Image = imageBuffer.toString("base64");

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          success: false,
          error: "Falta la clave de API GEMINI_API_KEY. Por favor, configure GEMINI_API_KEY en Settings > Secrets en el menú lateral."
        });
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const systemInstruction = `Eres un cartógrafo de fantasía experto y analizador de mapas de batalla para juegos de rol.
Tu objetivo es analizar la imagen de este mapa de batalla, identificar detalladamente TODOS los elementos que son lógicamente móviles, mecánicos o con potencial de animación física y dinámica (por ejemplo: aspas de molinos, engranajes gigantes, ruedas de agua, portales mágicos, estandartes o banderas flameando, trampas de pinchos, puentes levadizos, puertas circulares, plataformas flotantes, braseros u hogueras resplandecientes).

Para cada elemento detectado, debes determinar con alta precisión su posición porcentual (X de 0 a 100, Y de 0 a 100), su radio estimado de ocupación (rango de 4 a 30 por ciento del ancho del mapa) y su ángulo o inclinación de orientación actual (un número entero de 0 a 360 grados, que describa cómo está girado el elemento en la imagen).

Debes sugerir el estilo de animación ideal con IA basado únicamente en estos tipos de movimiento permitidos:
- "rotation_cw": Giro continuo en sentido horario (ideal para molinos de viento, ruedas de agua, engranajes que giran a la derecha).
- "rotation_ccw": Giro continuo en sentido antihorario (ideal para engranajes que giran a la izquierda, espirales inversos).
- "sway": Oscilación/balanceo de péndulo (ideal para lámparas colgantes, puentes, carteles, ramas bajas).
- "pulse": Latido/pulsación rítmica de escala (ideal para portales mágicos, runas brillantes, fuegos fatuos).
- "wind_flutter": Flameo rápido con el viento (ideal para banderas, estandartes, cortinas).
- "orbit": Órbita circular (ideal para orbes flotantes de energía).
- "bounce": Salto/rebote vertical suave (ideal para trampas de pinchos, plataformas de salto).
- "wiggle": Temblor rápido aleatorio (ideal para máquinas inestables, trampas activas).

Debes responder ÚNICAMENTE con un objeto JSON válido con la estructura solicitada. No incluyes explicaciones de texto fuera del JSON ni markdown (como \`\`\`json).

Estructura requerida del JSON:
{
  "detected_elements": [
    {
      "name": "Nombre descriptivo y evocador en español (ej. 'Gran Aspa del Molino Norte', 'Rueda de Agua del Canal', 'Portal de Invocación Élfico', 'Estandarte de la Alianza')",
      "x": número (0 a 100),
      "y": número (0 a 100),
      "radius": número (rango 4 a 30),
      "angle": número (0 a 360, ángulo actual detectado del elemento en la imagen),
      "type": "rotation_cw" | "rotation_ccw" | "sway" | "pulse" | "wind_flutter" | "orbit" | "bounce" | "wiggle",
      "speed": número (velocidad sugerida, rango 1 a 10, típicamente de 3 a 6),
      "explanation": "Breve explicación en español de por qué se detectó este elemento, su ángulo actual, y cómo la animación elegida le dará vida de forma realista (ej. 'Se detectó la aspa de un molino de viento de madera a un ángulo de 45 grados. Animar con giro horario simulará la brisa constante')."
    }
  ]
}`;

      console.log("Invocando a Gemini para análisis de visión de mapa...");
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              data: base64Image,
              mimeType: mimeType
            }
          },
          {
            text: "Analiza el mapa y detecta todos los elementos mecánicos y decorativos que se puedan animar directamente."
          }
        ],
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text || "{}";
      console.log("Respuesta de Gemini recibida para análisis de elementos:", responseText);
      const parsed = extractJSON(responseText);

      res.json({
        success: true,
        detected_elements: parsed.detected_elements || []
      });
    } catch (err: any) {
      console.error("Error al analizar elementos del mapa:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // GitHub API integration for persisting map data (reads secret strictly from server environment)
  const getGitHubToken = () => (process.env.GITHUB_API_KEY || process.env.GITHUB_TOKEN || "").trim();
  const GITHUB_OWNER = "theworldoftirian";
  const GITHUB_REPO = "dracopedia";

  async function pushFileToGitHub(filePath: string, contentStr: string, commitMsg: string, maxRetries = 3) {
    const token = getGitHubToken();
    if (!token) {
      throw new Error("Falta GITHUB_API_KEY. Configura tu token de GitHub en Settings > Secrets para sincronizar.");
    }

    const contentBase64 = Buffer.from(contentStr, "utf-8").toString("base64");

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      // 1. Fetch latest file SHA from GitHub with cache-busting
      let existingSha: string | undefined = undefined;
      try {
        const getRes = await fetch(
          `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}?ref=main&_t=${Date.now()}_${Math.random()}`,
          {
            headers: {
              "Authorization": `token ${token}`,
              "User-Agent": "CartoCraftApp",
              "Accept": "application/vnd.github.v3+json",
              "Cache-Control": "no-cache, no-store, must-revalidate",
              "Pragma": "no-cache",
            },
          }
        );
        if (getRes.ok) {
          const fileInfo: any = await getRes.json();
          existingSha = fileInfo.sha;
        }
      } catch (e) {
        console.warn(`[Intento ${attempt}] Error verificando SHA en GitHub:`, e);
      }

      const payload: any = {
        message: commitMsg,
        content: contentBase64,
        branch: "main",
      };
      if (existingSha) {
        payload.sha = existingSha;
      }

      const putRes = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`, {
        method: "PUT",
        headers: {
          "Authorization": `token ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "CartoCraftApp",
          "Accept": "application/vnd.github.v3+json",
        },
        body: JSON.stringify(payload),
      });

      if (putRes.ok) {
        return await putRes.json();
      }

      const errBody = await putRes.text();
      // If conflict 409 (SHA race condition), wait and retry
      if (putRes.status === 409 && attempt < maxRetries) {
        console.warn(`[Intento ${attempt}] Conflicto 409 en GitHub SHA. Reintentando con SHA actualizado en ${attempt * 400}ms...`);
        await new Promise((resolve) => setTimeout(resolve, attempt * 400));
        continue;
      }

      throw new Error(`Error en GitHub API (${putRes.status}): ${errBody}`);
    }
  }

  // Local-first save endpoint (persists strictly locally without online GitHub fetch)
  app.post("/api/save-github", async (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const folders = Array.isArray(body.folders) ? body.folders : [];
      const maps = Array.isArray(body.maps) ? body.maps : [];
      const layers = Array.isArray(body.layers) ? body.layers : [];
      const markers = Array.isArray(body.markers) ? body.markers : [];
      const lights = Array.isArray(body.lights) ? body.lights : [];
      const walls = Array.isArray(body.walls) ? body.walls : [];

      const nowStr = new Date().toISOString();
      const mapsData = {
        updated_at: nowStr,
        folders,
        maps,
        layers,
        markers,
        lights,
        walls,
      };

      // Save locally to public/data/maps.json and src/data/maps.json
      persistLocalMapsJson(mapsData);

      console.log(`[CartoCraft Local] ${maps.length} mapas guardados localmente en maps.json.`);
      res.json({
        success: true,
        source: "local",
        message: "Mapas y efectos guardados localmente en Dragopedia.",
      });
    } catch (err: any) {
      console.error("Error guardando mapas localmente:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Load latest data strictly from local storage (zero online GitHub reads)
  const handleLoadGitHub = async (_req: Request, res: Response) => {
    try {
      const localData = readLocalMapsJson();
      if (localData) {
        console.log(`[CartoCraft Local] Cargados ${localData.maps?.length || 0} mapas desde almacenamiento local.`);
        return res.json({
          success: true,
          data: localData,
          source: "local",
        });
      }
      return res.status(404).json({
        success: false,
        error: "No se encontró el archivo local maps.json.",
      });
    } catch (err: any) {
      console.error("Error cargando mapas locales:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  };

  app.get("/api/load-github", handleLoadGitHub);
  app.post("/api/load-github", handleLoadGitHub);

  app.post("/api/save-hardcoded", async (req: Request, res: Response) => {
    try {
      const { folders, maps, layers, markers, lights, walls } = req.body || {};
      const nowStr = new Date().toISOString();
      const mapsData = {
        updated_at: nowStr,
        folders: folders || [],
        maps: maps || [],
        layers: layers || [],
        markers: markers || [],
        lights: lights || [],
        walls: walls || [],
      };

      persistLocalMapsJson(mapsData);
      console.log("[CartoCraft Local] Guardados permanentemente los mapas en almacenamiento local.");

      res.json({
        success: true,
        source: "local",
        message: "Ajustes guardados permanentemente en el archivo local de mapas.",
        gitHubSynced: false,
      });
    } catch (err: any) {
      console.error("Error saving hardcoded data:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST /api/cartocraft/travel-estimate
  // IA assistant for calculating travel time & transport type between two points on a map
  app.post("/api/cartocraft/travel-estimate", async (req: Request, res: Response) => {
    try {
      const {
        mapName = "Mapa",
        mapType = "Continente",
        mapScaleWidth = "",
        avoidedWater = false,
        pointA,
        pointB,
        distancePct = 0,
        distanceKm = 0,
        waterRatio = 0,
        selectedMode = "auto",
        isPlanar = false,
        nearbyLocations = [],
        fallbackEstimate,
      } = req.body || {};

      if (!pointA || !pointB) {
        return res.status(400).json({ success: false, error: "Faltan los puntos A y B." });
      }

      if (!options?.generateText) {
        return res.json({
          success: true,
          source: "local",
          estimate: fallbackEstimate || null,
        });
      }

      const waterPct = Math.round(Math.max(0, Math.min(1, Number(waterRatio) || 0)) * 100);
      const landPct = 100 - waterPct;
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
Velocidades orientativas:
- A pie: ~38 km/día (~4.5 km/h marchando 8h)
- Caballo: ~75 km/día
- Carreta / Diligencia: ~50 km/día
- Barco de vela: ~145 km/día (puede rodear costas si hay tierra)
- Montura aérea / Aeronave: ~260 km/día (línea recta)
- Portal mágico: instantáneo (unos minutos de conjuro o paso entre arcos; indica "Instantáneo (1-5 min)" y advierte que requiere conexión arcana o coste de conjuro).
Si el usuario pidió "auto" y hay mar significativo (>18%) junto con tierra (>18%), recomienda una ruta combinada (p. ej. caballo/carreta en tierra y barco en mar).
Responde SIEMPRE con un objeto JSON válido (sin texto adicional) con esta estructura exacta:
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

      const userPrompt = `Mapa: "${mapName}" (Tipo detectado: ${mapType}${mapScaleWidth ? `, ancho aprox: ${mapScaleWidth}` : ""})
Escala planar casi infinita: ${isPlanar ? "SÍ — este mapa representa un plano interior/exterior casi infinito donde las distancias mortales son inmensurables (meses, años o eones a pie/caballo/barco; recomienda 'portal' en modo automático)" : "NO — respeta la escala real del mapa (si es ciudad, pueblo o interior, habla en metros y minutos!)"}
Rodeo terrestre evitando agua (sin barco): ${avoidedWater ? "SÍ — la ruta ya ha sido desviada 100% por tierra para evitar el agua; NO menciones tomar barco." : "NO"}
Punto A: ${pointA.label ? `${pointA.label} ` : ""}(${Number(pointA.x).toFixed(1)}%, ${Number(pointA.y).toFixed(1)}%)
Punto B: ${pointB.label ? `${pointB.label} ` : ""}(${Number(pointB.x).toFixed(1)}%, ${Number(pointB.y).toFixed(1)}%)
Distancia real de la ruta: ${Number(distancePct).toFixed(1)}% (${isPlanar ? "escala casi infinita ∞" : Number(distanceKm) < 1 ? `~${Math.round(Number(distanceKm) * 1000)} m` : `~${Number(distanceKm).toFixed(1)} km`})
Terreno de la ruta trazada: ${landPct}% tierra, ${waterPct}% mar/agua
Transporte seleccionado por el usuario: ${modeNames[selectedMode] || modeNames.auto}
Lugares cercanos a la ruta: ${Array.isArray(nearbyLocations) && nearbyLocations.length > 0 ? nearbyLocations.slice(0, 6).join(", ") : "Ninguno marcado"}
Genera el cálculo de viaje en español.`;

      const rawRes: any = await options.generateText(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        true,
        0.25
      );

      const rawText =
        typeof rawRes === "string"
          ? rawRes
          : typeof rawRes?.text === "string"
          ? rawRes.text
          : typeof rawRes?.content === "string"
          ? rawRes.content
          : JSON.stringify(rawRes || "");
      const parsed = extractJSON(rawText);
      return res.json({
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
          segments: Array.isArray(parsed.segments) && parsed.segments.length > 0
            ? parsed.segments.slice(0, 4)
            : fallbackEstimate?.segments || [],
          hazards: parsed.hazards || fallbackEstimate?.hazards || "",
          isAi: true,
        },
      });
    } catch (err: any) {
      console.warn("[CartoCraft Travel AI] Fallback to local estimate:", err?.message || err);
      return res.json({
        success: true,
        source: "local",
        estimate: req.body?.fallbackEstimate || null,
      });
    }
  });
}

