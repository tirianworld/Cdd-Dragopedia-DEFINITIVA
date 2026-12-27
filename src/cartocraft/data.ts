import mapsData from "../data/maps.json";
import { Folder, Map, Layer, Marker, Light, Wall } from "./types";

const rawData = mapsData as {
  folders?: Folder[];
  maps?: Map[];
  layers?: Layer[];
  markers?: Marker[];
  lights?: Light[];
  walls?: Wall[];
};

export const DEFAULT_FOLDERS: Folder[] = rawData.folders || [];
export const DEFAULT_MAPS: Map[] = rawData.maps || [];
export const DEFAULT_LAYERS: Layer[] = rawData.layers || [];
export const DEFAULT_MARKERS: Marker[] = rawData.markers || [];
export const DEFAULT_LIGHTS: Light[] = rawData.lights || [];
export const DEFAULT_WALLS: Wall[] = rawData.walls || [];
