import { useState, useEffect, useRef, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, Map as MapIcon, ChevronRight, HelpCircle, FolderOpen, Globe, Moon, Music, Volume2, VolumeX, Play, Pause, ExternalLink, GitBranch } from "lucide-react";
import { Folder, Map, Layer, Marker, Light, Wall, WindZone } from "./types";
import {
  DEFAULT_FOLDERS,
  DEFAULT_MAPS,
  DEFAULT_LAYERS,
  DEFAULT_MARKERS,
  DEFAULT_LIGHTS,
  DEFAULT_WALLS,
} from "./data";

// Components
import FolderGrid from "./components/FolderGrid";
import { FolderModal, MapModal } from "./components/FolderModals";
import MapHeader from "./components/MapHeader";
import MapSidebar from "./components/MapSidebar";
import MapContainer from "./components/MapContainer";
import WeatherEffect from "./components/WeatherEffect";
import MarkerForm from "./components/MarkerForm";
import MarkerDrawer from "./components/MarkerDrawer";
import LightForm from "./components/LightForm";
import EffectClipboardModal from "./components/EffectClipboardModal";
import TravelPlannerPanel from "./components/TravelPlannerPanel";
import TravelRouteOverlay from "./components/TravelRouteOverlay";
import MapInfoCards from "./components/MapInfoCards";
import {
  ParallelPlaneId,
  PARALLEL_PLANES,
  PlanarShiftPanel,
  PlanarAtmosphereOverlay,
  getPlanarMapOverride,
} from "./components/PlanarShiftPanel";
import {
  RoutePoint,
  RouteTerrainSpan,
  TravelEstimate,
  TravelMode,
  TravelPoint,
  analyzeRouteTerrain,
  buildLocalTravelEstimate,
  detectMapScale,
  findNearbyRouteMarkers,
  findNearestMarkerLabel,
  isPlanarMap,
} from "./utils/travelPlanner";
import { useVisualEditor } from "../context/VisualEditorContext";

export interface CartoCraftAppProps {
  initialMapId?: string | null;
  embedded?: boolean;
  defaultNoUi?: boolean;
  syncHash?: boolean;
}

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage quota / sandbox restrictions
  }
}

function safeStorageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

const DEFAULT_COVER_BY_ID: Record<string, string> = Object.fromEntries(
  DEFAULT_MAPS.filter((m) => m?.id && m?.cover_image && String(m.cover_image).startsWith("/images/")).map((m) => [
    m.id,
    m.cover_image,
  ])
);

function normalizeMapCovers(list: Map[]): Map[] {
  return list.map((m) => {
    const localCover = DEFAULT_COVER_BY_ID[m.id];
    if (localCover && (!m.cover_image || String(m.cover_image).includes("imgur.com"))) {
      return { ...m, cover_image: localCover };
    }
    return m;
  });
}

