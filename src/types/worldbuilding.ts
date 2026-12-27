export type WorldbuildingModuleId =
  | "dashboard"
  | "tarot-ai"
  | "cards"
  | "canvas"
  | "timelines"
  | "chronicles"
  | "maps"
  | "calendars"
  | "diplomacy"
  | "campaign"
  | "quill"
  | "tables"
  | "pages"
  | "prompts"
  | "publish";

export type FieldType = "text" | "number" | "select" | "date" | "card_ref";

export type VisibilityLevel = "public" | "players" | "gm_only";

export interface CardTemplateField {
  id: string;
  label: string;
  type: FieldType;
  options?: string[];
  placeholder?: string;
}

export interface CardTemplate {
  id: string;
  name: string;
  color: string;
  icon: string;
  promptHint?: string;
  fields: CardTemplateField[];
}

export interface WorldCard {
  id: string;
  title: string;
  typeId: string;
  subtitle?: string;
  summary: string;
  body: string; // Supports [[card:id|Name]] dynamic @mentions
  gmSecret?: string; // World Anvil style hidden GM / Secret notes
  visibility?: VisibilityLevel;
  coverUrl?: string;
  fields: Record<string, string>;
  tags: string[];
  isPublicWiki: boolean;
  linkedArticleSlug?: string;
  linkedArticleId?: string;
  source: "wiki" | "studio";
  updatedAt: string;
  createdAt: string;
}

export interface CanvasNode {
  id: string;
  kind: "card" | "note" | "group";
  cardId?: string;
  title: string;
  content?: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label: string;
  color: string;
}

export interface CanvasBoard {
  id: string;
  name: string;
  description: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  updatedAt: string;
}

export interface TimelineEra {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  color: string;
  description: string;
}

export interface TimelineEvent {
  id: string;
  eraId: string;
  timelineName: string;
  year: number;
  dateLabel: string;
  title: string;
  description: string; // Supports @mentions
  importance: "minor" | "major" | "turning_point";
  linkedCardIds: string[];
  // World Anvil Chronicle geo-binding (optional)
  mapId?: string;
  mapX?: number;
  mapY?: number;
  gmOnly?: boolean;
}

export interface MapLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  gmOnly?: boolean;
}

export interface MapPin {
  id: string;
  layerId: string;
  x: number; // Percentage 0-100
  y: number; // Percentage 0-100
  label: string;
  kind: "city" | "fortress" | "ruin" | "sanctuary" | "danger" | "secret" | "landmark";
  color: string;
  notes: string;
  gmSecret?: string;
  gmOnly?: boolean;
  linkedCardId?: string;
}

export interface MapZone {
  id: string;
  layerId: string;
  name: string;
  color: string;
  points: Array<{ x: number; y: number }>; // Percentages 0-100
  notes: string;
  linkedCardId?: string;
}

export interface WorldMapProject {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  scaleKmPer10Pct: number;
  layers: MapLayer[];
  pins: MapPin[];
  zones: MapZone[];
}

export interface QuillChapter {
  id: string;
  bookTitle: string;
  title: string;
  order: number;
  status: "borrador" | "revision" | "final";
  synopsis: string;
  content: string; // Supports @mentions
  notes: string;
  updatedAt: string;
}

export type TableColumnType = "text" | "number" | "select" | "checkbox" | "card_ref";

export interface SheetColumn {
  id: string;
  name: string;
  type: TableColumnType;
  options?: string[];
}

export interface SheetRow {
  id: string;
  cells: Record<string, string | number | boolean>;
}

export interface WorldTable {
  id: string;
  name: string;
  category: string;
  description: string;
  columns: SheetColumn[];
  rows: SheetRow[];
  updatedAt: string;
}

export type RichPageBlockType =
  | "heading"
  | "paragraph"
  | "quote"
  | "checklist"
  | "card_embed"
  | "stat_row"
  | "divider";

export interface RichPageBlock {
  id: string;
  type: RichPageBlockType;
  text?: string;
  subtext?: string;
  checked?: boolean;
  cardId?: string;
  stats?: Array<{ label: string; value: string }>;
}

export interface RichPage {
  id: string;
  title: string;
  folder: string;
  summary: string;
  blocks: RichPageBlock[];
  isPublicWiki: boolean;
  updatedAt: string;
}

// ==========================================
// WORLD ANVIL MODULES: CALENDARS, DIPLOMACY,
// FAMILY TREES, RPG CAMPAIGN, STATBLOCKS,
// NOTEBOOKS & PROMPTS
// ==========================================

export interface CalendarMonth {
  id: string;
  name: string;
  days: number;
  season: string;
}

export interface CalendarMoon {
  id: string;
  name: string;
  cycleDays: number;
  offsetDays: number;
  color: string;
}

export interface CalendarHoliday {
  id: string;
  monthIndex: number;
  day: number;
  name: string;
  description: string;
  linkedCardId?: string;
}

export interface WorldCalendar {
  id: string;
  name: string;
  eraSuffix: string;
  currentYear: number;
  currentMonthIndex: number;
  currentDay: number;
  weekdays: string[];
  months: CalendarMonth[];
  moons: CalendarMoon[];
  holidays: CalendarHoliday[];
}

export type DiplomaticStance =
  | "allied"
  | "trade"
  | "truce"
  | "neutral"
  | "vassal"
  | "rivalry"
  | "espionage"
  | "war";

export interface DiplomacyRelation {
  id: string;
  fromCardId: string;
  toCardId: string;
  stance: DiplomaticStance;
  tension: number; // -100 to +100
  treatyName?: string;
  notes: string;
  gmSecret?: string;
}

