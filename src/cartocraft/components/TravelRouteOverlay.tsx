import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  RoutePoint,
  RouteTerrainSpan,
  TravelMode,
  TravelPoint,
} from "../utils/travelPlanner";

interface TravelRouteOverlayProps {
  pointA: TravelPoint | null;
  pointB: TravelPoint | null;
  routePoints?: RoutePoint[];
  selectedMode: TravelMode;
  spans: RouteTerrainSpan[];
  isPlanar?: boolean;
  isLandUnreachable?: boolean;
}

type VehicleMode = Exclude<TravelMode, "auto">;

function getSegmentColor(mode: VehicleMode, isUnreachable = false): string {
  if (isUnreachable) return "#f87171"; // subtle warning coral-red
  switch (mode) {
    case "ship":
      return "#38bdf8";
    case "portal":
      return "#c084fc";
    case "air":
      return "#7dd3fc";
    case "foot":
      return "#a3e635";
    case "wagon":
      return "#f59e0b";
    case "horse":
    default:
      return "#e5c174";
  }
}

function MiniVehicleIcon({ mode, color }: { mode: VehicleMode; color: string }) {
  switch (mode) {
    case "ship":
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <path d="M11 4.5C14.8 6.8 16.4 10 16.4 13.8H11V4.5Z" fill={color} fillOpacity="0.92" />
          <path d="M10.2 6.8C8.1 8.5 7 11 7 13.8H10.2V6.8Z" fill="#f8fafc" fillOpacity="0.72" />
          <path d="M10.6 3.5V15" stroke="#f8fafc" strokeWidth="1.2" strokeLinecap="round" />
          <path
            d="M4.2 14.8H19.6L17.4 18.6H6.8L4.2 14.8Z"
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M3.2 20.2C6 19.3 8.5 21 11.4 20.2C14.3 19.3 17 21 20.6 20.1"
            stroke={color}
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
        </svg>
      );
    case "horse":
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <path
            d="M5.5 14.5C5.2 12.6 6.7 11.1 8.6 11.1H13.5L15.8 7.5L18.2 8.2L17.2 10.2L19 11.5L18 12.8L15.8 12.2L15.2 14.2L17.2 18.5H15.2L13.5 15.2H9.6L8.2 18.5H6.3L7.2 15.2L4.5 16L3.6 14.7L5.5 14.5Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path d="M11 7.2L12.6 8.3L11.8 11.2H9.8L10.3 8.2L11 7.2Z" fill="#f8fafc" fillOpacity="0.9" />
          <circle cx="11.6" cy="6" r="1.25" fill="#f8fafc" />
        </svg>
      );
    case "wagon":
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <path
            d="M4.5 13V9.6C4.5 7.4 6.2 5.8 8.3 5.8H14.2C16.2 5.8 17.8 7.4 17.8 9.6V13H4.5Z"
            fill="#f8fafc"
            fillOpacity="0.88"
            stroke={color}
            strokeWidth="1"
          />
          <rect x="3.5" y="12.2" width="15.2" height="3.6" rx="1" fill={color} stroke="#0f172a" strokeWidth="0.8" />
          <path d="M18.7 14H21.2" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="7.4" cy="17.2" r="2.2" fill="#0f172a" stroke={color} strokeWidth="1.3" />
          <circle cx="14.9" cy="17.2" r="2.2" fill="#0f172a" stroke={color} strokeWidth="1.3" />
        </svg>
      );
    case "foot":
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <circle cx="11.5" cy="5.6" r="1.9" fill="#f8fafc" />
          <path
            d="M9 12.2L10.8 8.2H12.8L14.5 11.4L12.6 13.8L14.2 19.2H12.2L10.8 14.5L8.6 19.2H6.7L9 12.2Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <path d="M16.2 6.8L17.4 19.2" stroke="#f8fafc" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "air":
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <path
            d="M3.5 11.5L10.5 10.2L14.8 4.8L16.5 5.4L14.2 10.6L20.5 11.6L14.2 13.4L16.2 18.4L14.5 19L10.5 13.6L5.2 14.5L3.5 11.5Z"
            fill={color}
            stroke="#0f172a"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <circle cx="18.2" cy="11.6" r="1.1" fill="#f8fafc" />
        </svg>
      );
    case "portal":
    default:
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <ellipse cx="12" cy="12" rx="5.5" ry="8" stroke={color} strokeWidth="1.6" />
          <ellipse cx="12" cy="12" rx="2.8" ry="5" fill={color} fillOpacity="0.55" />
          <circle cx="12" cy="12" r="1.5" fill="#f8fafc" />
        </svg>
      );
  }
}

