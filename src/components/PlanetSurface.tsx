import { Suspense, useLayoutEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Body } from '../data/bodies';
import { visuals, type BodyVisuals, type SurfaceSpec } from '../data/textures';
import { bake } from './procedural/bake';
import { PLANET_FRAGMENTS } from './procedural/planetShaders';
import { addRingShadow } from './Rings';
import { useEclipseShadows } from './shadows';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Dark, cratered regolith painted onto a canvas (used for Phobos and Deimos).
function paintRegolith(seed: number, craters: number): HTMLCanvasElement {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(seed);

  const G = 64;
  const grid = new Float32Array(G * G);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = smooth(x - xi);
    const yf = smooth(y - yi);
    const at = (ix: number, iy: number) => grid[(iy % G) * G + (ix % G)];
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };

  const img = ctx.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let v = 0;
      let amp = 0.5;
      for (let o = 0; o < 4; o++) {
        const f = 8 * 2 ** o;
        v += amp * noise((px / w) * f, (py / h) * (f / 2));
        amp *= 0.5;
      }
      const g = Math.round((0.1 + 0.28 * v) * 255);
      const i = (py * w + px) * 4;
      img.data[i] = g;
      img.data[i + 1] = Math.round(g * 0.96);
      img.data[i + 2] = Math.round(g * 0.92);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  for (let n = 0; n < craters; n++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 2 + Math.pow(rand(), 2.2) * 28;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 1.15);
    grad.addColorStop(0, 'rgba(0,0,0,0.38)');
    grad.addColorStop(0.8, 'rgba(0,0,0,0.12)');
    grad.addColorStop(0.92, 'rgba(255,255,255,0.20)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function makePotatoGeometry(radius: number, axes: [number, number, number], seed: number) {
  const g = new THREE.SphereGeometry(radius, 64, 48);
  const pos = g.attributes.position;
  const rand = mulberry32(seed);
  const ox = rand() * 10;
  const oy = rand() * 10;
  const oz = rand() * 10;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const n =
      0.5 * Math.sin(v.x * 3.1 + ox) * Math.sin(v.y * 2.7 + oy) +
      0.3 * Math.sin(v.z * 5.3 + oz) * Math.cos(v.x * 4.1 + oy) +
      0.2 * Math.sin(v.y * 7.9 + oz) * Math.sin(v.z * 6.3 + ox);
    const k = 1 + 0.12 * n;
    pos.setXYZ(i, v.x * radius * axes[0] * k, v.y * radius * axes[1] * k, v.z * radius * axes[2] * k);
  }
  g.computeVertexNormals();
  return g;
}

export function BodyGeometry({ body }: { body: Body }) {
  const spec = visuals[body.id]?.procedural;
  const geometry = useMemo(
    () => (spec ? makePotatoGeometry(body.radius, spec.axes, spec.seed) : null),
    [spec, body.radius]
  );
  if (geometry) return <primitive object={geometry} attach="geometry" />;
  return <sphereGeometry args={[body.radius, 64, 64]} />;
}

function TexturedMaterial({ body, spec }: { body: Body; spec: SurfaceSpec }) {
  const onBeforeCompile = useEclipseShadows(body);
  const urls = useMemo(() => {
    const out: Record<string, string> = {};
    if (spec.map) out.map = spec.map;
    if (spec.bumpMap) out.bumpMap = spec.bumpMap;
    return out;
  }, [spec]);
  const textures = useTexture(urls) as Record<string, THREE.Texture>;

  useLayoutEffect(() => {
    Object.values(textures).forEach((t) => { t.anisotropy = 8; });
  }, [textures]);

  return (
    <meshStandardMaterial
      {...textures}
      color={spec.tint ?? '#ffffff'}
      roughness={spec.roughness ?? 0.95}
      metalness={0}
      bumpScale={spec.bumpScale ?? 1}
      onBeforeCompile={onBeforeCompile}
      customProgramCacheKey={() => 'eclipse'}
    />
  );
}

// Planet maps are generated on the GPU the first time the planet is mounted.
function PlanetMaterial({ body, spec }: { body: Body; spec: NonNullable<BodyVisuals['planet']> }) {
  const id = body.id;
  const onBeforeCompile = useEclipseShadows(body, id === 'saturn' ? addRingShadow : undefined);
  const gl = useThree((s) => s.gl);
  const { map, data } = useMemo(() => {
    const needsData = spec.bumpScale !== undefined || spec.roughnessFromData;
    return {
      map: bake(gl, id, PLANET_FRAGMENTS[id], 0, spec.width),
      data: needsData ? bake(gl, id, PLANET_FRAGMENTS[id], 1, spec.width) : null,
    };
  }, [gl, id, spec]);

  return (
    <meshStandardMaterial
      map={map}
      bumpMap={spec.bumpScale !== undefined ? data : null}
      bumpScale={spec.bumpScale ?? 1}
      roughnessMap={spec.roughnessFromData ? data : null}
      roughness={spec.roughnessFromData ? 1 : 0.95}
      metalness={0}
      onBeforeCompile={onBeforeCompile}
      customProgramCacheKey={() => (id === 'saturn' ? 'eclipse-rings' : 'eclipse')}
    />
  );
}

function ProceduralMaterial({ body, seed, craters }: { body: Body; seed: number; craters: number }) {
  const onBeforeCompile = useEclipseShadows(body);
  const { map, bump } = useMemo(() => {
    const canvas = paintRegolith(seed, craters);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const bump = new THREE.CanvasTexture(canvas);
    return { map, bump };
  }, [seed, craters]);
  return (
    <meshStandardMaterial
      map={map}
      bumpMap={bump}
      bumpScale={0.6}
      roughness={1}
      metalness={0}
      onBeforeCompile={onBeforeCompile}
      customProgramCacheKey={() => 'eclipse'}
    />
  );
}

export function BodyMaterial({ body }: { body: Body }) {
  const v = visuals[body.id];
  const fallback = <meshStandardMaterial color={body.color} roughness={0.9} metalness={0} />;
  if (v?.planet) return <PlanetMaterial body={body} spec={v.planet} />;
  if (v?.procedural) return <ProceduralMaterial body={body} seed={v.procedural.seed} craters={v.procedural.craters} />;
  if (v?.surface) {
    return (
      <Suspense fallback={fallback}>
        <TexturedMaterial body={body} spec={v.surface} />
      </Suspense>
    );
  }
  return fallback;
}
