import React, { useEffect, useRef } from "react";
import { WeatherEffectConfig, Wall } from "../types";
import { ensureSpritesLoaded, getSprite, SpriteId } from "../utils/particleSprites";

export interface FoundryParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  baseSize: number;
  rotation: number;
  rotSpeed: number;
  pitch: number;
  pitchSpeed: number;
  alpha: number;
  maxAlpha: number;
  color: string;
  effect: string;
  phase: number;
  lifetime: number;
  age: number;
  layer: number; // 0 = background, 1 = mid, 2 = foreground
  swayAmp: number;
  swayFreq: number;
  leafType?: number; // 0 = maple, 1 = oak, 2 = birch (also used as sprite variant)
}

export interface SubEmitterSplash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  speed: number;
}

export interface LightningFlash {
  intensity: number; // 0 to 1
  decay: number;
  color: string;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!hex) return null;
  const clean = hex.trim();
  if (clean.startsWith("rgb")) {
    const match = clean.match(/\d+/g);
    if (match && match.length >= 3) {
      return { r: Number(match[0]), g: Number(match[1]), b: Number(match[2]) };
    }
  }
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(clean);
  if (result) {
    return {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    };
  }
  const shortResult = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(clean);
  if (shortResult) {
    return {
      r: parseInt(shortResult[1] + shortResult[1], 16),
      g: parseInt(shortResult[2] + shortResult[2], 16),
      b: parseInt(shortResult[3] + shortResult[3], 16),
    };
  }
  return null;
}

function normalizeOpaqueColor(color: string): string {
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
}

export function colorsAreSimilar(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
  tolerance: number
) {
  const distance = Math.sqrt(
    Math.pow(r1 - r2, 2) + Math.pow(g1 - g2, 2) + Math.pow(b1 - b2, 2)
  );
  const percentDiff = (distance / 441.67) * 100;
  return percentDiff <= tolerance;
}

// Helper to draw a centered raster sprite canvas
function drawCenteredSprite(
  ctx: CanvasRenderingContext2D,
  spriteId: SpriteId,
  width: number,
  height: number,
  tintColor?: string,
  offsetX: number = 0,
  offsetY: number = 0
): boolean {
  const sprite = getSprite(spriteId, tintColor ? normalizeOpaqueColor(tintColor) : undefined);
  if (!sprite) return false;
  ctx.drawImage(sprite, offsetX - width / 2, offsetY - height / 2, width, height);
  return true;
}

// ----------------- RASTER VFX SPRITE DRAWING FUNCTIONS -----------------

// 1. Macro Crystalline & Bokeh Snowflake Sprites
export function drawFoundrySnowflake(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  layer: number,
  variant: number = 0
) {
  const spriteId: SpriteId =
    layer === 0 ? "snow_bokeh" : variant % 2 === 0 ? "snow_hex" : "snow_dendrite";
  const drawDim = layer === 0 ? size * 2.4 : size * 2.7;
  drawCenteredSprite(ctx, spriteId, drawDim, drawDim, color);
}

// 2. High-Velocity Raindrop Motion Streak Sprite
export function drawFoundryRainStreak(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  vx: number,
  vy: number
) {
  ctx.save();
  const angle = Math.atan2(vy, vx);
  ctx.rotate(angle);
  const length = Math.max(size * 3.4, Math.sqrt(vx * vx + vy * vy) * 4.2);
  const thickness = Math.max(size * 1.15, 7);
  drawCenteredSprite(ctx, "rain_streak", length, thickness, color, -length * 0.35, 0);
  ctx.restore();
}

// 3. Painted Botanical Maple, Oak & Birch Leaf Sprites (with 3D pitch/roll tumbling)
export function drawFoundryLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  leafType: number = 0,
  pitch: number = 0
) {
  ctx.save();
  const scaleX = Math.cos(pitch);
  ctx.scale(scaleX, 1);
  const spriteId: SpriteId =
    leafType === 0 ? "leaf_maple" : leafType === 1 ? "leaf_oak" : "leaf_birch";
  const drawDim = size * 2.8;
  drawCenteredSprite(ctx, spriteId, drawDim, drawDim, color);
  ctx.restore();
}

// 4. Translucent Cherry Blossom / Sakura Petal Sprite
export function drawFoundrySakuraPetal(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  pitch: number = 0
) {
  ctx.save();
  const scaleX = Math.cos(pitch);
  ctx.scale(scaleX, 1);
  const drawDim = size * 2.5;
  drawCenteredSprite(ctx, "sakura_petal", drawDim, drawDim, color);
  ctx.restore();
}