function getVehicleMicroStyle(mode: VehicleMode, t: number): string {
  switch (mode) {
    case "ship": {
      const bob = Math.sin(t * Math.PI * 16) * 2.2;
      const tilt = Math.sin(t * Math.PI * 12) * 5;
      return `translateY(${bob.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg)`;
    }
    case "horse":
    case "foot": {
      const hop = -Math.abs(Math.sin(t * Math.PI * 22)) * 2.6;
      return `translateY(${hop.toFixed(1)}px)`;
    }
    case "wagon": {
      const bump = Math.sin(t * Math.PI * 28) * 1.1;
      return `translateY(${bump.toFixed(1)}px)`;
    }
    case "air": {
      const soar = Math.sin(t * Math.PI * 8) * 3.5;
      return `translateY(${soar.toFixed(1)}px)`;
    }
    case "portal":
    default: {
      const pulse = 0.9 + Math.sin(t * Math.PI * 16) * 0.16;
      return `scale(${pulse.toFixed(2)})`;
    }
  }
}

function samplePolyline(
  pts: RoutePoint[],
  cumLens: number[],
  totalLen: number,
  t: number
): { x: number; y: number; dx: number } {
  if (pts.length === 0) return { x: 0, y: 0, dx: 1 };
  if (pts.length === 1 || totalLen <= 0.0001) return { x: pts[0].x, y: pts[0].y, dx: 1 };
  const target = Math.max(0, Math.min(1, t)) * totalLen;
  for (let i = 1; i < pts.length; i++) {
    if (cumLens[i] >= target || i === pts.length - 1) {
      const segStart = cumLens[i - 1];
      const segLen = Math.max(0.0001, cumLens[i] - segStart);
      const localT = Math.max(0, Math.min(1, (target - segStart) / segLen));
      const a = pts[i - 1];
      const b = pts[i];
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        dx: b.x - a.x,
      };
    }
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, dx: 1 };
}

