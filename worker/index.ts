import { CfEnv } from "../server/cfAiEngine";
import * as aiAgent from "../functions/api/ai/agent";
import * as aiChat from "../functions/api/ai/chat";
import * as travelEstimate from "../functions/api/cartocraft/travel-estimate";
import * as bestiaryTranslate from "../functions/api/bestiary/translate";
import * as bestiaryAiSearch from "../functions/api/bestiary/ai-search";
import * as bestiaryAiGenerate from "../functions/api/bestiary/ai-generate";
import * as bestiaryAiImage from "../functions/api/bestiary/ai-image";

export default {
  async fetch(request: Request, env: CfEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();
    const ctx = { request, env };

    if (pathname === "/api/ai/agent") {
      if (method === "OPTIONS") return aiAgent.onRequestOptions();
      if (method === "POST") return aiAgent.onRequestPost(ctx);
    }

    if (pathname === "/api/ai/chat") {
      if (method === "OPTIONS") return aiChat.onRequestOptions();
      if (method === "POST") return aiChat.onRequestPost(ctx);
    }

    if (pathname === "/api/cartocraft/travel-estimate") {
      if (method === "OPTIONS") return travelEstimate.onRequestOptions();
      if (method === "POST") return travelEstimate.onRequestPost(ctx);
    }

    if (pathname === "/api/bestiary/translate") {
      if (method === "OPTIONS") return bestiaryTranslate.onRequestOptions();
      if (method === "POST") return bestiaryTranslate.onRequestPost(ctx);
    }

    if (pathname === "/api/bestiary/ai-search") {
      if (method === "OPTIONS") return bestiaryAiSearch.onRequestOptions();
      if (method === "POST") return bestiaryAiSearch.onRequestPost(ctx);
    }

    if (pathname === "/api/bestiary/ai-generate") {
      if (method === "OPTIONS") return bestiaryAiGenerate.onRequestOptions();
      if (method === "POST") return bestiaryAiGenerate.onRequestPost(ctx);
    }

    if (pathname === "/api/bestiary/ai-image") {
      if (method === "OPTIONS") return bestiaryAiImage.onRequestOptions();
      if (method === "POST") return bestiaryAiImage.onRequestPost(ctx);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
