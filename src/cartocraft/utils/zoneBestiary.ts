export type ThreatTier = "Bajo" | "Medio" | "Alto" | "Jefe";

export interface ZoneMonsterEntry {
  name: string;
  type: string;
  threat: ThreatTier;
  note: string;
  wikiSlug?: string;
}

export interface WikiCreatureLike {
  id?: string;
  slug?: string;
  title?: string;
  category?: string;
  summary?: string;
  content?: string;
  filters?: {
    continente?: string[];
    plano?: string[];
    criatura?: string[];
  };
}

function norm(raw: string): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const ZONE_BESTIARY_CURATED: Record<string, ZoneMonsterEntry[]> = {
  "mundo conocido": [
    { name: "Cryovain", type: "Dragón", threat: "Jefe", note: "Dragón blanco cromático temido en las cumbres heladas de Aeros." },
    { name: "Gravatax, el dragón de amatista", type: "Dragón", threat: "Jefe", note: "Dragón gemático protector del Drangleic Alternativo en Avalon." },
    { name: "Rexyrian", type: "Bestia", threat: "Alto", note: "Colosal depredador saurio de las islas prehistóricas." },
    { name: "Bestias del Apocalipsis", type: "Demonio", threat: "Jefe", note: "Entidades cataclísmicas que acechan los confines del plano material." },
  ],
  "planos interiores": [
    { name: "Efímeros de Plasma", type: "Elemental", threat: "Alto", note: "Seres de llama pura nacidos en el Horno Eterno del Plano del Fuego." },
    { name: "Dragones de Lava", type: "Dragón", threat: "Jefe", note: "Sierpes incandescentes que surcan los mares de magma." },
    { name: "Corte Feérica", type: "Feérico", threat: "Jefe", note: "Nobles y espíritus ancestrales que rigen el Feywild." },
    { name: "Elementales de Arena", type: "Elemental", threat: "Medio", note: "Tormentas conscientes del Semiplano del Polvo." },
  ],
  "plano del fuego": [
    { name: "Dragones de Lava", type: "Dragón", threat: "Jefe", note: "Bestias ígneas que desafían la muerte entre ríos de magma." },
    { name: "Efímeros de Plasma", type: "Elemental", threat: "Alto", note: "Espíritus veloces de fuego blanco que custodian las forjas eternas." },
    { name: "Salamandras de Obsidiana", type: "Elemental", threat: "Medio", note: "Acechan en las grietas volcánicas de la corteza ardiente." },
  ],
  "semiplano del polvo": [
    { name: "Elementales de Arena", type: "Elemental", threat: "Alto", note: "Remolinos vivos que engullen expediciones perdidas entre dunas." },
    { name: "Espectros de las Ruinas", type: "No-muerto", threat: "Medio", note: "Restos errantes de los templos abandonados por los dioses." },
    { name: "Escorpiones Colosales", type: "Bestia", threat: "Medio", note: "Depredadores acorazados ocultos bajo las pirámides erosionadas." },
  ],
  "quasiplano forestal": [
    { name: "Redcaps", type: "Feérico", threat: "Alto", note: "Criaturas feéricas sanguinarias que contaminaron el Manantial Feérico." },
    { name: "Guardianes del Manantial", type: "Feérico", threat: "Alto", note: "Espíritus ancestrales ligados al equilibrio entre Aeros y el Feywild." },
    { name: "Bestias Silvanas", type: "Bestia", threat: "Medio", note: "Fauna tocada por la magia salvaje de la espesura eterna." },
  ],
  "aeros": [
    { name: "Cryovain", type: "Dragón", threat: "Jefe", note: "Dragón cromático que domina el Pico de Icespear." },
    { name: "El Oni del Cerezo", type: "Demonio", threat: "Jefe", note: "Entidad demoníaca legendaria vinculada a las tierras de Aeros." },
    { name: "Redcaps de Fornskogur", type: "Feérico", threat: "Alto", note: "Invasores feéricos surgidos del bosque primigenio." },
    { name: "Bestias de la Plaga", type: "Bestia", threat: "Medio", note: "Criaturas corrompidas remanentes de la Plaga de las Bestias." },
  ],
  "kaliria": [
    { name: "El Caballero del Espejo", type: "Elemental", threat: "Jefe", note: "Guardián blindado vinculado a los espejos de Drangleic." },
    { name: "Demonios de la Niebla", type: "Demonio", threat: "Alto", note: "Entidades nacidas de la niebla sobrenatural de Glacio y Boletaria." },
    { name: "Kairon", type: "Demonio", threat: "Jefe", note: "Amenaza dracónica y demoníaca registrada en las crónicas de Kaliria." },
    { name: "Huecos y Sombras Errantes", type: "No-muerto", threat: "Medio", note: "Deambulan por los caminos envueltos en la niebla eterna." },
  ],
  "avalon": [
    { name: "Gravatax, el dragón de amatista", type: "Dragón", threat: "Jefe", note: "Dragón gemático joven que protege el Drangleic Alternativo." },
    { name: "Sujetos de Prueba de Siramar", type: "Aberración", threat: "Alto", note: "Criaturas liberadas tras la corrupción mágica del Palacio Élfico." },
    { name: "Kurogame", type: "Demonio", threat: "Jefe", note: "Entidad abisal cuya presencia ha dejado huella en Avalon." },
  ],
  "kaanil": [
    { name: "Rexyrian", type: "Bestia", threat: "Jefe", note: "Gran bestia prehistórica de las islas selváticas de Kaanil." },
    { name: "Guerreros Yuan-ti", type: "Monstruosidad", threat: "Alto", note: "Humanos serpentinos de Kaanil Nah expertos en alquimia y venenos." },
    { name: "Saurios y Dinosaurios", type: "Bestia", threat: "Medio", note: "Descendientes de las criaturas dracónicas primigenias de la isla." },
  ],
  "drangleic": [
    { name: "El Caballero del Espejo", type: "Elemental", threat: "Jefe", note: "Centinela implacable ligado a la magia de reflejos de la ciudad." },
    { name: "Reflejos del Espejo", type: "Aberración", threat: "Alto", note: "Réplicas hostiles invocadas desde los espejos sellados de Drangleic." },
    { name: "Guardias de Drangleic", type: "Constructo", threat: "Medio", note: "Centinelas en vigilia perpetua desde el cierre de las puertas reales." },
  ],
  "zona de drangleic": [
    { name: "El Caballero del Espejo", type: "Elemental", threat: "Jefe", note: "Guardián supremo de los accesos y espejos de Drangleic." },
    { name: "Guerreros Mantis", type: "Monstruosidad", threat: "Medio", note: "Acechan en los linderos próximos a la Tribu Mantis." },
    { name: "Bestias de la Arboleda", type: "Bestia", threat: "Medio", note: "Depredadores forestales entre la Arboleda de Aldriván y las murallas." },
  ],
  "castillo de drangleic 1": [
    { name: "Guardias Reales de Drangleic", type: "Constructo", threat: "Alto", note: "Custodian el recibidor y los salones sellados del rey Vendrick." },
    { name: "Espectros del Espejo", type: "Aberración", threat: "Alto", note: "Surgen de los grandes espejos que protegen la sala del trono." },
  ],
  "palacio dranglric 2": [
    { name: "El Caballero del Espejo", type: "Elemental", threat: "Jefe", note: "Protector de las cámaras superiores y los espejos reales." },
    { name: "Centinelas de Armadura", type: "Constructo", threat: "Alto", note: "Armaduras animadas apostadas ante las dependencias reales." },
  ],
  "academia de los espejos": [
    { name: "Reflejos Arcanos", type: "Aberración", threat: "Alto", note: "Proyecciones mágicas inestables escapadas de los espejos de estudio." },
    { name: "Gólems de Cristal", type: "Constructo", threat: "Medio", note: "Guardianes prismáticos de las aulas y archivos de reflexión." },
  ],
  "bastion de la guardia de drangleic": [
    { name: "Sir Alonne", type: "Jefe", threat: "Jefe", note: "Guerrero en vigilia silenciosa custodiando la Armadura Ceremonial." },
    { name: "Guardias del Bastión", type: "Constructo", threat: "Medio", note: "Patrullan la sala de armas y el pozo de presos." },
  ],
  "drangleic alternativo": [
    { name: "Gravatax, el dragón de amatista", type: "Dragón", threat: "Jefe", note: "Dragón gemático que custodia esta versión cristalizada en Avalon." },
    { name: "Habitantes Cristalizados", type: "Constructo", threat: "Alto", note: "Siluetas de cristal formadas por la sobrecarga de magia de espejos." },
    { name: "Gólems de Amatista", type: "Constructo", threat: "Medio", note: "Centinelas minerales nacidos de la resonancia arcana del reino." },
  ],
  "ciudad drangleic alternativo": [
    { name: "Gravatax, el dragón de amatista", type: "Dragón", threat: "Jefe", note: "Sobrevuela las torres cristalizadas protegiendo la ciudad." },
    { name: "Centinelas de Cristal", type: "Constructo", threat: "Alto", note: "Reflejan hechizos en las plazas de espejo de la ciudad alternativa." },
  ],
  "glacio": [
    { name: "Demonios de la Niebla Ártica", type: "Demonio", threat: "Alto", note: "Nacidos de la maldición del Cierre del Reloj Astral." },
    { name: "Bestias del Valle Boreal", type: "Bestia", threat: "Alto", note: "Depredadores gélidos que cazan entre ventiscas perpetuas." },
    { name: "Espectros de Hielo", type: "No-muerto", threat: "Medio", note: "Almas congeladas que vagan por la península desolada." },
  ],
  "boletaria": [
    { name: "Demonios de la Niebla", type: "Demonio", threat: "Alto", note: "Infestan las murallas tras la maldición del Reloj Astral." },
    { name: "Caballeros Corruptos", type: "No-muerto", threat: "Medio", note: "Antiguos defensores consumidos por la niebla opaca." },
  ],
  "granjas de boletaria": [
    { name: "Perros de la Niebla", type: "Bestia", threat: "Bajo", note: "Manadas hambrientas que merodean las granjas abandonadas." },
    { name: "Labradores Huecos", type: "No-muerto", threat: "Bajo", note: "Aldeanos atrapados por la niebla maldita." },
  ],
  "torre de latria": [
    { name: "Carceleros Mindflayer", type: "Aberración", threat: "Alto", note: "Patrullan los pasillos de la prisión con campanas paralizantes." },
    { name: "Prisioneros Errantes", type: "No-muerto", threat: "Medio", note: "Almas atormentadas encerradas alrededor del corazón demoníaco." },
    { name: "Gárgolas de Latria", type: "Monstruosidad", threat: "Alto", note: "Acechan en las cornisas y puentes exteriores de la torre." },
  ],
  "irithyll del valle boreal": [
    { name: "Caballeros Pontificios", type: "No-muerto", threat: "Alto", note: "Elegantes y letales guardianes de las avenidas nevadas." },
    { name: "Bestia de Sulyvahn", type: "Bestia", threat: "Jefe", note: "Monstruosidad cuadrúpeda que embosca a los intrusos en el acceso." },
    { name: "Brujas de Fuego", type: "Demonio", threat: "Alto", note: "Inquisidoras que lideran procesiones de esclavos por la ciudad." },
  ],
  "lago helado del valle boreal": [
    { name: "Lobos Boreales", type: "Bestia", threat: "Medio", note: "Cazan en manada sobre la superficie helada." },
    { name: "Acechadores del Hielo", type: "Elemental", threat: "Alto", note: "Criaturas escarchadas que emergen bajo el hielo quebradizo." },
  ],
  "llanto incesante": [
    { name: "Espectros del Llanto", type: "No-muerto", threat: "Alto", note: "Apariciones lúgubres cuyo lamento drena la voluntad." },
    { name: "Sombras Boreales", type: "Aberración", threat: "Medio", note: "Entidades translúcidas ocultas entre la bruma helada." },
  ],
  "lothric": [
    { name: "Caballeros de Lothric", type: "No-muerto", threat: "Alto", note: "Veteranos de armadura pesada que custodian el gran castillo." },
    { name: "Guivernos de la Muralla", type: "Dragón", threat: "Alto", note: "Bestias dracónicas apostadas en las torres exteriores." },
    { name: "Huecos Soldado", type: "No-muerto", threat: "Bajo", note: "Guarnición decrépita que aún defiende sus puestos." },
  ],
  "castillo de lothric": [
    { name: "Caballeros de Lothric", type: "No-muerto", threat: "Alto", note: "Guardia de élite de los salones y puentes del castillo." },
    { name: "Pus del Hombre", type: "Aberración", threat: "Alto", note: "Corrupción abisal que brota de huéspedes y dragones caídos." },
  ],
  "alcantarillas de lothric": [
    { name: "Ratas Gigantes", type: "Bestia", threat: "Bajo", note: "Plaga voraz que anida en los canales subterráneos." },
    { name: "Limos Oscuros", type: "Aberración", threat: "Medio", note: "Masas viscosas que caen desde las bóvedas húmedas." },
    { name: "Basiliscos de Cloak", type: "Monstruosidad", threat: "Alto", note: "Exhalan nubes petrificantes en los túneles más profundos." },
  ],
  "lordran": [
    { name: "Gárgolas de Campana", type: "Constructo", threat: "Alto", note: "Guardianas aladas de los tejados y santuarios antiguos." },
    { name: "Caballeros Negros", type: "No-muerto", threat: "Alto", note: "Guerreros calcinados que vagan por los pasos montañosos." },
    { name: "Dracos de los Valles", type: "Dragón", threat: "Alto", note: "Dragones menores eléctricos que dominan los desfiladeros." },
  ],
  "lothric/lordran": [
    { name: "Caballeros de Lothric", type: "No-muerto", threat: "Alto", note: "Custodian las fortalezas fronterizas entre ambos reinos." },
    { name: "Gárgolas y Dracos", type: "Dragón", threat: "Alto", note: "Surcan las cordilleras al norte de Kaliria." },
  ],
  "anor londo": [
    { name: "Caballeros Plateados", type: "Constructo", threat: "Alto", note: "Arqueros y lanceros apostados en los arbotantes dorados." },
    { name: "Centinelas Gigantes", type: "Gigante", threat: "Alto", note: "Colosos acorazados que guardan la gran catedral." },
    { name: "Gárgolas de Anor Londo", type: "Constructo", threat: "Medio", note: "Emboscadores eléctricos en los puentes elevados." },
  ],
  "tribu mantis": [
    { name: "Guerreros Mantis", type: "Monstruosidad", threat: "Medio", note: "Ágiles duelistas de garras afiladas que protegen su territorio." },
    { name: "Señores Mantis", type: "Jefe", threat: "Jefe", note: "Líderes marciales de la tribu que ponen a prueba a los intrusos." },
    { name: "Acechadores del Espinar", type: "Bestia", threat: "Bajo", note: "Insectoides camuflados en la maleza húmeda." },
  ],
  "arboleda de aldrivan": [
    { name: "Guardianes Arbóreos", type: "Elemental", threat: "Alto", note: "Árboles animados que castigan a quienes profanan el claro." },
    { name: "Lobos Sombríos", type: "Bestia", threat: "Medio", note: "Depredadores silenciosos de los senderos boscosos." },
    { name: "Spriggans del Claro", type: "Feérico", threat: "Medio", note: "Espíritus territoriales vinculados a la savia antigua." },
  ],
  "palacio elfico": [
    { name: "Sujetos de Prueba Desbocados", type: "Aberración", threat: "Alto", note: "Experimentos arcanos liberados tras la maldición del rey Elyndar." },
    { name: "Constructos de Madera Viva", type: "Constructo", threat: "Alto", note: "Servidores corrompidos por la Primordial de la Vida." },
    { name: "Anomalías de Magia Natural", type: "Elemental", threat: "Medio", note: "Chispas elementales inestables que recorren las galerías." },
  ],
  "siramar": [
    { name: "Sujetos de Prueba del Palacio", type: "Aberración", threat: "Alto", note: "Criaturas mutadas que escaparon de los laboratorios élficos." },
    { name: "Ents Corruptos", type: "Elemental", threat: "Alto", note: "Raíces y cortezas animadas por la magia natural desestabilizada." },
  ],
  "camelot": [
    { name: "Bestias de los Bosques Reales", type: "Bestia", threat: "Bajo", note: "Jabalíes gigantes y lobos en las afueras del reino." },
    { name: "Caballeros Errantes Malditos", type: "No-muerto", threat: "Medio", note: "Duelistas espectrales que retan a viajeros en los cruces." },
  ],
  "svartalnheim": [
    { name: "Autómatas de Forja Enana", type: "Constructo", threat: "Alto", note: "Máquinas rúnicas antiguas que protegen las cámaras subterráneas." },
    { name: "Gólems de Obsidiana", type: "Constructo", threat: "Alto", note: "Guardianes minerales de las vetas profundas." },
    { name: "Bestias de las Cavernas", type: "Bestia", threat: "Medio", note: "Acechadores ciegos adaptados a las galerías de piedra." },
  ],
  "gran reino enano de thorin": [
    { name: "Autómatas de Forja", type: "Constructo", threat: "Alto", note: "Defensores mecánicos de las bóvedas del reino enano." },
    { name: "Cultistas de la Luna Oscura", type: "Aberración", threat: "Alto", note: "Secta oculta en los niveles inferiores de Svartal." },
  ],
  "svartal": [
    { name: "Autómatas Rúnicos", type: "Constructo", threat: "Medio", note: "Patrullan los accesos a las forjas subterráneas." },
    { name: "Acechadores Subterráneos", type: "Monstruosidad", threat: "Medio", note: "Merodean los túneles que descienden a Svartal Inferior." },
  ],
  "svartal inferior": [
    { name: "Aberraciones de la Luna Oscura", type: "Aberración", threat: "Alto", note: "Entidades sombrías invocadas en las catacumbas." },
    { name: "Gólems de Piedra Negra", type: "Constructo", threat: "Alto", note: "Vigilan el camino hacia la Iglesia Luna Oscura." },
  ],
  "iglesia luna oscura svartal": [
    { name: "Sacerdotes de la Luna Oscura", type: "Aberración", threat: "Alto", note: "Ofician rituales prohibidos bajo el altar subterráneo." },
    { name: "Sombra Lunar", type: "Demonio", threat: "Jefe", note: "Presencia nocturna vinculada al santuario profano." },
  ],
  "glimmerstone": [
    { name: "Elementales de Gema", type: "Elemental", threat: "Alto", note: "Nacidos de las vetas de cristal y minerales preciosos." },
    { name: "Autómatas Enanos Antiguos", type: "Constructo", threat: "Medio", note: "Custodios pétreos de las antiguas galerías de Glimmerstone." },
  ],
  "laberinto de cristal": [
    { name: "Gólems de Cristal", type: "Constructo", threat: "Alto", note: "Cuerpos translúcidos que refractan la magia arcana." },
    { name: "Espejismos Vivientes", type: "Aberración", threat: "Medio", note: "Ilusiones letales que confunden a los exploradores en los pasillos." },
  ],
  "pico del archidragon": [
    { name: "Hombres-Serpiente", type: "Monstruosidad", threat: "Alto", note: "Guerreros y evocadores dracónicos que custodian la ascensión." },
    { name: "Guivernos Antiguos", type: "Dragón", threat: "Alto", note: "Surcan las nubes alrededor de las ruinas del pico." },
    { name: "Archidragón de la Tormenta", type: "Dragón", threat: "Jefe", note: "Soberano legendario de la arena en la cima del templo." },
  ],
  "sala de boss de astraea": [
    { name: "Garl Vinland", type: "Jefe", threat: "Jefe", note: "Guardián inquebrantable que defiende el paso hacia Astraea." },
    { name: "Bebés de la Plaga", type: "No-muerto", threat: "Medio", note: "Infestan las aguas corrompidas del fondo del santuario." },
  ],
  "ashina": [
    { name: "Samuráis Espectrales", type: "No-muerto", threat: "Alto", note: "Espadachines incansables de las fortalezas montañosas." },
    { name: "Ogros Encadenados", type: "Gigante", threat: "Alto", note: "Brutos de ojos rojos liberados en los pasos de Ashina." },
  ],
  "siwa": [
    { name: "Chacales de las Dunas", type: "Bestia", threat: "Bajo", note: "Manadas veloces del oasis y los riscos cercanos." },
    { name: "Guardianes de Tumba", type: "No-muerto", threat: "Medio", note: "Custodian las cámaras sepultadas bajo las arenas." },
  ],
  "el santa maria": [
    { name: "Sirenas y Arpías Marinas", type: "Monstruosidad", threat: "Medio", note: "Acechan la cubierta durante las travesías con niebla." },
    { name: "Tentáculos Abisales", type: "Bestia", threat: "Alto", note: "Bestias de las profundidades atraídas por la magia a bordo." },
  ],
};

