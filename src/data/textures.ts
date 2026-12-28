// Visual settings per body, keyed by the ids in bodies.ts.
// Kept separate from bodies.ts so editing resume content never touches rendering config.

const base = import.meta.env.BASE_URL;
const tex = (file: string) => `${base}textures/${file}`;

export interface SurfaceSpec {
  map?: string;
  normalMap?: string;
  bumpMap?: string;
  roughnessMap?: string;
  bumpScale?: number;
  normalScale?: number;
  roughness?: number;
  tint?: string; // multiplies the map; used to colour greyscale maps (Titan)
}

export interface BodyVisuals {
  surface?: SurfaceSpec;
  clouds?: { alphaMap: string; opacity: number; speed: number };
  atmosphere?: { color: string; scale: number; intensity: number; power?: number };
  ring?: { map: string; inner: number; outer: number };
  procedural?: { seed: number; axes: [number, number, number]; craters: number };
}

export const visuals: Record<string, BodyVisuals> = {
  mercury: {
    surface: { map: tex('mercury.jpg'), bumpMap: tex('mercury_bump.jpg'), bumpScale: 0.05 },
  },
  venus: {
    surface: { map: tex('venus.jpg'), roughness: 1 },
    atmosphere: { color: '#f3d9a0', scale: 1.07, intensity: 1.6 },
  },
  earth: {
    surface: {
      map: tex('earth_day.jpg'),
      normalMap: tex('earth_normal.jpg'),
      roughnessMap: tex('earth_roughness.jpg'),
      roughness: 1,
      normalScale: 0.8,
    },
    clouds: { alphaMap: tex('earth_clouds.jpg'), opacity: 0.85, speed: 0.03 },
    atmosphere: { color: '#5aa7ff', scale: 1.12, intensity: 2.6 },
  },
  moon: {
    surface: { map: tex('moon.jpg'), bumpMap: tex('moon_bump.jpg'), bumpScale: 0.05, roughness: 1 },
  },
  mars: {
    surface: { map: tex('mars.jpg'), bumpMap: tex('mars_bump.jpg'), bumpScale: 0.05, roughness: 1 },
    atmosphere: { color: '#d9a27a', scale: 1.05, intensity: 0.9 },
  },
  // No public maps exist for these, so they get generated regolith and a potato shape.
  phobos: { procedural: { seed: 7, axes: [1.2, 1.0, 0.85], craters: 90 } },
  deimos: { procedural: { seed: 21, axes: [1.15, 1.0, 0.9], craters: 60 } },
  jupiter: { surface: { map: tex('jupiter.jpg'), roughness: 1 } },
  io: { surface: { map: tex('io.jpg'), roughness: 1 } },
  europa: { surface: { map: tex('europa.jpg'), roughness: 0.9 } },
  saturn: {
    surface: { map: tex('saturn.jpg'), roughness: 1 },
    ring: { map: tex('saturn_ring.png'), inner: 1.24, outer: 2.3 },
  },
  titan: {
    // The map is a greyscale surface view; Titan looks orange from space because of its haze.
    surface: { map: tex('titan.jpg'), tint: '#f0a848', roughness: 1 },
    atmosphere: { color: '#e8a040', scale: 1.22, intensity: 2.2, power: 2.0 },
  },
  uranus: { surface: { map: tex('uranus.jpg'), roughness: 1 } },
  neptune: { surface: { map: tex('neptune.jpg'), roughness: 1 } },
};
