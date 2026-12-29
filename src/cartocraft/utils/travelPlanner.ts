import { Map as CartoMap, Marker } from "../types";

export type TravelMode = "auto" | "foot" | "horse" | "wagon" | "ship" | "air" | "portal";

export type MapScaleType =
  | "planar"
  | "world"
  | "continent"
  | "region"
  | "city"
  | "town"
  | "dungeon";

export interface MapScaleInfo {
  type: MapScaleType;
  label: string;
  widthKm: number;
  widthLabel: string;
}

export interface TravelPoint {
  x: number; // 0..100 %
  y: number; // 0..100 %
  label?: string;
}

export interface RoutePoint {
  x: number; // 0..100 %
  y: number; // 0..100 %
}

export interface TravelSegment {
  mode: Exclude<TravelMode, "auto">;
  label: string;
  duration: string;
  detail: string;
}

export interface RouteTerrainSpan {
  fromT: number; // 0..1 along polyline arc length
  toT: number;   // 0..1 along polyline arc length
  terrain: "land" | "water";
  mode: Exclude<TravelMode, "auto">;
}

export interface TravelEstimate {
  recommendedMode: Exclude<TravelMode, "auto">;
  recommendedLabel: string;
  estimatedTime: string;
  estimatedDistanceKm: number;
  distanceLabel?: string;
  isPlanar?: boolean;
  mapScale?: MapScaleInfo;
  avoidedWater?: boolean;
  isLandUnreachable?: boolean;
  summary: string;
  segments: TravelSegment[];
  hazards?: string;
  isAi?: boolean;
}

export interface TransportOption {
  id: TravelMode;
  label: string;
  shortLabel: string;
  speedKmPerDay: number;
}

export const TRANSPORT_OPTIONS: TransportOption[] = [
  { id: "auto", label: "IA Recomendado", shortLabel: "IA", speedKmPerDay: 0 },
  { id: "foot", label: "A pie", shortLabel: "A pie", speedKmPerDay: 38 },
  { id: "horse", label: "Caballo", shortLabel: "Caballo", speedKmPerDay: 75 },
  { id: "wagon", label: "Carreta", shortLabel: "Carreta", speedKmPerDay: 50 },
  { id: "ship", label: "Barco", shortLabel: "Barco", speedKmPerDay: 145 },
  { id: "air", label: "Aéreo / Montura", shortLabel: "Aéreo", speedKmPerDay: 260 },
  { id: "portal", label: "Portal mágico", shortLabel: "Portal", speedKmPerDay: 999999 },
];

export function formatDistance(km: number, isPlanar = false): string {
  if (isPlanar) return "Casi infinita (∞)";
  if (km < 1) {
    return `~${Math.max(10, Math.round(km * 1000)).toLocaleString("es-ES")} m`;
  }
  if (km < 10) {
    return `~${km.toFixed(1).replace(".", ",")} km`;
  }
  return `~${Math.round(km).toLocaleString("es-ES")} km`;
}

