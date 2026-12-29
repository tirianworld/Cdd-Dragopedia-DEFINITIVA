// Client-side VFX raster sprite atlas loader, alpha extractor & color tint cache
// Converts pitch-black-isolated generated VFX assets into crisp transparent offscreen canvases

import parchmentCloudUrl from "../assets/images/parchment_cloud_asset_1797009451910.jpg";
import volumetricFogUrl from "../assets/images/volumetric_fog_wisp_1797009455391.jpg";
import botanicalLeavesUrl from "../assets/images/botanical_leaves_sheet_1797009455795.jpg";
import snowBubbleUrl from "../assets/images/snow_bubble_sheet_1797009455923.jpg";
import embersFireflyUrl from "../assets/images/embers_firefly_sheet_1797009456738.jpg";
import rainSunbeamUrl from "../assets/images/rain_sunbeam_sheet_1797009460634.jpg";

export type SpriteId =
  | "cloud_parchment"
  | "fog_wisp"
  | "fog_tendril"
  | "leaf_maple"
  | "leaf_oak"
  | "leaf_birch"
  | "sakura_petal"
  | "snow_hex"
  | "snow_dendrite"
  | "snow_bokeh"
  | "bubble"
  | "ember"
  | "firefly"
  | "sand_puff"
  | "moth"
  | "rain_streak"
  | "rain_splash"
  | "sunbeam";

type AlphaMode = "solid_painted" | "luma_soft" | "luma_crisp" | "glow_additive" | "sunbeam_shaft";

interface SpriteSpec {
  id: SpriteId;
  src: string;
  // Normalized source crop [0..1]
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  // Target offscreen canvas dimensions for crisp & fast 60fps drawing
  outW: number;
  outH: number;
  alphaMode: AlphaMode;
}

const Q_INSET = 0.032; // Cleanly avoids any 1px center seam or outer border noise
const Q_SIZE = 0.5 - Q_INSET * 2;

const SPRITE_SPECS: SpriteSpec[] = [
  // Full-frame painted & volumetric atmospheric assets
  {
    id: "cloud_parchment",
    src: parchmentCloudUrl,
    sx: 0.01,
    sy: 0.01,
    sw: 0.98,
    sh: 0.98,
    outW: 512,
    outH: 384,
    alphaMode: "solid_painted",
  },
  {
    id: "fog_wisp",
    src: volumetricFogUrl,
    sx: 0.02,
    sy: 0.02,
    sw: 0.96,
    sh: 0.96,
    outW: 320,
    outH: 320,
    alphaMode: "luma_soft",
  },

  // Botanical Leaves & Petals 2x2 Sheet
  {
    id: "leaf_maple",
    src: botanicalLeavesUrl,
    sx: Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "solid_painted",
  },
  {
    id: "leaf_oak",
    src: botanicalLeavesUrl,
    sx: 0.5 + Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "solid_painted",
  },
  {
    id: "leaf_birch",
    src: botanicalLeavesUrl,
    sx: Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "solid_painted",
  },
  {
    id: "sakura_petal",
    src: botanicalLeavesUrl,
    sx: 0.5 + Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "solid_painted",
  },

  // Snowflakes & Water Bubbles 2x2 Sheet
  {
    id: "snow_hex",
    src: snowBubbleUrl,
    sx: Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "luma_crisp",
  },
  {
    id: "snow_dendrite",
    src: snowBubbleUrl,
    sx: 0.5 + Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "luma_crisp",
  },
  {
    id: "snow_bokeh",
    src: snowBubbleUrl,
    sx: Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "luma_soft",
  },
  {
    id: "bubble",
    src: snowBubbleUrl,
    sx: 0.5 + Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "luma_soft",
  },

  // Embers, Fireflies, Sand Puff & Moth 2x2 Sheet
  {
    id: "ember",
    src: embersFireflyUrl,
    sx: Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "glow_additive",
  },
  {
    id: "firefly",
    src: embersFireflyUrl,
    sx: 0.5 + Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "glow_additive",
  },
  {
    id: "sand_puff",
    src: embersFireflyUrl,
    sx: Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 160,
    outH: 160,
    alphaMode: "luma_soft",
  },
  {
    id: "moth",
    src: embersFireflyUrl,
    sx: 0.5 + Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "luma_crisp",
  },

  // Rain Streak, Splash, Sunbeam & Fog Tendril 2x2 Sheet
  {
    id: "rain_streak",
    src: rainSunbeamUrl,
    sx: Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 160,
    outH: 96,
    alphaMode: "luma_crisp",
  },
  {
    id: "rain_splash",
    src: rainSunbeamUrl,
    sx: 0.5 + Q_INSET,
    sy: Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 128,
    outH: 128,
    alphaMode: "luma_crisp",
  },
  {
    id: "sunbeam",
    src: rainSunbeamUrl,
    sx: Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 256,
    outH: 384,
    alphaMode: "sunbeam_shaft",
  },
  {
    id: "fog_tendril",
    src: rainSunbeamUrl,
    sx: 0.5 + Q_INSET,
    sy: 0.5 + Q_INSET,
    sw: Q_SIZE,
    sh: Q_SIZE,
    outW: 320,
    outH: 256,
    alphaMode: "luma_soft",
  },
];

