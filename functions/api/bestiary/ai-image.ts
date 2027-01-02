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
    const name = String(body?.name || body?.name_es || "Fantasy Monster").trim();
    const type = String(body?.type_es || body?.type || "monstruosidad").trim();
    const size = String(body?.size_es || "Grande").trim();
    const lore = String(body?.lore || "").trim().slice(0, 420);
    const customPrompt = String(body?.prompt || "").trim();

    if (!context.env.AI || typeof context.env.AI.run !== "function") {
      return jsonResponse({ error: "Cloudflare Workers AI no está habilitado en este entorno." }, 503);
    }

    // Step 1: Build a rich English painterly D&D Monster Manual prompt via Workers AI (fast)
    let englishPrompt = "";
    try {
      const { text } = await generateEdgeAI(
        context.env,
        [
          {
            role: "system",
            content:
              "You write concise, vivid English art prompts for Dungeons & Dragons 5e Monster Manual dark-fantasy creature illustrations. Output ONLY a single English prompt under 65 words. No quotes, no markdown, no text/labels/watermarks/frames.",
          },
          {
            role: "user",
            content: `Creature: ${name} (${type}, ${size}).${customPrompt ? ` Visual details: ${customPrompt}.` : ""}${lore ? ` Lore: ${lore}` : ""} Style: official D&D dark fantasy painterly creature concept art, dramatic moody lighting, full body centered on a clean dark obsidian background, ultra detailed, no text, no border.`,
          },
        ],
        { wantsJson: false, temperature: 0.4 }
      );
      englishPrompt = text.replace(/["`]/g, "").trim();
    } catch {}

    if (!englishPrompt || englishPrompt.length < 15) {
      englishPrompt = `Official Dungeons and Dragons dark fantasy painterly illustration of ${name}, a ${size} ${type}${customPrompt ? `, ${customPrompt}` : ""}, dramatic moody lighting, full body centered on a clean dark obsidian background, intricate details, no text, no border, no watermark`;
    }

    // Step 2: Generate with FLUX.1 Schnell (100% free tier in Cloudflare Workers AI)
    try {
      const result: any = await context.env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
        prompt: englishPrompt,
        steps: 6,
      });
      if (typeof result?.image === "string" && result.image.length > 100) {
        return jsonResponse({
          imageUrl: `data:image/jpeg;base64,${result.image}`,
          prompt: englishPrompt,
          model: "FLUX.1 Schnell (Cloudflare Workers AI · Gratis)",
        });
      }
    } catch (fluxErr: any) {
      console.warn("[CF AI Image] FLUX.1 Schnell fallback to SDXL:", fluxErr?.message || fluxErr);
    }

    // Fallback: Stable Diffusion XL Base 1.0 (binary PNG stream)
    const sdxlRes: any = await context.env.AI.run("@cf/stabilityai/stable-diffusion-xl-base-1.0", {
      prompt: englishPrompt,
      num_steps: 18,
    });
    const buf =
      sdxlRes instanceof Uint8Array
        ? sdxlRes
        : sdxlRes instanceof ArrayBuffer
        ? new Uint8Array(sdxlRes)
        : new Uint8Array(await new Response(sdxlRes).arrayBuffer());

    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < buf.length; i += chunkSize) {
      binary += String.fromCharCode(...buf.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);

    return jsonResponse({
      imageUrl: `data:image/png;base64,${base64}`,
      prompt: englishPrompt,
      model: "SDXL 1.0 (Cloudflare Workers AI · Gratis)",
    });
  } catch (err: any) {
    console.error("[CF AI Image] Error:", err);
    return jsonResponse({ error: err?.message || "No se pudo generar la ilustración con IA." }, 500);
  }
};
