import fs from "fs";
import path from "path";

export interface RawArticle {
  id: string;
  title: string;
  slug: string;
  category?: string;
  extra_categories?: string[];
  summary?: string;
  content?: string;
  cover_image?: string;
  infobox?: Record<string, any>;
}

function norm(s: string): string {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function extractArticleSlugs(html: string): string[] {
  const out = new Set<string>();
  const re = /href=["']\/articulo\/([a-zA-Z0-9_-]+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html || "")) !== null) out.add(m[1]);
  return Array.from(out);
}

// 1. Canonical Grafo de Magias Primordiales (sincronizado con PrimordialMagicGraph.tsx)
export const PRIMORDIAL_MAGIC_GRAPH_SUMMARY = {
  core: "El Flujo Primordial (núcleo central del hexagrama mágico de Caldo de Dragón)",
  purePillars: [
    {
      id: "divina",
      name: "Magia Divina",
      color: "#f59e0b",
      submagias: ["Magia Sagrada", "Milagros & Bendiciones", "Juicios Sagrados", "Teurgia & Canalización Sagrada"],
      summary: "Aliento de los dioses desde los planos celestiales: sanación, protección, milagros y juicio sagrado.",
    },
    {
      id: "arcana",
      name: "Magia Arcana",
      color: "#06b6d4",
      submagias: ["Abjuración", "Adivinación", "Conjuración", "Encantamiento", "Evocación", "Ilusión", "Transmutación", "Magia de los Espejos"],
      summary: "El Tejido cósmico y estudio analítico de la energía: escuelas arcanas, metamagia, runas y Magia de los Espejos.",
    },
    {
      id: "natural",
      name: "Magia Natural",
      color: "#10b981",
      submagias: ["Forma Druídica (Wild Shape)", "Elementos Primigenios", "Comunión con la Naturaleza", "Chamanismo & Espíritus", "Ki (Energía Vital)"],
      summary: "El latido del mundo material, los cuatro elementos primigenios, bestias, espíritus y energía vital (Ki).",
    },
    {
      id: "profana",
      name: "Magia Profana",
      color: "#a855f7",
      submagias: ["Nigromancia", "Maldiciones de Sangre", "Energía del Shadowfell", "Corrupción Infernal", "Magia Negra"],
      summary: "Corrupción, pactos oscuros, nigromancia, sangre y energía del Shadowfell.",
    },
    {
      id: "salvaje",
      name: "Magia Salvaje",
      color: "#3b82f6",
      submagias: ["Manipulación del Caos Primordial", "Transformabilidad & Azar", "Sobrecarga de Maná Puro", "Caos Original & Génesis", "Magia en Estado Puro"],
      summary: "Caos primordial indómito, azar puro y sobrecarga de maná sin forma.",
    },
    {
      id: "extraplanar",
      name: "Magia Extraplanar",
      color: "#ec4899",
      submagias: ["Magia del Vacío & Éter Astral", "Desgarro Dimensional", "Teletransportación & Portales", "Invocación Astral", "Magia Planar & Umbrales"],
      summary: "Control del vacío, éter astral, portales, invocación y viaje entre planos.",
    },
  ],
  secondGeneration: [
    {
      id: "aurea",
      name: "Magia Áurea",
      color: "#f59e0b",
      parents: ["Magia Divina", "Magia Arcana"],
      submagias: ["Regeneración", "Resurrección", "Leyendas"],
      summary: "Fusión de 2ª Generación nacida de la Magia Divina y la Magia Arcana. Domina la Regeneración, la Resurrección y las Leyendas (invocación/eco de grandes héroes).",
    },
    {
      id: "qliphatica",
      name: "Magia Qliphática",
      color: "#881347",
      parents: ["Magia Extraplanar", "Magia Profana"],
      submagias: ["Sombras", "Corrupción", "Descomposición"],
      summary: "Fusión de 2ª Generación de color granate morado oscuro, opuesta a la Magia Áurea en el grafo, nacida de la Magia Extraplanar y la Magia Profana. Sus ramas canónicas son Sombras (lo opuesto a Leyendas: crear versiones corruptas de héroes y traer a grandes villanos y tiranos), Corrupción y Descomposición.",
    },
  ],
};

// Cached file loaders
let cachedGenealogy: any = null;
let cachedSpells: any[] | null = null;
let cachedMaps: any = null;

function readJsonFileSafe(relPaths: string[]): any {
  for (const rel of relPaths) {
    try {
      const full = path.resolve(process.cwd(), rel);
      if (fs.existsSync(full)) {
        return JSON.parse(fs.readFileSync(full, "utf8"));
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function getGenealogyData(): { nodes: any[]; edges: any[]; families: any[] } {
  if (!cachedGenealogy) {
    cachedGenealogy = readJsonFileSafe(["src/data/genealogy_tree.json", "data/genealogy_tree.json"]) || {
      nodes: [],
      edges: [],
      families: [],
    };
  }
  return cachedGenealogy;
}

export function getSpellsData(): any[] {
  if (!cachedSpells) {
    const raw = readJsonFileSafe(["src/data/spellbook_spells.json", "data/spellbook_spells.json"]);
    cachedSpells = Array.isArray(raw) ? raw : Array.isArray(raw?.spells) ? raw.spells : [];
  }
  return cachedSpells;
}

export function getMapsData(): { folders: any[]; maps: any[]; markers: any[] } {
  if (!cachedMaps) {
    const raw = readJsonFileSafe(["src/data/maps.json", "data/maps.json"]);
    cachedMaps = {
      folders: Array.isArray(raw?.folders) ? raw.folders : [],
      maps: Array.isArray(raw?.maps) ? raw.maps : Array.isArray(raw) ? raw : [],
      markers: Array.isArray(raw?.markers) ? raw.markers : [],
    };
  }
  return cachedMaps;
}

export interface GraphsQueryContext {
  magicGraphText: string;
  cosmosGraphText: string;
  genealogyText: string;
  spellsText: string;
  mapsText: string;
  fullWikiCatalogText: string;
  activeGraphsRead: string[];
}

export function buildGraphsAndFullWikiContext(params: {
  query: string;
  queryTokens: string[];
  articles: RawArticle[];
  matchedArticleSlugs: Set<string>;
}): GraphsQueryContext {
  const { query, queryTokens, articles, matchedArticleSlugs } = params;
  const qNorm = norm(query);
  const activeGraphsRead: string[] = [];

  // 1. Grafo de Magias Primordiales
  const asksMagic =
    /\b(magia|magias|primordial|primordiales|submagia|aurea|qliphatica|qlifatica|divina|arcana|natural|profana|salvaje|extraplanar|sombras|leyendas|corrupcion|descomposicion|regeneracion|resurreccion|grafo|grafos|hexagrama|mandala|flujo)\b/.test(
      qNorm
    );
  let magicGraphText = "";
  if (asksMagic) {
    activeGraphsRead.push("Grafo de Magias Primordiales");
    const pureLines = PRIMORDIAL_MAGIC_GRAPH_SUMMARY.purePillars
      .map((p) => `- ${p.name}: ${p.summary} Submagias: ${p.submagias.join(", ")}.`)
      .join("\n");
    const gen2Lines = PRIMORDIAL_MAGIC_GRAPH_SUMMARY.secondGeneration
      .map((g) => `- ${g.name} (2ª Generación = ${g.parents.join(" + ")}): ${g.summary} Ramas: ${g.submagias.join(", ")}.`)
      .join("\n");
    magicGraphText = `=== GRAFO DE MAGIAS PRIMORDIALES ===\nNúcleo: ${PRIMORDIAL_MAGIC_GRAPH_SUMMARY.core}\nPolos Puros (6):\n${pureLines}\nFusiones de 2ª Generación:\n${gen2Lines}`;
  }

  // 2. Grafo Celeste del Cosmos (computed live from ALL wiki articles)
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  const byCategory = new Map<string, RawArticle[]>();
  const bySlug = new Map<string, RawArticle>();

  for (const a of articles) {
    bySlug.set(a.slug, a);
    const cat = a.category || "General";
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat)!.push(a);

    const outs = extractArticleSlugs(a.content || "").filter((s) => s !== a.slug);
    outgoing.set(a.slug, outs);
    for (const target of outs) {
      if (!incoming.has(target)) incoming.set(target, []);
      incoming.get(target)!.push(a.slug);
    }
  }

  const degreeList = articles
    .map((a) => {
      const outs = outgoing.get(a.slug) || [];
      const ins = incoming.get(a.slug) || [];
      return { article: a, degree: outs.length + ins.length, outCount: outs.length, inCount: ins.length };
    })
    .sort((a, b) => b.degree - a.degree);

  const asksCosmos =
    /\b(cosmos|grafo|grafos|constelacion|constelaciones|estrella|estrellas|alfa|conectad|conexiones|enlaces|red|central|mas conectado|hub|vinculo|vinculos)\b/.test(
      qNorm
    );
  let cosmosGraphText = "";
  if (asksCosmos || matchedArticleSlugs.size > 0) {
    activeGraphsRead.push("Grafo Celeste del Cosmos");
    const topHubs = degreeList
      .slice(0, 10)
      .map((d) => `- ${d.article.title} (/articulo/${d.article.slug}, ${d.article.category || "General"}): ${d.degree} conexiones totales (${d.outCount} salientes, ${d.inCount} entrantes)`)
      .join("\n");
    const constellationStats = Array.from(byCategory.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([cat, list]) => `${cat} (${list.length} astros)`)
      .join(", ");

    const focusedLinks: string[] = [];
    Array.from(matchedArticleSlugs)
      .slice(0, 5)
      .forEach((slug) => {
        const art = bySlug.get(slug);
        if (!art) return;
        const outs = (outgoing.get(slug) || [])
          .map((s) => bySlug.get(s)?.title || s)
          .slice(0, 8);
        const ins = (incoming.get(slug) || [])
          .map((s) => bySlug.get(s)?.title || s)
          .slice(0, 8);
        if (outs.length > 0 || ins.length > 0) {
          focusedLinks.push(
            `- ${art.title}: enlaza a [${outs.join(", ") || "ninguno"}] | enlazado desde [${ins.join(", ") || "ninguno"}]`
          );
        }
      });

    cosmosGraphText = [
      `=== GRAFO CELESTE DEL COSMOS (${articles.length} ASTROS) ===`,
      `Constelaciones por categoría: ${constellationStats}`,
      `Estrellas Alfa (más conectadas del Cosmos):\n${topHubs}`,
      focusedLinks.length > 0 ? `Conexiones del Cosmos para los tomos consultados:\n${focusedLinks.join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  // 3. Árbol Genealógico / Familias
  const gen = getGenealogyData();
  const asksGenealogy =
    /\b(familia|familias|linaje|linajes|arbol|genealog|padre|madre|hijo|hija|hijos|hermano|hermana|pareja|esposo|esposa|abuelo|abuela|nieto|primo|tio|pariente|diaz|loux|deez|elfica|dinastia)\b/.test(
      qNorm
    );
  let genealogyText = "";
  if ((asksGenealogy || matchedArticleSlugs.size > 0) && gen.nodes.length > 0) {
    const nodeById = new Map<string, any>();
    gen.nodes.forEach((n) => nodeById.set(n.id, n));

    const matchedGenNodes = gen.nodes.filter((n) => {
      const nn = norm(`${n.name || ""} ${n.articleSlug || ""}`);
      if (n.articleSlug && matchedArticleSlugs.has(n.articleSlug)) return true;
      return queryTokens.some((t) => nn.includes(t));
    });

    if (asksGenealogy || matchedGenNodes.length > 0) {
      activeGraphsRead.push("Grafo Genealógico");
      const targetIds = new Set(matchedGenNodes.slice(0, 12).map((n) => n.id));
      const relLines = gen.edges
        .filter((e) => targetIds.size === 0 || targetIds.has(e.fromId) || targetIds.has(e.toId))
        .slice(0, 25)
        .map((e) => {
          const from = nodeById.get(e.fromId)?.name || e.fromId;
          const to = nodeById.get(e.toId)?.name || e.toId;
          return `- ${from} —[${e.relationLabel || e.relationType}]→ ${to}`;
        });

      const famList = (gen.families || []).map((f: any) => f.name).join(", ");
      genealogyText = [
        `=== GRAFO GENEALÓGICO (${gen.nodes.length} PERSONAJES · ${gen.edges.length} VÍNCULOS) ===`,
        famList ? `Grandes Linajes: ${famList}` : "",
        relLines.length > 0 ? `Vínculos familiares relevantes:\n${relLines.join("\n")}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  // 4. Libro de Hechizos (525 hechizos)
  const asksSpells = /\b(hechizo|hechizos|conjuro|conjuros|truco|trucos|grimorio|spell|nivel\s+[0-9]|escuela|abjuracion|evocacion|nigromancia|ilusion|conjuracion|transmutacion|adivinacion|encantamiento)\b/.test(
    qNorm
  );
  let spellsText = "";
  if (asksSpells) {
    const spells = getSpellsData();
    const matchedSpells = spells
      .filter((sp) => {
        const sn = norm(`${sp.name || ""} ${sp.nameEs || ""} ${sp.school || ""} ${sp.primordialMagic || ""} ${sp.description || ""}`);
        return queryTokens.some((t) => sn.includes(t));
      })
      .slice(0, 12);
    if (matchedSpells.length > 0) {
      activeGraphsRead.push("Libro de Hechizos");
      spellsText =
        `=== LIBRO DE HECHIZOS (${spells.length} CONJUROS TOTALES) ===\n` +
        matchedSpells
          .map(
            (sp) =>
              `- ${sp.nameEs || sp.name} (Nivel ${sp.level ?? 0} · ${sp.school || "?"} · ${sp.primordialMagic || "?"}): ${String(sp.description || "").slice(0, 140)}`
          )
          .join("\n");
    }
  }

  // 5. Atlas Cartográfico (Explorar Mundo)
  const asksMaps = /\b(mapa|mapas|cartografia|continente|continentes|region|regiones|aeros|avalon|kaliria|isla|islas|plano|planos|mundo)\b/.test(
    qNorm
  );
  let mapsText = "";
  if (asksMaps) {
    const mapsData = getMapsData();
    if (mapsData.maps.length > 0) {
      activeGraphsRead.push("Atlas Explorar Mundo");
      const matchingMaps = mapsData.maps
        .filter((m) => {
          const mn = norm(`${m.name || ""} ${m.description || ""}`);
          return queryTokens.some((t) => mn.includes(t));
        })
        .slice(0, 12);
      const listToShow = matchingMaps.length > 0 ? matchingMaps : mapsData.maps.slice(0, 12);
      mapsText =
        `=== ATLAS EXPLORAR MUNDO (${mapsData.maps.length} PLANOS · ${mapsData.folders.length} REGIONES) ===\n` +
        listToShow.map((m) => `- ${m.name}: ${m.description || "Plano cartográfico interactivo"}`).join("\n");
    }
  }

  // 6. Índice completo de TODA la wiki (290+ artículos agrupados por categoría)
  // Compacto para no saturar tokens, pero permite a la IA conocer TODOS los títulos existentes en la wiki
  const fullWikiCatalogText =
    `=== CATÁLOGO COMPLETO DE LA WIKI (${articles.length} TOMOS TOTALES) ===\n` +
    Array.from(byCategory.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([cat, list]) => `${cat} (${list.length}): ${list.map((a) => `${a.title} [${a.slug}]`).join(", ")}`)
      .join("\n");

  return {
    magicGraphText,
    cosmosGraphText,
    genealogyText,
    spellsText,
    mapsText,
    fullWikiCatalogText,
    activeGraphsRead,
  };
}
