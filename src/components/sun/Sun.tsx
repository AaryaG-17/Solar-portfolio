import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BURST_COUNT, CORONA_FRAG, CORONA_VERT, EJECTA_FRAG, EJECTA_VERT,
  FLARE_FRAG, FLARE_VERT, SURFACE_FRAG, SURFACE_VERT,
} from './shaders';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomUnit(rand: () => number) {
  const u = rand() * 2 - 1;
  const a = rand() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a));
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

// Shared by the loops (writers) and the surface shader (reader), so eruptions line up.
const bursts = Array.from({ length: BURST_COUNT }, () => new THREE.Vector4(0, 1, 0, 0));

// Turbulent plasma surface with flashes where loops erupt.
export function SunSurfaceMaterial() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uBursts: { value: bursts } }), []);
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; });
  return (
    <shaderMaterial
      uniforms={uniforms}
      vertexShader={SURFACE_VERT}
      fragmentShader={SURFACE_FRAG}
      toneMapped={false}
    />
  );
}

function Corona({ radius, scale, inner, outer, power, strength }: {
  radius: number; scale: number; inner: string; outer: string; power: number; strength: number;
}) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRatio: { value: scale },
      uInner: { value: new THREE.Color(inner) },
      uOuter: { value: new THREE.Color(outer) },
      uPower: { value: power },
      uStrength: { value: strength },
    }),
    [scale, inner, outer, power, strength]
  );
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh raycast={() => null}>
      <sphereGeometry args={[radius * scale, 96, 96]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={CORONA_VERT}
        fragmentShader={CORONA_FRAG}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}

// Surface mesh and loops must turn at the same rate for eruptions to stay aligned.
export const SUN_SPIN = 0.02;

// ---- Prominence loops ----
const FLARE_COUNT = BURST_COUNT;
const MIN_SEPARATION = 0.9; // radians between loop centres, so eruptions are never bunched

// A random spot on the Sun that keeps its distance from the other active loops.
function pickCentre(rand: () => number, others: THREE.Vector3[]) {
  let best = randomUnit(rand);
  let bestGap = -1;
  for (let attempt = 0; attempt < 30; attempt++) {
    const c = randomUnit(rand);
    const gap = others.reduce((min, o) => Math.min(min, c.angleTo(o)), Math.PI);
    if (gap > MIN_SEPARATION) return c;
    if (gap > bestGap) { best = c; bestGap = gap; }
  }
  return best;
}

// A bundle of delicate, nested strands arching between two points on the surface.
function buildLoop(R: number, centre: THREE.Vector3, rand: () => number) {
  const axis = new THREE.Vector3().crossVectors(centre, randomUnit(rand)).normalize();
  const side = new THREE.Vector3().crossVectors(axis, centre).normalize();
  const span = 0.22 + rand() * 0.33;
  const height = R * (0.3 + rand() * 0.5);
  const strands = [0, 1, 2, 3].map((k) => {
    const points: THREE.Vector3[] = [];
    const lean = (rand() - 0.5) * 0.09;
    const tall = height * (1 - k * 0.14 + (rand() - 0.5) * 0.08);
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const lift = Math.sin(Math.PI * t);
      const dir = centre.clone()
        .applyAxisAngle(axis, (t - 0.5) * span * (1 - k * 0.08))
        .addScaledVector(side, lean * lift)
        .normalize();
      points.push(dir.multiplyScalar(R * 0.985 + tall * lift));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    return new THREE.TubeGeometry(curve, 48, R * (0.006 + rand() * 0.007), 6, false);
  });
  const merged = mergeGeometries(strands);
  strands.forEach((g) => g.dispose());
  return merged;
}