export default function CartoCraftApp({
  initialMapId = null,
  embedded = false,
  defaultNoUi = false,
  syncHash = !embedded,
}: CartoCraftAppProps = {}) {
  // Hash Routing State (can be initialized from initialMapId when embedded)
  const [currentHash, setCurrentHash] = useState(() => {
    if (initialMapId) {
      return defaultNoUi ? `#/map/${initialMapId}/no-ui` : `#/map/${initialMapId}`;
    }
    if (syncHash && typeof window !== "undefined" && window.location.hash.startsWith("#/map/")) {
      return window.location.hash;
    }
    return "#/";
  });

  // Sync when initialMapId prop changes (e.g., from floating map or query parameter)
  useEffect(() => {
    if (initialMapId) {
      const nextHash = defaultNoUi ? `#/map/${initialMapId}/no-ui` : `#/map/${initialMapId}`;
      setCurrentHash(nextHash);
    }
  }, [initialMapId, defaultNoUi]);

  // Core Data State (Initialized synchronously with bundled defaults so there is zero empty state)
  const [folders, setFolders] = useState<Folder[]>(() => DEFAULT_FOLDERS);
  const [maps, setMaps] = useState<Map[]>(() => normalizeMapCovers(DEFAULT_MAPS));
  const [layers, setLayers] = useState<Layer[]>(() => DEFAULT_LAYERS);
  const [markers, setMarkers] = useState<Marker[]>(() => DEFAULT_MARKERS);
  const [lights, setLights] = useState<Light[]>(() => DEFAULT_LIGHTS);
  const [walls, setWalls] = useState<Wall[]>(() => DEFAULT_WALLS);
  const [drawingWalls, setDrawingWalls] = useState(false);

  // Workspace Settings/Toggles
  const [showMarkers, setShowMarkers] = useState(false);
  const [showLights, setShowLights] = useState(true);
  const [hideHelpers, setHideHelpers] = useState(false);
  const [markerSearchQuery, setMarkerSearchQuery] = useState("");
  const { isVisualEditMode } = useVisualEditor();
  const [isDmAuthenticated, setIsDmAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("dm_authenticated") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncDmMode = () => {
      try {
        setIsDmAuthenticated(sessionStorage.getItem("dm_authenticated") === "true");
      } catch {
        setIsDmAuthenticated(false);
      }
    };
    window.addEventListener("focus", syncDmMode);
    window.addEventListener("storage", syncDmMode);
    return () => {
      window.removeEventListener("focus", syncDmMode);
      window.removeEventListener("storage", syncDmMode);
    };
  }, []);

  // All map editing buttons & left-click marker creation are active in Modo Edición Secreto (or DM Sanctum)
  const isDmMode = isVisualEditMode || isDmAuthenticated;

  // Zoom & Pan Workspace state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Editor/Drawer States
  const [activeFolderModal, setActiveFolderModal] = useState<{ show: boolean; folder: Folder | null; defaultParentId?: string }>({
    show: false,
    folder: null,
  });
  const [activeMapModal, setActiveMapModal] = useState<{ show: boolean; map: Map | null; defaultFolderId?: string }>({
    show: false,
    map: null,
  });
  const [showEffectClipboardModal, setShowEffectClipboardModal] = useState(false);

  // Map workspace selected states
  const [pendingMarkerPos, setPendingMarkerPos] = useState<{ x: number; y: number } | null>(null);
  const [editingMarker, setEditingMarker] = useState<Marker | null>(null);
  const [viewingMarker, setViewingMarker] = useState<Marker | null>(null);
  const [editingLight, setEditingLight] = useState<Light | null>(null);

  // Active side panel tab in Map view
  const [activeSideTab, setActiveSideTab] = useState<string | null>(null);

  // Ambient Picker States (shared with MapContainer)
  const [pickingEmissive, setPickingEmissive] = useState(false);
  const [pickingWater, setPickingWater] = useState(false);
  const [pickingWind, setPickingWind] = useState(false);
  const [pickingMovingPartPos, setPickingMovingPartPos] = useState(false);
  const [pickingMovingPartColorId, setPickingMovingPartColorId] = useState<string | null>(null);
  const [pickingWallColor, setPickingWallColor] = useState(false);
  const [pickingAvoidColorId, setPickingAvoidColorId] = useState<string | null>(null);
  const [pickingSmartObstacle, setPickingSmartObstacle] = useState(false);
  const [smartObstacleTolerance, setSmartObstacleTolerance] = useState(15);
  const [smartSelectionCount, setSmartSelectionCount] = useState<number | null>(null);
  const [pickingMagicWindZone, setPickingMagicWindZone] = useState(false);
  const [magicWindTolerance, setMagicWindTolerance] = useState(25);

  // Wind Mask & Brush Painting States
  const [isPaintingWindMask, setIsPaintingWindMask] = useState(false);
  const [windBrushMode, setWindBrushMode] = useState<"paint" | "erase">("paint");
  const [windBrushSize, setWindBrushSize] = useState(35);
  const [showWindMaskPreview, setShowWindMaskPreview] = useState(false);

  // Painted Place Marker Zone States
  const [isPaintingZone, setIsPaintingZone] = useState(false);

  // Travel Planner (A -> B Route & AI Transport Calculator)
  const [isTravelPanelOpen, setIsTravelPanelOpen] = useState(false);
  const [travelPointA, setTravelPointA] = useState<TravelPoint | null>(null);
  const [travelPointB, setTravelPointB] = useState<TravelPoint | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>("auto");
  const [travelWaterRatio, setTravelWaterRatio] = useState(0);
  const [travelSpans, setTravelSpans] = useState<RouteTerrainSpan[]>([]);
  const [travelRoutePoints, setTravelRoutePoints] = useState<RoutePoint[]>([]);
  const [travelIsLandUnreachable, setTravelIsLandUnreachable] = useState(false);
  const [travelEstimate, setTravelEstimate] = useState<TravelEstimate | null>(null);
  const [isCalculatingTravelAi, setIsCalculatingTravelAi] = useState(false);
  const [isMapInfoCardsOpen, setIsMapInfoCardsOpen] = useState(false);
  const [isPlanarShiftOpen, setIsPlanarShiftOpen] = useState(false);
  const [activeParallelPlane, setActiveParallelPlane] = useState<ParallelPlaneId>("material");
  const [isPlanarTransitioning, setIsPlanarTransitioning] = useState(false);
  const travelReqIdRef = useRef(0);

  const handleSelectParallelPlane = (nextPlane: ParallelPlaneId) => {
    if (nextPlane === activeParallelPlane) return;
    setActiveParallelPlane(nextPlane);
    setIsPlanarTransitioning(true);
    window.setTimeout(() => setIsPlanarTransitioning(false), 580);
  };

  // Sync planar shift toggle button inside the top navigation bar (Layout.tsx)
  useEffect(() => {
    const onToggle = () => setIsPlanarShiftOpen((prev) => !prev);
    window.addEventListener("dracopedia:toggle-planar-shift", onToggle);
    return () => window.removeEventListener("dracopedia:toggle-planar-shift", onToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("dracopedia:planar-shift-state", {
        detail: { isOpen: isPlanarShiftOpen, activePlane: activeParallelPlane },
      })
    );
  }, [isPlanarShiftOpen, activeParallelPlane]);

  // Sync map info cards toggle button inside the top navigation bar (Layout.tsx)
  useEffect(() => {
    const onToggle = () => setIsMapInfoCardsOpen((prev) => !prev);
    window.addEventListener("dracopedia:toggle-map-info-cards", onToggle);
    return () => window.removeEventListener("dracopedia:toggle-map-info-cards", onToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("dracopedia:map-info-cards-state", {
        detail: { isOpen: isMapInfoCardsOpen },
      })
    );
  }, [isMapInfoCardsOpen]);

  // Sync travel planner toggle button inside the top navigation bar (Layout.tsx)
  useEffect(() => {
    const onToggle = () => setIsTravelPanelOpen((prev) => !prev);
    window.addEventListener("dracopedia:toggle-travel-planner", onToggle);
    return () => window.removeEventListener("dracopedia:toggle-travel-planner", onToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("dracopedia:travel-planner-state", {
        detail: {
          isOpen: isTravelPanelOpen,
          hasRoute: Boolean(travelPointA || travelPointB),
        },
      })
    );
  }, [isTravelPanelOpen, travelPointA, travelPointB]);
  const [paintMode, setPaintMode] = useState<"freehand" | "polygon" | "magic_wand">("freehand");
  const [paintTolerance, setPaintTolerance] = useState(25);
  const [zonePaintPoints, setZonePaintPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [zonePaintColor, setZonePaintColor] = useState("#E67E22");
  const [zonePaintOpacity, setZonePaintOpacity] = useState(0.25);
  const [focusTargetMarker, setFocusTargetMarker] = useState<Marker | null>(null);

  // Lifted mechanical / AI animation states
  const [generatedFrames, setGeneratedFrames] = useState<string[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);

  // Hardcoded save state & GitHub Sync state
  const [isSavingHardcoded, setIsSavingHardcoded] = useState(false);
  const [isSyncingGitHub, setIsSyncingGitHub] = useState(false);
  const [hardcodeSaveStatus, setHardcodeSaveStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Clash of Clans Cloud Transition State
  const [cloudTransition, setCloudTransition] = useState<{
    isActive: boolean;
    isFullyCovered: boolean;
    targetMapId: string | null;
  }>({
    isActive: false,
    isFullyCovered: false,
    targetMapId: null,
  });

  const cloudTimersRef = useRef<number[]>([]);

  const clearCloudTransition = () => {
    cloudTimersRef.current.forEach((id) => window.clearTimeout(id));
    cloudTimersRef.current = [];
    setCloudTransition({
      isActive: false,
      isFullyCovered: false,
      targetMapId: null,
    });
  };

  const triggerCloudTransition = (targetId: string) => {
    cloudTimersRef.current.forEach((id) => window.clearTimeout(id));
    cloudTimersRef.current = [];

    setCloudTransition({
      isActive: true,
      isFullyCovered: false,
      targetMapId: targetId,
    });

    // Switch map once clouds close
    const navTimer = window.setTimeout(() => {
      setCloudTransition((prev) => ({
        ...prev,
        isFullyCovered: true,
      }));
      navigateToMap(targetId);
    }, 550);

    // Hard safety fallback so the cloud overlay can NEVER stay stuck on screen
    const fallbackTimer = window.setTimeout(() => {
      clearCloudTransition();
    }, 1500);

    cloudTimersRef.current.push(navTimer, fallbackTimer);
  };

  useEffect(() => {
    const preload = new Image();
    preload.src = "/images/clouds/cartoon_cloud_puff.png";
    return () => {
      cloudTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const [isFetchingGitHub, setIsFetchingGitHub] = useState(false);

  const handleLoadFromGitHub = async () => {
    setIsFetchingGitHub(true);
    setHardcodeSaveStatus(null);
    try {
      const response = await fetch("/api/load-github", { method: "GET" });
      const data = await response.json();
      if (data.success && data.data) {
        const { folders: ghFolders, maps: ghMaps, layers: ghLayers, markers: ghMarkers, lights: ghLights, walls: ghWalls } = data.data;

        if (ghFolders && Array.isArray(ghFolders)) saveFolders(ghFolders);
        if (ghMaps && Array.isArray(ghMaps)) saveMaps(ghMaps);
        if (ghLayers && Array.isArray(ghLayers)) saveLayers(ghLayers);
        if (ghMarkers && Array.isArray(ghMarkers)) saveMarkers(ghMarkers);
        if (ghLights && Array.isArray(ghLights)) saveLights(ghLights);
        if (ghWalls && Array.isArray(ghWalls)) saveWalls(ghWalls);

        setHardcodeSaveStatus({
          type: "success",
          message: "¡Efectos, animaciones y mapas cargados con éxito desde GitHub (theworldoftirian/dragopedia)!",
        });
      } else {
        setHardcodeSaveStatus({
          type: "error",
          message: data.error || "Error al cargar datos desde GitHub.",
        });
      }
    } catch (err: any) {
      setHardcodeSaveStatus({
        type: "error",
        message: err.message || "Error de conexión al cargar desde GitHub.",
      });
    } finally {
      setIsFetchingGitHub(false);
      setTimeout(() => setHardcodeSaveStatus(null), 5000);
    }
  };

  const handleSaveToGitHub = async () => {
    setIsSyncingGitHub(true);
    setHardcodeSaveStatus(null);
    try {
      const response = await fetch("/api/save-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folders,
          maps,
          layers,
          markers,
          lights,
          walls,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setHardcodeSaveStatus({
          type: "success",
          message: "¡Cambios y mapas sincronizados con GitHub (theworldoftirian/dragopedia) con éxito!",
        });
      } else {
        setHardcodeSaveStatus({
          type: "error",
          message: data.error || "Error al sincronizar con GitHub.",
        });
      }
    } catch (err: any) {
      setHardcodeSaveStatus({
        type: "error",
        message: err.message || "Error al conectar con la API de GitHub.",
      });
    } finally {
      setIsSyncingGitHub(false);
      setTimeout(() => setHardcodeSaveStatus(null), 5000);
    }
  };

  const handleSaveHardcoded = async () => {
    setIsSavingHardcoded(true);
    setHardcodeSaveStatus(null);
    try {
      const response = await fetch("/api/save-hardcoded", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folders,
          maps,
          layers,
          markers,
          lights,
          walls,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setHardcodeSaveStatus({
          type: "success",
          message: data.gitHubSynced
            ? "¡Ajustes guardados y sincronizados automáticamente en GitHub!"
            : "¡Ajustes y efectos guardados permanentemente!",
        });
      } else {
        setHardcodeSaveStatus({ type: "error", message: data.error || "Error al guardar." });
      }
    } catch (err: any) {
      setHardcodeSaveStatus({ type: "error", message: err.message || "Error al conectar con el servidor." });
    } finally {
      setIsSavingHardcoded(false);
      setTimeout(() => setHardcodeSaveStatus(null), 5000);
    }
  };

  // Initial load and LocalStorage population + automatic hydration from /api/cartocraft/maps
  useEffect(() => {
    const loadedFolders = safeStorageGet("carto_folders");
    const loadedMaps = safeStorageGet("carto_maps");
    const loadedLayers = safeStorageGet("carto_layers");
    const loadedMarkers = safeStorageGet("carto_markers");
    const loadedLights = safeStorageGet("carto_lights");
    const loadedWalls = safeStorageGet("carto_walls");
    const isClonedImported = safeStorageGet("cartocraft_cloned_imported_v11") === "true";

    let hydratedFromLocal = false;
    if (loadedFolders && loadedMaps && isClonedImported) {
      try {
        const parsedFolders = JSON.parse(loadedFolders);
        const parsedMaps = JSON.parse(loadedMaps);
        if (Array.isArray(parsedMaps) && parsedMaps.length > 0) {
          setFolders(Array.isArray(parsedFolders) ? parsedFolders : DEFAULT_FOLDERS);
          setMaps(normalizeMapCovers(parsedMaps));
          setLayers(loadedLayers ? JSON.parse(loadedLayers) : DEFAULT_LAYERS);
          setMarkers(loadedMarkers ? JSON.parse(loadedMarkers) : DEFAULT_MARKERS);
          setLights(loadedLights ? JSON.parse(loadedLights) : DEFAULT_LIGHTS);
          setWalls(loadedWalls ? JSON.parse(loadedWalls) : DEFAULT_WALLS);
          hydratedFromLocal = true;
        }
      } catch {
        hydratedFromLocal = false;
      }
    }

    if (!hydratedFromLocal) {
      const normalizedDefaults = normalizeMapCovers(DEFAULT_MAPS);
      setFolders(DEFAULT_FOLDERS);
      setMaps(normalizedDefaults);
      setLayers(DEFAULT_LAYERS);
      setMarkers(DEFAULT_MARKERS);
      setLights(DEFAULT_LIGHTS);
      setWalls(DEFAULT_WALLS);

      // Hydrate from server /api/cartocraft/maps (uses local /images/cloud/... assets & persisted edits)
      fetch("/api/cartocraft/maps")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.maps) && data.maps.length > 0) {
            const nextFolders = Array.isArray(data.folders) ? data.folders : DEFAULT_FOLDERS;
            const nextMaps = normalizeMapCovers(data.maps);
            const nextLayers = Array.isArray(data.layers) ? data.layers : DEFAULT_LAYERS;
            const nextMarkers = Array.isArray(data.markers) ? data.markers : DEFAULT_MARKERS;
            const nextLights = Array.isArray(data.lights) ? data.lights : DEFAULT_LIGHTS;
            const nextWalls = Array.isArray(data.walls) ? data.walls : DEFAULT_WALLS;

            setFolders(nextFolders);
            setMaps(nextMaps);
            setLayers(nextLayers);
            setMarkers(nextMarkers);
            setLights(nextLights);
            setWalls(nextWalls);

            safeStorageSet("carto_folders", JSON.stringify(nextFolders));
            safeStorageSet("carto_maps", JSON.stringify(nextMaps));
            safeStorageSet("carto_layers", JSON.stringify(nextLayers));
            safeStorageSet("carto_markers", JSON.stringify(nextMarkers));
            safeStorageSet("carto_lights", JSON.stringify(nextLights));
            safeStorageSet("carto_walls", JSON.stringify(nextWalls));
            safeStorageSet("cartocraft_cloned_imported_v11", "true");
          }
        })
        .catch(() => {
          safeStorageSet("carto_folders", JSON.stringify(DEFAULT_FOLDERS));
          safeStorageSet("carto_maps", JSON.stringify(normalizedDefaults));
          safeStorageSet("carto_layers", JSON.stringify(DEFAULT_LAYERS));
          safeStorageSet("carto_markers", JSON.stringify(DEFAULT_MARKERS));
          safeStorageSet("carto_lights", JSON.stringify(DEFAULT_LIGHTS));
          safeStorageSet("carto_walls", JSON.stringify(DEFAULT_WALLS));
          safeStorageSet("cartocraft_cloned_imported_v6", "true");
        });
    }

    if (!syncHash) return;

    // Monitor URL hash routing only when synced with browser hash
    const handleHashChange = () => {
      const newHash = window.location.hash || "#/";
      setCurrentHash(newHash);
      // Reset workspace panels on navigation
      setPendingMarkerPos(null);
      setEditingMarker(null);
      setViewingMarker(null);
      setEditingLight(null);
      setActiveSideTab(null);
      setPickingEmissive(false);
      setPickingWater(false);
      setDrawingWalls(false);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [syncHash]);

  // Helper savers
  const saveFolders = (newFolders: Folder[]) => {
    setFolders(newFolders);
    safeStorageSet("carto_folders", JSON.stringify(newFolders));
  };

  const saveMaps = (newMaps: Map[]) => {
    const normalized = normalizeMapCovers(newMaps);
    setMaps(normalized);
    safeStorageSet("carto_maps", JSON.stringify(normalized));
  };

  const saveLayers = (newLayers: Layer[]) => {
    setLayers(newLayers);
    safeStorageSet("carto_layers", JSON.stringify(newLayers));
  };

  const saveMarkers = (newMarkers: Marker[]) => {
    setMarkers(newMarkers);
    safeStorageSet("carto_markers", JSON.stringify(newMarkers));
  };

  const saveLights = (newLights: Light[]) => {
    setLights(newLights);
    safeStorageSet("carto_lights", JSON.stringify(newLights));
  };

  const saveWalls = (newWalls: Wall[]) => {
    setWalls(newWalls);
    safeStorageSet("carto_walls", JSON.stringify(newWalls));
  };

  // --- HASH ROUTING PARSERS ---
  const isMapView = currentHash.startsWith("#/map/");
  const isNoUi = isMapView && currentHash.includes("/no-ui");
  const activeMapId = isMapView
    ? currentHash.replace("#/map/", "").replace("/no-ui", "").split(/[?&]/)[0]
    : null;
  const activeMap = maps.find((m) => m.id === activeMapId);
  const activePlanarOverride = getPlanarMapOverride(activeMap?.id, activeParallelPlane);
  const renderedActiveMap = useMemo(() => {
    if (!activeMap) return undefined;
    if (!activePlanarOverride) return activeMap;
    return {
      ...activeMap,
      name: activePlanarOverride.name,
      description: activePlanarOverride.description || activeMap.description,
      cover_image: activePlanarOverride.cover_image,
      water_colors: [],
      water_mask_image: undefined,
    };
  }, [activeMap, activePlanarOverride]);

  // Parse query parameters from hash or search
  const hashQueryString = currentHash.includes("?") ? currentHash.split("?")[1] : "";
  const hashParams = new URLSearchParams(hashQueryString);
  const searchParams = new URLSearchParams(window.location.search);
  const explicitRoot = hashParams.get("root") || hashParams.get("shared_root") || hashParams.get("sharedRoot") || searchParams.get("root");

  // Keep track of the shared root map (explicit ?root=xxx OR embedded zone root so zoom-out never leaves the zone!)
  const [sharedRootMapId, setSharedRootMapId] = useState<string | null>(() => {
    if (explicitRoot) return explicitRoot;
    if (embedded && initialMapId) return initialMapId;
    return null;
  });

  useEffect(() => {
    const nextRoot = explicitRoot || (embedded && initialMapId ? initialMapId : null);
    if (nextRoot && nextRoot !== sharedRootMapId) {
      setSharedRootMapId(nextRoot);
    }
  }, [explicitRoot, embedded, initialMapId, sharedRootMapId]);

  // If we are currently at the shared root map of a shared/embedded session
  const isSharedRoot = Boolean(sharedRootMapId && activeMapId === sharedRootMapId);
  const isSharedSession = Boolean(sharedRootMapId);

  // If at the shared root of a shared/embedded session, do not navigate up to parent map
  const effectiveParentMapId = isSharedRoot ? null : (activeMap?.parent_map_id || null);
  const parentMap = effectiveParentMapId ? maps.find((m) => m.id === effectiveParentMapId) : null;

  // Apply query parameters from hash in no-ui mode
  useEffect(() => {
    if (isNoUi) {
      if (hashParams.has("markers")) {
        setShowMarkers(hashParams.get("markers") === "true");
      }
      if (hashParams.has("lights")) {
        setShowLights(hashParams.get("lights") === "true");
      }
      if (hashParams.has("helpers")) {
        setHideHelpers(hashParams.get("helpers") === "true");
      }
    }
  }, [currentHash, isNoUi]);

  // Ambient Music Loop Player State
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [musicVolume, setMusicVolume] = useState(() => {
    const saved = safeStorageGet("carto_music_volume");
    const parsed = saved ? parseFloat(saved) : 0.5;
    return Number.isFinite(parsed) ? parsed : 0.5;
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Auto-play / update music when activeMap changes
  useEffect(() => {
    if (!audioRef.current) return;
    
    if (activeMap?.music_url) {
      const url = activeMap.music_url.trim();
      if (audioRef.current.src !== url) {
        audioRef.current.src = url;
        audioRef.current.load();
      }
      
      if (isPlayingMusic) {
        audioRef.current.play().catch((err) => {
          console.log("Autoplay blocked or playback failed:", err);
          setIsPlayingMusic(false);
        });
      } else {
        audioRef.current.pause();
      }
    } else {
      audioRef.current.pause();
    }
  }, [activeMapId, activeMap?.music_url, isPlayingMusic]);

  // Handle volume changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = musicVolume;
    }
  }, [musicVolume]);

  // Keep volume synced in localStorage
  useEffect(() => {
    safeStorageSet("carto_music_volume", musicVolume.toString());
  }, [musicVolume]);

  // Reset zoom & pan when activeMapId changes
  useEffect(() => {
    if (activeMap) {
      setZoom(activeMap.initial_zoom || 1);
      setPan({ x: 0, y: 0 });
    }
    setTravelPointA(null);
    setTravelPointB(null);
    setTravelEstimate(null);
    setTravelWaterRatio(0);
    setTravelSpans([]);
    setTravelRoutePoints([]);
    setTravelIsLandUnreachable(false);
  }, [activeMapId]);

  const activeMapScale = detectMapScale(activeMap || null, maps);

  const computeTravelRoute = async (
    ptA: TravelPoint,
    ptB: TravelPoint,
    mode: TravelMode,
    useAi = true
  ) => {
    const reqId = ++travelReqIdRef.current;
    const terrain = await analyzeRouteTerrain(activeMap || null, ptA, ptB, mode, maps);
    if (reqId !== travelReqIdRef.current) return;

    const planar = terrain.mapScale.type === "planar";
    setTravelWaterRatio(terrain.waterRatio);
    setTravelSpans(terrain.spans);
    setTravelRoutePoints(terrain.routePoints);
    setTravelIsLandUnreachable(terrain.isLandUnreachable);
    const localEst = buildLocalTravelEstimate(
      terrain.distanceKm,
      terrain.waterRatio,
      mode,
      {
        mapScale: terrain.mapScale,
        distancePct: terrain.distancePct,
        avoidedWater: terrain.avoidedWater,
        isLandUnreachable: terrain.isLandUnreachable,
      }
    );
    setTravelEstimate(localEst);

    if (!useAi || terrain.isLandUnreachable) return;
    setIsCalculatingTravelAi(true);
    try {
      const nearby = findNearbyRouteMarkers(terrain.routePoints, activeMapMarkers);
      const res = await fetch("/api/cartocraft/travel-estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mapName: activeMap?.name || "Mapa",
          mapType: terrain.mapScale.label,
          mapScaleWidth: terrain.mapScale.widthLabel,
          avoidedWater: terrain.avoidedWater,
          isLandUnreachable: terrain.isLandUnreachable,
          pointA: ptA,
          pointB: ptB,
          distancePct: terrain.distancePct,
          distanceKm: terrain.distanceKm,
          waterRatio: terrain.waterRatio,
          selectedMode: mode,
          isPlanar: planar,
          nearbyLocations: nearby,
          fallbackEstimate: localEst,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (reqId !== travelReqIdRef.current) return;
      if (data?.estimate) {
        setTravelEstimate(data.estimate);
      }
    } catch {
      // Keep fast local estimate on network error
    } finally {
      if (reqId === travelReqIdRef.current) {
        setIsCalculatingTravelAi(false);
      }
    }
  };

  // Clear animation frames on map change
  useEffect(() => {
    setGeneratedFrames([]);
    setIsPlaying(false);
    setCurrentFrameIndex(0);
  }, [activeMapId]);

  // Navigate methods
  const navigateToDashboard = () => {
    if (syncHash) {
      window.location.hash = "#/";
    }
    setCurrentHash("#/");
    setPendingMarkerPos(null);
    setEditingMarker(null);
    setViewingMarker(null);
    setEditingLight(null);
    setActiveSideTab(null);
    setPickingEmissive(false);
    setPickingWater(false);
    setPickingWind(false);
    setDrawingWalls(false);
  };

  const navigateToParentMap = () => {
    if (effectiveParentMapId) {
      triggerCloudTransition(effectiveParentMapId);
    } else {
      navigateToDashboard();
    }
  };

  const navigateToMap = (mapId: string) => {
    const newHash = `#/map/${mapId}`;
    if (syncHash) {
      window.location.hash = newHash;
    }
    setCurrentHash(newHash);
  };

  // --- ACTIONS: FOLDERS ---
  const handleSavedFolder = async (name: string, color: string, parentId?: string) => {
    if (activeFolderModal.folder) {
      // Edit
      const updated = folders.map((f) =>
        f.id === activeFolderModal.folder?.id ? { ...f, name, color, parent_id: parentId || undefined } : f
      );
      saveFolders(updated);
    } else {
      // Create
      const newFolder: Folder = {
        id: "folder-" + Math.random().toString(36).substring(2, 9),
        name,
        color,
        parent_id: parentId || undefined,
        order: folders.length,
      };
      saveFolders([...folders, newFolder]);
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    // Recursively collect all descendant subfolder IDs
    const getDescendantFolderIds = (id: string): string[] => {
      const directChildren = folders.filter((f) => f.parent_id === id).map((f) => f.id);
      return [id, ...directChildren.flatMap(getDescendantFolderIds)];
    };
    const idsToDelete = new Set(getDescendantFolderIds(folderId));

    const filtered = folders.filter((f) => !idsToDelete.has(f.id));
    // Unlink maps in this folder and its subfolders
    const updatedMaps = maps.map((m) =>
      m.folder_id && idsToDelete.has(m.folder_id) ? { ...m, folder_id: undefined } : m
    );
    saveFolders(filtered);
    saveMaps(updatedMaps);
  };

  // --- ACTIONS: MAPS ---
  const handleSavedMap = async (mapData: Partial<Map>) => {
    if (activeMapModal.map) {
      // Edit
      const updated = maps.map((m) =>
        m.id === activeMapModal.map?.id ? { ...m, ...mapData } : m
      );
      saveMaps(updated);
    } else {
      // Create
      const newId = "map-" + Math.random().toString(36).substring(2, 9);
      const newMap: Map = {
        id: newId,
        name: mapData.name || "Nuevo Mapa",
        description: mapData.description,
        cover_image: mapData.cover_image,
        folder_id: mapData.folder_id,
        initial_zoom: 1,
        weather_effect: "none",
        order: maps.length,
        created_date: new Date().toISOString(),
      };
      saveMaps([...maps, newMap]);
    }
  };

  const handleDeleteMap = async (mapId: string) => {
    const filtered = maps.filter((m) => m.id !== mapId);
    // Cascade delete markers, lights & walls belonging to this map
    const filteredMarkers = markers.filter((m) => m.map_id !== mapId);
    const filteredLights = lights.filter((l) => l.map_id !== mapId);
    const filteredWalls = walls.filter((w) => w.map_id !== mapId);

    saveMaps(filtered);
    saveMarkers(filteredMarkers);
    saveLights(filteredLights);
    saveWalls(filteredWalls);

    if (activeMapId === mapId) {
      navigateToDashboard();
    }
  };

  // --- ACTIONS: LAYERS ---
  const handleLayerToggle = async (layerId: string, visible: boolean) => {
    const updated = layers.map((l) => (l.id === layerId ? { ...l, visible } : l));
    saveLayers(updated);
  };

  const handleLayerCreated = async (name: string, color?: string) => {
    if (!activeMapId) return;
    const newLayer: Layer = {
      id: "layer-" + Math.random().toString(36).substring(2, 9),
      name,
      map_id: activeMapId,
      visible: true,
      color: color || "#d0e8ee",
    };
    saveLayers([...layers, newLayer]);
  };

  const handleMapUpdated = async (updatedFields: Partial<Map>) => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, ...updatedFields } : m));
    saveMaps(updated);
  };

  const handleLayerDeleted = async (layerId: string) => {
    const filtered = layers.filter((l) => l.id !== layerId);
    // Unlink markers attached to this layer
    const updatedMarkers = markers.map((m) =>
      m.layer_id === layerId ? { ...m, layer_id: undefined } : m
    );
    saveLayers(filtered);
    saveMarkers(updatedMarkers);
  };

  // --- ACTIONS: MARKERS ---
  const handleSavedMarker = async (markerData: Partial<Marker>) => {
    if (editingMarker) {
      // Edit
      const updated = markers.map((m) =>
        m.id === editingMarker.id ? { ...m, ...markerData } : m
      );
      saveMarkers(updated);
      const updatedMarker = updated.find((m) => m.id === editingMarker.id) || null;
      setViewingMarker(updatedMarker);
      setEditingMarker(null);
      if (updatedMarker && ((updatedMarker.area_points && updatedMarker.area_points.length >= 3) || updatedMarker.area_radius)) {
        setFocusTargetMarker(updatedMarker);
      }
    } else {
      // Create
      const newMarker: Marker = {
        id: "marker-" + Math.random().toString(36).substring(2, 9),
        name: markerData.name || "Lugar",
        description: markerData.description,
        notes: markerData.notes,
        image: markerData.image,
        category: markerData.category || "general",
        layer_id: markerData.layer_id,
        linked_map_id: markerData.linked_map_id,
        area_radius: markerData.area_radius,
        area_points: markerData.area_points,
        area_color: markerData.area_color,
        area_opacity: markerData.area_opacity,
        area_type: markerData.area_type,
        map_id: markerData.map_id || "",
        x: markerData.x || 50,
        y: markerData.y || 50,
      };
      saveMarkers([...markers, newMarker]);
      setPendingMarkerPos(null);
      if ((newMarker.area_points && newMarker.area_points.length >= 3) || newMarker.area_radius) {
        setFocusTargetMarker(newMarker);
      }
    }
    setIsPaintingZone(false);
    setZonePaintPoints([]);
  };

  const handleMarkerMoved = async (markerId: string, x: number, y: number) => {
    const updated = markers.map((m) => (m.id === markerId ? { ...m, x, y } : m));
    saveMarkers(updated);
  };

  const handleDeleteMarker = async (markerId: string) => {
    if (confirm("¿Eliminar este lugar permanentemente?")) {
      const filtered = markers.filter((m) => m.id !== markerId);
      saveMarkers(filtered);
      setViewingMarker(null);
      setEditingMarker(null);
    }
  };

  // --- ACTIONS: LIGHTS ---
  const handleAddLight = async (x: number, y: number) => {
    if (!activeMapId) return;
    const newLight: Light = {
      id: "light-" + Math.random().toString(36).substring(2, 9),
      type: "torch",
      color: "#ffb030",
      intensity: 0.8,
      radius: 12,
      falloff: 40,
      map_id: activeMapId,
      x,
      y,
    };
    saveLights([...lights, newLight]);
    setEditingLight(newLight);
  };

  const handleSavedLight = async (lightData: Partial<Light>) => {
    if (!editingLight) return;
    const updated = lights.map((l) =>
      l.id === editingLight.id ? { ...l, ...lightData } : l
    );
    saveLights(updated);
    setEditingLight(null);
  };

  const handleLightMoved = async (lightId: string, x: number, y: number) => {
    const updated = lights.map((l) => (l.id === lightId ? { ...l, x, y } : l));
    saveLights(updated);
  };

  const handleDeleteLight = async (lightId: string) => {
    const filtered = lights.filter((l) => l.id !== lightId);
    saveLights(filtered);
    setEditingLight(null);
  };

  // --- ACTIONS: WEATHER & AMBIENTS ---
  const handleUpdateWeather = async (effect: "none" | "snow" | "sand" | "petals" | "leaves_green" | "leaves_gold") => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, weather_effect: effect } : m));
    saveMaps(updated);
  };

  const handleAddEmissiveColor = async (color: string) => {
    if (!activeMapId || !activeMap) return;
    const colors = [...(activeMap.emissive_colors || []), { color, similarity: 30 }];
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, emissive_colors: colors } : m));
    saveMaps(updated);
  };

  const handleUpdateEmissiveSimilarity = async (index: number, similarity: number) => {
    if (!activeMapId || !activeMap) return;
    const colors = (activeMap.emissive_colors || []).map((item, idx) =>
      idx === index ? { ...item, similarity } : item
    );
    // Instant local state preview:
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, emissive_colors: colors } : m));
    saveMaps(updated);
  };

  const handleRemoveEmissiveColor = async (index: number) => {
    if (!activeMapId || !activeMap) return;
    const colors = (activeMap.emissive_colors || []).filter((_, idx) => idx !== index);
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, emissive_colors: colors } : m));
    saveMaps(updated);
  };

  const handleUpdateEmissiveSpeed = async (speed: number) => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, emissive_speed: speed } : m));
    saveMaps(updated);
  };

  const handleAddWaterColor = async (color: string) => {
    if (!activeMapId || !activeMap) return;
    const defaultWave = activeMap.water_wave_color || "#ffffff";
    const colors = [...(activeMap.water_colors || []), { color, similarity: 30, wave_color: defaultWave, blend_mode: "normal" }];
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, water_colors: colors } : m));
    saveMaps(updated);
  };

  const handleUpdateWaterSimilarity = async (index: number, similarity: number) => {
    if (!activeMapId || !activeMap) return;
    const colors = (activeMap.water_colors || []).map((item, idx) =>
      idx === index ? { ...item, similarity } : item
    );
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, water_colors: colors } : m));
    saveMaps(updated);
  };

  const handleRemoveWaterColor = async (index: number) => {
    if (!activeMapId || !activeMap) return;
    const colors = (activeMap.water_colors || []).filter((_, idx) => idx !== index);
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, water_colors: colors } : m));
    saveMaps(updated);
  };

  const handleUpdateWaterSpeed = async (speed: number) => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, water_speed: speed } : m));
    saveMaps(updated);
  };

  const handleAddWindColor = async (color: string) => {
    if (!activeMapId || !activeMap) return;
    const colors = [...(activeMap.wind_colors || []), { color, similarity: 30 }];
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, wind_colors: colors, wind_enabled: true } : m));
    saveMaps(updated);
  };

  const handleUpdateWindSimilarity = async (index: number, similarity: number) => {
    if (!activeMapId || !activeMap) return;
    const colors = (activeMap.wind_colors || []).map((item, idx) =>
      idx === index ? { ...item, similarity } : item
    );
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, wind_colors: colors } : m));
    saveMaps(updated);
  };

  const handleRemoveWindColor = async (index: number) => {
    if (!activeMapId || !activeMap) return;
    const colors = (activeMap.wind_colors || []).filter((_, idx) => idx !== index);
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, wind_colors: colors } : m));
    saveMaps(updated);
  };

  const handleUpdateWindSpeed = async (speed: number) => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, wind_speed: speed } : m));
    saveMaps(updated);
  };

  const handleUpdateWindStrength = async (strength: number) => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, wind_strength: strength } : m));
    saveMaps(updated);
  };

  const handleUpdateWindEnabled = async (enabled: boolean) => {
    if (!activeMapId) return;
    const updated = maps.map((m) => (m.id === activeMapId ? { ...m, wind_enabled: enabled } : m));
    saveMaps(updated);
  };

  const handleAddWindZone = async (newZone: WindZone) => {
    if (!activeMapId || !activeMap) return;
    const currentZones = activeMap.wind_zones || [];
    const updatedZones = [...currentZones, newZone];
    const updated = maps.map((m) =>
      m.id === activeMapId ? { ...m, wind_zones: updatedZones, wind_enabled: true } : m
    );
    saveMaps(updated);
    setPickingMagicWindZone(false);
  };

  const handleDeleteWindZone = async (zoneId: string) => {
    if (!activeMapId || !activeMap) return;
    const updatedZones = (activeMap.wind_zones || []).filter((z) => z.id !== zoneId);
    const updated = maps.map((m) =>
      m.id === activeMapId ? { ...m, wind_zones: updatedZones } : m
    );
    saveMaps(updated);
  };

  const handleSaveWindMask = async (maskData: string | null) => {
    if (!activeMapId || !activeMap) return;
    const updated = maps.map((m) =>
      m.id === activeMapId ? { ...m, wind_mask_image: maskData || undefined, wind_enabled: true } : m
    );
    saveMaps(updated);
  };

  const handleClearWindMask = async () => {
    if (!activeMapId || !activeMap) return;
    const updated = maps.map((m) =>
      m.id === activeMapId ? { ...m, wind_mask_image: undefined } : m
    );
    saveMaps(updated);
  };

  // --- SELECTION CORRELATIONS ---
  const activeMapMarkers = markers.filter((mk) => {
    if (mk.map_id !== activeMapId) return false;
    // Check search query
    if (markerSearchQuery && !mk.name.toLowerCase().includes(markerSearchQuery.toLowerCase())) {
      return false;
    }
    // Check layer visibility
    if (mk.layer_id) {
      const layerObj = layers.find((l) => l.id === mk.layer_id);
      if (layerObj && !layerObj.visible) return false;
    }
    return true;
  });

  const activeMapLights = lights.filter((l) => l.map_id === activeMapId);
  const activeMapLayers = layers.filter((l) => l.map_id === activeMapId);

  return (
    <div
      className={`${
        embedded ? "h-full min-h-0" : "min-h-screen"
      } w-full bg-void text-vellum relative overflow-hidden selection:bg-gold/30 selection:text-gold flex flex-col font-sans`}
    >
      
      {/* Ambient Music Loop HTML5 Element */}
      <audio ref={audioRef} loop />

      {/* Dynamic Atmospheric Obsidian / Gold / Cyan Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(45, 212, 191, 0.055) 0%, transparent 65%), radial-gradient(ellipse 60% 45% at 85% 90%, rgba(212, 168, 83, 0.045) 0%, transparent 60%)",
        }}
      />

      {/* --- DASHBOARD VIEW --- */}
      {!isMapView ? (
        <div className="flex-1 min-h-0 overflow-y-auto w-full z-10 bg-[#05080f]">
          <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 flex flex-col gap-8">

          {/* AAA Editorial Masthead */}
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative pb-7 border-b border-white/[0.08]"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex items-center gap-3 text-[10px] font-heading font-semibold uppercase tracking-[0.28em] text-[#d4a853]/90">
                  <span className="w-8 h-[1px] bg-[#d4a853]/60" />
                  <span>Atlas Cartográfico · Caldo de Dragón</span>
                </div>

                <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-foreground tracking-[0.06em] leading-[1.1]">
                  Explorar Mundo
                </h1>

                <p className="text-sm sm:text-[15px] text-muted-foreground/90 leading-relaxed font-light">
                  Cartografía viva de los reinos y planos. Recorre continentes, desciende a mapas
                  anidados de ciudades y fortalezas, inspecciona enclaves de lore y controla
                  iluminación y climas en tiempo real.
                </p>
              </div>

              {/* Right Telemetry & Minimal Actions */}
              <div className="flex flex-col sm:items-end gap-4 shrink-0">
                <div className="flex items-center gap-6 px-4 py-2.5 rounded-xl bg-[#0a0f1a]/80 border border-white/[0.07] backdrop-blur-md">
                  <div className="flex flex-col">
                    <span className="font-mono text-base font-bold text-foreground leading-none">
                      {String(maps.length).padStart(2, "0")}
                    </span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.2em] text-muted-foreground mt-1">
                      Planos
                    </span>
                  </div>
                  <span className="h-6 w-[1px] bg-white/[0.08]" />
                  <div className="flex flex-col">
                    <span className="font-mono text-base font-bold text-foreground leading-none">
                      {String(folders.length).padStart(2, "0")}
                    </span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.2em] text-muted-foreground mt-1">
                      Regiones
                    </span>
                  </div>
                  <span className="h-6 w-[1px] bg-white/[0.08]" />
                  <div className="flex flex-col">
                    <span className="font-mono text-base font-bold text-[#e5c174] leading-none">
                      {String(markers.length).padStart(2, "0")}
                    </span>
                    <span className="text-[9px] font-heading uppercase tracking-[0.2em] text-muted-foreground mt-1">
                      Enclaves
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveToGitHub}
                    disabled={isSyncingGitHub}
                    className="px-3.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.1] hover:border-primary/40 text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-foreground/85 hover:text-primary transition-all cursor-pointer disabled:opacity-50"
                    title="Sincronizar cambios con el repositorio"
                  >
                    {isSyncingGitHub ? "Sincronizando..." : "Sincronizar"}
                  </button>

                  <button
                    onClick={() => {
                      if (confirm("¿Estás seguro de que quieres restablecer todos los mapas al estado original? Esto borrará tus cambios locales.")) {
                        safeStorageRemove("cartocraft_cloned_imported_v6");
                        safeStorageRemove("cartocraft_cloned_imported_v3");
                        safeStorageRemove("cartocraft_cloned_imported_v2");
                        window.location.reload();
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.1] hover:border-white/25 text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                  >
                    Restablecer
                  </button>
                </div>
              </div>
            </div>
          </motion.header>

          {/* Core folder grid dashboard listings */}
          <FolderGrid
            folders={folders}
            maps={maps}
            onSelectMap={triggerCloudTransition}
            onEditFolder={(folder) => setActiveFolderModal({ show: true, folder })}
            onDeleteFolder={handleDeleteFolder}
            onEditMap={(map) => setActiveMapModal({ show: true, map })}
            onDeleteMap={handleDeleteMap}
            onCreateFolder={(parentId) => setActiveFolderModal({ show: true, folder: null, defaultParentId: parentId })}
            onCreateMap={(folderId) => setActiveMapModal({ show: true, map: null, defaultFolderId: folderId })}
            onUpdateFolders={saveFolders}
            onUpdateMaps={saveMaps}
            onSyncGitHub={handleSaveToGitHub}
            isSyncingGitHub={isSyncingGitHub}
            onLoadGitHub={handleLoadFromGitHub}
            isFetchingGitHub={isFetchingGitHub}
          />

          {/* Architectural Footer */}
          <div className="text-center py-6 mt-auto text-[10px] text-muted-foreground/45 tracking-[0.2em] uppercase font-mono border-t border-white/[0.06]">
            Atlas Cartográfico · Caldo de Dragón
          </div>
          </div>
        </div>
      ) : (
        
        // --- MAP WORKSPACE VIEW ---
        <div className={`flex-1 flex flex-col overflow-hidden relative w-full ${embedded ? "h-full min-h-0" : "h-screen"} z-10`}>
          <AnimatePresence>
            {smartSelectionCount !== null && (
              <motion.div
                initial={{ opacity: 0, y: -20, x: "-50%", scale: 0.95 }}
                animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
                exit={{ opacity: 0, y: -10, x: "-50%", scale: 0.95 }}
                className="absolute top-20 left-1/2 z-50 bg-gold/95 backdrop-blur-md text-void px-5 py-3 rounded-full border border-gold/40 shadow-2xl font-body text-xs font-semibold flex items-center gap-2.5"
              >
                <Sparkles size={14} className="text-void animate-bounce" />
                <span>¡Silueta trazada! Se agregaron {smartSelectionCount} segmentos de colisión alrededor del objeto.</span>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {hardcodeSaveStatus !== null && (
              <motion.div
                initial={{ opacity: 0, y: -20, x: "-50%", scale: 0.95 }}
                animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
                exit={{ opacity: 0, y: -10, x: "-50%", scale: 0.95 }}
                className={`absolute top-20 left-1/2 z-50 backdrop-blur-md px-5 py-3 rounded-full shadow-2xl font-body text-xs font-semibold flex items-center gap-2.5 ${
                  hardcodeSaveStatus.type === "success"
                    ? "bg-[#d0e8ee]/95 text-void border border-[#d0e8ee]"
                    : "bg-rose-500/90 text-vellum border border-rose-400"
                }`}
              >
                <Sparkles size={14} className="animate-bounce" />
                <span>{hardcodeSaveStatus.message}</span>
              </motion.div>
            )}
          </AnimatePresence>
          {activeMap ? (
            <>
              {/* Header Navigation Controller (solo en Modo DM) */}
              {!isNoUi && isDmMode && (
                <MapHeader
                  map={activeMap}
                  parentMap={parentMap}
                  folder={folders.find((f) => f.id === activeMap.folder_id) || null}
                  folders={folders}
                  onBack={navigateToDashboard}
                  onBackToMenu={navigateToDashboard}
                  onNavigateToParent={navigateToParentMap}
                  markers={markers.filter((m) => m.map_id === activeMapId)}
                  onSearchSelect={(m) => setViewingMarker(m)}
                  showMarkers={showMarkers}
                  onToggleMarkers={() => setShowMarkers(!showMarkers)}
                  showLights={showLights}
                  onToggleLights={() => setShowLights(!showLights)}
                  hideHelpers={hideHelpers}
                  onToggleHelpers={() => setHideHelpers(!hideHelpers)}
                  onOpenSettings={() => setActiveMapModal({ show: true, map: activeMap })}
                  onSaveHardcoded={handleSaveHardcoded}
                  isSavingHardcoded={isSavingHardcoded}
                  onSaveGitHub={handleSaveToGitHub}
                  isSyncingGitHub={isSyncingGitHub}
                  onLoadGitHub={handleLoadFromGitHub}
                  isFetchingGitHub={isFetchingGitHub}
                  activeTab={activeSideTab}
                  onTabChange={setActiveSideTab}
                  sharedRootMapId={sharedRootMapId}
                  onOpenEffectClipboard={() => setShowEffectClipboardModal(true)}
                  isDmMode={isDmMode}
                />
              )}

              {/* Main Interactive Map Stage (with live parallel-plane visual lens or dedicated planar map) */}
              <div
                className="flex-1 relative overflow-hidden flex transition-[filter] duration-700"
                style={{
                  filter: activePlanarOverride
                    ? "none"
                    : PARALLEL_PLANES[activeParallelPlane]?.mapFilter || "none",
                }}
              >
                <MapContainer
                  map={renderedActiveMap || activeMap}
                  markers={activeMapMarkers}
                  lights={showLights ? activeMapLights : []}
                  showMarkers={showMarkers}
                  showLights={showLights}
                  hideHelpers={hideHelpers}
                  pendingMarkerPos={pendingMarkerPos}
                  pickingColor={pickingEmissive || pickingWater || pickingWind || !!pickingMovingPartColorId}
                  pickingWallColor={pickingWallColor || !!pickingAvoidColorId}
                  pickingSmartObstacle={pickingSmartObstacle}
                  smartObstacleTolerance={smartObstacleTolerance}
                  onSmartObstacleCreated={(newWalls) => {
                    saveWalls([...walls, ...newWalls]);
                    setSmartSelectionCount(newWalls.length);
                    setPickingSmartObstacle(false);
                    setTimeout(() => {
                      setSmartSelectionCount(null);
                    }, 3000);
                  }}
                  parentMapId={effectiveParentMapId}
                  zoom={zoom}
                  pan={pan}
                  onZoomChange={setZoom}
                  onPanChange={setPan}
                  onImageLoaded={() => {
                    setCloudTransition((prev) => {
                      if (prev.isActive) {
                        const t = window.setTimeout(() => {
                          clearCloudTransition();
                        }, 250);
                        cloudTimersRef.current.push(t);
                      }
                      return prev;
                    });
                  }}
                  
                  walls={walls.filter((w) => w.map_id === activeMapId)}
                  drawingWalls={drawingWalls}
                  onAddWall={(x1, y1, x2, y2) => {
                    if (!activeMapId) return;
                    const newWall: Wall = {
                      id: "wall-" + Math.random().toString(36).substring(2, 9),
                      map_id: activeMapId,
                      x1,
                      y1,
                      x2,
                      y2,
                    };
                    saveWalls([...walls, newWall]);
                  }}
                  onDeleteWall={(wallId) => {
                    saveWalls(walls.filter((w) => w.id !== wallId));
                  }}
                  pickingMagicWindZone={pickingMagicWindZone}
                  magicWindTolerance={magicWindTolerance}
                  onAddWindZone={handleAddWindZone}
                  onDeleteWindZone={handleDeleteWindZone}
                  
                  focusTargetMarker={focusTargetMarker}
                  onFocusMarkerDone={() => setFocusTargetMarker(null)}
                  hideControls={!isDmMode}
                  
                  isPaintingZone={isPaintingZone}
                  paintMode={paintMode}
                  onPaintModeChange={setPaintMode}
                  paintTolerance={paintTolerance}
                  onPaintToleranceChange={setPaintTolerance}
                  zonePaintPoints={zonePaintPoints}
                  zonePaintColor={zonePaintColor}
                  zonePaintOpacity={zonePaintOpacity}
                  onZonePointsChange={setZonePaintPoints}
                  onFinishZonePainting={() => {
                    setIsPaintingZone(false);
                  }}
                  onCancelZonePainting={() => {
                    setIsPaintingZone(false);
                  }}
                  travelOverlay={
                    isTravelPanelOpen || travelPointA || travelPointB ? (
                      <TravelRouteOverlay
                        pointA={travelPointA}
                        pointB={travelPointB}
                        routePoints={travelRoutePoints}
                        selectedMode={travelMode}
                        spans={travelSpans}
                        isPlanar={isPlanarMap(activeMap || null)}
                        isLandUnreachable={travelIsLandUnreachable}
                      />
                    ) : null
                  }
                  
                  onMapClick={(pctX, pctY, scrX, scrY) => {
                    if (isTravelPanelOpen) {
                      const label = findNearestMarkerLabel({ x: pctX, y: pctY }, activeMapMarkers);
                      const clickedPt: TravelPoint = { x: pctX, y: pctY, label };
                      if (!travelPointA || (travelPointA && travelPointB)) {
                        setTravelPointA(clickedPt);
                        setTravelPointB(null);
                        setTravelEstimate(null);
                        setTravelWaterRatio(0);
                        setTravelSpans([]);
                        setTravelRoutePoints([]);
                        setTravelIsLandUnreachable(false);
                      } else {
                        setTravelPointB(clickedPt);
                        computeTravelRoute(travelPointA, clickedPt, travelMode, true);
                      }
                      return;
                    }
                    if (drawingWalls || pickingSmartObstacle || pickingMagicWindZone || isPaintingZone) return;
                    if (pickingMovingPartPos && activeMapId && activeMap) {
                      const newPart = {
                        id: "part-" + Math.random().toString(36).substring(2, 9),
                        name: "Pieza Móvil " + ((activeMap.moving_parts || []).length + 1),
                        x: pctX,
                        y: pctY,
                        radius: 12,
                        type: "rotation_cw" as const,
                        speed: 5,
                      };
                      const updatedParts = [...(activeMap.moving_parts || []), newPart];
                      handleMapUpdated({ moving_parts: updatedParts });
                      setPickingMovingPartPos(false);
                      return;
                    }
                    // Check if clicking map resets selections or (only in DM mode) triggers new place form
                    setViewingMarker(null);
                    setEditingMarker(null);
                    setEditingLight(null);
                    if (isDmMode) {
                      setPendingMarkerPos({ x: pctX, y: pctY });
                    }
                  }}
                  onMarkerClick={(marker) => {
                    setViewingMarker(marker);
                    setPendingMarkerPos(null);
                    setEditingLight(null);
                    setEditingMarker(null);
                  }}
                  onLightClick={(light) => {
                    setEditingLight(light);
                    setPendingMarkerPos(null);
                    setViewingMarker(null);
                    setEditingMarker(null);
                  }}
                  onMarkerMoved={handleMarkerMoved}
                  onLightMoved={handleLightMoved}
                  onZoomInToMap={(submapId) => {
                    triggerCloudTransition(submapId);
                  }}
                  onZoomOutToParent={effectiveParentMapId ? () => {
                    triggerCloudTransition(effectiveParentMapId);
                  } : undefined}
                  onColorPicked={(hexColor) => {
                    if (pickingEmissive) {
                      handleAddEmissiveColor(hexColor);
                      setPickingEmissive(false);
                    } else if (pickingWater) {
                      handleAddWaterColor(hexColor);
                      setPickingWater(false);
                    } else if (pickingWind) {
                      handleAddWindColor(hexColor);
                      setPickingWind(false);
                    } else if (pickingMovingPartColorId && activeMap && activeMapId) {
                      const parts = (activeMap.moving_parts || []).map((p) =>
                        p.id === pickingMovingPartColorId ? { ...p, mask_color: hexColor, use_color_mask: true } : p
                      );
                      handleMapUpdated({ moving_parts: parts });
                      setPickingMovingPartColorId(null);
                    }
                  }}
                  generatedFrames={generatedFrames}
                  isPlaying={isPlaying}
                  currentFrameIndex={currentFrameIndex}
                  isPaintingWindMask={isPaintingWindMask}
                  onTogglePaintingWindMask={() => setIsPaintingWindMask(!isPaintingWindMask)}
                  windBrushMode={windBrushMode}
                  windBrushSize={windBrushSize}
                  onSaveWindMask={handleSaveWindMask}
                  showWindMaskPreview={showWindMaskPreview}
                  onWallColorPicked={(hexColor) => {
                    if (pickingAvoidColorId) {
                      const list = [...(activeMap.weather_effects_v2 || [])];
                      const index = list.findIndex((c) => c.id === pickingAvoidColorId);
                      if (index !== -1) {
                        const eff = { ...list[index] };
                        const colors = eff.avoid_colors ? [...eff.avoid_colors] : [];
                        if (eff.avoid_color && colors.length === 0) {
                          colors.push({ color: eff.avoid_color, tolerance: eff.avoid_color_tolerance ?? 25 });
                        }
                        if (!colors.some(c => c.color.toLowerCase() === hexColor.toLowerCase())) {
                          colors.push({ color: hexColor, tolerance: 25 });
                        }
                        eff.avoid_color = hexColor;
                        eff.avoid_color_tolerance = eff.avoid_color_tolerance ?? 25;
                        eff.avoid_colors = colors;
                        list[index] = eff;
                        handleMapUpdated({ weather_effects_v2: list });
                      }
                      setPickingAvoidColorId(null);
                    } else {
                      const list = activeMap.wall_colors_v2 ? [...activeMap.wall_colors_v2] : [];
                      if (activeMap.wall_color && list.length === 0) {
                        list.push({ color: activeMap.wall_color, tolerance: activeMap.wall_color_tolerance ?? 25 });
                      }
                      if (!list.some(item => item.color === hexColor)) {
                        list.push({ color: hexColor, tolerance: 25 });
                      }
                      handleMapUpdated({
                        wall_color: hexColor,
                        wall_color_tolerance: activeMap.wall_color_tolerance ?? 25,
                        wall_colors_v2: list,
                      });
                      setPickingWallColor(false);
                    }
                  }}
                />

                {/* Sidebar Tab Controller Panels (solo en Modo DM) */}
                {!isNoUi && isDmMode && (
                  <MapSidebar
                    activeTab={activeSideTab}
                    onTabChange={setActiveSideTab}
                    markers={markers.filter((m) => m.map_id === activeMapId)}
                    layers={activeMapLayers}
                    onLayerToggle={handleLayerToggle}
                    generatedFrames={generatedFrames}
                    onGeneratedFramesChange={setGeneratedFrames}
                    isPlaying={isPlaying}
                    onIsPlayingChange={setIsPlaying}
                    currentFrameIndex={currentFrameIndex}
                    onCurrentFrameIndexChange={setCurrentFrameIndex}
                    onAddMarker={() => {
                      setPendingMarkerPos({ x: 50, y: 50 });
                      setActiveSideTab(null);
                    }}
                    onMarkerClick={(m) => {
                      setViewingMarker(m);
                      setActiveSideTab(null);
                    }}
                    onLayerCreated={handleLayerCreated}
                    onLayerDeleted={handleLayerDeleted}
                    map={activeMap}
                    onMapUpdated={handleMapUpdated}
                    showLights={showLights}
                    activeMapLights={activeMapLights}
                    onToggleLights={() => setShowLights(!showLights)}
                    pickingColor={pickingEmissive}
                    onStartColorPick={() => {
                      setPickingEmissive(true);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingMagicWindZone(false);
                      setPickingWallColor(false);
                      setPickingSmartObstacle(false);
                    }}
                    pickingWaterColor={pickingWater}
                    onStartWaterPick={() => {
                      setPickingWater(true);
                      setPickingEmissive(false);
                      setPickingWind(false);
                      setPickingMagicWindZone(false);
                      setPickingWallColor(false);
                      setPickingSmartObstacle(false);
                    }}
                    pickingWindColor={pickingWind}
                    onStartWindPick={() => {
                      setPickingWind(true);
                      setPickingWater(false);
                      setPickingEmissive(false);
                      setPickingMagicWindZone(false);
                      setPickingWallColor(false);
                      setPickingSmartObstacle(false);
                    }}
                    pickingMovingPartPos={pickingMovingPartPos}
                    onStartMovingPartPosPick={() => {
                      setPickingMovingPartPos(!pickingMovingPartPos);
                      setPickingMovingPartColorId(null);
                      setPickingEmissive(false);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingMagicWindZone(false);
                      setPickingWallColor(false);
                      setPickingSmartObstacle(false);
                    }}
                    pickingMovingPartColorId={pickingMovingPartColorId}
                    onStartMovingPartColorPick={(partId) => {
                      setPickingMovingPartColorId(partId === pickingMovingPartColorId ? null : partId);
                      setPickingMovingPartPos(false);
                      setPickingEmissive(false);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingMagicWindZone(false);
                      setPickingWallColor(false);
                      setPickingSmartObstacle(false);
                    }}
                    hasLights={activeMapLights.length > 0}
                    onClearLights={() => {
                      const filtered = lights.filter((l) => l.map_id !== activeMapId);
                      saveLights(filtered);
                    }}
                    drawingWalls={drawingWalls}
                    onToggleDrawingWalls={() => {
                      setDrawingWalls(!drawingWalls);
                      setPendingMarkerPos(null);
                      setPickingWallColor(false);
                      setPickingSmartObstacle(false);
                      setPickingWind(false);
                    }}
                    hasWalls={walls.length > 0}
                    onClearWalls={() => {
                      saveWalls([]);
                    }}
                    pickingWallColor={pickingWallColor}
                    onStartWallColorPick={() => {
                      setPickingWallColor(true);
                      setPickingEmissive(false);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingSmartObstacle(false);
                    }}
                    selectedWallColor={activeMap.wall_color}
                    onSelectedWallColorChange={(color) => {
                      handleMapUpdated({ wall_color: color });
                    }}
                    wallColorTolerance={activeMap.wall_color_tolerance ?? 25}
                    onWallColorToleranceChange={(tolerance) => {
                      handleMapUpdated({ wall_color_tolerance: tolerance });
                    }}
                    pickingSmartObstacle={pickingSmartObstacle}
                    onToggleSmartObstaclePick={() => {
                      setPickingSmartObstacle(!pickingSmartObstacle);
                      setPickingWallColor(false);
                      setPickingEmissive(false);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingMagicWindZone(false);
                      setPickingAvoidColorId(null);
                    }}
                    smartObstacleTolerance={smartObstacleTolerance}
                    onSmartObstacleToleranceChange={setSmartObstacleTolerance}
                    pickingMagicWindZone={pickingMagicWindZone}
                    onToggleMagicWindPick={() => {
                      setPickingMagicWindZone(!pickingMagicWindZone);
                      setPickingSmartObstacle(false);
                      setPickingWallColor(false);
                      setPickingEmissive(false);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingAvoidColorId(null);
                    }}
                    magicWindTolerance={magicWindTolerance}
                    onMagicWindToleranceChange={setMagicWindTolerance}
                    isPaintingWindMask={isPaintingWindMask}
                    onTogglePaintingWindMask={() => setIsPaintingWindMask(!isPaintingWindMask)}
                    windBrushMode={windBrushMode}
                    onWindBrushModeChange={setWindBrushMode}
                    windBrushSize={windBrushSize}
                    onWindBrushSizeChange={setWindBrushSize}
                    onClearWindMask={handleClearWindMask}
                    showWindMaskPreview={showWindMaskPreview}
                    onToggleShowWindMaskPreview={() => setShowWindMaskPreview(!showWindMaskPreview)}
                    pickingAvoidColorId={pickingAvoidColorId}
                    onStartAvoidColorPick={(id) => {
                      setPickingAvoidColorId(id);
                      setPickingWallColor(false);
                      setPickingEmissive(false);
                      setPickingWater(false);
                      setPickingWind(false);
                      setPickingMagicWindZone(false);
                      setPickingSmartObstacle(false);
                    }}
                    onOpenEffectClipboard={() => setShowEffectClipboardModal(true)}
                  />
                )}
              </div>

              {/* Parallel plane atmosphere overlay, rift transition & active indicator */}
              {!isNoUi && activeMap && (
                <PlanarAtmosphereOverlay
                  activePlane={activeParallelPlane}
                  activeMapName={activeMap.name}
                  hasCustomPlanarMap={Boolean(activePlanarOverride)}
                  isTransitioning={isPlanarTransitioning}
                  onReturnToMaterial={() => handleSelectParallelPlane("material")}
                />
              )}

              {/* Parallel plane selector panel (top bar Layers button) */}
              {!isNoUi && activeMap && (
                <PlanarShiftPanel
                  isOpen={isPlanarShiftOpen}
                  activePlane={activeParallelPlane}
                  activeMapId={activeMap.id}
                  activeMapName={activeMap.name}
                  onSelectPlane={handleSelectParallelPlane}
                  onClose={() => setIsPlanarShiftOpen(false)}
                />
              )}

              {/* Animated dismissible map info cards (top bar Info button) */}
              {!isNoUi && (
                <MapInfoCards
                  isOpen={isMapInfoCardsOpen}
                  activeMap={activeMap || null}
                  allMaps={maps}
                  markers={activeMapMarkers}
                  mapScale={activeMapScale}
                  onNavigateToMap={(mapId) => triggerCloudTransition(mapId)}
                  onSelectMarker={(m) => setViewingMarker(m)}
                  onAllDismissed={() => setIsMapInfoCardsOpen(false)}
                />
              )}

              {/* Floating Bottom Quick Toggles Footer (solo en Modo DM) */}
              {!isNoUi && (
                <TravelPlannerPanel
                  isOpen={isTravelPanelOpen}
                  onToggle={() => setIsTravelPanelOpen((prev) => !prev)}
                  pointA={travelPointA}
                  pointB={travelPointB}
                  selectedMode={travelMode}
                  onSelectMode={(mode) => {
                    setTravelMode(mode);
                    if (travelPointA && travelPointB) {
                      computeTravelRoute(travelPointA, travelPointB, mode, true);
                    }
                  }}
                  waterRatio={travelWaterRatio}
                  estimate={travelEstimate}
                  mapScale={activeMapScale}
                  isCalculatingAi={isCalculatingTravelAi}
                  onSwapPoints={() => {
                    if (!travelPointA || !travelPointB) return;
                    const nextA = travelPointB;
                    const nextB = travelPointA;
                    setTravelPointA(nextA);
                    setTravelPointB(nextB);
                    computeTravelRoute(nextA, nextB, travelMode, true);
                  }}
                  onClearPoints={() => {
                    travelReqIdRef.current++;
                    setTravelPointA(null);
                    setTravelPointB(null);
                    setTravelEstimate(null);
                    setTravelWaterRatio(0);
                    setTravelSpans([]);
                    setTravelRoutePoints([]);
                    setTravelIsLandUnreachable(false);
                    setIsCalculatingTravelAi(false);
                  }}
                  onRecalculateAi={() => {
                    if (travelPointA && travelPointB) {
                      computeTravelRoute(travelPointA, travelPointB, travelMode, true);
                    }
                  }}
                />
              )}

              {!isNoUi && isDmMode && (
                <div className="absolute bottom-4 left-16 z-20 flex items-center gap-2">
                  <button
                    onClick={() => setShowMarkers(!showMarkers)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl backdrop-blur-xl border text-[10px] font-heading uppercase tracking-[0.16em] font-bold shadow-2xl cursor-pointer transition-all ${
                      showMarkers
                        ? "bg-[#d4a853]/15 border-[#d4a853]/50 text-[#e5c174]"
                        : "bg-[#080d18]/85 border-white/[0.1] text-muted-foreground hover:text-foreground hover:border-white/25"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${showMarkers ? "bg-[#e5c174] animate-pulse" : "bg-white/25"}`} />
                    {showMarkers ? "Ocultar lugares" : "Mostrar lugares"}
                  </button>

                  {activeMap?.music_url && (
                    <div className="flex items-center gap-3 px-4 py-1.5 rounded-xl bg-[#080d18]/88 backdrop-blur-xl border border-white/[0.1] text-foreground text-xs shadow-2xl font-body">
                      <div className="flex items-center gap-1.5 text-[#e5c174] font-semibold">
                        <Music size={13} className={isPlayingMusic ? "animate-spin [animation-duration:8s]" : "opacity-60"} />
                        <span className="max-w-[110px] truncate text-[10px] font-mono tracking-wide" title={activeMap.music_url}>
                          {activeMap.music_url.substring(activeMap.music_url.lastIndexOf('/') + 1) || "Música"}
                        </span>
                      </div>

                      <div className="w-px h-3.5 bg-white/10" />

                      <button
                        onClick={() => setIsPlayingMusic(!isPlayingMusic)}
                        className="w-6 h-6 rounded-lg bg-white/[0.05] border border-white/[0.1] hover:border-[#d4a853]/40 flex items-center justify-center text-foreground/80 hover:text-foreground transition-all cursor-pointer"
                        title={isPlayingMusic ? "Pausar música de ambiente" : "Reproducir música de ambiente (Bucle)"}
                      >
                        {isPlayingMusic ? <Pause size={10} /> : <Play size={10} className="ml-0.5" />}
                      </button>

                      <div className="flex items-center gap-1.5 group">
                        <button 
                          type="button"
                          onClick={() => setMusicVolume(musicVolume === 0 ? 0.5 : 0)}
                          className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          {musicVolume === 0 ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={musicVolume}
                          onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
                          className="w-12 h-0.5 bg-white/15 rounded-lg appearance-none cursor-pointer accent-[#d4a853] border-none outline-none group-hover:w-16 transition-all"
                          title="Volumen de ambientación"
                        />
                      </div>

                      <a
                        href={activeMap.music_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-6 h-6 rounded-lg bg-white/[0.05] border border-white/[0.1] hover:border-[#d4a853]/40 flex items-center justify-center text-[#e5c174]/80 hover:text-[#e5c174] transition-all"
                        title="Abrir enlace de música en bucle externo"
                      >
                        <ExternalLink size={10} />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Live Zoom Indicator bottom center (solo en Modo DM) */}
              {!isNoUi && isDmMode && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                  <div className="px-3.5 py-1.5 rounded-xl bg-[#080d18]/85 backdrop-blur-xl border border-white/[0.08] text-muted-foreground font-mono text-[10px] tracking-[0.2em] uppercase shadow-xl">
                    Escala · {Math.round(zoom * 100)}%
                  </div>
                </div>
              )}

              {/* --- OVERLAY EDITOR FORMS & MODALS --- */}
              <AnimatePresence>
                {/* Marker Form Dialog */}
                {(pendingMarkerPos || editingMarker) && (
                  <MarkerForm
                    mapId={activeMapId || ""}
                    layers={activeMapLayers}
                    allMaps={maps}
                    marker={editingMarker}
                    position={pendingMarkerPos}
                    onCancel={() => {
                      setPendingMarkerPos(null);
                      setEditingMarker(null);
                      setIsPaintingZone(false);
                      setZonePaintPoints([]);
                    }}
                    onSaved={handleSavedMarker}
                    isPaintingZone={isPaintingZone}
                    onTogglePaintingZone={setIsPaintingZone}
                    paintMode={paintMode}
                    onPaintModeChange={setPaintMode}
                    paintTolerance={paintTolerance}
                    onPaintToleranceChange={setPaintTolerance}
                    zonePaintPoints={zonePaintPoints}
                    onZonePointsChange={setZonePaintPoints}
                    zonePaintColor={zonePaintColor}
                    onZoneColorChange={setZonePaintColor}
                    zonePaintOpacity={zonePaintOpacity}
                    onZoneOpacityChange={setZonePaintOpacity}
                    onStartPaintZone={(data) => {
                      setIsPaintingZone(true);
                      setZonePaintPoints(data.points || []);
                      setZonePaintColor(data.color || "#E67E22");
                      setZonePaintOpacity(data.opacity ?? 0.25);
                    }}
                    paintedZonePoints={zonePaintPoints}
                  />
                )}

                {/* Marker Detail Drawer */}
                {viewingMarker && !editingMarker && (
                  <MarkerDrawer
                    marker={viewingMarker}
                    linkedMap={maps.find((m) => m.id === viewingMarker.linked_map_id) || null}
                    onClose={() => setViewingMarker(null)}
                    onEdit={() => {
                      setEditingMarker(viewingMarker);
                    }}
                    onDelete={() => {
                      handleDeleteMarker(viewingMarker.id);
                    }}
                    onNavigateToSubmap={(subId) => {
                      triggerCloudTransition(subId);
                    }}
                    onFocusMarker={(m) => {
                      setFocusTargetMarker(m);
                    }}
                  />
                )}

                {/* Light Form Dialog */}
                {editingLight && (
                  <LightForm
                    light={editingLight}
                    onCancel={() => setEditingLight(null)}
                    onSaved={handleSavedLight}
                    onDeleted={handleDeleteLight}
                  />
                )}
              </AnimatePresence>
            </>
          ) : (
            <div className="flex-1 bg-void flex flex-col items-center justify-center gap-4">
              <MapIcon size={32} className="text-vellum/20 animate-bounce" />
              <p className="font-heading text-sm uppercase tracking-widest text-vellum/40">Mapa no encontrado</p>
              <button
                onClick={navigateToDashboard}
                className="text-gold text-xs font-body hover:underline uppercase tracking-wider"
              >
                Volver al inicio
              </button>
            </div>
          )}
        </div>
      )}

      {/* --- POPUP GLOBAL DIALOGS (SHARED) --- */}
      <AnimatePresence>
        {activeFolderModal.show && (
          <FolderModal
            show={activeFolderModal.show}
            folder={activeFolderModal.folder}
            folders={folders}
            defaultParentId={activeFolderModal.defaultParentId}
            onClose={() => setActiveFolderModal({ show: false, folder: null, defaultParentId: undefined })}
            onSaved={handleSavedFolder}
          />
        )}

        {activeMapModal.show && (
          <MapModal
            show={activeMapModal.show}
            map={activeMapModal.map}
            folders={folders}
            maps={maps}
            defaultFolderId={activeMapModal.defaultFolderId}
            onClose={() => setActiveMapModal({ show: false, map: null })}
            onSaved={handleSavedMap}
          />
        )}

        {showEffectClipboardModal && activeMap && (
          <EffectClipboardModal
            isOpen={showEffectClipboardModal}
            onClose={() => setShowEffectClipboardModal(false)}
            currentMap={activeMap}
            allMaps={maps}
            onUpdateMap={async (updates) => {
              handleMapUpdated(updates);
            }}
            onLoadGitHub={handleLoadFromGitHub}
            isFetchingGitHub={isFetchingGitHub}
            onShowToast={(msg) => setHardcodeSaveStatus({ type: "success", message: msg })}
          />
        )}

        {/* AAA Cartoony Fantasy Cloud Transition Overlay */}
        {cloudTransition.isActive && (
          <motion.div
            key="cloud-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { delay: 0.18, duration: 0.55, ease: "easeOut" } }}
            className="fixed inset-0 z-[9999] pointer-events-auto overflow-hidden"
          >
            {/* Soft sky-mist atmospheric backdrop that guarantees 100% gapless coverage at peak */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.38 }}
              className="absolute inset-0 bg-[#dce6f5]/55 backdrop-blur-[5px] z-0 pointer-events-none"
            />

            {/* Subtle warm sunlit center bloom behind the billowing cartoony clouds */}
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 0.75, 0.95, 0.55, 0], scale: [0.6, 1.15, 1.6, 1.4, 1.1] }}
              transition={{ duration: 1.5, ease: "easeInOut" }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] h-[90vh] rounded-full bg-[radial-gradient(circle,rgba(255,252,240,0.92)_0%,rgba(219,232,250,0.72)_45%,transparent_80%)] pointer-events-none z-10"
            />

            {/* Multi-layered hand-painted cartoony clouds sweeping in from all sides */}
            {CLOUD_DATA.map((cloud, index) => (
              <CloudPuff
                key={index}
                style={cloud.style}
                initX={cloud.initX}
                initY={cloud.initY}
                exitX={cloud.exitX}
                exitY={cloud.exitY}
                delay={cloud.delay}
                rotate={cloud.rotate}
                flipX={cloud.flipX}
                layer={cloud.layer}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Multi-depth staggered cartoony cloud configurations for total gapless AAA screen coverage
const CLOUD_DATA: Array<{
  style: React.CSSProperties;
  initX: number;
  initY: number;
  exitX: number;
  exitY: number;
  delay: number;
  rotate: number;
  flipX?: boolean;
  layer: "back" | "mid" | "front";
}> = [
  // Back parallax layer (huge soft clouds filling every edge & gap)
  { style: { top: "-22%", left: "-24%", width: "78vw" }, initX: -650, initY: -360, exitX: -900, exitY: -500, delay: 0.0, rotate: -4, layer: "back" },
  { style: { top: "-22%", right: "-24%", width: "78vw" }, initX: 650, initY: -360, exitX: 900, exitY: -500, delay: 0.02, rotate: 5, flipX: true, layer: "back" },
  { style: { bottom: "-24%", left: "-24%", width: "80vw" }, initX: -650, initY: 360, exitX: -920, exitY: 500, delay: 0.01, rotate: 3, flipX: true, layer: "back" },
  { style: { bottom: "-24%", right: "-24%", width: "80vw" }, initX: 650, initY: 360, exitX: 920, exitY: 500, delay: 0.03, rotate: -4, layer: "back" },

  // Mid layer (lush billowing walls rushing from left, right, top & bottom)
  { style: { top: "14%", left: "-26%", width: "72vw" }, initX: -760, initY: -40, exitX: -1020, exitY: -60, delay: 0.04, rotate: -2, layer: "mid" },
  { style: { top: "14%", right: "-26%", width: "72vw" }, initX: 760, initY: 40, exitX: 1020, exitY: 60, delay: 0.05, rotate: 3, flipX: true, layer: "mid" },
  { style: { top: "-16%", left: "14%", width: "72vw" }, initX: 0, initY: -560, exitX: -120, exitY: -780, delay: 0.06, rotate: 2, layer: "mid" },
  { style: { bottom: "-16%", left: "14%", width: "72vw" }, initX: 0, initY: 560, exitX: 120, exitY: 780, delay: 0.06, rotate: -2, flipX: true, layer: "mid" },
  { style: { top: "30%", left: "6%", width: "68vw" }, initX: -520, initY: 240, exitX: -760, exitY: 320, delay: 0.08, rotate: 4, layer: "mid" },
  { style: { top: "24%", right: "6%", width: "68vw" }, initX: 520, initY: -240, exitX: 760, exitY: -320, delay: 0.09, rotate: -3, flipX: true, layer: "mid" },

  // Front hero layer (crisp foreground puffs sealing the center with juicy overshoot)
  { style: { top: "10%", left: "16%", width: "68vw" }, initX: -320, initY: -420, exitX: -620, exitY: -560, delay: 0.1, rotate: -5, layer: "front" },
  { style: { bottom: "8%", right: "14%", width: "68vw" }, initX: 320, initY: 420, exitX: 620, exitY: 560, delay: 0.11, rotate: 4, flipX: true, layer: "front" },
  { style: { top: "22%", left: "18%", width: "66vw" }, initX: 0, initY: 360, exitX: 0, exitY: 680, delay: 0.12, rotate: 1, layer: "front" },
  { style: { top: "4%", right: "22%", width: "60vw" }, initX: 280, initY: -380, exitX: 580, exitY: -620, delay: 0.13, rotate: -2, flipX: true, layer: "front" },
];

const CloudPuff: React.FC<{
  style: React.CSSProperties;
  initX: number;
  initY: number;
  exitX: number;
  exitY: number;
  delay: number;
  rotate: number;
  flipX?: boolean;
  layer: "back" | "mid" | "front";
}> = ({ style, initX, initY, exitX, exitY, delay, rotate, flipX = false, layer }) => {
  const zIndex = layer === "front" ? 30 : layer === "mid" ? 20 : 12;
  const filter =
    layer === "back"
      ? "brightness(0.92) saturate(0.9) drop-shadow(0 18px 28px rgba(70, 92, 130, 0.25))"
      : layer === "mid"
      ? "brightness(1.0) drop-shadow(0 22px 32px rgba(60, 82, 120, 0.32))"
      : "brightness(1.05) drop-shadow(0 26px 38px rgba(45, 65, 105, 0.38))";

  return (
    <motion.div
      initial={{ x: initX, y: initY, scale: 0.55, opacity: 0, rotate: rotate - 10 }}
      animate={{ x: 0, y: 0, scale: layer === "front" ? 1.18 : 1.24, opacity: 1, rotate }}
      exit={{ x: exitX, y: exitY, scale: 0.72, opacity: 0, rotate: rotate + 10 }}
      transition={{
        type: "spring",
        stiffness: layer === "front" ? 72 : 58,
        damping: layer === "front" ? 15 : 14,
        mass: 0.9,
        delay,
      }}
      className="absolute pointer-events-none select-none will-change-transform"
      style={{ ...style, zIndex }}
    >
      <img
        src="/images/clouds/cartoon_cloud_puff.png"
        alt=""
        draggable={false}
        className="w-full h-auto block select-none pointer-events-none"
        style={{
          transform: flipX ? "scaleX(-1)" : undefined,
          filter,
        }}
      />
    </motion.div>
  );
};