const MONSTER_CATEGORIES = new Set([
  "Dragones",
  "Cromáticos",
  "Metálicos",
  "Gemáticos",
  "Bestias",
  "Antiguos",
  "Primordiales",
  "Gobernantes de planos",
]);

const MONSTER_CREATURE_TAGS = new Set([
  "Dragón",
  "Demonio",
  "No-muerto",
  "Elemental",
  "Bestia",
  "Aberración",
  "Constructo",
  "Gigante",
  "Monstruosidad",
  "Antiguo",
]);

function isAltDrangleicCreature(art: WikiCreatureLike): boolean {
  const t = norm(art.title || "");
  if (t.includes("gravatax") || t.includes("morgana") || t.includes("drangleic alternativ")) return true;
  const txt = norm(`${art.summary || ""} ${(art.content || "").slice(0, 1200)}`);
  return /drangleic\s+alternativ[oa]/.test(txt);
}

function cleanSnippet(raw: string, max = 92): string {
  const txt = (raw || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[*_#`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (txt.length <= max) return txt;
  return `${txt.slice(0, max - 1).trim()}…`;
}

export function getMonstersForMap(
  mapName: string,
  parentMapName: string | null,
  wikiArticles: WikiCreatureLike[]
): ZoneMonsterEntry[] {
  const mNorm = norm(mapName);
  const pNorm = parentMapName ? norm(parentMapName) : "";
  const isAltDrangleic = mNorm.includes("drangleic alternativo");
  const isRegularDrangleic = mNorm.includes("drangleic") && !isAltDrangleic;

  // Build quick lookup from normalized title -> wiki slug
  const slugByTitle = new Map<string, string>();
  for (const a of wikiArticles) {
    if (a.title && (a.slug || a.id)) {
      slugByTitle.set(norm(a.title), a.slug || a.id || "");
    }
  }

  const results: ZoneMonsterEntry[] = [];
  const seen = new Set<string>();

  const pushUnique = (entry: ZoneMonsterEntry) => {
    const key = norm(entry.name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const linkedSlug = entry.wikiSlug || slugByTitle.get(key);
    results.push({ ...entry, wikiSlug: linkedSlug });
  };

  // 1. Curated canonical bestiary for this exact map (or prefix like "pico del archidragon")
  let curated = ZONE_BESTIARY_CURATED[mNorm];
  if (!curated && mNorm.startsWith("pico del archidragon")) {
    curated = ZONE_BESTIARY_CURATED["pico del archidragon"];
  }
  if (!curated && pNorm) {
    curated = ZONE_BESTIARY_CURATED[pNorm];
  }
  if (curated) {
    for (const c of curated) {
      pushUnique(c);
    }
  }

  // 2. Enrich with real creature/dragon/boss articles from the wiki matching this zone
  for (const art of wikiArticles) {
    if (!art.title) continue;
    const cat = art.category || "";
    const criaturas = art.filters?.criatura || [];
    const isCreatureArticle =
      MONSTER_CATEGORIES.has(cat) ||
      (cat !== "Lugares" &&
        cat !== "Planos" &&
        cat !== "Eventos" &&
        cat !== "Objetos" &&
        cat !== "Magias" &&
        cat !== "Religiones" &&
        cat !== "Clases" &&
        cat !== "Asentamientos" &&
        cat !== "Reinos" &&
        cat !== "Mazmorras" &&
        cat !== "Familias" &&
        cat !== "Organizaciones" &&
        cat !== "Personajes" &&
        criaturas.some((c) => MONSTER_CREATURE_TAGS.has(c)));

    if (!isCreatureArticle) continue;
    if (isRegularDrangleic && isAltDrangleicCreature(art)) continue;

    const continents = (art.filters?.continente || []).map(norm);
    const planes = (art.filters?.plano || []).map(norm);
    const textNorm = norm(`${art.title} ${art.summary || ""} ${(art.content || "").slice(0, 900)}`);

    const matchesMap =
      (mNorm.length >= 5 && textNorm.includes(mNorm)) ||
      continents.includes(mNorm) ||
      planes.includes(mNorm) ||
      (isAltDrangleic && isAltDrangleicCreature(art));

    if (matchesMap) {
      const primaryType =
        criaturas.find((c) => MONSTER_CREATURE_TAGS.has(c)) ||
        (cat === "Cromáticos" || cat === "Metálicos" || cat === "Gemáticos" || cat === "Dragones"
          ? "Dragón"
          : cat || "Criatura");
      const threat: ThreatTier =
        primaryType === "Dragón" || cat === "Primordiales" || cat === "Gobernantes de planos" || cat === "Antiguos"
          ? "Jefe"
          : "Alto";

      pushUnique({
        name: art.title,
        type: primaryType,
        threat,
        note: cleanSnippet(art.summary || art.content || `Criatura registrada en ${mapName}.`),
        wikiSlug: art.slug || art.id,
      });
    }

    if (results.length >= 6) break;
  }

  return results.slice(0, 6);
}
