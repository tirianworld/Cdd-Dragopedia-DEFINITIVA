// Procedural Fantasy Map Engine (Watabou Procgen Arcana style)
// Uses 100% real raster textures & illustrated sprite stamps from /images/forja/ (zero flat primitive placeholders!)

export type ForjaMode = "ciudad" | "aldea" | "mazmorra" | "reino";
export type ForjaSize = "small" | "medium" | "large";
export type ForjaTheme = "parchment" | "obsidian";

export interface ForjaConfig {
  mode: ForjaMode;
  seed: number;
  size: ForjaSize;
  theme: ForjaTheme;
  hasWalls: boolean;
  hasWater: boolean;
  showLabels: boolean;
  showAtmosphere: boolean;
}

export interface ForjaAssetMap {
  texOcean: HTMLImageElement;
  texParchment: HTMLImageElement;
  texGrass: HTMLImageElement;
  texCobble: HTMLImageElement;
  texDungeonStone: HTMLImageElement;
  citadel: HTMLImageElement;
  tower: HTMLImageElement;
  houseRed: HTMLImageElement;
  houseSlate: HTMLImageElement;
  cottage: HTMLImageElement;
  pine: HTMLImageElement;
  oak: HTMLImageElement;
  mountain: HTMLImageElement;
  compass: HTMLImageElement;
  stairs: HTMLImageElement;
  chest: HTMLImageElement;
  altar: HTMLImageElement;
  brazier: HTMLImageElement;
  cloud: HTMLImageElement;
}

const ASSET_URLS: Record<keyof ForjaAssetMap, string> = {
  texOcean: "/images/forja/tex_ocean.png",
  texParchment: "/images/forja/tex_parchment.png",
  texGrass: "/images/forja/tex_grass.png",
  texCobble: "/images/forja/tex_cobble.png",
  texDungeonStone: "/images/forja/tex_dungeon_stone.png",
  citadel: "/images/forja/stamp_citadel.png",
  tower: "/images/forja/stamp_tower.png",
  houseRed: "/images/forja/stamp_house_red.png",
  houseSlate: "/images/forja/stamp_house_slate.png",
  cottage: "/images/forja/stamp_cottage_thatch.png",
  pine: "/images/forja/stamp_pine_cluster.png",
  oak: "/images/forja/stamp_oak_cluster.png",
  mountain: "/images/forja/stamp_mountain.png",
  compass: "/images/forja/stamp_compass.png",
  stairs: "/images/forja/prop_stairs.png",
  chest: "/images/forja/prop_chest.png",
  altar: "/images/forja/prop_altar.png",
  brazier: "/images/forja/prop_brazier_flame.png",
  cloud: "/images/forja/prop_cloud.png",
};

let cachedAssetsPromise: Promise<ForjaAssetMap> | null = null;

export function loadForjaAssets(): Promise<ForjaAssetMap> {
  if (cachedAssetsPromise) return cachedAssetsPromise;
  cachedAssetsPromise = Promise.all(
    (Object.keys(ASSET_URLS) as Array<keyof ForjaAssetMap>).map(
      (key) =>
        new Promise<[keyof ForjaAssetMap, HTMLImageElement]>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve([key, img]);
          img.onerror = () => reject(new Error(`Failed loading ${ASSET_URLS[key]}`));
          img.src = ASSET_URLS[key];
        })
    )
  ).then((entries) => Object.fromEntries(entries) as unknown as ForjaAssetMap);
  return cachedAssetsPromise;
}

// Deterministic PRNG (Mulberry32)
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNoise2D(seed: number) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const hashVal = (x: number, y: number) => perm[(perm[x & 255] + (y & 255)) & 255] / 255;

  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = fade(x - xi);
    const yf = fade(y - yi);
    const v00 = hashVal(xi, yi);
    const v10 = hashVal(xi + 1, yi);
    const v01 = hashVal(xi, yi + 1);
    const v11 = hashVal(xi + 1, yi + 1);
    return lerp(lerp(v00, v10, xf), lerp(v01, v11, xf), yf);
  };
}

