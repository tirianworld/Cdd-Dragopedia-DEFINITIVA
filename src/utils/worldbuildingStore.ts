import { WikiArticle } from "../types";
import { WorldCard, WorldbuildingWorkspaceData } from "../types/worldbuilding";
import { WORLDBUILDING_SEED_VERSION, createInitialWorkspaceData } from "./worldbuildingSeed";

const STORAGE_KEY = "cdd_worldbuilding_workspace_v2";
const LEGACY_STORAGE_KEY = "cdd_worldbuilding_workspace_v1";

/** Detect whether a saved workspace is still from the legacy v1 invented seed. */
export function isLegacyInventedWorkspace(data: any): boolean {
  if (!data || typeof data !== "object") return true;
  if (typeof data.seedVersion === "number" && data.seedVersion >= WORLDBUILDING_SEED_VERSION) {
    return false;
  }
  const hasOldStudioCards =
    Array.isArray(data.studioCards) &&
    data.studioCards.some(
      (c: any) =>
        c?.id === "card-orden-astrolabio" ||
        c?.id === "card-corte-umbria" ||
        c?.id === "card-guardia-camelot"
    );
  const hasOldCalendar =
    Array.isArray(data.calendars) &&
    data.calendars.some((c: any) => c?.id === "cal-astrolabio");
  const hasOldTree =
    Array.isArray(data.familyTrees) &&
    data.familyTrees.some((t: any) => t?.id === "tree-valerius");
  return hasOldStudioCards || hasOldCalendar || hasOldTree || !data.seedVersion;
}

function hydrateWorkspaceWithSeed(parsed: any): WorldbuildingWorkspaceData {
  const seed = createInitialWorkspaceData();
  if (isLegacyInventedWorkspace(parsed)) {
    return seed;
  }
  const existingTemplateIds = new Set((parsed.templates || []).map((t: { id: string }) => t.id));
  const mergedTemplates = [
    ...(parsed.templates || []),
    ...seed.templates.filter((t) => !existingTemplateIds.has(t.id)),
  ];

  return {
    ...seed,
    ...parsed,
    seedVersion: WORLDBUILDING_SEED_VERSION,
    templates: mergedTemplates.length > 0 ? mergedTemplates : seed.templates,
    boards: Array.isArray(parsed.boards) ? parsed.boards : seed.boards,
    eras: Array.isArray(parsed.eras) ? parsed.eras : seed.eras,
    timelineEvents: Array.isArray(parsed.timelineEvents) ? parsed.timelineEvents : seed.timelineEvents,
    maps: Array.isArray(parsed.maps) && parsed.maps.length > 0 ? parsed.maps : seed.maps,
    chapters: Array.isArray(parsed.chapters) ? parsed.chapters : seed.chapters,
    tables: Array.isArray(parsed.tables) ? parsed.tables : seed.tables,
    pages: Array.isArray(parsed.pages) ? parsed.pages : seed.pages,
    studioCards: Array.isArray(parsed.studioCards) ? parsed.studioCards : seed.studioCards,
    wikiOverrides: parsed.wikiOverrides && typeof parsed.wikiOverrides === "object" ? parsed.wikiOverrides : {},
    calendars: Array.isArray(parsed.calendars) && parsed.calendars.length > 0 ? parsed.calendars : seed.calendars,
    diplomacy: Array.isArray(parsed.diplomacy) ? parsed.diplomacy : seed.diplomacy,
    familyTrees: Array.isArray(parsed.familyTrees) && parsed.familyTrees.length > 0 ? parsed.familyTrees : seed.familyTrees,
    campaigns: Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0 ? parsed.campaigns : seed.campaigns,
    notebooks: Array.isArray(parsed.notebooks) ? parsed.notebooks : seed.notebooks,
    promptAnswers: parsed.promptAnswers && typeof parsed.promptAnswers === "object" ? parsed.promptAnswers : seed.promptAnswers,
    todos: Array.isArray(parsed.todos) ? parsed.todos : seed.todos,
  };
}

export function loadLocalWorkspace(): WorldbuildingWorkspaceData {
  try {
    // Clean up legacy v1 cache with invented lore
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {}
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.templates)) {
        return hydrateWorkspaceWithSeed(parsed);
      }
    }
  } catch (err) {
    console.warn("[Worldbuilding] Could not load local workspace:", err);
  }
  return createInitialWorkspaceData();
}

export function saveLocalWorkspace(data: WorldbuildingWorkspaceData): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...data, seedVersion: WORLDBUILDING_SEED_VERSION })
    );
  } catch (err) {
    console.warn("[Worldbuilding] Could not save local workspace:", err);
  }
}