// 5. Incandescent Molten Ember & Cinder Sprite
export function drawFoundryEmber(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  phase: number = 0
) {
  const flicker = 0.88 + 0.24 * Math.sin(phase * 2.4);
  const drawDim = size * 4.2 * flicker;
  drawCenteredSprite(ctx, "ember", drawDim, drawDim, color);
}

// 6. Bioluminescent Forest Firefly Orb Sprite
export function drawFoundryFirefly(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  phase: number = 0
) {
  const pulse = 0.85 + 0.25 * Math.sin(phase);
  const drawDim = size * 4.8 * pulse;
  drawCenteredSprite(ctx, "firefly", drawDim, drawDim, color);
}

// 7. Volumetric Curling Fog Mist & Painted Cloud Sprites
export function drawFoundryFogBlob(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  layer: number = 1,
  phase: number = 0,
  isCloud: boolean = false
) {
  ctx.save();

  if (isCloud) {
    // Rich painted cumulus clouds & atmospheric overcast banks
    const flip = Math.sin(phase * 10) >= 0 ? 1 : -1;
    ctx.scale(flip, 1);
    if (layer === 2) {
      drawCenteredSprite(ctx, "fog_tendril", size * 2.8, size * 1.9, color);
    } else if (layer === 0) {
      drawCenteredSprite(ctx, "fog_wisp", size * 2.9, size * 2.3, color);
    } else {
      drawCenteredSprite(ctx, "cloud_parchment", size * 2.9, size * 2.15, color);
    }
    ctx.restore();
    return;
  }

  if (layer === 0) {
    // Layer 0: Wide soft ground mist blanket
    drawCenteredSprite(ctx, "fog_wisp", size * 3.4, size * 2.2, color);
  } else if (layer === 2) {
    // Layer 2: Sinuous elongated mist tendril
    ctx.rotate(Math.sin(phase) * 0.25);
    drawCenteredSprite(ctx, "fog_tendril", size * 3.1, size * 2.0, color);
  } else {
    // Layer 1: Mid-altitude curling volumetric fog bank
    drawCenteredSprite(ctx, "fog_wisp", size * 2.8, size * 2.8, color);
  }

  ctx.restore();
}

// 8. Volumetric God Rays / Sunbeam Shaft Sprite (with suspended dust motes)
export function drawFoundrySunbeam(
  ctx: CanvasRenderingContext2D,
  width: number,
  length: number,
  color: string,
  phase: number = 0
) {
  ctx.save();
  const sway = Math.sin(phase * 0.45) * 0.04;
  ctx.rotate(sway);
  const drawW = width * 2.6;
  const drawH = length;
  drawCenteredSprite(ctx, "sunbeam", drawW, drawH, color, 0, drawH * 0.5);
  ctx.restore();
}

// 9. Translucent Shimmering Underwater Bubble Sprite
export function drawFoundryBubble(ctx: CanvasRenderingContext2D, size: number, color: string) {
  const drawDim = size * 2.5;
  drawCenteredSprite(ctx, "bubble", drawDim, drawDim, color);
}

// 10. Wind-Blown Desert Sand & Dust Puff Sprite
export function drawFoundrySandPuff(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  vx: number,
  vy: number
) {
  ctx.save();
  const angle = Math.atan2(vy, vx);
  ctx.rotate(angle);
  const drawW = size * 5.2;
  const drawH = size * 3.2;
  drawCenteredSprite(ctx, "sand_puff", drawW, drawH, color);
  ctx.restore();
}

// 11. Backlit Forest Moth / Fly Sprite (with rapid wing-flutter modulation)
export function drawFoundryMoth(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  t: number,
  phase: number
) {
  ctx.save();
  const flap = 0.65 + 0.35 * Math.sin(t * 24 + phase * 5);
  ctx.scale(1, flap);
  const drawDim = size * 3.0;
  drawCenteredSprite(ctx, "moth", drawDim, drawDim, color);
  ctx.restore();
}

// ----------------- WEATHER COMPONENT -----------------

export interface WeatherEffectProps {
  effect?: string | undefined;
  effects?: WeatherEffectConfig[];
  width?: number;
  height?: number;
  style?: React.CSSProperties;
  walls?: Wall[];
  mapImageUrl?: string;
  mapWallColor?: string;
  mapWallColors?: Array<{ color: string; tolerance?: number }>;
  mapWallTolerance?: number;
}