export function formatDurationFromHours(totalHours: number): string {
  if (totalHours <= 0.004) return "Menos de 1 min";
  const totalSeconds = Math.round(totalHours * 3600);
  if (totalSeconds < 90) return `${Math.max(15, totalSeconds)} seg`;
  if (totalHours < 1) return `${Math.max(1, Math.round(totalHours * 60))} min`;
  if (totalHours < 24) {
    const h = Math.floor(totalHours);
    const m = Math.round((totalHours - h) * 60);
    return m >= 5 ? `${h} h ${m} min` : `${h} h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = Math.round(totalHours % 24);
  if (days === 1 && remHours === 0) return "1 día";
  if (days >= 14) {
    const weeks = Math.floor(days / 7);
    const remDays = days % 7;
    return remDays > 0 ? `${weeks} sem y ${remDays} d (${days} d)` : `${weeks} semanas (${days} d)`;
  }
  return remHours > 0 ? `${days} d y ${remHours} h` : `${days} días`;
}

/**
 * Detect whether a map is a macro overview map of the planes themselves
 * (e.g. "Planos Interiores"), whose scale is virtually infinite.
 */
export function isPlanarMap(map: CartoMap | null): boolean {
  if (!map) return false;
  if (map.id === "map-pabwctf") return true;
  if (map.parent_map_id === "map-pabwctf") return false;
  const name = (map.name || "").toLowerCase().trim();
  if (!name) return false;
  return /^(planos\s+(interiores|exteriores|elementales)|el\s+cosmos|cosmos|multiverso|gran\s+rueda)$/.test(name);
}

/**
 * Analyzes map name, description, and parent hierarchy to classify the map scale
 * (planar, world, continent, region, city, town, or dungeon/interior).
 */
export function detectMapScale(map: CartoMap | null, allMaps: CartoMap[] = []): MapScaleInfo {
  if (!map) {
    return { type: "continent", label: "Continente", widthKm: 2000, widthLabel: "~2.000 km" };
  }

  if (isPlanarMap(map)) {
    return { type: "planar", label: "Plano", widthKm: 1000000, widthLabel: "∞" };
  }

  const name = (map.name || "").toLowerCase();
  const desc = (map.description || "").toLowerCase();
  const combined = `${name} ${desc}`;

  // 1. Macro world
  if (map.id === "map-agoog8k" || /mundo\s+conocido|planeta|mapamundi/.test(name)) {
    return { type: "world", label: "Mundo", widthKm: 4200, widthLabel: "~4.200 km" };
  }

  // 2. Interior / Dungeon / Castle / Ship / Arena / Sewers
  if (
    /sala\b|boss\b|arena\b|mazmorra|alcantarilla|iglesia|templo|palacio|castillo|laberinto|cueva|mansi[oó]n|torre|basti[oó]n|academia|santa\s+maria|pico\s+del\s+archidrag[oó]n\s*[1-4]|svartal\s+inferior|llanto\s+incesante/.test(
      name
    )
  ) {
    return { type: "dungeon", label: "Interior / Zona cerrada", widthKm: 0.25, widthLabel: "~250 m" };
  }

  // 3. Town / Village / Small outpost / Grove / Farm / Bridge
  if (
    /pueblo|aldea|villa\b|tribu|granja|arboleda|puente|santuario|posada|campamento|lago\s+helado/.test(
      name
    )
  ) {
    return { type: "town", label: "Pueblo / Localidad", widthKm: 1.1, widthLabel: "~1,1 km" };
  }

  // 4. City / Capital / Port
  if (
    /ciudad|capital|puerto\b|drangleic|glimmerstone|anor\s+londo|boletaria|irithyll|camelot|siramar|siwa|ashina|mehetia|^lothric$|^lordran$|^svartal$/.test(
      name.trim()
    ) && !/zona\s+de|alternativo\s*$/.test(name)
  ) {
    return { type: "city", label: "Ciudad", widthKm: 3.2, widthLabel: "~3,2 km" };
  }

  // Check if explicitly mentions ciudad/pueblo in description
  if (/ciudad|capital|metr[oó]poli/.test(combined) && !/continente|reino/.test(name)) {
    return { type: "city", label: "Ciudad", widthKm: 3.2, widthLabel: "~3,2 km" };
  }

  // 5. Known continents / large islands directly under Mundo Conocido
  if (
    map.parent_map_id === "map-agoog8k" ||
    /^(kaliria|aeros|avalon|kaanil|svartalnheim)$/.test(name.trim())
  ) {
    return { type: "continent", label: "Continente / Isla", widthKm: 2200, widthLabel: "~2.200 km" };
  }

  // 6. Regions / Kingdoms / Planes' finite submaps
  if (
    map.parent_map_id === "map-pabwctf" ||
    /zona\s+de|quasiplano|semiplano|plano\s+del|glacio|gran\s+reino|lothric\/lordran|alternativo/.test(name)
  ) {
    return { type: "region", label: "Región / Reino", widthKm: 340, widthLabel: "~340 km" };
  }

  // 7. Compute hierarchy depth as fallback
  if (allMaps.length > 0) {
    const byId = new Map(allMaps.map((m) => [m.id, m]));
    let depth = 0;
    let cur: CartoMap | undefined = map;
    const seen = new Set<string>();
    while (cur?.parent_map_id && !seen.has(cur.id) && depth < 6) {
      seen.add(cur.id);
      cur = byId.get(cur.parent_map_id);
      depth++;
    }
    if (depth >= 4) return { type: "city", label: "Ciudad", widthKm: 3.0, widthLabel: "~3 km" };
    if (depth === 3) return { type: "region", label: "Región", widthKm: 320, widthLabel: "~320 km" };
    if (depth === 2) return { type: "continent", label: "Continente", widthKm: 2000, widthLabel: "~2.000 km" };
  }

  return { type: "region", label: "Región", widthKm: 350, widthLabel: "~350 km" };
}

export function estimateMapScaleKm(map: CartoMap | null, allMaps: CartoMap[] = []): number {
  return detectMapScale(map, allMaps).widthKm;
}

export function findNearestMarkerLabel(
  point: { x: number; y: number },
  markers: Marker[],
  maxDistPct = 6.5
): string | undefined {
  let best: Marker | null = null;
  let bestDist = maxDistPct;
  for (const m of markers) {
    const dx = m.x - point.x;
    const dy = m.y - point.y;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best?.name;
}

export function findNearbyRouteMarkers(
  routePoints: RoutePoint[],
  markers: Marker[]
): string[] {
  if (routePoints.length < 2) return [];
  const near: Array<{ name: string; idx: number }> = [];
  const seen = new Set<string>();
  for (let i = 0; i < routePoints.length; i++) {
    const pt = routePoints[i];
    for (const m of markers) {
      if (!m.name || seen.has(m.name)) continue;
      if (Math.hypot(m.x - pt.x, m.y - pt.y) <= 8) {
        seen.add(m.name);
        near.push({ name: m.name, idx: i });
      }
    }
  }
  return near.sort((x, y) => x.idx - y.idx).map((x) => x.name).slice(0, 6);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return null;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isWaterPixel(
  r: number,
  g: number,
  b: number,
  configuredWater: Array<{ rgb: [number, number, number]; sim: number }>
): boolean {
  for (const wc of configuredWater) {
    const dr = r - wc.rgb[0];
    const dg = g - wc.rgb[1];
    const db = b - wc.rgb[2];
    if (Math.sqrt(dr * dr + dg * dg + db * db) <= Math.max(38, wc.sim)) {
      return true;
    }
  }
  const blueDominant = b > r + 18 && b > g + 6 && b >= 72;
  const deepSeaTeal = b > r + 14 && g > r + 6 && b >= 58 && r < 95;
  return blueDominant || deepSeaTeal;
}

/**
 * Lightweight 8-directional A* pathfinder on a boolean walkability grid.
 * If allowBlocked is false, returns null when no connected path exists.
 */
function runAStar(
  gw: number,
  gh: number,
  isTargetTerrain: (gx: number, gy: number) => boolean,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  blockedPenalty: number | null
): Array<{ gx: number; gy: number }> | null {
  const sx = Math.max(0, Math.min(gw - 1, startX));
  const sy = Math.max(0, Math.min(gh - 1, startY));
  const ex = Math.max(0, Math.min(gw - 1, goalX));
  const ey = Math.max(0, Math.min(gh - 1, goalY));

  const total = gw * gh;
  const gScore = new Float32Array(total);
  gScore.fill(1e9);
  const fScore = new Float32Array(total);
  fScore.fill(1e9);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);

  const idx = (x: number, y: number) => y * gw + x;
  const sIdx = idx(sx, sy);
  const eIdx = idx(ex, ey);
  gScore[sIdx] = 0;
  fScore[sIdx] = Math.hypot(ex - sx, ey - sy);

  // Simple binary heap-less open array (grid is small <= 5800 cells, super fast)
  const openSet: number[] = [sIdx];
  const inOpen = new Uint8Array(total);
  inOpen[sIdx] = 1;

  const dirs = [
    [1, 0, 1.0],
    [-1, 0, 1.0],
    [0, 1, 1.0],
    [0, -1, 1.0],
    [1, 1, 1.414],
    [-1, 1, 1.414],
    [1, -1, 1.414],
    [-1, -1, 1.414],
  ];

  while (openSet.length > 0) {
    // Pop lowest fScore
    let bestPos = 0;
    let bestF = fScore[openSet[0]];
    for (let i = 1; i < openSet.length; i++) {
      const f = fScore[openSet[i]];
      if (f < bestF) {
        bestF = f;
        bestPos = i;
      }
    }
    const cur = openSet[bestPos];
    openSet[bestPos] = openSet[openSet.length - 1];
    openSet.pop();
    inOpen[cur] = 0;

    if (cur === eIdx) {
      const path: Array<{ gx: number; gy: number }> = [];
      let trace = cur;
      while (trace !== -1) {
        path.push({ gx: trace % gw, gy: Math.floor(trace / gw) });
        trace = cameFrom[trace];
      }
      path.reverse();
      return path;
    }

    closed[cur] = 1;
    const cx = cur % gw;
    const cy = Math.floor(cur / gw);

    for (const [dx, dy, stepCost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue;
      const nIdx = idx(nx, ny);
      if (closed[nIdx]) continue;

      const walkable =
        isTargetTerrain(nx, ny) || nIdx === eIdx || nIdx === sIdx;
      if (!walkable && blockedPenalty === null) continue;

      const penalty = walkable ? 1.0 : blockedPenalty!;
      const tentativeG = gScore[cur] + stepCost * penalty;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = cur;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(ex - nx, ey - ny);
        if (!inOpen[nIdx]) {
          openSet.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  return null;
}

function simplifyPolyline(pts: RoutePoint[], tolerance = 0.8): RoutePoint[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const lenSq = dx * dx + dy * dy || 1;

  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const t = Math.max(0, Math.min(1, ((p.x - first.x) * dx + (p.y - first.y) * dy) / lenSq));
    const projX = first.x + t * dx;
    const projY = first.y + t * dy;
    const d = Math.hypot(p.x - projX, p.y - projY);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > tolerance) {
    const left = simplifyPolyline(pts.slice(0, maxIdx + 1), tolerance);
    const right = simplifyPolyline(pts.slice(maxIdx), tolerance);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function computePolylineLengthPct(pts: RoutePoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

function smoothTerrainSpans(
  rawSamples: boolean[],
  selectedMode: TravelMode,
  distanceKm: number
): RouteTerrainSpan[] {
  if (rawSamples.length === 0) {
    const mode = selectedMode === "auto" ? (distanceKm < 12 ? "foot" : "horse") : selectedMode;
    return [{ fromT: 0, toT: 1, terrain: "land", mode }];
  }

  if (selectedMode === "portal" || selectedMode === "air" || selectedMode === "ship") {
    return [
      {
        fromT: 0,
        toT: 1,
        terrain: selectedMode === "ship" ? "water" : "land",
        mode: selectedMode,
      },
    ];
  }

  const smoothed = rawSamples.map((val, i) => {
    const prev = rawSamples[Math.max(0, i - 1)];
    const next = rawSamples[Math.min(rawSamples.length - 1, i + 1)];
    return (Number(prev) + Number(val) + Number(next)) >= 2;
  });

  const spans: Array<{ startIdx: number; endIdx: number; isWater: boolean }> = [];
  for (let i = 0; i < smoothed.length; i++) {
    const last = spans[spans.length - 1];
    if (!last || last.isWater !== smoothed[i]) {
      spans.push({ startIdx: i, endIdx: i, isWater: smoothed[i] });
    } else {
      last.endIdx = i;
    }
  }

  const minLen = Math.max(2, Math.floor(smoothed.length * 0.06));
  const merged: typeof spans = [];
  for (const sp of spans) {
    const len = sp.endIdx - sp.startIdx + 1;
    if (merged.length > 0 && len < minLen) {
      merged[merged.length - 1].endIdx = sp.endIdx;
    } else {
      merged.push({ ...sp });
    }
  }
  if (merged.length > 1 && (merged[0].endIdx - merged[0].startIdx + 1) < minLen) {
    merged[1].startIdx = 0;
    merged.shift();
  }

  const maxIdx = Math.max(1, smoothed.length - 1);
  const landMode: Exclude<TravelMode, "auto"> =
    selectedMode === "auto"
      ? (distanceKm < 12 ? "foot" : "horse")
      : selectedMode;

  return merged.map((sp) => ({
    fromT: sp.startIdx / maxIdx,
    toT: sp.endIdx / maxIdx,
    terrain: sp.isWater ? "water" : "land",
    mode: sp.isWater ? "ship" : landMode,
  }));
}

export interface RouteAnalysisResult {
  waterRatio: number;
  distancePct: number;
  distanceKm: number;
  straightDistancePct: number;
  spans: RouteTerrainSpan[];
  routePoints: RoutePoint[];
  mapScale: MapScaleInfo;
  avoidedWater: boolean;
  isLandUnreachable: boolean;
}

/**
 * Analyzes map scale, terrain pixels, and computes an A* land-only detour
 * when a terrestrial transport mode (foot/horse/wagon) is selected!
 */
export async function analyzeRouteTerrain(
  map: CartoMap | null,
  a: { x: number; y: number },
  b: { x: number; y: number },
  selectedMode: TravelMode = "auto",
  allMaps: CartoMap[] = []
): Promise<RouteAnalysisResult> {
  const mapScale = detectMapScale(map, allMaps);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const straightDistancePct = Math.hypot(dx, dy);
  const straightKm = Math.max(0.01, (straightDistancePct / 100) * mapScale.widthKm);
  const straightPts: RoutePoint[] = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];

  const isLandMode = selectedMode === "foot" || selectedMode === "horse" || selectedMode === "wagon";
  const imageUrl = map?.cover_image;

  if (!imageUrl || typeof document === "undefined" || mapScale.type === "planar") {
    return {
      waterRatio: 0,
      distancePct: straightDistancePct,
      distanceKm: straightKm,
      straightDistancePct,
      spans: smoothTerrainSpans([], selectedMode, straightKm),
      routePoints: straightPts,
      mapScale,
      avoidedWater: false,
      isLandUnreachable: false,
    };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("img load error"));
      el.src = imageUrl;
    });

    const aspect = img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 0.65;
    const gw = 92;
    const gh = Math.max(40, Math.min(72, Math.round(gw * aspect)));

    const canvas = document.createElement("canvas");
    canvas.width = gw;
    canvas.height = gh;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return {
        waterRatio: 0,
        distancePct: straightDistancePct,
        distanceKm: straightKm,
        straightDistancePct,
        spans: smoothTerrainSpans([], selectedMode, straightKm),
        routePoints: straightPts,
        mapScale,
        avoidedWater: false,
        isLandUnreachable: false,
      };
    }

    ctx.drawImage(img, 0, 0, gw, gh);
    const imgData = ctx.getImageData(0, 0, gw, gh).data;

    const configuredWater = (map?.water_colors || [])
      .map((wc) => ({
        rgb: hexToRgb(wc.color),
        sim: (wc.similarity ?? 20) * 3.1,
      }))
      .filter((x): x is { rgb: [number, number, number]; sim: number } => x.rgb !== null);

    // Build fast water grid
    const waterGrid = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const p = (y * gw + x) * 4;
        if (isWaterPixel(imgData[p], imgData[p + 1], imgData[p + 2], configuredWater)) {
          waterGrid[y * gw + x] = 1;
        }
      }
    }

    // Ignore water check inside dungeons/interiors so dark blue stone tiles don't trigger ships
    const treatAsDryInterior = mapScale.type === "dungeon";
    if (treatAsDryInterior) {
      return {
        waterRatio: 0,
        distancePct: straightDistancePct,
        distanceKm: straightKm,
        straightDistancePct,
        spans: [{ fromT: 0, toT: 1, terrain: "land", mode: selectedMode === "auto" ? "foot" : selectedMode }],
        routePoints: straightPts,
        mapScale,
        avoidedWater: false,
        isLandUnreachable: false,
      };
    }

    // 1. Sample straight line for baseline water detection
    const samples = 72;
    const straightSamples: boolean[] = [];
    let straightWaterHits = 0;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const gx = Math.max(0, Math.min(gw - 1, Math.round(((a.x + dx * t) / 100) * (gw - 1))));
      const gy = Math.max(0, Math.min(gh - 1, Math.round(((a.y + dy * t) / 100) * (gh - 1))));
      const w = waterGrid[gy * gw + gx] === 1;
      straightSamples.push(w);
      if (w) straightWaterHits++;
    }
    const straightWaterRatio = straightWaterHits / (samples + 1);

    // 2. If user chose a LAND mode and straight path crosses significant water, run land-only A*!
    if (isLandMode && straightWaterRatio >= 0.04) {
      const sx = Math.round((a.x / 100) * (gw - 1));
      const sy = Math.round((a.y / 100) * (gh - 1));
      const ex = Math.round((b.x / 100) * (gw - 1));
      const ey = Math.round((b.y / 100) * (gh - 1));

      const landPath = runAStar(
        gw,
        gh,
        (x, y) => waterGrid[y * gw + x] === 0,
        sx,
        sy,
        ex,
        ey,
        null // Strictly impassable water -> no boat!
      );

      if (landPath && landPath.length >= 2) {
        const rawPts: RoutePoint[] = landPath.map((node, i) => {
          if (i === 0) return { x: a.x, y: a.y };
          if (i === landPath.length - 1) return { x: b.x, y: b.y };
          return {
            x: (node.gx / (gw - 1)) * 100,
            y: (node.gy / (gh - 1)) * 100,
          };
        });
        const routePoints = simplifyPolyline(rawPts, 0.9);
        const curvedPct = computePolylineLengthPct(routePoints);
        const curvedKm = Math.max(0.01, (curvedPct / 100) * mapScale.widthKm);

        return {
          waterRatio: 0,
          distancePct: curvedPct,
          distanceKm: curvedKm,
          straightDistancePct,
          spans: [{ fromT: 0, toT: 1, terrain: "land", mode: selectedMode }],
          routePoints,
          mapScale,
          avoidedWater: true,
          isLandUnreachable: false,
        };
      }

      // Disconnected islands: no land path exists!
      return {
        waterRatio: straightWaterRatio,
        distancePct: straightDistancePct,
        distanceKm: straightKm,
        straightDistancePct,
        spans: smoothTerrainSpans(straightSamples, selectedMode, straightKm),
        routePoints: straightPts,
        mapScale,
        avoidedWater: false,
        isLandUnreachable: true,
      };
    }

    // 3. If user chose SHIP mode and straight path crosses land, bend through water!
    if (selectedMode === "ship" && straightWaterRatio <= 0.94 && straightWaterRatio >= 0.08) {
      const sx = Math.round((a.x / 100) * (gw - 1));
      const sy = Math.round((a.y / 100) * (gh - 1));
      const ex = Math.round((b.x / 100) * (gw - 1));
      const ey = Math.round((b.y / 100) * (gh - 1));

      const seaPath = runAStar(
        gw,
        gh,
        (x, y) => waterGrid[y * gw + x] === 1,
        sx,
        sy,
        ex,
        ey,
        24 // High penalty for land so ship hugs sea/coast
      );

      if (seaPath && seaPath.length >= 2) {
        const rawPts: RoutePoint[] = seaPath.map((node, i) => {
          if (i === 0) return { x: a.x, y: a.y };
          if (i === seaPath.length - 1) return { x: b.x, y: b.y };
          return {
            x: (node.gx / (gw - 1)) * 100,
            y: (node.gy / (gh - 1)) * 100,
          };
        });
        const routePoints = simplifyPolyline(rawPts, 1.0);
        const curvedPct = computePolylineLengthPct(routePoints);
        const curvedKm = Math.max(0.01, (curvedPct / 100) * mapScale.widthKm);
        return {
          waterRatio: Math.max(straightWaterRatio, 0.85),
          distancePct: curvedPct,
          distanceKm: curvedKm,
          straightDistancePct,
          spans: [{ fromT: 0, toT: 1, terrain: "water", mode: "ship" }],
          routePoints,
          mapScale,
          avoidedWater: false,
          isLandUnreachable: false,
        };
      }
    }

    // 4. Auto / Air / Portal / Pure-land default
    return {
      waterRatio: straightWaterRatio,
      distancePct: straightDistancePct,
      distanceKm: straightKm,
      straightDistancePct,
      spans: smoothTerrainSpans(straightSamples, selectedMode, straightKm),
      routePoints: straightPts,
      mapScale,
      avoidedWater: false,
      isLandUnreachable: false,
    };
  } catch {
    return {
      waterRatio: 0,
      distancePct: straightDistancePct,
      distanceKm: straightKm,
      straightDistancePct,
      spans: smoothTerrainSpans([], selectedMode, straightKm),
      routePoints: straightPts,
      mapScale,
      avoidedWater: false,
      isLandUnreachable: false,
    };
  }
}

/**
 * Instant local fallback estimate aware of map scale (city/town/dungeon in meters & minutes),
 * land-only detours around water, and disconnected island warnings.
 */
export function buildLocalTravelEstimate(
  distanceKm: number,
  waterRatio: number,
  selectedMode: TravelMode,
  options?: {
    mapScale?: MapScaleInfo;
    distancePct?: number;
    avoidedWater?: boolean;
    isLandUnreachable?: boolean;
  }
): TravelEstimate {
  const mapScale = options?.mapScale || {
    type: "continent" as const,
    label: "Continente",
    widthKm: 2200,
    widthLabel: "~2.200 km",
  };
  const isPlanar = mapScale.type === "planar";
  const avoidedWater = Boolean(options?.avoidedWater);
  const isLandUnreachable = Boolean(options?.isLandUnreachable);
  const pct = Math.max(1, Math.round(options?.distancePct || 0));

  const landRatio = 1 - waterRatio;
  const landKm = distanceKm * landRatio;
  const waterKm = distanceKm * waterRatio;
  const roundedKm = distanceKm < 1 ? Number(distanceKm.toFixed(2)) : Math.round(distanceKm);
  const distStr = formatDistance(distanceKm, isPlanar);

  // Planar macro map (Planos Interiores)
  if (isPlanar) {
    const isShortLocal = pct <= 8;
    if (selectedMode === "portal" || selectedMode === "auto") {
      return {
        recommendedMode: "portal",
        recommendedLabel: selectedMode === "auto" ? "Portal planar (Recomendado)" : "Portal planar",
        estimatedTime: "Instantáneo (1-5 min)",
        estimatedDistanceKm: roundedKm,
        distanceLabel: isShortLocal ? "Inmensurable (escala planar)" : "Casi infinita (∞)",
        isPlanar: true,
        mapScale,
        summary:
          "Este mapa representa un plano casi infinito. Las distancias mortales no son fiables: un portal o conjuro planar es la única forma práctica de cruzarlo.",
        segments: [
          {
            mode: "portal",
            label: "Salto planar / Portal",
            duration: "1-5 min",
            detail: "Atraviesa el tejido planar sin recorrer la extensión infinita.",
          },
        ],
        hazards: "Desviarse del umbral planar puede perder al grupo indefinidamente.",
        isAi: false,
      };
    }

    if (selectedMode === "air") {
      return {
        recommendedMode: "air",
        recommendedLabel: "Nave planar / Vuelo astral",
        estimatedTime: isShortLocal ? "Semanas (escala planar)" : "Meses a años (escala ∞)",
        estimatedDistanceKm: roundedKm,
        distanceLabel: "Casi infinita (∞)",
        isPlanar: true,
        mapScale,
        summary:
          "Incluso volando, la extensión casi infinita de este plano convierte el trayecto en una expedición prolongada.",
        segments: [
          {
            mode: "air",
            label: "Travesía planar",
            duration: isShortLocal ? "Semanas" : "Meses–años",
            detail: "Sujeto a distorsiones espaciales y tormentas elementales.",
          },
        ],
        isAi: false,
      };
    }

    const opt = TRANSPORT_OPTIONS.find((o) => o.id === selectedMode) || TRANSPORT_OPTIONS[2];
    return {
      recommendedMode: selectedMode,
      recommendedLabel: opt.label,
      estimatedTime: isShortLocal ? "Meses o años" : "Incalculable (años–eones)",
      estimatedDistanceKm: roundedKm,
      distanceLabel: "Casi infinita (∞)",
      isPlanar: true,
      mapScale,
      summary: `Recorrer este plano a ritmo de ${opt.label.toLowerCase()} es inviable por su tamaño casi infinito. Se recomienda portal o magia planar.`,
      segments: [
        {
          mode: selectedMode,
          label: opt.label,
          duration: isShortLocal ? "Meses+" : "Eones / ∞",
          detail: "La distancia real entre regiones planares no tiene límite mortal fijo.",
        },
      ],
      isAi: false,
    };
  }

  // Land transport selected, but A & B are on completely separate islands with no land bridge!
  if (isLandUnreachable && (selectedMode === "foot" || selectedMode === "horse" || selectedMode === "wagon")) {
    const opt = TRANSPORT_OPTIONS.find((o) => o.id === selectedMode) || TRANSPORT_OPTIONS[2];
    return {
      recommendedMode: selectedMode,
      recommendedLabel: `${opt.label} (Sin paso terrestre)`,
      estimatedTime: "Inaccesible solo por tierra",
      estimatedDistanceKm: roundedKm,
      distanceLabel: distStr,
      mapScale,
      isLandUnreachable: true,
      summary: `No existe ningún camino terrestre que conecte ambos puntos sin cruzar agua. Cambia a Barco, Aéreo, Portal o modo IA para poder llegar.`,
      segments: [
        {
          mode: selectedMode,
          label: `${opt.label} bloqueado`,
          duration: "Sin paso",
          detail: "Ambos puntos están separados por mar u océano abierto.",
        },
      ],
      hazards: "Usa Barco, Aéreo o Portal para salvar la extensión de agua.",
      isAi: false,
    };
  }

  // Portal
  if (selectedMode === "portal") {
    return {
      recommendedMode: "portal",
      recommendedLabel: "Portal mágico",
      estimatedTime: "Instantáneo (1-5 min)",
      estimatedDistanceKm: roundedKm,
      distanceLabel: distStr,
      mapScale,
      summary: "El teletransporte entre portales o círculos arcanos omite por completo cualquier terreno o mar.",
      segments: [
        {
          mode: "portal",
          label: "Salto arcano",
          duration: "1-5 min",
          detail: "Requiere conexión mágica activa o un conjuro de teletransporte.",
        },
      ],
      isAi: false,
    };
  }

  // Speed tuned for small urban / dungeon scales (walking inside a city is faster than marching 8h/day!)
  const isLocalScale = mapScale.type === "city" || mapScale.type === "town" || mapScale.type === "dungeon";
  const speedKmPerHour = (mode: Exclude<TravelMode, "auto">) => {
    if (isLocalScale) {
      if (mode === "foot") return 4.5;
      if (mode === "horse") return 11;
      if (mode === "wagon") return 7;
      if (mode === "ship") return 8;
      if (mode === "air") return 28;
    }
    const opt = TRANSPORT_OPTIONS.find((o) => o.id === mode);
    return (opt?.speedKmPerDay || 75) / 24;
  };

  if (selectedMode === "air") {
    const hours = distanceKm / speedKmPerHour("air");
    return {
      recommendedMode: "air",
      recommendedLabel: "Montura aérea / Aeronave",
      estimatedTime: formatDurationFromHours(hours),
      estimatedDistanceKm: roundedKm,
      distanceLabel: distStr,
      mapScale,
      summary: `Vuelo directo sobre ${mapScale.label.toLowerCase()} sin rodear obstáculos ni agua.`,
      segments: [
        {
          mode: "air",
          label: "Travesía aérea",
          duration: formatDurationFromHours(hours),
          detail: `${distStr} en línea recta.`,
        },
      ],
      isAi: false,
    };
  }

  if (selectedMode === "auto") {
    if (isLocalScale) {
      const mode: Exclude<TravelMode, "auto"> =
        mapScale.type === "dungeon" || distanceKm < 1.2 ? "foot" : "horse";
      const hours = distanceKm / speedKmPerHour(mode);
      return {
        recommendedMode: mode,
        recommendedLabel: mode === "foot" ? "A pie" : "Caballo / Carruaje",
        estimatedTime: formatDurationFromHours(hours),
        estimatedDistanceKm: roundedKm,
        distanceLabel: distStr,
        mapScale,
        summary: `Escala de ${mapScale.label.toLowerCase()} detectada (${mapScale.widthLabel} de ancho). Trayecto corto realizable ${mode === "foot" ? "a pie" : "a caballo o carruaje"}.`,
        segments: [
          {
            mode,
            label: mode === "foot" ? "A pie" : "Caballo",
            duration: formatDurationFromHours(hours),
            detail: `${distStr} dentro de ${mapScale.label.toLowerCase()}.`,
          },
        ],
        isAi: false,
      };
    }

    if (waterRatio >= 0.72) {
      const hours = distanceKm / speedKmPerHour("ship");
      return {
        recommendedMode: "ship",
        recommendedLabel: "Barco de vela",
        estimatedTime: formatDurationFromHours(hours),
        estimatedDistanceKm: roundedKm,
        distanceLabel: distStr,
        mapScale,
        summary: `Ruta mayoritariamente marítima (${Math.round(waterRatio * 100)}% agua). El barco es la opción óptima.`,
        segments: [
          {
            mode: "ship",
            label: "Navegación",
            duration: formatDurationFromHours(hours),
            detail: `${distStr} por mar abierto.`,
          },
        ],
        isAi: false,
      };
    }

    if (waterRatio >= 0.16 && landRatio >= 0.16) {
      const landHours = landKm / speedKmPerHour("horse");
      const seaHours = waterKm / speedKmPerHour("ship");
      return {
        recommendedMode: "ship",
        recommendedLabel: "Caballo + Barco",
        estimatedTime: formatDurationFromHours(landHours + seaHours),
        estimatedDistanceKm: roundedKm,
        distanceLabel: distStr,
        mapScale,
        summary: `Ruta mixta (${Math.round(landRatio * 100)}% tierra y ${Math.round(waterRatio * 100)}% agua). Se combinan tramo terrestre y barco.`,
        segments: [
          {
            mode: "horse",
            label: "Caballo",
            duration: formatDurationFromHours(landHours),
            detail: `${formatDistance(landKm)} por tierra hasta la costa.`,
          },
          {
            mode: "ship",
            label: "Barco",
            duration: formatDurationFromHours(seaHours),
            detail: `${formatDistance(waterKm)} cruzando el agua.`,
          },
        ],
        isAi: false,
      };
    }

    const mode: Exclude<TravelMode, "auto"> = distanceKm < 12 ? "foot" : "horse";
    const hours = distanceKm / speedKmPerHour(mode);
    return {
      recommendedMode: mode,
      recommendedLabel: mode === "foot" ? "A pie" : "Caballo",
      estimatedTime: formatDurationFromHours(hours),
      estimatedDistanceKm: roundedKm,
      distanceLabel: distStr,
      mapScale,
      summary: `Trayecto terrestre (${Math.round(landRatio * 100)}% tierra) ajustado a escala de ${mapScale.label.toLowerCase()}.`,
      segments: [
        {
          mode,
          label: mode === "foot" ? "A pie" : "Caballo",
          duration: formatDurationFromHours(hours),
          detail: `${distStr} por caminos y terreno abierto.`,
        },
      ],
      isAi: false,
    };
  }

  // Explicit Ship
  if (selectedMode === "ship") {
    const seaHours = (distanceKm / speedKmPerHour("ship")) * (waterRatio < 0.2 ? 1.3 : 1);
    return {
      recommendedMode: "ship",
      recommendedLabel: "Barco",
      estimatedTime: formatDurationFromHours(seaHours),
      estimatedDistanceKm: roundedKm,
      distanceLabel: distStr,
      mapScale,
      summary:
        waterRatio < 0.2
          ? "Hay poca agua directa; la ruta rodea la costa o sigue vías navegables."
          : `Navegación estimada bordeando la costa y mar abierto (${distStr}).`,
      segments: [
        {
          mode: "ship",
          label: "Barco",
          duration: formatDurationFromHours(seaHours),
          detail: `${distStr} por agua.`,
        },
      ],
      isAi: false,
    };
  }

  // Explicit Land (foot / horse / wagon) — ALWAYS stays on land without taking a boat!
  const opt = TRANSPORT_OPTIONS.find((o) => o.id === selectedMode) || TRANSPORT_OPTIONS[2];
  const hours = distanceKm / speedKmPerHour(selectedMode);
  return {
    recommendedMode: selectedMode,
    recommendedLabel: avoidedWater ? `${opt.label} (bordeando agua)` : opt.label,
    estimatedTime: formatDurationFromHours(hours),
    estimatedDistanceKm: roundedKm,
    distanceLabel: distStr,
    mapScale,
    avoidedWater,
    summary: avoidedWater
      ? `Ruta recalculada 100% por tierra para evitar el agua y no usar barco (${distStr} en total).`
      : `Trayecto terrestre en ${opt.label.toLowerCase()} ajustado a escala de ${mapScale.label.toLowerCase()}.`,
    segments: [
      {
        mode: selectedMode,
        label: avoidedWater ? `${opt.label} (rodeo terrestre)` : opt.label,
        duration: formatDurationFromHours(hours),
        detail: avoidedWater
          ? `${distStr} rodeando lagos, bahías o costa sin embarcar.`
          : `${distStr} por tierra.`,
      },
    ],
    isAi: false,
  };
}