const FANTASY_PREFIXES = [
  "Val", "Dran", "Kael", "Aethel", "Thar", "Vael", "Sol", "Mor", "Eld", "Grim", "Loth", "Oakh", "Frost", "Silver",
];
const FANTASY_SUFFIXES = [
  "gard", "haven", "heim", "hold", "spire", "reach", "dale", "crest", "wick", "port", "mire", "thorn", "mere", "stone",
];

export function generateFantasyTitle(mode: ForjaMode, seed: number): string {
  const rand = mulberry32(seed + 1337);
  const base =
    FANTASY_PREFIXES[Math.floor(rand() * FANTASY_PREFIXES.length)] +
    FANTASY_SUFFIXES[Math.floor(rand() * FANTASY_SUFFIXES.length)];
  if (mode === "ciudad") return `Ciudad de ${base}`;
  if (mode === "aldea") return `Aldea de ${base}`;
  if (mode === "mazmorra") {
    const kinds = ["Cripta de", "Catacumbas de", "Bastión Hundido de", "Mazmorra de"];
    return `${kinds[Math.floor(rand() * kinds.length)]} ${base}`;
  }
  return `Reino de ${base}`;
}

function drawStamp(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle = 0,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (angle !== 0) ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawCartographicLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  theme: ForjaTheme,
  size = 13,
  isTitle = false
) {
  ctx.save();
  ctx.font = `${isTitle ? "700" : "600"} ${size}px "Cinzel", Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const metrics = ctx.measureText(text);
  const padX = isTitle ? 16 : 9;
  const padY = isTitle ? 7 : 4;
  const bw = metrics.width + padX * 2;
  const bh = size + padY * 2;

  ctx.fillStyle = theme === "obsidian" ? "rgba(7, 12, 22, 0.86)" : "rgba(246, 236, 212, 0.88)";
  ctx.strokeStyle = theme === "obsidian" ? "rgba(212, 168, 83, 0.55)" : "rgba(72, 50, 28, 0.55)";
  ctx.lineWidth = isTitle ? 1.4 : 1;
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, isTitle ? 8 : 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme === "obsidian" ? "#f5e6c4" : "#2b1d12";
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function applyThemeVignette(ctx: CanvasRenderingContext2D, W: number, H: number, theme: ForjaTheme) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
  if (theme === "obsidian") {
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(4,7,14,0.68)");
  } else {
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(42,26,12,0.34)");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Fine antique atlas border
  ctx.save();
  ctx.strokeStyle = theme === "obsidian" ? "rgba(212,168,83,0.32)" : "rgba(72,48,26,0.45)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = theme === "obsidian" ? "rgba(212,168,83,0.14)" : "rgba(72,48,26,0.22)";
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.restore();
}

function drawAtmosphereClouds(ctx: CanvasRenderingContext2D, assets: ForjaAssetMap, W: number, H: number, rand: () => number) {
  const spots = [
    [95, 70, 240, 130, 0.28],
    [W - 110, 85, 250, 135, 0.26],
    [120, H - 75, 260, 140, 0.25],
    [W - 130, H - 85, 230, 125, 0.24],
  ];
  for (const [x, y, w, h, a] of spots) {
    drawStamp(ctx, assets.cloud, x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 30, w, h, (rand() - 0.5) * 0.2, a);
  }
}

// =========================================================================
// 1. CIUDAD MEDIEVAL (Watabou Medieval Fantasy City Generator with real assets)
// =========================================================================
function renderCity(ctx: CanvasRenderingContext2D, assets: ForjaAssetMap, cfg: ForjaConfig, W: number, H: number) {
  const rand = mulberry32(cfg.seed);
  const cx = W * 0.5;
  const cy = H * 0.52;
  const scale = cfg.size === "small" ? 0.76 : cfg.size === "large" ? 1.12 : 0.94;
  const cityR = Math.min(W, H) * 0.33 * scale;

  // Textured countryside ground (real Dragopedia grass + parchment blend)
  const grassPat = ctx.createPattern(assets.texGrass, "repeat");
  const parchPat = ctx.createPattern(assets.texParchment, "repeat");
  const cobblePat = ctx.createPattern(assets.texCobble, "repeat");
  const oceanPat = ctx.createPattern(assets.texOcean, "repeat");

  if (grassPat) {
    ctx.fillStyle = grassPat;
    ctx.fillRect(0, 0, W, H);
  }
  if (parchPat) {
    ctx.save();
    ctx.globalAlpha = cfg.theme === "obsidian" ? 0.22 : 0.42;
    ctx.fillStyle = parchPat;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (cfg.theme === "obsidian") {
    ctx.fillStyle = "rgba(8, 13, 24, 0.52)";
    ctx.fillRect(0, 0, W, H);
  }

  // Optional meandering river carved across the city
  const riverPts: Array<{ x: number; y: number }> = [];
  if (cfg.hasWater) {
    const startY = H * (0.2 + rand() * 0.2);
    const endY = H * (0.65 + rand() * 0.2);
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = -40 + (W + 80) * t;
      const y = startY + (endY - startY) * t + Math.sin(t * Math.PI * 2.2 + rand() * 0.6) * 58;
      riverPts.push({ x, y });
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Pale shoreline ripples
    ctx.beginPath();
    riverPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = "rgba(186, 224, 246, 0.38)";
    ctx.lineWidth = 64;
    ctx.stroke();
    // River water textured with real ocean pattern
    ctx.strokeStyle = oceanPat || "#285884";
    ctx.lineWidth = 50;
    ctx.stroke();
    ctx.restore();
  }

  const nearRiver = (x: number, y: number, pad = 42) =>
    riverPts.some((rp) => Math.hypot(rp.x - x, rp.y - y) < pad);

  // Polygonal city footprint
  const sides = cfg.size === "small" ? 7 : cfg.size === "large" ? 11 : 9;
  const wallVerts: Array<{ x: number; y: number; ang: number }> = [];
  for (let i = 0; i < sides; i++) {
    const ang = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const rad = cityR * (0.86 + rand() * 0.26);
    wallVerts.push({ x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad, ang });
  }

  // Fill city interior with real cobblestone street texture
  ctx.save();
  ctx.beginPath();
  wallVerts.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
  ctx.closePath();
  ctx.fillStyle = cobblePat || "#8d8272";
  ctx.fill();
  if (cfg.theme === "obsidian") {
    ctx.fillStyle = "rgba(10, 15, 26, 0.45)";
    ctx.fill();
  }
  ctx.restore();

  // Radial roads going outward through gates
  const gates = [0, Math.floor(sides / 3), Math.floor((2 * sides) / 3)];
  ctx.save();
  ctx.strokeStyle = cfg.theme === "obsidian" ? "rgba(212, 185, 134, 0.45)" : "rgba(218, 198, 158, 0.8)";
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  for (const gIdx of gates) {
    const gv = wallVerts[gIdx];
    const outX = cx + Math.cos(gv.ang) * (W * 0.75);
    const outY = cy + Math.sin(gv.ang) * (H * 0.75);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(gv.x, gv.y);
    ctx.lineTo(outX, outY);
    ctx.stroke();
  }
  ctx.restore();

  // Outer forests using real pine & oak cluster stamps
  const forestCount = cfg.size === "small" ? 26 : cfg.size === "large" ? 42 : 34;
  for (let i = 0; i < forestCount; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = cityR * (1.26 + rand() * 0.85);
    const fx = cx + Math.cos(ang) * dist;
    const fy = cy + Math.sin(ang) * dist;
    if (fx < 30 || fx > W - 30 || fy < 30 || fy > H - 30) continue;
    if (nearRiver(fx, fy, 46)) continue;
    const img = rand() > 0.42 ? assets.pine : assets.oak;
    const s = 54 + rand() * 38;
    drawStamp(ctx, img, fx, fy, s, s, rand() * Math.PI * 2);
  }

  // Place illustrated medieval buildings inside districts (non-overlapping rings)
  const placed: Array<{ x: number; y: number; r: number }> = [];
  const citadelX = cx - cityR * 0.24;
  const citadelY = cy - cityR * 0.18;
  placed.push({ x: citadelX, y: citadelY, r: 58 });
  // Central market plaza keep clear
  placed.push({ x: cx + cityR * 0.1, y: cy + cityR * 0.08, r: 34 });

  const buildingAttempts = cfg.size === "small" ? 130 : cfg.size === "large" ? 260 : 190;
  for (let i = 0; i < buildingAttempts; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (cityR * 0.8);
    const bx = cx + Math.cos(ang) * rad;
    const by = cy + Math.sin(ang) * rad;
    if (nearRiver(bx, by, 38)) continue;
    const bw = 34 + rand() * 18;
    const bh = bw * 0.75;
    const br = bw * 0.44;
    if (placed.some((p) => Math.hypot(p.x - bx, p.y - by) < p.r + br)) continue;
    placed.push({ x: bx, y: by, r: br });
    const roll = rand();
    const img = roll < 0.48 ? assets.houseRed : roll < 0.82 ? assets.houseSlate : assets.cottage;
    drawStamp(ctx, img, bx, by, bw, bh, ang + Math.PI / 2 + (rand() - 0.5) * 0.35);
  }

  // Stamp majestic Citadel
  drawStamp(ctx, assets.citadel, citadelX, citadelY, 108, 108, (rand() - 0.5) * 0.25);

  // Fortified Stone Walls + Watchtower Stamps at every vertex
  if (cfg.hasWalls) {
    ctx.save();
    ctx.beginPath();
    wallVerts.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
    ctx.closePath();
    ctx.strokeStyle = "#1a1714";
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = "#9b958c";
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < wallVerts.length; i++) {
      const v = wallVerts[i];
      const isGate = gates.includes(i);
      const sz = isGate ? 38 : 28;
      drawStamp(ctx, assets.tower, v.x, v.y, sz, sz);
    }
  }

  // Labels
  if (cfg.showLabels) {
    drawCartographicLabel(ctx, generateFantasyTitle("ciudad", cfg.seed), cx, 50, cfg.theme, 16, true);
    drawCartographicLabel(ctx, "Ciudadela", citadelX, citadelY + 62, cfg.theme, 10);
    drawCartographicLabel(ctx, "Plaza del Mercado", cx + cityR * 0.1, cy + cityR * 0.08, cfg.theme, 10);
    if (cfg.hasWater) {
      drawCartographicLabel(ctx, "Barrio Fluvial", cx + cityR * 0.35, cy + cityR * 0.45, cfg.theme, 10);
    }
  }

  drawStamp(ctx, assets.compass, W - 78, H - 78, 88, 88, 0, 0.92);
  if (cfg.showAtmosphere) drawAtmosphereClouds(ctx, assets, W, H, rand);
  applyThemeVignette(ctx, W, H, cfg.theme);
}

// =========================================================================
// 2. ALDEA RURAL (Watabou Village Generator with real cottage & tree assets)
// =========================================================================
function renderVillage(ctx: CanvasRenderingContext2D, assets: ForjaAssetMap, cfg: ForjaConfig, W: number, H: number) {
  const rand = mulberry32(cfg.seed);
  const cx = W * 0.5;
  const cy = H * 0.52;

  const grassPat = ctx.createPattern(assets.texGrass, "repeat");
  const parchPat = ctx.createPattern(assets.texParchment, "repeat");
  const oceanPat = ctx.createPattern(assets.texOcean, "repeat");

  if (grassPat) {
    ctx.fillStyle = grassPat;
    ctx.fillRect(0, 0, W, H);
  }
  if (parchPat) {
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = parchPat;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (cfg.theme === "obsidian") {
    ctx.fillStyle = "rgba(8, 13, 24, 0.5)";
    ctx.fillRect(0, 0, W, H);
  }

  // Winding country crossroads
  ctx.save();
  ctx.strokeStyle = cfg.theme === "obsidian" ? "rgba(196, 168, 118, 0.42)" : "rgba(214, 192, 146, 0.85)";
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, cy + (rand() - 0.5) * 140);
  ctx.quadraticCurveTo(cx, cy - 30, W, cy + (rand() - 0.5) * 140);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + (rand() - 0.5) * 120, 0);
  ctx.quadraticCurveTo(cx + 25, cy, cx + (rand() - 0.5) * 150, H);
  ctx.stroke();
  ctx.restore();

  // Optional brook
  if (cfg.hasWater) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W * 0.12, H);
    ctx.quadraticCurveTo(W * 0.34, H * 0.62, W * 0.22, 0);
    ctx.strokeStyle = "rgba(186, 224, 246, 0.35)";
    ctx.lineWidth = 42;
    ctx.stroke();
    ctx.strokeStyle = oceanPat || "#285884";
    ctx.lineWidth = 30;
    ctx.stroke();
    ctx.restore();
  }

  // Scattered cottages & central tavern
  const placed: Array<{ x: number; y: number; r: number }> = [{ x: cx, y: cy, r: 44 }];
  drawStamp(ctx, assets.houseRed, cx, cy, 68, 52, (rand() - 0.5) * 0.4);

  const count = cfg.size === "small" ? 16 : cfg.size === "large" ? 38 : 26;
  for (let i = 0; i < count * 4 && placed.length < count; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 62 + Math.sqrt(rand()) * (Math.min(W, H) * 0.32);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    if (x < 70 || x > W - 70 || y < 75 || y > H - 70) continue;
    const w = 44 + rand() * 18;
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + w * 0.55)) continue;
    placed.push({ x, y, r: w * 0.52 });
    const img = rand() < 0.72 ? assets.cottage : assets.houseRed;
    drawStamp(ctx, img, x, y, w, w * 0.75, rand() * Math.PI * 2);
  }

  // Surrounding woods (pine & oak clusters)
  const trees = cfg.size === "small" ? 34 : cfg.size === "large" ? 56 : 44;
  for (let i = 0; i < trees; i++) {
    const x = 35 + rand() * (W - 70);
    const y = 35 + rand() * (H - 70);
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 36)) continue;
    const s = 54 + rand() * 44;
    drawStamp(ctx, rand() > 0.45 ? assets.oak : assets.pine, x, y, s, s, rand() * Math.PI * 2);
  }

  if (cfg.showLabels) {
    drawCartographicLabel(ctx, generateFantasyTitle("aldea", cfg.seed), cx, 50, cfg.theme, 16, true);
    drawCartographicLabel(ctx, "Posada Central", cx, cy + 40, cfg.theme, 10);
  }

  drawStamp(ctx, assets.compass, W - 78, H - 78, 84, 84, 0, 0.9);
  if (cfg.showAtmosphere) drawAtmosphereClouds(ctx, assets, W, H, rand);
  applyThemeVignette(ctx, W, H, cfg.theme);
}

// =========================================================================
// 3. MAZMORRA (Watabou One Page Dungeon with stone tiles & real RPG props)
// =========================================================================
function renderDungeon(ctx: CanvasRenderingContext2D, assets: ForjaAssetMap, cfg: ForjaConfig, W: number, H: number) {
  const rand = mulberry32(cfg.seed);
  const stonePat = ctx.createPattern(assets.texDungeonStone, "repeat");

  // Deep cavern surround
  ctx.fillStyle = cfg.theme === "obsidian" ? "#070a12" : "#1f1b18";
  ctx.fillRect(0, 0, W, H);

  interface Room {
    x: number;
    y: number;
    w: number;
    h: number;
    cx: number;
    cy: number;
  }

  const targetRooms = cfg.size === "small" ? 6 : cfg.size === "large" ? 13 : 9;
  const rooms: Room[] = [];
  for (let attempt = 0; attempt < 260 && rooms.length < targetRooms; attempt++) {
    const w = 96 + Math.floor(rand() * 110);
    const h = 84 + Math.floor(rand() * 96);
    const x = 64 + Math.floor(rand() * (W - w - 128));
    const y = 84 + Math.floor(rand() * (H - h - 150));
    const overlaps = rooms.some(
      (r) => x < r.x + r.w + 26 && x + w + 26 > r.x && y < r.y + r.h + 26 && y + h + 26 > r.y
    );
    if (!overlaps) {
      rooms.push({ x, y, w, h, cx: x + w / 2, cy: y + h / 2 });
    }
  }

  // Draw corridors first (textured with real stone masonry)
  ctx.save();
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1];
    const b = rooms[i];
    // Dark wall outline
    ctx.strokeStyle = "#03050a";
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(a.cx, a.cy);
    ctx.lineTo(b.cx, a.cy);
    ctx.lineTo(b.cx, b.cy);
    ctx.stroke();

    // Stone floor
    ctx.strokeStyle = stonePat || "#4b5260";
    ctx.lineWidth = 26;
    ctx.stroke();
  }
  ctx.restore();

  // Draw rooms with textured dungeon stone & crisp walls
  for (const r of rooms) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = stonePat || "#4b5260";
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.restore();

    // Subtle tactical 5ft grid inside each room
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 1;
    const step = 24;
    for (let gx = r.x + step; gx < r.x + r.w; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, r.y);
      ctx.lineTo(gx, r.y + r.h);
      ctx.stroke();
    }
    for (let gy = r.y + step; gy < r.y + r.h; gy += step) {
      ctx.beginPath();
      ctx.moveTo(r.x, gy);
      ctx.lineTo(r.x + r.w, gy);
      ctx.stroke();
    }
    // Crisp stone room wall border
    ctx.strokeStyle = cfg.theme === "obsidian" ? "#cbd5e1" : "#d4a853";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  // Stamp real dungeon props: entrance stairs, boss altar, treasure chests, glowing braziers!
  rooms.forEach((r, idx) => {
    if (idx === 0) {
      drawStamp(ctx, assets.stairs, r.cx, r.cy, 54, 54);
    } else if (idx === rooms.length - 1) {
      // Boss / Ritual chamber with glowing altar & corner braziers
      drawStamp(ctx, assets.altar, r.cx, r.cy, 68, 68);
      for (const [bx, by] of [
        [r.x + 22, r.y + 22],
        [r.x + r.w - 22, r.y + 22],
        [r.x + 22, r.y + r.h - 22],
        [r.x + r.w - 22, r.y + r.h - 22],
      ]) {
        const g = ctx.createRadialGradient(bx, by, 2, bx, by, 34);
        g.addColorStop(0, "rgba(251, 146, 60, 0.45)");
        g.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, 34, 0, Math.PI * 2);
        ctx.fill();
        drawStamp(ctx, assets.brazier, bx, by, 26, 26);
      }
    } else if (idx % 3 === 1) {
      drawStamp(ctx, assets.chest, r.cx + (rand() - 0.5) * 20, r.cy, 40, 32, (rand() - 0.5) * 0.4);
    } else {
      const bx = r.cx;
      const by = r.cy;
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, 42);
      g.addColorStop(0, "rgba(251, 146, 60, 0.35)");
      g.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, 42, 0, Math.PI * 2);
      ctx.fill();
      drawStamp(ctx, assets.brazier, bx, by, 30, 30);
    }

    if (cfg.showLabels) {
      const label = idx === 0 ? "I · Entrada" : idx === rooms.length - 1 ? "Cámara del Jefe" : `Sala ${idx + 1}`;
      drawCartographicLabel(ctx, label, r.cx, r.y - 12, "obsidian", 9.5);
    }
  });

  if (cfg.showLabels) {
    drawCartographicLabel(ctx, generateFantasyTitle("mazmorra", cfg.seed), W / 2, 46, "obsidian", 16, true);
  }
  drawStamp(ctx, assets.compass, W - 74, H - 74, 80, 80, 0, 0.85);
  applyThemeVignette(ctx, W, H, "obsidian");
}

// =========================================================================
// 4. REINO / ISLA (Watabou Perilous Shores with real ocean, ripples & stamps)
// =========================================================================
function renderRealm(ctx: CanvasRenderingContext2D, assets: ForjaAssetMap, cfg: ForjaConfig, W: number, H: number) {
  const rand = mulberry32(cfg.seed);
  const noise = createNoise2D(cfg.seed);
  const oceanPat = ctx.createPattern(assets.texOcean, "repeat");
  const parchPat = ctx.createPattern(assets.texParchment, "repeat");

  // Textured ocean background
  ctx.fillStyle = oceanPat || "#245480";
  ctx.fillRect(0, 0, W, H);
  if (cfg.theme === "obsidian") {
    ctx.fillStyle = "rgba(6, 12, 24, 0.45)";
    ctx.fillRect(0, 0, W, H);
  }

  // Generate organic island contour using radial multi-octave noise
  const cx = W * 0.5;
  const cy = H * 0.52;
  const baseRx = W * (cfg.size === "small" ? 0.25 : cfg.size === "large" ? 0.37 : 0.32);
  const baseRy = H * (cfg.size === "small" ? 0.26 : cfg.size === "large" ? 0.38 : 0.33);
  const steps = 96;
  const coast: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    const nx = Math.cos(ang) * 1.4 + 3.2;
    const ny = Math.sin(ang) * 1.4 + 3.2;
    const n1 = noise(nx, ny);
    const n2 = noise(nx * 2.6, ny * 2.6) * 0.38;
    const radScale = 0.68 + (n1 * 0.52 + n2 * 0.28);
    coast.push({
      x: cx + Math.cos(ang) * baseRx * radScale,
      y: cy + Math.sin(ang) * baseRy * radScale,
    });
  }

  const traceCoast = (scaleFactor = 1) => {
    ctx.beginPath();
    coast.forEach((p, i) => {
      const px = cx + (p.x - cx) * scaleFactor;
      const py = cy + (p.y - cy) * scaleFactor;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  };

  // 3 pale-blue concentric coastline ripples (exact Mundo Conocido / Avalon style!)
  for (const [sf, alpha] of [
    [1.075, 0.22],
    [1.045, 0.34],
    [1.02, 0.48],
  ]) {
    ctx.save();
    traceCoast(sf);
    ctx.strokeStyle = `rgba(196, 228, 248, ${alpha})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Fill landmass with real parchment texture + sepia ink coastline
  ctx.save();
  traceCoast(1);
  ctx.fillStyle = parchPat || "#d9c298";
  ctx.fill();
  if (cfg.theme === "obsidian") {
    ctx.fillStyle = "rgba(18, 22, 32, 0.38)";
    ctx.fill();
  }
  ctx.strokeStyle = "#2c2016";
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Clip interior features to island
  ctx.clip();

  // Stamp mountains in northern/interior ridge
  const mCount = cfg.size === "small" ? 7 : cfg.size === "large" ? 16 : 11;
  const peaks: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < mCount; i++) {
    const mx = cx + (rand() - 0.5) * baseRx * 1.15;
    const my = cy - baseRy * 0.22 + (rand() - 0.5) * baseRy * 0.55;
    peaks.push({ x: mx, y: my });
    const mw = 86 + rand() * 36;
    drawStamp(ctx, assets.mountain, mx, my, mw, mw * 0.76);
  }

  // Optional river flowing from a peak to the sea
  if (cfg.hasWater && peaks.length > 0) {
    const p0 = peaks[0];
    ctx.save();
    ctx.strokeStyle = "#2a6999";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + 18);
    ctx.quadraticCurveTo(cx + (rand() - 0.5) * 90, cy + 40, cx + (rand() - 0.5) * baseRx * 0.8, cy + baseRy * 1.1);
    ctx.stroke();
    ctx.restore();
  }

  // Stamp forests (pine & oak clusters)
  const fCount = cfg.size === "small" ? 18 : cfg.size === "large" ? 36 : 26;
  for (let i = 0; i < fCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.76;
    const fx = cx + Math.cos(ang) * baseRx * rad;
    const fy = cy + Math.sin(ang) * baseRy * rad;
    if (peaks.some((p) => Math.hypot(p.x - fx, p.y - fy) < 50)) continue;
    const s = 54 + rand() * 34;
    drawStamp(ctx, rand() > 0.45 ? assets.pine : assets.oak, fx, fy, s, s, rand() * Math.PI * 2);
  }

  // Stamp Capital Citadel + Towns + Trade Roads
  const settlements: Array<{ x: number; y: number; name: string; isCapital: boolean }> = [
    { x: cx + (rand() - 0.5) * 40, y: cy + 25, name: generateFantasyTitle("reino", cfg.seed).replace("Reino de ", "Capital "), isCapital: true },
  ];
  const townCount = cfg.size === "small" ? 2 : cfg.size === "large" ? 5 : 3;
  for (let i = 0; i < townCount; i++) {
    const ang = (i / townCount) * Math.PI * 2 + rand() * 0.5;
    const tx = cx + Math.cos(ang) * baseRx * 0.52;
    const ty = cy + Math.sin(ang) * baseRy * 0.52;
    settlements.push({
      x: tx,
      y: ty,
      name: generateFantasyTitle("aldea", cfg.seed + (i + 1) * 77).replace("Aldea de ", ""),
      isCapital: false,
    });
  }

  // Dashed cartographic trade roads between capital and towns
  ctx.save();
  ctx.strokeStyle = cfg.theme === "obsidian" ? "rgba(229,193,116,0.75)" : "rgba(68,42,22,0.68)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  for (let i = 1; i < settlements.length; i++) {
    ctx.beginPath();
    ctx.moveTo(settlements[0].x, settlements[0].y);
    ctx.lineTo(settlements[i].x, settlements[i].y);
    ctx.stroke();
  }
  ctx.restore();

  for (const s of settlements) {
    if (s.isCapital) {
      drawStamp(ctx, assets.citadel, s.x, s.y, 76, 76);
    } else {
      drawStamp(ctx, rand() > 0.5 ? assets.houseRed : assets.cottage, s.x, s.y, 44, 34);
    }
  }
  ctx.restore();

  // Settlement & Realm Labels (unclipped so they stay razor sharp)
  if (cfg.showLabels) {
    drawCartographicLabel(ctx, generateFantasyTitle("reino", cfg.seed), cx, 50, cfg.theme, 16, true);
    for (const s of settlements) {
      drawCartographicLabel(ctx, s.name, s.x, s.y + (s.isCapital ? 46 : 26), cfg.theme, s.isCapital ? 11 : 9.5);
    }
  }

  drawStamp(ctx, assets.compass, W - 82, H - 82, 92, 92, 0, 0.94);
  if (cfg.showAtmosphere) drawAtmosphereClouds(ctx, assets, W, H, rand);
  applyThemeVignette(ctx, W, H, cfg.theme);
}

export function renderForjaMap(
  canvas: HTMLCanvasElement,
  assets: ForjaAssetMap,
  cfg: ForjaConfig
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  switch (cfg.mode) {
    case "ciudad":
      renderCity(ctx, assets, cfg, W, H);
      break;
    case "aldea":
      renderVillage(ctx, assets, cfg, W, H);
      break;
    case "mazmorra":
      renderDungeon(ctx, assets, cfg, W, H);
      break;
    case "reino":
    default:
      renderRealm(ctx, assets, cfg, W, H);
      break;
  }
}