function SolarFlares({ radius }: { radius: number }) {
  const rand = useMemo(() => mulberry32(99), []);
  const placeholder = useMemo(() => new THREE.BufferGeometry(), []);
  const materials = useMemo(
    () =>
      Array.from({ length: FLARE_COUNT }, () =>
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uR: { value: radius },
            uRise: { value: 0 },
            uFade: { value: 0 },
          },
          vertexShader: FLARE_VERT,
          fragmentShader: FLARE_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        })
      ),
    [radius]
  );
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const centres = useRef(Array.from({ length: FLARE_COUNT }, () => new THREE.Vector3(0, 1, 0)));
  // Staggered start times so loops are at different stages from the first frame
  const lives = useRef(
    Array.from({ length: FLARE_COUNT }, (_, i) => ({ start: -i * 1.1, duration: 7 + (i % 3) * 2 }))
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    meshes.current.forEach((m, i) => {
      if (!m) return;
      const life = lives.current[i];
      let p = (t - life.start) / life.duration;
      if (p >= 1 || !m.userData.built) {
        if (p >= 1) {
          life.start = t;
          life.duration = 6 + rand() * 6;
          p = 0;
        }
        if (m.userData.built) m.geometry.dispose();
        const others = centres.current.filter((_, j) => j !== i);
        centres.current[i] = pickCentre(rand, others);
        m.geometry = buildLoop(radius, centres.current[i], rand);
        m.userData.built = true;
      }
      const u = materials[i].uniforms;
      u.uTime.value = t;
      u.uRise.value = p < 0.4 ? 1 - Math.pow(1 - p / 0.4, 3) : 1 - 0.6 * smoothstep(0.7, 1, p);
      u.uFade.value = Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.3);
      const c = centres.current[i];
      // Sharp flash as the loop erupts, then a weaker glow while it lasts
      const flash = Math.min(1, p / 0.05) * (0.25 + 0.75 * Math.exp(-p * 7)) * u.uFade.value ** 0.3 * (1 - smoothstep(0.75, 1, p));
      bursts[i].set(c.x, c.y, c.z, Math.max(flash, 0));
    });
  });

  return (
    <>
      {materials.map((mat, i) => (
        <mesh
          key={i}
          ref={(el) => { meshes.current[i] = el; }}
          material={mat}
          geometry={placeholder}
          frustumCulled={false}
          raycast={() => null}
        />
      ))}
    </>
  );
}

// ---- Ejected plasma blobs, animated entirely on the GPU ----
function Ejecta({ radius }: { radius: number }) {
  const count = 220;
  const geometry = useMemo(() => {
    const rand = mulberry32(5);
    const regions = Array.from({ length: 7 }, () => randomUnit(rand));
    const pos = new Float32Array(count * 3);
    const r4 = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const d = regions[i % regions.length].clone().add(randomUnit(rand).multiplyScalar(0.35)).normalize();
      pos.set([d.x, d.y, d.z], i * 3);
      r4.set([rand(), rand(), 0.25 + rand() * 0.9, (0.012 + rand() * 0.03) * radius], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(r4, 4));
    return g;
  }, [radius]);

  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uR: { value: radius }, uScale: { value: 600 } }),
    [radius]
  );

  useFrame(({ clock, size, camera, gl }) => {
    uniforms.uTime.value = clock.elapsedTime;
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
    uniforms.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(fov / 2));
  });

  return (
    <points geometry={geometry} frustumCulled={false} raycast={() => null}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={EJECTA_VERT}
        fragmentShader={EJECTA_FRAG}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

// Everything that surrounds the Sun's surface mesh: light source, corona, loops, ejecta.
export function SunEffects({ radius }: { radius: number }) {
  const spin = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += SUN_SPIN * dt;
  });
  return (
    <>
      <pointLight
        intensity={8}
        decay={0.3}
      />
      {/* Tight golden-white halo, then a darker red glow behind it */}
      <Corona radius={radius} scale={1.2} inner="#fff1b8" outer="#ffa51f" power={1.6} strength={1.5} />
      <Corona radius={radius} scale={1.5} inner="#b3260a" outer="#3a0300" power={1.4} strength={0.55} />
      <group ref={spin}>
        <SolarFlares radius={radius} />
        <Ejecta radius={radius} />
      </group>
    </>
  );
}
