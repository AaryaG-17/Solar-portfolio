import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CORONA_FRAG, CORONA_VERT, EJECTA_FRAG, EJECTA_VERT,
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

// Procedural plasma surface: granulation, sunspots, limb darkening, all in one shader.
export function SunSurfaceMaterial() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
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

function Corona({ radius }: { radius: number }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh raycast={() => null}>
      <sphereGeometry args={[radius * 1.45, 64, 64]} />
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

// ---- Prominence loops ----
const FLARE_COUNT = 9;

function buildArc(R: number, rand: () => number) {
  const a = randomUnit(rand);
  const axis = new THREE.Vector3().crossVectors(a, randomUnit(rand)).normalize();
  const span = 0.18 + rand() * 0.35;                       // angle between the two feet
  const height = R * (0.18 + rand() * 0.5) * (span / 0.5 + 0.4);
  const points: THREE.Vector3[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dir = a.clone().applyAxisAngle(axis, (t - 0.5) * span);
    points.push(dir.multiplyScalar(R * 0.985 + height * Math.sin(Math.PI * t)));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, 48, R * (0.018 + rand() * 0.014), 8, false);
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
        m.geometry = buildArc(radius, rand);
        m.userData.built = true;
      }
      const u = materials[i].uniforms;
      u.uTime.value = t;
      u.uRise.value = p < 0.4 ? 1 - Math.pow(1 - p / 0.4, 3) : 1 - 0.6 * smoothstep(0.7, 1, p);
      u.uFade.value = Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.3);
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
  const count = 700;
  const geometry = useMemo(() => {
    const rand = mulberry32(5);
    const regions = Array.from({ length: 7 }, () => randomUnit(rand));
    const pos = new Float32Array(count * 3);
    const r4 = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const d = regions[i % regions.length].clone().add(randomUnit(rand).multiplyScalar(0.35)).normalize();
      pos.set([d.x, d.y, d.z], i * 3);
      r4.set([rand(), rand(), 0.25 + rand() * 0.9, (0.04 + rand() * 0.12) * radius], i * 4);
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

// Everything that surrounds the Sun's surface mesh: light source, corona, flares, ejecta.
export function SunEffects({ radius }: { radius: number }) {
  const spin = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += 0.02 * dt;
  });
  return (
    <>
      <pointLight
        intensity={150}
        decay={1.4}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={150}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
      />
      <Corona radius={radius} />
      <group ref={spin}>
        <SolarFlares radius={radius} />
        <Ejecta radius={radius} />
      </group>
    </>
  );
}