export default function TravelRouteOverlay({
  pointA,
  pointB,
  routePoints,
  selectedMode,
  spans,
  isPlanar = false,
  isLandUnreachable = false,
}: TravelRouteOverlayProps) {
  const [progress, setProgress] = useState(0);
  const effectiveSelectedMode: TravelMode =
    isPlanar && selectedMode === "auto" ? "portal" : selectedMode;

  const polyline = useMemo<RoutePoint[]>(() => {
    if (!pointA || !pointB) return [];
    if (
      routePoints &&
      routePoints.length >= 2 &&
      effectiveSelectedMode !== "portal" &&
      effectiveSelectedMode !== "air"
    ) {
      return routePoints;
    }
    return [
      { x: pointA.x, y: pointA.y },
      { x: pointB.x, y: pointB.y },
    ];
  }, [pointA, pointB, routePoints, effectiveSelectedMode]);

  const { cumLens, totalLen } = useMemo(() => {
    const lens: number[] = [0];
    let acc = 0;
    for (let i = 1; i < polyline.length; i++) {
      acc += Math.hypot(polyline[i].x - polyline[i - 1].x, polyline[i].y - polyline[i - 1].y);
      lens.push(acc);
    }
    return { cumLens: lens, totalLen: acc };
  }, [polyline]);

  const effectiveSpans = useMemo<RouteTerrainSpan[]>(() => {
    if (effectiveSelectedMode === "portal") {
      return [{ fromT: 0, toT: 1, terrain: "land", mode: "portal" }];
    }
    if (spans && spans.length > 0) return spans;
    const fallbackMode: VehicleMode =
      effectiveSelectedMode === "auto" ? "horse" : effectiveSelectedMode;
    return [{ fromT: 0, toT: 1, terrain: fallbackMode === "ship" ? "water" : "land", mode: fallbackMode }];
  }, [spans, effectiveSelectedMode]);

  useEffect(() => {
    if (!pointA || !pointB) {
      setProgress(0);
      return;
    }

    const isPortal = effectiveSelectedMode === "portal";
    const travelDurationMs = isPortal ? 2400 : 7200;
    const pauseMs = isPortal ? 700 : 650;
    const cycleMs = travelDurationMs + pauseMs;
    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - startTime) % cycleMs;
      if (elapsed <= travelDurationMs) {
        const raw = elapsed / travelDurationMs;
        const eased =
          raw < 0.08
            ? (raw / 0.08) * (raw / 0.08) * 0.08
            : raw > 0.92
            ? 1 - Math.pow((1 - raw) / 0.08, 2) * 0.08
            : raw;
        setProgress(eased);
      } else {
        setProgress(1);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pointA?.x, pointA?.y, pointB?.x, pointB?.y, effectiveSelectedMode, polyline.length]);

  if (!pointA && !pointB) return null;

  const hasBoth = Boolean(pointA && pointB && polyline.length >= 2);
  const dxStraight = hasBoth ? pointB!.x - pointA!.x : 0;
  const dyStraight = hasBoth ? pointB!.y - pointA!.y : 0;

  const vSample = hasBoth
    ? samplePolyline(polyline, cumLens, totalLen, progress)
    : { x: 0, y: 0, dx: 1 };
  const headingLeft = vSample.dx < -0.1;

  const activeSpan =
    effectiveSpans.find((s) => progress >= s.fromT && progress <= s.toT) ||
    effectiveSpans[effectiveSpans.length - 1];
  const activeVehicleMode: VehicleMode =
    effectiveSelectedMode === "portal"
      ? "portal"
      : effectiveSelectedMode === "air"
      ? "air"
      : activeSpan?.mode || "horse";
  const activeColor = getSegmentColor(activeVehicleMode, isLandUnreachable);

  const arcOffsetY =
    hasBoth && (effectiveSelectedMode === "air" || effectiveSelectedMode === "portal")
      ? -Math.min(12, Math.max(4, Math.hypot(dxStraight, dyStraight) * 0.16))
      : 0;
  const currentVehicleY =
    hasBoth && arcOffsetY !== 0
      ? vSample.y + Math.sin(progress * Math.PI) * arcOffsetY
      : vSample.y;

  const isCurvedDetour = polyline.length > 2;
  const polylinePointsAttr = polyline.map((p) => `${p.x},${p.y}`).join(" ");

  const transitionTicks =
    hasBoth && !isCurvedDetour
      ? effectiveSpans.slice(0, -1).map((s) => {
          const p = samplePolyline(polyline, cumLens, totalLen, s.toT);
          return {
            x: p.x,
            y: p.y,
            nextMode: effectiveSpans[effectiveSpans.indexOf(s) + 1]?.mode || "horse",
          };
        })
      : [];

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-visible">
      {hasBoth && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full overflow-visible"
        >
          {arcOffsetY !== 0 ? (
            <>
              <path
                d={`M ${pointA!.x} ${pointA!.y} Q ${(pointA!.x + pointB!.x) / 2} ${(pointA!.y + pointB!.y) / 2 + arcOffsetY * 2} ${pointB!.x} ${pointB!.y}`}
                fill="none"
                stroke="rgba(5, 9, 18, 0.55)"
                strokeWidth="3.2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={`M ${pointA!.x} ${pointA!.y} Q ${(pointA!.x + pointB!.x) / 2} ${(pointA!.y + pointB!.y) / 2 + arcOffsetY * 2} ${pointB!.x} ${pointB!.y}`}
                fill="none"
                stroke={activeColor}
                strokeWidth="1.65"
                strokeDasharray={effectiveSelectedMode === "portal" ? "3 5" : "6 5"}
                strokeLinecap="round"
                strokeOpacity="0.92"
                vectorEffect="non-scaling-stroke"
              />
            </>
          ) : isCurvedDetour ? (
            <>
              <polyline
                points={polylinePointsAttr}
                fill="none"
                stroke="rgba(6, 10, 18, 0.65)"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={polylinePointsAttr}
                fill="none"
                stroke={getSegmentColor(effectiveSpans[0]?.mode || "horse", isLandUnreachable)}
                strokeWidth="1.85"
                strokeDasharray="6 5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.95"
                vectorEffect="non-scaling-stroke"
              />
            </>
          ) : (
            effectiveSpans.map((sp, idx) => {
              const p1 = samplePolyline(polyline, cumLens, totalLen, sp.fromT);
              const p2 = samplePolyline(polyline, cumLens, totalLen, sp.toT);
              const segColor = getSegmentColor(sp.mode, isLandUnreachable);
              return (
                <g key={`${sp.terrain}-${idx}`}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="rgba(6, 10, 18, 0.62)"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={segColor}
                    strokeWidth="1.75"
                    strokeDasharray={isLandUnreachable ? "3 5" : "6 5"}
                    strokeLinecap="round"
                    strokeOpacity="0.94"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            })
          )}
        </svg>
      )}

      {transitionTicks.map((pt, idx) => (
        <div
          key={`tick-${idx}`}
          className="absolute"
          style={{
            left: `${pt.x}%`,
            top: `${pt.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          <span
            className="block w-2.5 h-2.5 rounded-full bg-[#070c16]/90 border"
            style={{
              borderColor: getSegmentColor(pt.nextMode),
              boxShadow: `0 0 8px ${getSegmentColor(pt.nextMode)}80`,
            }}
          />
        </div>
      ))}

      {pointA && (
        <div
          className="absolute flex flex-col items-center"
          style={{
            left: `${pointA.x}%`,
            top: `${pointA.y}%`,
            transform: "translate(-50%, -50%)",
            zIndex: 25,
          }}
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute w-7 h-7 rounded-full border border-emerald-400/35 animate-ping [animation-duration:2.6s]" />
            <div className="w-5 h-5 rounded-full bg-[#080d18]/92 backdrop-blur-md border border-emerald-400/85 shadow-[0_0_12px_rgba(52,211,153,0.45)] flex items-center justify-center">
              <span className="font-heading text-[9px] font-bold tracking-tight text-emerald-300 leading-none">
                A
              </span>
            </div>
          </div>
          {pointA.label && (
            <span className="mt-1 px-1.5 py-0.5 rounded bg-[#080d18]/85 backdrop-blur-sm border border-white/[0.1] text-[9px] font-medium text-white/85 whitespace-nowrap shadow-lg">
              {pointA.label}
            </span>
          )}
        </div>
      )}

      {pointB && (
        <div
          className="absolute flex flex-col items-center"
          style={{
            left: `${pointB.x}%`,
            top: `${pointB.y}%`,
            transform: "translate(-50%, -50%)",
            zIndex: 25,
          }}
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute w-7 h-7 rounded-full border border-amber-400/35 animate-ping [animation-duration:2.6s] [animation-delay:0.8s]" />
            <div className="w-5 h-5 rounded-full bg-[#080d18]/92 backdrop-blur-md border border-amber-400/90 shadow-[0_0_12px_rgba(251,191,36,0.45)] flex items-center justify-center">
              <span className="font-heading text-[9px] font-bold tracking-tight text-amber-300 leading-none">
                B
              </span>
            </div>
          </div>
          {pointB.label && (
            <span className="mt-1 px-1.5 py-0.5 rounded bg-[#080d18]/85 backdrop-blur-sm border border-white/[0.1] text-[9px] font-medium text-white/85 whitespace-nowrap shadow-lg">
              {pointB.label}
            </span>
          )}
        </div>
      )}

      {hasBoth && !isLandUnreachable && (
        <div
          className="absolute pointer-events-none"
          style={{
            left: `${vSample.x}%`,
            top: `${currentVehicleY}%`,
            transform: "translate(-50%, -50%)",
            zIndex: 30,
          }}
        >
          <div style={{ transform: getVehicleMicroStyle(activeVehicleMode, progress) }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeVehicleMode}
                initial={{ scale: 0.55, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.55, opacity: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="relative w-7 h-7 rounded-full bg-[#070c16]/94 backdrop-blur-md border flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
                style={{
                  borderColor: `${activeColor}cc`,
                  boxShadow: `0 0 14px ${activeColor}55, 0 4px 12px rgba(0,0,0,0.6)`,
                }}
              >
                <div
                  style={{
                    transform:
                      headingLeft && activeVehicleMode !== "portal"
                        ? "scaleX(-1)"
                        : undefined,
                  }}
                >
                  <MiniVehicleIcon mode={activeVehicleMode} color={activeColor} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
