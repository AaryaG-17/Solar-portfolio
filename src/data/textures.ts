// Visual settings per body, keyed by the ids in bodies.ts.
// Kept separate from bodies.ts so editing resume content never touches rendering config.

const base = import.meta.env.BASE_URL;
const tex = (file: string) => `${base}textures/${file}`;

export interface SurfaceSpec {
  map?: string;
  bumpMap?: string;
  bumpScale?: number;
  roughness?: number;
  tint?: string; // multiplies the map; used to colour greyscale maps (Titan)
}

export interface BodyVisuals {
  // Planets are generated on the GPU (see components/procedural/planetShaders.ts)
  planet?: {
    width: number;            // baked texture width; height is half
    bumpScale?: number;
    roughnessFromData?: boolean;
    clouds?: { opacity: number; speed: number };
  };
  surface?: SurfaceSpec;      // image maps, used by the moons
  procedural?: { seed: number; axes: [number, number, number]; craters: number };
  atmosphere?: { color: string; scale: number; intensity: number; power?: number };
  ring?: { style: 'saturn' | 'uranus'; inner: number; outer: number };
  tilt?: number;              // overrides the tilt in bodies.ts
}

export const visuals: Record<string, BodyVisuals> = {
  mercury: { planet: { width: 2048, bumpScale: 4 } },
  venus: {
    planet: { width: 1024 },
    atmosphere: { color: '#f3d9a0', scale: 1.08, intensity: 2.0 },
  },
  earth: {
    planet: { width: 2048, bumpScale: 1.2, roughnessFromData: true, clouds: { opacity: 0.9, speed: 0.03 } },
    atmosphere: { color: '#5aa7ff', scale: 1.12, intensity: 2.6 },
  },
  mars: {
    planet: { width: 2048, bumpScale: 3 },
    atmosphere: { color: '#d9a27a', scale: 1.05, intensity: 0.9 },
  },
  jupiter: { planet: { width: 2048 } },
  saturn: {
    planet: { width: 1024 },
    ring: { style: 'saturn', inner: 1.24, outer: 2.3 },
    // Negative tilt puts the Sun under the ring plane, so the ring shadow falls on the upper half
    tilt: -0.2,
  },
  uranus: {
    planet: { width: 1024 },
    ring: { style: 'uranus', inner: 1.45, outer: 2.05 },
    atmosphere: { color: '#b8f0f0', scale: 1.08, intensity: 1.6 },
  },
  neptune: {
    planet: { width: 1024, clouds: { opacity: 0.85, speed: 0.12 } },
    atmosphere: { color: '#3d6dff', scale: 1.08, intensity: 1.8 },
  },

  moon: { surface: { map: tex('moon.jpg'), bumpMap: tex('moon_bump.jpg'), bumpScale: 1, roughness: 1 } },
  // No public maps exist for these two, so they get generated regolith and a potato shape.
  phobos: { procedural: { seed: 7, axes: [1.2, 1.0, 0.85], craters: 90 } },
  deimos: { procedural: { seed: 21, axes: [1.15, 1.0, 0.9], craters: 60 } },
  io: { surface: { map: tex('io.jpg'), roughness: 1 } },
  europa: { surface: { map: tex('europa.jpg'), roughness: 0.9 } },
  ganymede: { procedural: { seed: 33, axes: [1, 1, 1], craters: 110 } },
  rhea: { procedural: { seed: 41, axes: [1, 1, 1], craters: 130 } },
  iapetus: { procedural: { seed: 52, axes: [1, 1, 1], craters: 90 } },
  dione: { procedural: { seed: 63, axes: [1, 1, 1], craters: 80 } },
  tethys: { procedural: { seed: 74, axes: [1, 1, 1], craters: 100 } },
  titan: {
    // The map is a greyscale surface view; Titan looks orange from space because of its haze.
    surface: { map: tex('titan.jpg'), tint: '#f0a848', roughness: 1 },
    atmosphere: { color: '#e8a040', scale: 1.22, intensity: 2.2, power: 2.0 },
  },
};