export async function fetchServerWorkspace(): Promise<WorldbuildingWorkspaceData | null> {
  try {
    const res = await fetch("/api/worldbuilding", { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && typeof json === "object" && Array.isArray(json.templates)) {
      if (isLegacyInventedWorkspace(json)) {
        // Ignore legacy v1 invented server snapshot so the new v2 wiki-canonical seed replaces it
        return null;
      }
      return hydrateWorkspaceWithSeed(json);
    }
  } catch {
    // Offline / local-first fallback
  }
  return null;
}

export async function persistServerWorkspace(data: WorldbuildingWorkspaceData): Promise<boolean> {
  try {
    const res = await fetch("/api/worldbuilding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, seedVersion: WORLDBUILDING_SEED_VERSION }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function mapCategoryToTemplateId(category: string): string {
  const norm = (category || "").toLowerCase().trim();
  if (
    norm.includes("personaj") ||
    norm.includes("héroe") ||
    norm.includes("heroe") ||
    norm.includes("jugador") ||
    norm.includes("portador")
  ) {
    return "personaje";
  }
  if (
    norm.includes("lugar") ||
    norm.includes("reino") ||
    norm.includes("ciudad") ||
    norm.includes("asentam") ||
    norm.includes("mazmorr") ||
    norm.includes("arena") ||
    norm.includes("plano") ||
    norm.includes("dominio")
  ) {
    return "lugar";
  }
  if (
    norm.includes("organiza") ||
    norm.includes("facci") ||
    norm.includes("familia") ||
    norm.includes("religi") ||
    norm.includes("culto") ||
    norm.includes("gremio") ||
    norm.includes("gobernante")
  ) {
    return "faccion";
  }
  if (
    norm.includes("objeto") ||
    norm.includes("reliquia") ||
    norm.includes("arma") ||
    norm.includes("artefacto")
  ) {
    return "objeto";
  }
  if (
    norm.includes("dios") ||
    norm.includes("primordial") ||
    norm.includes("ascendid") ||
    norm.includes("antiguo")
  ) {
    return "deidad";
  }
  if (
    norm.includes("drag") ||
    norm.includes("cromát") ||
    norm.includes("cromatic") ||
    norm.includes("metál") ||
    norm.includes("metalic") ||
    norm.includes("gemát") ||
    norm.includes("gematic") ||
    norm.includes("criatura") ||
    norm.includes("bestia") ||
    norm.includes("mascota") ||
    norm.includes("monstruo")
  ) {
    return "criatura";
  }
  if (norm.includes("clase") || norm.includes("magia") || norm.includes("hechiz")) {
    return "hechizo_tech";
  }
  if (norm.includes("evento") || norm.includes("guerra") || norm.includes("batalla") || norm.includes("conflicto")) {
    return "conflicto";
  }
  return "personaje";
}

function cleanWikiTextSnippet(raw?: string): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]+>/g, "")
    .replace(/^[*_\s]+|[*_\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildUnifiedCards(
  articles: WikiArticle[],
  workspace: WorldbuildingWorkspaceData
): WorldCard[] {
  const wikiCards: WorldCard[] = articles.map((article) => {
    const cardId = `wiki-${article.slug || article.id}`;
    const override = workspace.wikiOverrides?.[cardId];
    const infoboxFields: Record<string, string> = {};
    if (article.infobox && typeof article.infobox === "object") {
      Object.entries(article.infobox as Record<string, unknown>).forEach(([k, v]) => {
        if (typeof v === "string") infoboxFields[k] = v;
        else if (Array.isArray(v)) infoboxFields[k] = v.map(String).join(", ");
      });
    }
    return {
      id: cardId,
      title: article.title,
      typeId: override?.typeId || mapCategoryToTemplateId(article.category),
      subtitle: override?.subtitle || article.category || "Lore Canónico",
      summary: cleanWikiTextSnippet(article.summary),
      body: override?.bodyOverride !== undefined ? override.bodyOverride : article.content || "",
      gmSecret: override?.gmSecret || "",
      visibility: override?.visibility || "public",
      coverUrl: article.image_url || article.cover_image,
      fields: { ...infoboxFields, ...(override?.fields || {}) },
      tags: override?.tags || article.tags || (article.category ? [article.category] : []),
      isPublicWiki: override?.isPublicWiki !== undefined ? override.isPublicWiki : true,
      linkedArticleSlug: article.slug,
      linkedArticleId: article.id,
      source: "wiki",
      createdAt: article.created_date || new Date().toISOString(),
      updatedAt: article.updated_date || article.created_date || new Date().toISOString(),
    };
  });

  return [...workspace.studioCards, ...wikiCards];
}

export const MENTION_REGEX = /\[\[card:([^|\]]+)\|([^\]]+)\]\]/g;

export function extractMentionIds(text: string): string[] {
  if (!text) return [];
  const ids = new Set<string>();
  let match: RegExpExecArray | null;
  const regex = new RegExp(MENTION_REGEX.source, "g");
  while ((match = regex.exec(text)) !== null) {
    ids.add(match[1]);
  }
  return Array.from(ids);
}

export interface BacklinkReference {
  sourceType: "card" | "chapter" | "timeline" | "map" | "canvas" | "page" | "diplomacy" | "campaign";
  sourceId: string;
  sourceTitle: string;
  contextLabel: string;
}

export function computeBacklinks(
  targetCardId: string,
  allCards: WorldCard[],
  workspace: WorldbuildingWorkspaceData
): BacklinkReference[] {
  const refs: BacklinkReference[] = [];

  for (const card of allCards) {
    if (card.id === targetCardId) continue;
    const mentionedInBody = extractMentionIds(card.body).includes(targetCardId);
    const mentionedInFields = Object.values(card.fields || {}).includes(targetCardId);
    if (mentionedInBody || mentionedInFields) {
      refs.push({
        sourceType: "card",
        sourceId: card.id,
        sourceTitle: card.title,
        contextLabel: mentionedInFields ? "Campo vinculado" : "Mención en texto",
      });
    }
  }

  for (const ch of workspace.chapters) {
    if (extractMentionIds(ch.content).includes(targetCardId) || extractMentionIds(ch.notes).includes(targetCardId)) {
      refs.push({
        sourceType: "chapter",
        sourceId: ch.id,
        sourceTitle: ch.title,
        contextLabel: `Pluma · ${ch.bookTitle}`,
      });
    }
  }

  for (const ev of workspace.timelineEvents) {
    if (ev.linkedCardIds.includes(targetCardId) || extractMentionIds(ev.description).includes(targetCardId)) {
      refs.push({
        sourceType: "timeline",
        sourceId: ev.id,
        sourceTitle: `${ev.dateLabel} · ${ev.title}`,
        contextLabel: "Línea Temporal / Crónica",
      });
    }
  }

  for (const map of workspace.maps) {
    const pinHit = map.pins.find((p) => p.linkedCardId === targetCardId || extractMentionIds(p.notes).includes(targetCardId));
    const zoneHit = map.zones.find((z) => z.linkedCardId === targetCardId);
    if (pinHit || zoneHit) {
      refs.push({
        sourceType: "map",
        sourceId: map.id,
        sourceTitle: `${map.name} · ${pinHit ? pinHit.label : zoneHit?.name}`,
        contextLabel: "Mapa Interactivo",
      });
    }
  }

  for (const board of workspace.boards) {
    if (board.nodes.some((n) => n.cardId === targetCardId)) {
      refs.push({
        sourceType: "canvas",
        sourceId: board.id,
        sourceTitle: board.name,
        contextLabel: "Lienzo de Relaciones",
      });
    }
  }

  for (const page of workspace.pages) {
    const hit = page.blocks.some(
      (b) => b.cardId === targetCardId || extractMentionIds(b.text || "").includes(targetCardId)
    );
    if (hit) {
      refs.push({
        sourceType: "page",
        sourceId: page.id,
        sourceTitle: page.title,
        contextLabel: "Página Enriquecida",
      });
    }
  }

  for (const rel of workspace.diplomacy || []) {
    if (rel.fromCardId === targetCardId || rel.toCardId === targetCardId) {
      refs.push({
        sourceType: "diplomacy",
        sourceId: rel.id,
        sourceTitle: rel.treatyName || `Relación (${rel.stance})`,
        contextLabel: "Diplomacia",
      });
    }
  }

  for (const camp of workspace.campaigns || []) {
    for (const ses of camp.sessions) {
      if (ses.linkedCardIds.includes(targetCardId) || extractMentionIds(ses.summary).includes(targetCardId)) {
        refs.push({
          sourceType: "campaign",
          sourceId: ses.id,
          sourceTitle: `Sesión ${ses.number} · ${ses.title}`,
          contextLabel: "Campaña RPG",
        });
      }
    }
    for (const sb of camp.statblocks) {
      if (sb.linkedCardId === targetCardId) {
        refs.push({
          sourceType: "campaign",
          sourceId: sb.id,
          sourceTitle: `${sb.name} (${sb.levelOrCr})`,
          contextLabel: "Bloque de Estadísticas",
        });
      }
    }
  }

  return refs;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
