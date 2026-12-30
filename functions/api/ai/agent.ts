import {
  CfPagesContext,
  ChatMessage,
  buildTarotSystemPrompt,
  corsPreflightResponse,
  generateEdgeAI,
  jsonResponse,
  loadWikiArticlesEdge,
  retrieveWikiContext,
} from "../../../server/cfAiEngine";

export const onRequestOptions = () => corsPreflightResponse();

export const onRequestPost = async (context: CfPagesContext): Promise<Response> => {
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const userMessage = typeof body?.message === "string" ? body.message.trim() : "";
    if (!userMessage) {
      return jsonResponse({ error: "Mensaje vacío." }, 400);
    }

    const history = Array.isArray(body?.history) ? body.history.slice(-8) : [];
    const responseMode = typeof body?.responseMode === "string" ? body.responseMode : "balanced";
    const categoryFilter = typeof body?.categoryFilter === "string" ? body.categoryFilter : "all";

    const articles = await loadWikiArticlesEdge(context.request, context.env);
    const { contextText, sources, catalogSummary } = retrieveWikiContext(
      articles,
      userMessage,
      categoryFilter
    );

    const messages: ChatMessage[] = [
      {
        role: "system",
        content: buildTarotSystemPrompt(catalogSummary, contextText, responseMode),
      },
    ];

    for (const h of history) {
      if (!h || typeof h.text !== "string" || !h.text.trim()) continue;
      messages.push({
        role: h.role === "user" ? "user" : "assistant",
        content: h.text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1200),
      });
    }
    messages.push({ role: "user", content: userMessage });

    const { text, engineUsed } = await generateEdgeAI(context.env, messages, {
      wantsJson: false,
      temperature: 0.25,
    });

    const cleanedHtml = text
      .replace(/^```html\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const finalHtml = /<[a-z][\s\S]*>/i.test(cleanedHtml)
      ? cleanedHtml
      : cleanedHtml
          .split(/\n{2,}/)
          .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
          .join("");

    return jsonResponse({
      message: finalHtml,
      sources,
      responseMode,
      engineUsed,
      agentSteps: [
        {
          id: "search",
          label: `Consultados ${articles.length} archivos de la Dragopedia (${sources.length} fuentes relevantes)`,
          status: "done",
        },
        {
          id: "synthesize",
          label: `Respuesta generada con ${engineUsed}`,
          status: "done",
        },
      ],
      followUps: sources.slice(0, 3).map((s) => `Cuéntame más sobre ${s.title}`),
    });
  } catch (err: any) {
    return jsonResponse(
      {
        error: err?.message || "Error consultando a Tarot AI.",
        message: `<p class="text-red-400">Error al consultar los archivos de Tarot: ${
          err?.message || "Error interno."
        }</p>`,
      },
      500
    );
  }
};
