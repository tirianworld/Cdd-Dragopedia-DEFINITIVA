// Complete typed data & formulas ported (and bug-fixed) from Unity "caldo de dragon app v8"

export interface CaldoClassSpec {
  id: string;
  name: string;
  hpBaseLevel1: number;
  hpInc1to10: number;
  hpInc11to20: number;
  casterType: "full" | "half" | "pact" | "none";
}

export const CALDO_CLASSES: CaldoClassSpec[] = [
  { id: "barbaro", name: "Bárbaro", hpBaseLevel1: 20, hpInc1to10: 10, hpInc11to20: 15, casterType: "none" },
  { id: "bardo", name: "Bardo", hpBaseLevel1: 10, hpInc1to10: 5, hpInc11to20: 7, casterType: "full" },
  { id: "brujo", name: "Brujo", hpBaseLevel1: 12, hpInc1to10: 6, hpInc11to20: 8, casterType: "pact" },
  { id: "clerigo", name: "Clérigo", hpBaseLevel1: 12, hpInc1to10: 6, hpInc11to20: 8, casterType: "full" },
  { id: "druida", name: "Druida", hpBaseLevel1: 11, hpInc1to10: 6, hpInc11to20: 8, casterType: "full" },
  { id: "explorador", name: "Explorador", hpBaseLevel1: 11, hpInc1to10: 5, hpInc11to20: 7, casterType: "half" },
  { id: "guerrero", name: "Guerrero", hpBaseLevel1: 18, hpInc1to10: 8, hpInc11to20: 12, casterType: "none" },
  { id: "hechicero", name: "Hechicero", hpBaseLevel1: 10, hpInc1to10: 5, hpInc11to20: 7, casterType: "full" },
  { id: "mago", name: "Mago", hpBaseLevel1: 12, hpInc1to10: 6, hpInc11to20: 8, casterType: "full" },
  { id: "monje", name: "Monje", hpBaseLevel1: 15, hpInc1to10: 7, hpInc11to20: 10, casterType: "none" },
  { id: "paladin", name: "Paladín", hpBaseLevel1: 16, hpInc1to10: 8, hpInc11to20: 12, casterType: "half" },
  { id: "picaro", name: "Pícaro", hpBaseLevel1: 12, hpInc1to10: 5, hpInc11to20: 7, casterType: "none" },
  { id: "bloodhunter", name: "Bloodhunter", hpBaseLevel1: 16, hpInc1to10: 8, hpInc11to20: 12, casterType: "none" },
  { id: "shaman", name: "Shaman", hpBaseLevel1: 13, hpInc1to10: 5, hpInc11to20: 7, casterType: "full" },
  { id: "blackguard", name: "Blackguard", hpBaseLevel1: 19, hpInc1to10: 9, hpInc11to20: 13, casterType: "half" },
  { id: "artificiero", name: "Artificiero", hpBaseLevel1: 11, hpInc1to10: 5, hpInc11to20: 7, casterType: "half" },
];

const FULL_CASTER_SLOTS: number[][] = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const HALF_CASTER_SLOTS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
];