export interface FamilyMemberNode {
  id: string;
  name: string;
  title?: string;
  cardId?: string;
  generation: number; // 0 = founder, 1 = children, 2 = grandchildren...
  order: number;
  birthYear?: string;
  deathYear?: string;
  status: "alive" | "deceased" | "unknown";
  houseColor: string;
  parentIds: string[];
  spouseId?: string;
  notes?: string;
}

export interface FamilyTree {
  id: string;
  name: string;
  motto: string;
  description: string;
  members: FamilyMemberNode[];
}

export interface RPGStatblock {
  id: string;
  name: string;
  role: "hero" | "npc" | "monster" | "boss";
  system: string;
  classOrType: string;
  levelOrCr: string;
  linkedCardId?: string;
  ac: number;
  hpCurrent: number;
  hpMax: number;
  speed: string;
  initiativeBonus: number;
  stats: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  traits: string;
  actions: string;
  inventory: string;
  gmSecret?: string;
}

export interface CampaignSession {
  id: string;
  number: number;
  title: string;
  datePlayed: string;
  inWorldDate: string;
  status: "planeada" | "en_curso" | "completada";
  summary: string;
  gmNotes: string;
  linkedCardIds: string[];
}

export interface CampaignQuest {
  id: string;
  title: string;
  patron: string;
  status: "activa" | "pausada" | "completada" | "fallida";
  priority: "principal" | "secundaria" | "personal";
  reward: string;
  description: string;
  objectives: Array<{ id: string; text: string; done: boolean }>;
  gmSecret?: string;
}

export interface CampaignData {
  id: string;
  name: string;
  system: string;
  currentArc: string;
  partyLevel: number;
  sessions: CampaignSession[];
  quests: CampaignQuest[];
  statblocks: RPGStatblock[];
  randomTables: Array<{ id: string; name: string; entries: string[] }>;
}

export interface QuickNote {
  id: string;
  title: string;
  folder: string;
  content: string;
  tags: string[];
  gmOnly: boolean;
  updatedAt: string;
}

export interface WorldPromptAnswer {
  promptId: string;
  response: string;
  linkedCardId?: string;
  completed: boolean;
  updatedAt: string;
}

export interface WorldTodoItem {
  id: string;
  text: string;
  category: string;
  done: boolean;
}

export interface WorldbuildingWorkspaceData {
  seedVersion?: number;
  worldName: string;
  worldTagline: string;
  templates: CardTemplate[];
  studioCards: WorldCard[]; // Custom studio cards & overrides for wiki articles
  wikiOverrides: Record<
    string,
    {
      typeId?: string;
      subtitle?: string;
      fields?: Record<string, string>;
      bodyOverride?: string;
      gmSecret?: string;
      visibility?: VisibilityLevel;
      isPublicWiki?: boolean;
      tags?: string[];
    }
  >;
  boards: CanvasBoard[];
  eras: TimelineEra[];
  timelineEvents: TimelineEvent[];
  maps: WorldMapProject[];
  chapters: QuillChapter[];
  tables: WorldTable[];
  pages: RichPage[];
  // World Anvil extensions
  calendars: WorldCalendar[];
  diplomacy: DiplomacyRelation[];
  familyTrees: FamilyTree[];
  campaigns: CampaignData[];
  notebooks: QuickNote[];
  promptAnswers: Record<string, WorldPromptAnswer>;
  todos: WorldTodoItem[];
  updatedAt: number;
}

// ==========================================
// TAROT AI WORLDBUILDING -> WIKI TYPES
// ==========================================

export type TarotWikiActionType =
  | "create_article"
  | "update_article"
  | "append_section"
  | "create_category"
  | "assign_category"
  | "delete_article";

export interface TarotWikiActionProposal {
  id: string;
  type: TarotWikiActionType;
  title: string;
  reason: string;
  risk: "low" | "medium" | "destructive";
  articleId?: string;
  articleSlug?: string;
  articleTitle?: string;
  category?: string;
  extraCategories?: string[];
  summary?: string;
  contentHtml?: string;
  sectionHeading?: string;
  sectionHtml?: string;
  tags?: string[];
  infobox?: Record<string, string>;
  categoryName?: string;
  categorySlug?: string;
  categoryDescription?: string;
  categoryColor?: string;
  parentCategorySlug?: string;
  assignArticleSlugs?: string[];
  sourceCardId?: string;
  currentSnapshot?: {
    id: string;
    slug: string;
    title: string;
    category: string;
    summary: string;
    contentLength: number;
    excerpt: string;
  };
}

export interface TarotCanonFinding {
  severity: "contradiction" | "missing_article" | "outdated" | "opportunity";
  title: string;
  detail: string;
  relatedArticleSlug?: string;
}

export interface TarotWikiPlanResponse {
  summary: string;
  canonFindings: TarotCanonFinding[];
  actions: TarotWikiActionProposal[];
  analyzedArticlesCount: number;
  totalWikiArticles: number;
}

export interface TarotExecutionResultItem {
  actionId: string;
  type: TarotWikiActionType;
  status: "applied" | "skipped" | "error";
  message: string;
  articleId?: string;
  articleSlug?: string;
  articleTitle?: string;
  backupId?: string;
  categorySlug?: string;
  sourceCardId?: string;
  executedAt?: string;
  undone?: boolean;
}

export interface TarotLaunchRequest {
  id: string;
  mode:
    | "command"
    | "propagate_lore"
    | "audit_canon"
    | "sync_cards"
    | "enrich_stubs"
    | "reorganize_wiki"
    | "card_to_wiki_article"
    | "enrich_linked_article"
    | "propagate_card_lore"
    | "check_card_canon";
  instruction?: string;
  focusCardId?: string;
  autoRun?: boolean;
}