export default function WeatherEffect({
  effect,
  effects,
  width,
  height,
  style,
  walls = [],
  mapImageUrl,
  mapWallColor,
  mapWallColors = [],
  mapWallTolerance = 25,
}: WeatherEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenBufferRef = useRef<{ data: Uint8ClampedArray; w: number; h: number } | null>(null);
  const particlesRef = useRef<FoundryParticle[]>([]);
  const splashesRef = useRef<SubEmitterSplash[]>([]);
  const lightningRef = useRef<LightningFlash>({ intensity: 0, decay: 0.92, color: "#ffffff" });
  const lastLightningTimeRef = useRef<number>(0);
  const lastConfigRef = useRef<string>("");
  const lastTimeRef = useRef<number>(performance.now());

  // Load map image buffer for collision & interior occlusion
  useEffect(() => {
    if (!mapImageUrl) {
      offscreenBufferRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const maxDim = 400;
        let w = img.naturalWidth || img.width || 400;
        let h = img.naturalHeight || img.height || 300;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          offscreenBufferRef.current = {
            data: imgData.data,
            w,
            h,
          };
        }
      } catch (_) {
        offscreenBufferRef.current = null;
      }
    };
    img.src = mapImageUrl;
  }, [mapImageUrl]);

  const isColorBlocked = (x: number, y: number, avoidColorHex?: string, avoidTolerance: number = 25) => {
    const buffer = offscreenBufferRef.current;
    if (!buffer) return false;

    const w = width || window.innerWidth;
    const h = height || window.innerHeight;

    const offX = Math.floor((x / w) * buffer.w);
    const offY = Math.floor((y / h) * buffer.h);

    if (offX < 0 || offX >= buffer.w || offY < 0 || offY >= buffer.h) return false;

    const idx = (offY * buffer.w + offX) * 4;
    const r = buffer.data[idx];
    const g = buffer.data[idx + 1];
    const b = buffer.data[idx + 2];
    const a = buffer.data[idx + 3];
    if (a === 0) return false;

    if (mapWallColor) {
      const targetRgb = hexToRgb(mapWallColor);
      if (targetRgb && colorsAreSimilar(r, g, b, targetRgb.r, targetRgb.g, targetRgb.b, mapWallTolerance)) {
        return true;
      }
    }

    if (mapWallColors && mapWallColors.length > 0) {
      for (const wc of mapWallColors) {
        if (wc.color) {
          const targetRgb = hexToRgb(wc.color);
          if (targetRgb && colorsAreSimilar(r, g, b, targetRgb.r, targetRgb.g, targetRgb.b, wc.tolerance ?? 25)) {
            return true;
          }
        }
      }
    }

    if (avoidColorHex) {
      const targetRgb = hexToRgb(avoidColorHex);
      if (targetRgb && colorsAreSimilar(r, g, b, targetRgb.r, targetRgb.g, targetRgb.b, avoidTolerance)) {
        return true;
      }
    }

    return false;
  };

  // Helper to spawn a Foundry VTT particle
  const spawnParticle = (
    effType: string,
    densityScale: number,
    speedScale: number,
    sizeScale: number,
    directionDeg: number,
    opacityVal: number,
    tintColor?: string,
    currentW: number = 1000,
    currentH: number = 700,
    randomY: boolean = true
  ): FoundryParticle => {
    let px = Math.random() * currentW;
    let py = randomY ? Math.random() * currentH : -10;
    const rad = ((directionDeg ?? 105) * Math.PI) / 180;
    const baseSpeed = 1.0 * (speedScale || 1.0);

    let vx = Math.cos(rad) * baseSpeed * 3;
    let vy = Math.sin(rad) * baseSpeed * 3;
    let size = 10 * (sizeScale || 1.0);
    let color = tintColor || "#ffffff";
    let rotSpeed = (Math.random() - 0.5) * 0.05;
    let pitchSpeed = 0.02 + Math.random() * 0.04;
    let swayAmp = 20 + Math.random() * 30;
    let swayFreq = 1.0 + Math.random() * 1.5;
    let maxAlpha = opacityVal ?? 0.9;
    let layer = Math.floor(Math.random() * 3); // 0, 1, 2
    let leafType = Math.floor(Math.random() * 3);

    switch (effType) {
      case "rain":
        size = 8 * (sizeScale || 1.0);
        vx = Math.cos(rad) * (18 + Math.random() * 6) * speedScale;
        vy = Math.sin(rad) * (18 + Math.random() * 6) * speedScale;
        color = tintColor || "#d0e8ee";
        maxAlpha = (0.7 + Math.random() * 0.3) * (opacityVal || 0.85);
        break;

      case "storm":
        size = 10 * (sizeScale || 1.0);
        vx = Math.cos(rad) * (24 + Math.random() * 8) * speedScale;
        vy = Math.sin(rad) * (24 + Math.random() * 8) * speedScale;
        color = tintColor || "#b8d5e5";
        maxAlpha = (0.8 + Math.random() * 0.2) * (opacityVal || 0.9);
        break;

      case "snow":
        size = (4 + Math.random() * 8) * (sizeScale || 1.0);
        vx = Math.cos(rad) * (1.2 + Math.random() * 1.5) * speedScale;
        vy = Math.sin(rad) * (1.5 + Math.random() * 2.0) * speedScale;
        color = tintColor || "#ffffff";
        swayAmp = 15 + Math.random() * 25;
        swayFreq = 0.8 + Math.random() * 1.2;
        rotSpeed = (Math.random() - 0.5) * 0.03;
        maxAlpha = (0.6 + Math.random() * 0.4) * (opacityVal || 0.9);
        break;

      case "blizzard":
        size = (5 + Math.random() * 9) * (sizeScale || 1.0);
        vx = -Math.abs(Math.cos(rad) * (14 + Math.random() * 8) * speedScale);
        vy = (1.5 + Math.random() * 3.0) * speedScale;
        color = tintColor || "#e0f2fe";
        swayAmp = 8 + Math.random() * 12;
        swayFreq = 3.0;
        maxAlpha = (0.7 + Math.random() * 0.3) * (opacityVal || 0.85);
        break;

      case "autumn_leaves":
      case "leaves_orange":
      case "leaves_green": {
        size = (12 + Math.random() * 8) * (sizeScale || 1.0);
        vx = Math.cos(rad) * (2.2 + Math.random() * 1.8) * speedScale;
        vy = Math.sin(rad) * (2.0 + Math.random() * 1.5) * speedScale;
        const leafHues =
          effType === "leaves_green"
            ? ["#2ecc71", "#27ae60", "#52b788", "#74c69d", "#40916c"]
            : ["#d94823", "#e58e26", "#f1c40f", "#b71540", "#a63a1e"];
        color = tintColor || leafHues[Math.floor(Math.random() * leafHues.length)];
        swayAmp = 25 + Math.random() * 35;
        swayFreq = 1.2 + Math.random() * 0.8;
        rotSpeed = (Math.random() - 0.5) * 0.06;
        pitchSpeed = 0.03 + Math.random() * 0.05;
        maxAlpha = (0.8 + Math.random() * 0.2) * (opacityVal || 0.95);
        break;
      }

      case "cherry_blossoms":
      case "petals_pink": {
        size = (10 + Math.random() * 6) * (sizeScale || 1.0);
        vx = Math.cos(rad) * (2.0 + Math.random() * 1.5) * speedScale;
        vy = Math.sin(rad) * (1.8 + Math.random() * 1.2) * speedScale;
        const sakuraHues = ["#f689a7", "#ffb7c5", "#ffc0cb", "#e056fd"];
        color = tintColor || sakuraHues[Math.floor(Math.random() * sakuraHues.length)];
        swayAmp = 20 + Math.random() * 30;
        swayFreq = 1.5;
        rotSpeed = (Math.random() - 0.5) * 0.05;
        pitchSpeed = 0.04 + Math.random() * 0.04;
        maxAlpha = (0.75 + Math.random() * 0.25) * (opacityVal || 0.9);
        break;
      }

      case "embers":
        size = (4 + Math.random() * 6) * (sizeScale || 1.0);
        if (!randomY) py = currentH + 10;
        vx = (Math.random() - 0.5) * 1.5 * speedScale;
        vy = -(2.5 + Math.random() * 3.5) * speedScale; // Rising up
        color = tintColor || "#ff5722";
        swayAmp = 8 + Math.random() * 14;
        swayFreq = 2.5 + Math.random() * 2.0;
        maxAlpha = (0.8 + Math.random() * 0.2) * (opacityVal || 0.95);
        break;

      case "fireflies":
        size = (5 + Math.random() * 5) * (sizeScale || 1.0);
        vx = (Math.random() - 0.5) * 0.8 * speedScale;
        vy = (Math.random() - 0.5) * 0.8 * speedScale;
        color = tintColor || "#bef264";
        swayAmp = 15;
        swayFreq = 0.6;
        maxAlpha = (0.7 + Math.random() * 0.3) * (opacityVal || 0.95);
        break;

      case "flies":
        size = (7 + Math.random() * 6) * (sizeScale || 1.0);
        vx = (Math.random() - 0.5) * 1.6 * speedScale;
        vy = (Math.random() - 0.5) * 1.6 * speedScale;
        color = tintColor || "#d6d3c4";
        swayAmp = 22;
        swayFreq = 2.4 + Math.random() * 1.6;
        maxAlpha = (0.65 + Math.random() * 0.3) * (opacityVal || 0.85);
        break;

      case "fog":
        // 3-layer volumetric mist distribution with responsive scaling
        layer = Math.floor(Math.random() * 3);
        if (layer === 0) {
          // Layer 0: Ground Mist Blanket
          size = (210 + Math.random() * 170) * (sizeScale || 1.0);
          vx = Math.cos(rad) * (0.35 + Math.random() * 0.3) * speedScale;
          vy = Math.sin(rad) * (0.12 + Math.random() * 0.15) * speedScale;
          maxAlpha = (0.32 + Math.random() * 0.22) * (opacityVal || 0.65);
        } else if (layer === 2) {
          // Layer 2: Wispy Sinuous Tendril
          size = (130 + Math.random() * 120) * (sizeScale || 1.0);
          vx = Math.cos(rad) * (0.75 + Math.random() * 0.45) * speedScale;
          vy = Math.sin(rad) * (0.25 + Math.random() * 0.3) * speedScale;
          maxAlpha = (0.38 + Math.random() * 0.24) * (opacityVal || 0.65);
        } else {
          // Layer 1: Mid-Altitude Rolling Fog Bank
          size = (165 + Math.random() * 145) * (sizeScale || 1.0);
          vx = Math.cos(rad) * (0.55 + Math.random() * 0.4) * speedScale;
          vy = Math.sin(rad) * (0.18 + Math.random() * 0.22) * speedScale;
          maxAlpha = (0.35 + Math.random() * 0.24) * (opacityVal || 0.65);
        }
        color = tintColor || "#cbd5e1";
        rotSpeed = (Math.random() - 0.5) * 0.004;
        swayAmp = 12 + Math.random() * 18;
        swayFreq = 0.5 + Math.random() * 0.5;
        break;

      case "sandstorm":
      case "sand": {
        size = (6 + Math.random() * 10) * (sizeScale || 1.0);
        vx = -Math.abs(Math.cos(rad) * (16 + Math.random() * 10) * speedScale);
        vy = (Math.random() - 0.4) * 4 * speedScale;
        const sandHues = ["#d4a373", "#e9c46a", "#f4a261", "#e76f51", "#ccd5ae"];
        color = tintColor || sandHues[Math.floor(Math.random() * sandHues.length)];
        maxAlpha = (0.55 + Math.random() * 0.35) * (opacityVal || 0.8);
        break;
      }

      case "sunbeams":
        size = (150 + Math.random() * 110) * (sizeScale || 1.0);
        vx = 0.12 * speedScale;
        vy = 0.04 * speedScale;
        color = tintColor || "#fef08a";
        maxAlpha = 0.52 * (opacityVal || 0.55);
        py = -40;
        break;

      case "caustics":
        size = (6 + Math.random() * 12) * (sizeScale || 1.0);
        if (!randomY) py = currentH + 10;
        vx = (Math.random() - 0.5) * 0.8 * speedScale;
        vy = -(1.2 + Math.random() * 1.8) * speedScale; // Rising bubbles
        color = tintColor || "#7dd3fc";
        swayAmp = 10;
        swayFreq = 1.8;
        maxAlpha = 0.78 * (opacityVal || 0.75);
        break;

      case "clouds":
        size = (240 + Math.random() * 200) * (sizeScale || 1.0);
        vx = Math.cos(rad) * 0.75 * speedScale;
        vy = Math.sin(rad) * 0.35 * speedScale;
        color = tintColor || "#475569";
        maxAlpha = (0.36 + Math.random() * 0.18) * (opacityVal || 0.55);
        rotSpeed = 0;
        swayAmp = 14;
        swayFreq = 0.35;
        break;

      default:
        break;
    }

    return {
      x: px,
      y: py,
      vx,
      vy,
      size,
      baseSize: size,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed,
      pitch: Math.random() * Math.PI * 2,
      pitchSpeed,
      alpha: maxAlpha,
      maxAlpha,
      color,
      effect: effType,
      phase: Math.random() * Math.PI * 2,
      lifetime: 4 + Math.random() * 6,
      age: Math.random() * 4,
      layer,
      swayAmp,
      swayFreq,
      leafType,
    };
  };

  // Preload all raster particle & cloud sprites once on mount
  useEffect(() => {
    ensureSpritesLoaded();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ensureSpritesLoaded();

    // Normalizing active configs
    const activeConfigs: WeatherEffectConfig[] = [];
    if (effects && effects.length > 0) {
      activeConfigs.push(...effects);
    } else if (effect && effect !== "none") {
      activeConfigs.push({
        id: "legacy",
        effect: effect,
        quantity: 100,
        scale: 1,
        speed: 1,
      });
    }

    const currentConfigStr = JSON.stringify({ effect, effects, mapImageUrl });

    if (activeConfigs.length === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particlesRef.current = [];
      splashesRef.current = [];
      lastConfigRef.current = currentConfigStr;
      return;
    }

    let animationFrameId: number;

    const handleResize = () => {
      canvas.width = width || window.innerWidth;
      canvas.height = height || window.innerHeight;
    };
    handleResize();

    const currentW = width || canvas.width;
    const currentH = height || canvas.height;

    // Initialize particles
    if (currentConfigStr !== lastConfigRef.current || particlesRef.current.length === 0) {
      const particles: FoundryParticle[] = [];
      splashesRef.current = [];

      for (const conf of activeConfigs) {
        const eff = conf.effect || "rain";
        let baseCount = 90;
        const scaleFactor = Math.max(0.35, Math.min(2.5, Math.sqrt(conf.scale ?? 1.0)));
        if (eff === "fog") {
          baseCount = Math.round(26 / scaleFactor);
        } else if (eff === "clouds") {
          baseCount = Math.round(18 / scaleFactor);
        } else if (eff === "sunbeams") {
          baseCount = Math.round(14 / scaleFactor);
        } else if (eff === "flies") {
          baseCount = 45;
        }

        const count = Math.min(
          350,
          Math.max(6, Math.round(((conf.quantity ?? 100) / 100) * baseCount))
        );

        for (let i = 0; i < count; i++) {
          particles.push(
            spawnParticle(
              eff,
              (conf.quantity ?? 100) / 100,
              conf.speed ?? 1.0,
              conf.scale ?? 1.0,
              (conf as any).direction ?? (conf.custom_vx !== undefined ? Math.atan2(conf.custom_vy || 1, conf.custom_vx || 1) * (180 / Math.PI) : 105),
              (conf as any).opacity ?? 0.9,
              conf.custom_color || (conf as any).tint,
              currentW,
              currentH,
              true
            )
          );
        }
      }

      particlesRef.current = particles;
      lastConfigRef.current = currentConfigStr;
      lastTimeRef.current = performance.now();
    }

    let t = 0;

    const animate = (timestamp: number) => {
      const now = timestamp || performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;
      t += dt;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const latestW = width || canvas.width;
      const latestH = height || canvas.height;
      const particles = particlesRef.current;
      const splashes = splashesRef.current;

      // 1. Process Lightning for Storms
      const hasStorm = activeConfigs.some((c) => c.effect === "storm" || (c as any).lightning);
      if (hasStorm) {
        if (now - lastLightningTimeRef.current > 4000 + Math.random() * 8000) {
          lastLightningTimeRef.current = now;
          lightningRef.current.intensity = 0.85 + Math.random() * 0.15;
          lightningRef.current.decay = 0.88;
        }
      }

      if (lightningRef.current.intensity > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(235, 245, 255, ${lightningRef.current.intensity * 0.45})`;
        ctx.fillRect(0, 0, latestW, latestH);
        ctx.restore();
        lightningRef.current.intensity *= Math.pow(lightningRef.current.decay, dt * 60);
      }

      // 2. Render Sub-Emitter Splashes using photorealistic splash crown & ripple sprite
      if (splashes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        for (let sIdx = splashes.length - 1; sIdx >= 0; sIdx--) {
          const sp = splashes[sIdx];
          sp.radius += sp.speed * dt * 60;
          sp.alpha -= 0.028 * dt * 60;
          if (sp.alpha <= 0 || sp.radius >= sp.maxRadius) {
            splashes.splice(sIdx, 1);
            continue;
          }
          ctx.globalAlpha = Math.max(0, Math.min(1, sp.alpha * 0.85));
          drawCenteredSprite(
            ctx,
            "rain_splash",
            sp.radius * 2.8,
            sp.radius * 1.4,
            sp.color,
            sp.x,
            sp.y
          );
        }
        ctx.restore();
      }

      // 3. Render and Update Foundry Weather Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.age += dt;
        p.rotation += p.rotSpeed * dt * 60;
        p.pitch += p.pitchSpeed * dt * 60;

        // Dynamic motion & sway
        let moveX = p.vx * dt * 60;
        let moveY = p.vy * dt * 60;

        if (
          p.effect === "snow" ||
          p.effect === "autumn_leaves" ||
          p.effect === "leaves_orange" ||
          p.effect === "leaves_green" ||
          p.effect === "cherry_blossoms" ||
          p.effect === "petals_pink"
        ) {
          moveX += Math.sin(t * p.swayFreq + p.phase) * (p.swayAmp * 0.04);
        } else if (p.effect === "embers") {
          moveX += (Math.sin(t * p.swayFreq + p.phase) + (Math.random() - 0.5) * 0.6) * 1.2;
        } else if (p.effect === "fireflies") {
          moveX += Math.cos(t * p.swayFreq + p.phase) * 0.8;
          moveY += Math.sin(t * p.swayFreq * 0.8 + p.phase) * 0.8;
        } else if (p.effect === "flies") {
          moveX += Math.cos(t * p.swayFreq + p.phase) * 1.4;
          moveY += Math.sin(t * p.swayFreq * 1.3 + p.phase) * 1.2;
        } else if (p.effect === "fog" || p.effect === "clouds") {
          // Aerodynamic atmospheric curl-drift and rolling convection
          moveX += Math.sin(t * (p.swayFreq || 0.4) + p.phase + p.y * 0.002) * (p.swayAmp || 12) * 0.05;
          moveY += Math.cos(t * (p.swayFreq || 0.4) * 0.8 + p.phase + p.x * 0.002) * (p.swayAmp || 12) * 0.03;
        }

        p.x += moveX;
        p.y += moveY;

        // Check occlusion / wall collision for rain/snow/leaves
        if (p.effect === "rain" || p.effect === "storm") {
          if (isColorBlocked(p.x, p.y, undefined, 25)) {
            if (splashes.length < 60) {
              splashes.push({
                x: p.x,
                y: p.y,
                radius: 3,
                maxRadius: 10 + Math.random() * 10,
                alpha: 0.9,
                color: p.color || "#d0e8ee",
                speed: 0.85 + Math.random() * 0.4,
              });
            }
            p.x = Math.random() * latestW;
            p.y = -10;
            continue;
          }
        }

        // Dynamic boundary margin & continuous wrapping for atmospheric layers
        const isContinuousAtmospheric =
          p.effect === "fog" || p.effect === "clouds" || p.effect === "sunbeams";
        const margin = isContinuousAtmospheric
          ? Math.max(280, (p.baseSize || p.size || 140) * 1.9)
          : 200;

        const isOutOfBounds =
          p.x < -margin ||
          p.x > latestW + margin ||
          p.y < -margin ||
          p.y > latestH + margin ||
          (!isContinuousAtmospheric && p.age >= p.lifetime);

        if (isOutOfBounds) {
          if (p.effect === "rain" || p.effect === "storm") {
            if (p.y >= latestH && splashes.length < 60) {
              splashes.push({
                x: p.x,
                y: latestH - 2,
                radius: 3,
                maxRadius: 12 + Math.random() * 7,
                alpha: 0.85,
                color: p.color || "#d0e8ee",
                speed: 0.85,
              });
            }
          }

          p.age = 0;
          if (p.effect === "embers" || p.effect === "caustics") {
            p.x = Math.random() * latestW;
            p.y = latestH + 10;
          } else if (p.effect === "sunbeams") {
            p.x = Math.random() * latestW;
            p.y = -40;
          } else if (p.effect === "fog" || p.effect === "clouds") {
            if (p.vx >= 0 && p.x > latestW + margin) {
              p.x = -margin * 0.85;
              p.y = Math.random() * latestH;
            } else if (p.vx < 0 && p.x < -margin) {
              p.x = latestW + margin * 0.85;
              p.y = Math.random() * latestH;
            } else if (p.vy >= 0 && p.y > latestH + margin) {
              p.y = -margin * 0.85;
              p.x = Math.random() * latestW;
            } else if (p.vy < 0 && p.y < -margin) {
              p.y = latestH + margin * 0.85;
              p.x = Math.random() * latestW;
            } else {
              p.x = -margin * 0.85;
              p.y = Math.random() * latestH;
            }
          } else if (p.effect === "flies" || p.effect === "fireflies") {
            p.x = Math.random() * latestW;
            p.y = Math.random() * latestH;
          } else if (p.vx < -5) {
            p.x = latestW + 10;
            p.y = Math.random() * latestH;
          } else {
            p.x = Math.random() * latestW;
            p.y = -10;
          }
          continue;
        }

        // Render Particle Sprite
        ctx.save();
        ctx.translate(p.x, p.y);

        // Apply appropriate orientation per particle type
        if (p.effect === "sunbeams") {
          // Gentle natural diagonal god-ray angle
          ctx.rotate(-0.32 + Math.sin(p.phase) * 0.08);
        } else if (p.effect === "clouds") {
          // Keep painted cumulus clouds upright with subtle organic sway
          ctx.rotate(Math.sin(t * 0.15 + p.phase) * 0.05);
        } else if (p.effect === "flies") {
          ctx.rotate(Math.atan2(moveY, moveX) + Math.PI / 2);
        } else if (
          p.effect !== "rain" &&
          p.effect !== "storm" &&
          p.effect !== "sandstorm" &&
          p.effect !== "sand"
        ) {
          ctx.rotate(p.rotation);
        }

        let renderAlpha = p.alpha;
        if (p.effect === "fireflies") {
          renderAlpha = p.maxAlpha * (0.25 + 0.75 * Math.pow(Math.sin(t * 1.8 + p.phase), 2));
        } else if (p.effect === "embers") {
          renderAlpha = p.maxAlpha * Math.max(0.1, 1.0 - (latestH - p.y) / (latestH * 1.1));
        } else if (p.effect === "sunbeams") {
          renderAlpha = p.maxAlpha * (0.65 + 0.35 * Math.sin(t * 0.8 + p.phase));
        } else if (p.effect === "fog" || p.effect === "clouds") {
          renderAlpha = p.maxAlpha * (0.82 + 0.18 * Math.sin(t * 0.45 + p.phase));
        }

        ctx.globalAlpha = Math.max(0, Math.min(1, renderAlpha));

        // Use screen blend mode for luminous & atmospheric glow elements
        if (p.effect === "embers" || p.effect === "fireflies" || p.effect === "sunbeams") {
          ctx.globalCompositeOperation = "screen";
        }

        const dynamicFogSize = (p.baseSize || p.size) * (0.94 + 0.12 * Math.sin(t * 0.45 + p.phase));

        switch (p.effect) {
          case "rain":
          case "storm":
            drawFoundryRainStreak(ctx, p.size, p.color, p.vx, p.vy);
            break;

          case "snow":
          case "blizzard":
            drawFoundrySnowflake(ctx, p.size, p.color, p.layer, p.leafType || 0);
            break;

          case "autumn_leaves":
          case "leaves_orange":
          case "leaves_green":
            drawFoundryLeaf(ctx, p.size, p.color, p.leafType || 0, p.pitch);
            break;

          case "cherry_blossoms":
          case "petals_pink":
            drawFoundrySakuraPetal(ctx, p.size, p.color, p.pitch);
            break;

          case "embers":
            drawFoundryEmber(ctx, p.size, p.color, p.phase + t * 1.5);
            break;

          case "fireflies":
            drawFoundryFirefly(ctx, p.size, p.color, p.phase + t * 1.2);
            break;

          case "flies":
            drawFoundryMoth(ctx, p.size, p.color, t, p.phase);
            break;

          case "fog":
            drawFoundryFogBlob(ctx, dynamicFogSize, p.color, p.layer, p.phase + t * 0.3, false);
            break;

          case "sunbeams":
            drawFoundrySunbeam(ctx, p.size, latestH * 1.45, p.color, p.phase + t * 0.8);
            break;

          case "caustics":
            drawFoundryBubble(ctx, p.size, p.color);
            break;

          case "clouds":
            drawFoundryFogBlob(ctx, dynamicFogSize, p.color, p.layer ?? 1, p.phase + t * 0.15, true);
            break;

          case "sandstorm":
          case "sand":
          default:
            drawFoundrySandPuff(ctx, p.size, p.color, p.vx || -1, p.vy || 0);
            break;
        }

        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [effects, effect, width, height, mapImageUrl, mapWallColor, mapWallColors, mapWallTolerance]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{
        width: "100%",
        height: "100%",
        ...style,
      }}
    />
  );
}