const PACT_CASTER_SLOTS: number[][] = [
  [1, 0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 2, 0, 0, 0, 0, 0, 0, 0],
  [0, 2, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 2, 0, 0, 0, 0, 0, 0],
  [0, 0, 2, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 2, 0, 0, 0, 0],
  [0, 0, 0, 0, 2, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
];

export function calculateClassHp(classId: string, level: number, extraHp = 0): { totalHp: number; dangerZone: number } {
  const clampedLevel = Math.max(1, Math.min(20, Math.floor(level) || 1));
  const cls = CALDO_CLASSES.find((c) => c.id === classId) || CALDO_CLASSES[0];
  let baseHp: number;
  if (clampedLevel <= 10) {
    baseHp = cls.hpBaseLevel1 + cls.hpInc1to10 * (clampedLevel - 1);
  } else {
    const level10Hp = cls.hpBaseLevel1 + cls.hpInc1to10 * 9;
    baseHp = level10Hp + cls.hpInc11to20 * (clampedLevel - 10);
  }
  const totalHp = Math.max(1, baseHp + (Math.floor(extraHp) || 0));
  const dangerZone = Math.round(totalHp * 0.2);
  return { totalHp, dangerZone };
}

export function calculateClassSpellSlots(classId: string, level: number, extraSlots = 0): number[] {
  const idx = Math.max(0, Math.min(19, (Math.floor(level) || 1) - 1));
  const cls = CALDO_CLASSES.find((c) => c.id === classId);
  if (!cls || cls.casterType === "none") return [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const base =
    cls.casterType === "full"
      ? FULL_CASTER_SLOTS[idx]
      : cls.casterType === "half"
      ? HALF_CASTER_SLOTS[idx]
      : PACT_CASTER_SLOTS[idx];
  const bonus = Math.max(0, Math.floor(extraSlots) || 0);
  return base.map((v, i) => (i === 0 && v > 0 ? v + bonus : v));
}

export interface CaldoCampaign {
  id: "consejo_omega" | "doce_marcas" | "fin_del_mundo";
  name: string;
  continent: string;
  accent: string;
}

export const CALDO_CAMPAIGNS: CaldoCampaign[] = [
  { id: "consejo_omega", name: "El Resurgir del Consejo Omega", continent: "Aeros", accent: "#38bdf8" },
  { id: "doce_marcas", name: "Las Doce Marcas", continent: "Kaliria", accent: "#d4a853" },
  { id: "fin_del_mundo", name: "En el Fin del Mundo", continent: "Avalon", accent: "#34d399" },
];

export interface CaldoCharacterProfile {
  id: string;
  heroName: string;
  playerName: string;
  classId: string;
  level: number;
  maxHp: number;
  currentHp: number;
  extraHp: number;
  gold: number;
  isKo: boolean;
  isGm?: boolean;
  coinCode?: string;
  accent: string;
  kaironGauge?: number;
  spentSlots: number[];
  inventory: Array<{
    id: string;
    name: string;
    qty: number;
    notes?: string;
    imageDataUrl?: string;
  }>;
}

export const DEFAULT_CHARACTERS: CaldoCharacterProfile[] = [
  {
    id: "raxxar",
    heroName: "Raxxar",
    playerName: "Aníbal",
    classId: "barbaro",
    level: 5,
    maxHp: 60,
    currentHp: 60,
    extraHp: 0,
    gold: 150,
    isKo: false,
    coinCode: "3476",
    accent: "#ef4444",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-1", name: "Hacha de guerra", qty: 1, notes: "Arma principal" }],
  },
  {
    id: "prometeo",
    heroName: "Prometeo",
    playerName: "Pablo",
    classId: "hechicero",
    level: 5,
    maxHp: 30,
    currentHp: 30,
    extraHp: 0,
    gold: 120,
    isKo: false,
    coinCode: "9758",
    accent: "#f97316",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-2", name: "Foco arcano", qty: 1, notes: "Canalizador" }],
  },
  {
    id: "kairon",
    heroName: "Kairon",
    playerName: "Armando",
    classId: "bloodhunter",
    level: 5,
    maxHp: 48,
    currentHp: 48,
    extraHp: 0,
    gold: 140,
    isKo: false,
    coinCode: "4573",
    accent: "#a855f7",
    kaironGauge: 5,
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-3", name: "Espada rúnica", qty: 1, notes: "Especial de Kairon" }],
  },
  {
    id: "barlem",
    heroName: "Barlem",
    playerName: "Rubén",
    classId: "bardo",
    level: 5,
    maxHp: 30,
    currentHp: 30,
    extraHp: 0,
    gold: 160,
    isKo: false,
    coinCode: "2695",
    accent: "#eab308",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-4", name: "Laúd de viaje", qty: 1, notes: "Instrumento musical" }],
  },
  {
    id: "ragnavaldr",
    heroName: "Ragnavaldr",
    playerName: "Chispo",
    classId: "guerrero",
    level: 5,
    maxHp: 50,
    currentHp: 50,
    extraHp: 0,
    gold: 135,
    isKo: false,
    coinCode: "4023",
    accent: "#38bdf8",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-5", name: "Espadón del norte", qty: 1, notes: "Acero forjado" }],
  },
  {
    id: "almafellas",
    heroName: "Alma Fellas",
    playerName: "Samuel",
    classId: "paladin",
    level: 5,
    maxHp: 48,
    currentHp: 48,
    extraHp: 0,
    gold: 110,
    isKo: false,
    coinCode: "8568",
    accent: "#10b981",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-6", name: "Escudo sagrado", qty: 1, notes: "Emblema solar" }],
  },
  {
    id: "pepeloux",
    heroName: "Pepe Loux (GM)",
    playerName: "Jaime",
    classId: "mago",
    level: 10,
    maxHp: 66,
    currentHp: 66,
    extraHp: 0,
    gold: 999,
    isKo: false,
    isGm: true,
    coinCode: "1987",
    accent: "#d4a853",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [{ id: "inv-7", name: "Grimorio del Director", qty: 1, notes: "Acceso GM" }],
  },
  {
    id: "yaiza",
    heroName: "Yaiza",
    playerName: "Yaiza",
    classId: "druida",
    level: 5,
    maxHp: 35,
    currentHp: 35,
    extraHp: 0,
    gold: 100,
    isKo: false,
    accent: "#22c55e",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [],
  },
  {
    id: "morthul",
    heroName: "Morthul",
    playerName: "Jorge",
    classId: "brujo",
    level: 5,
    maxHp: 36,
    currentHp: 36,
    extraHp: 0,
    gold: 100,
    isKo: false,
    accent: "#8b5cf6",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [],
  },
  {
    id: "mongraal",
    heroName: "Mongraal",
    playerName: "Isma",
    classId: "picaro",
    level: 5,
    maxHp: 32,
    currentHp: 32,
    extraHp: 0,
    gold: 100,
    isKo: false,
    accent: "#64748b",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [],
  },
  {
    id: "stariarx",
    heroName: "Stariarx",
    playerName: "Xenia",
    classId: "clerigo",
    level: 5,
    maxHp: 36,
    currentHp: 36,
    extraHp: 0,
    gold: 100,
    isKo: false,
    accent: "#ec4899",
    spentSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    inventory: [],
  },
];

export interface ArmorSpec {
  type: string;
  material: string;
  lightnessBonus: number;
  resistanceBonus: number;
}

export const ARMOR_MATRIX: ArmorSpec[] = [
  { type: "Ligera", material: "Cuero", lightnessBonus: 3, resistanceBonus: 1 },
  { type: "Ligera", material: "Mithril", lightnessBonus: 5, resistanceBonus: 3 },
  { type: "Ligera", material: "Escamas de Dragón", lightnessBonus: 4, resistanceBonus: 4 },
  { type: "Media", material: "Hierro", lightnessBonus: 1, resistanceBonus: 3 },
  { type: "Media", material: "Acero", lightnessBonus: 2, resistanceBonus: 4 },
  { type: "Media", material: "Mithril", lightnessBonus: 4, resistanceBonus: 4 },
  { type: "Media", material: "Escamas de Dragón", lightnessBonus: 3, resistanceBonus: 5 },
  { type: "Pesada", material: "Acero", lightnessBonus: -1, resistanceBonus: 6 },
  { type: "Pesada", material: "Adamantita", lightnessBonus: 0, resistanceBonus: 8 },
  { type: "Pesada", material: "Obsidiana", lightnessBonus: -2, resistanceBonus: 7 },
  { type: "Pesada", material: "Escamas de Dragón", lightnessBonus: 1, resistanceBonus: 7 },
  { type: "Escudo", material: "Madera reforzada", lightnessBonus: 2, resistanceBonus: 2 },
  { type: "Escudo", material: "Acero", lightnessBonus: 1, resistanceBonus: 3 },
  { type: "Escudo", material: "Adamantita", lightnessBonus: 0, resistanceBonus: 4 },
];

export interface CosmeticItem {
  id: string;
  category: "logo" | "fondo" | "heroes";
  name: string;
  cost: number;
  accent: string;
  bgGradient: string;
  defaultOwned?: boolean;
}

export const SHOP_COSMETICS: CosmeticItem[] = [
  // Emblemas / Logos
  { id: "logo_default", category: "logo", name: "Caldo de Dragón (Clásico)", cost: 0, accent: "#2dd4bf", bgGradient: "", defaultOwned: true },
  { id: "logo_baron", category: "logo", name: "Emblema del Barón", cost: 1, accent: "#ef4444", bgGradient: "" },
  { id: "logo_omega", category: "logo", name: "Consejo Omega", cost: 1, accent: "#38bdf8", bgGradient: "" },
  { id: "logo_kairon", category: "logo", name: "Sello de Kairon", cost: 1, accent: "#a855f7", bgGradient: "" },
  { id: "logo_raxxar", category: "logo", name: "Furia de Raxxar", cost: 1, accent: "#f97316", bgGradient: "" },
  { id: "logo_reloj", category: "logo", name: "Reloj Astral", cost: 1, accent: "#d4a853", bgGradient: "" },
  { id: "logo_tribunal", category: "logo", name: "El Tribunal", cost: 1, accent: "#e2e8f0", bgGradient: "" },
  // Temas de Fondo
  { id: "fondo_default", category: "fondo", name: "Obsidiana Dragopedia", cost: 0, accent: "#2dd4bf", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(45,212,191,0.08), transparent 65%)", defaultOwned: true },
  { id: "fondo_baron", category: "fondo", name: "Carmesí del Barón", cost: 1, accent: "#ef4444", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(239,68,68,0.12), transparent 65%)" },
  { id: "fondo_omega", category: "fondo", name: "Cielo de Aeros (Omega)", cost: 1, accent: "#38bdf8", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(56,189,248,0.12), transparent 65%)" },
  { id: "fondo_kairon", category: "fondo", name: "Eclipse de Kairon", cost: 1, accent: "#a855f7", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(168,85,247,0.13), transparent 65%)" },
  { id: "fondo_raxxar", category: "fondo", name: "Forja de Raxxar", cost: 1, accent: "#f97316", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(249,115,22,0.12), transparent 65%)" },
  { id: "fondo_reloj", category: "fondo", name: "Oro del Reloj Astral", cost: 1, accent: "#d4a853", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(212,168,83,0.13), transparent 65%)" },
  { id: "fondo_tribunal", category: "fondo", name: "Mármol del Tribunal", cost: 1, accent: "#cbd5e1", bgGradient: "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(203,213,225,0.1), transparent 65%)" },
];

export interface QuickSpellEntry {
  id: string;
  name: string;
  level: string;
  castingTime: string;
  range: string;
  duration: string;
  damageType: string;
  description: string;
}

export const QUICK_COMBAT_SPELLS: QuickSpellEntry[] = [
  {
    id: "nube-dagas",
    name: "Nube de Dagas",
    level: "Conjuración · Nivel 2",
    castingTime: "1 acción",
    range: "60 pies (cubo de 5 pies)",
    duration: "Concentración, hasta 1 min",
    damageType: "Cortante (4d4)",
    description:
      "Llenas el aire con dagas giratorias en un cubo de 5 pies. Una criatura sufre 4d4 de daño cortante al entrar por primera vez o comenzar su turno allí. A niveles superiores (+2d4 por nivel sobre 2).",
  },
  {
    id: "inmovilizar-persona",
    name: "Inmovilizar Persona",
    level: "Encantamiento · Nivel 2",
    castingTime: "1 acción",
    range: "60 pies",
    duration: "Concentración, hasta 1 min",
    damageType: "Control (Paralizado)",
    description:
      "Elige un humanoide visible. Debe superar una salvación de Sabiduría o quedar paralizado. Al final de cada turno puede repetir la salvación. A niveles superiores afecta a 1 objetivo adicional por nivel.",
  },
  {
    id: "curar-heridas",
    name: "Curar Heridas",
    level: "Evocación · Nivel 1",
    castingTime: "1 acción",
    range: "Toque",
    duration: "Instantáneo",
    damageType: "Curación (1d8 + mod)",
    description:
      "Una criatura que toques recupera 1d8 + modificador de lanzamiento puntos de golpe. A niveles superiores suma +1d8 por espacio adicional.",
  },
  {
    id: "escudo",
    name: "Escudo",
    level: "Abjuración · Nivel 1",
    castingTime: "1 reacción",
    range: "Personal",
    duration: "1 asalto",
    damageType: "+5 CA",
    description:
      "Barrera invisible de fuerza mágica que otorga +5 a la CA hasta el inicio de tu siguiente turno y te protege contra Proyectil Mágico.",
  },
  {
    id: "bola-fuego",
    name: "Bola de Fuego",
    level: "Evocación · Nivel 3",
    castingTime: "1 acción",
    range: "150 pies (radio 20 pies)",
    duration: "Instantáneo",
    damageType: "Fuego (8d6)",
    description:
      "Un destello brillante estalla en una explosión de llamas. Salvación de Destreza para mitad de daño (8d6 fuego; +1d6 por nivel superior).",
  },
];