const baseSpriteCache = new Map<SpriteId, HTMLCanvasElement>();
const tintedSpriteCache = new Map<string, HTMLCanvasElement>();
const loadedImages = new Map<string, Promise<HTMLImageElement>>();
let initPromise: Promise<void> | null = null;
let cachedCloudDataUrl: string | null = null;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const existing = loadedImages.get(src);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });

  loadedImages.set(src, p);
  return p;
}

function extractSpriteCanvas(img: HTMLImageElement, spec: SpriteSpec): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = spec.outW;
  canvas.height = spec.outH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  ctx.drawImage(
    img,
    spec.sx * iw,
    spec.sy * ih,
    spec.sw * iw,
    spec.sh * ih,
    0,
    0,
    spec.outW,
    spec.outH
  );

  const imgData = ctx.getImageData(0, 0, spec.outW, spec.outH);
  const data = imgData.data;
  const w = spec.outW;
  const h = spec.outH;
  const fadeMarginX = Math.max(4, Math.floor(w * 0.04));
  const fadeMarginY = Math.max(4, Math.floor(h * 0.04));

  for (let y = 0; y < h; y++) {
    // Edge feathering so sprite edges fade seamlessly to zero
    let edgeY = 1.0;
    if (spec.alphaMode !== "sunbeam_shaft" && y < fadeMarginY) {
      edgeY = smoothstep(y / fadeMarginY);
    } else if (y > h - fadeMarginY) {
      edgeY = smoothstep((h - 1 - y) / fadeMarginY);
    }

    for (let x = 0; x < w; x++) {
      let edgeX = 1.0;
      if (x < fadeMarginX) {
        edgeX = smoothstep(x / fadeMarginX);
      } else if (x > w - fadeMarginX) {
        edgeX = smoothstep((w - 1 - x) / fadeMarginX);
      }

      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const maxCh = Math.max(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      let alphaNorm = 0;

      switch (spec.alphaMode) {
        case "solid_painted": {
          // Keeps rich opaque painted shading while cleanly keying out pure black
          if (maxCh <= 9) {
            alphaNorm = 0;
          } else {
            alphaNorm = smoothstep((maxCh - 9) / 38);
            // Gently un-premultiply dark edge fringe to avoid black halos
            if (alphaNorm > 0.02 && alphaNorm < 0.98) {
              const boost = 1 / Math.max(0.45, alphaNorm);
              data[idx] = Math.min(255, Math.round(r * boost));
              data[idx + 1] = Math.min(255, Math.round(g * boost));
              data[idx + 2] = Math.min(255, Math.round(b * boost));
            }
          }
          break;
        }

        case "luma_crisp": {
          if (maxCh <= 12) {
            alphaNorm = 0;
          } else {
            alphaNorm = Math.pow(smoothstep((maxCh - 12) / 145), 0.78);
            const lift = 1 / Math.max(0.35, alphaNorm);
            data[idx] = Math.min(255, Math.round(r * lift));
            data[idx + 1] = Math.min(255, Math.round(g * lift));
            data[idx + 2] = Math.min(255, Math.round(b * lift));
          }
          break;
        }

        case "glow_additive": {
          if (maxCh <= 8) {
            alphaNorm = 0;
          } else {
            alphaNorm = Math.pow(Math.min(1, (maxCh - 8) / 185), 0.72);
            const lift = 1 / Math.max(0.4, alphaNorm);
            data[idx] = Math.min(255, Math.round(r * lift));
            data[idx + 1] = Math.min(255, Math.round(g * lift));
            data[idx + 2] = Math.min(255, Math.round(b * lift));
          }
          break;
        }

        case "sunbeam_shaft": {
          // Soft top fade & natural beam falloff
          const topFade = y < 14 ? smoothstep(y / 14) : 1.0;
          if (maxCh <= 6) {
            alphaNorm = 0;
          } else {
            alphaNorm = Math.pow(Math.min(1, (maxCh - 6) / 210), 0.9) * topFade;
            // Neutralize RGB slightly toward warm white so color tinting works cleanly
            data[idx] = Math.min(255, Math.round(r * 0.5 + 128));
            data[idx + 1] = Math.min(255, Math.round(g * 0.5 + 128));
            data[idx + 2] = Math.min(255, Math.round(b * 0.5 + 128));
          }
          break;
        }

        case "luma_soft":
        default: {
          if (luma <= 7) {
            alphaNorm = 0;
          } else {
            alphaNorm = Math.pow(Math.min(1, (luma - 7) / 220), 0.88);
            // Lift RGB toward pure luminous neutral so tinting to any color (light or dark) is pristine
            const mixWhite = 0.65;
            data[idx] = Math.min(255, Math.round(r * (1 - mixWhite) + 255 * mixWhite));
            data[idx + 1] = Math.min(255, Math.round(g * (1 - mixWhite) + 255 * mixWhite));
            data[idx + 2] = Math.min(255, Math.round(b * (1 - mixWhite) + 255 * mixWhite));
          }
          break;
        }
      }

      data[idx + 3] = Math.round(Math.max(0, Math.min(1, alphaNorm * edgeX * edgeY)) * 255);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Preload and extract all VFX particle & cloud sprites into transparent offscreen canvases.
 */
export function ensureSpritesLoaded(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const uniqueSrcs = Array.from(new Set(SPRITE_SPECS.map((s) => s.src)));
    const imgMap = new Map<string, HTMLImageElement>();

    await Promise.all(
      uniqueSrcs.map(async (src) => {
        try {
          const img = await loadImage(src);
          imgMap.set(src, img);
        } catch (err) {
          console.warn("Failed to load VFX sprite sheet:", src, err);
        }
      })
    );

    for (const spec of SPRITE_SPECS) {
      const img = imgMap.get(spec.src);
      if (img && !baseSpriteCache.has(spec.id)) {
        baseSpriteCache.set(spec.id, extractSpriteCanvas(img, spec));
      }
    }
  })();

  return initPromise;
}

/**
 * Returns a transparent PNG data URL of the painted parchment cumulus cloud for React <img> transitions.
 */
export async function getTransparentCloudDataUrl(): Promise<string> {
  if (cachedCloudDataUrl) return cachedCloudDataUrl;
  await ensureSpritesLoaded();
  const cloudCanvas = baseSpriteCache.get("cloud_parchment");
  if (!cloudCanvas) return parchmentCloudUrl;
  try {
    cachedCloudDataUrl = cloudCanvas.toDataURL("image/png");
    return cachedCloudDataUrl;
  } catch {
    return parchmentCloudUrl;
  }
}

/**
 * Returns a base or dynamically color-tinted offscreen canvas for ultra-fast 60fps drawImage rendering.
 * Preserves internal shading, veins, and highlights while adopting custom tint colors.
 */
export function getSprite(id: SpriteId, tintColor?: string): HTMLCanvasElement | null {
  const base = baseSpriteCache.get(id);
  if (!base) return null;

  if (!tintColor || tintColor === "#ffffff" || tintColor === "#fff" || tintColor === "white") {
    return base;
  }

  const normalized = tintColor.trim().toLowerCase();
  const key = `${id}|${normalized}`;
  const cached = tintedSpriteCache.get(key);
  if (cached) return cached;

  // Keep cache bounded
  if (tintedSpriteCache.size > 160) {
    const firstKey = tintedSpriteCache.keys().next().value;
    if (firstKey) tintedSpriteCache.delete(firstKey);
  }

  const canvas = document.createElement("canvas");
  canvas.width = base.width;
  canvas.height = base.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return base;

  // Draw base sprite
  ctx.drawImage(base, 0, 0);

  if (id === "ember" || id === "firefly") {
    // Preserve bright hot core while shifting outer glow hue
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = tintColor;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Re-add subtle luminous core highlight
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.35;
    ctx.drawImage(base, 0, 0);
  } else if (id === "fog_wisp" || id === "fog_tendril" || id === "sunbeam") {
    // Clean colorization preserving wispy alpha structure (works for both bright mist & dark storm clouds)
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = tintColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(base, 0, 0);
  } else {
    // Leaves, petals, snow, rain, bubbles, sand, moths, clouds:
    // Multiply tint preserves painted veins, specular highlights, and organic shadows
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = tintColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Slight screen lift for bright readability on dark maps
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.16;
    ctx.drawImage(base, 0, 0);

    // Mask cleanly to original extracted alpha
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(base, 0, 0);
  }

  tintedSpriteCache.set(key, canvas);
  return canvas;
}
