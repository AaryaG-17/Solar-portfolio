import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { bake } from './procedural/bake';
import { SKY_FRAG } from './procedural/planetShaders';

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

const gauss = (rand: () => number) =>
  Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

function pointsGeometry(positions: number[], colors: number[], sizes: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  return g;
}

// Soft round sprites with a fixed on-screen size, for very distant light sources.
const DISTANT_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uPixelRatio;
uniform float uTime;
varying vec3 vColor;
void main() {
  float twinkle = 0.9 + 0.1 * sin(uTime * 1.7 + position.x * 12.3 + position.z * 7.1);
  vColor = aColor * twinkle;
  gl_PointSize = aSize * uPixelRatio;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const DISTANT_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-d * d * 3.5) * smoothstep(1.0, 0.7, d);
  gl_FragColor = vec4(vColor * a, a);
}
`;

function DistantPoints({ geometry }: { geometry: THREE.BufferGeometry }) {
  const uniforms = useMemo(() => ({ uPixelRatio: { value: 1 }, uTime: { value: 0 } }), []);
  useFrame(({ gl, clock }) => {
    uniforms.uPixelRatio.value = gl.getPixelRatio();
    uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <points geometry={geometry} frustumCulled={false} raycast={() => null}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={DISTANT_VERT}
        fragmentShader={DISTANT_FRAG}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function makeStars() {
  const rand = mulberry32(3);
  const pos: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  const palette = [[0.65, 0.75, 1.0], [0.9, 0.93, 1.0], [1.0, 1.0, 1.0], [1.0, 0.9, 0.7], [1.0, 0.72, 0.5]];
  const normal = new THREE.Vector3(0.35, 0.9, 0.25).normalize(); // same plane as the baked galactic band
  for (let i = 0; i < 26000; i++) {
    const d = randomUnit(rand);
    if (i > 15000) d.addScaledVector(normal, -d.dot(normal) * (1 - Math.abs(gauss(rand)) * 0.18)).normalize();
    d.multiplyScalar(520 + rand() * 260);
    pos.push(d.x, d.y, d.z);
    const bright = Math.pow(rand(), 7);
    const tint = palette[Math.floor(rand() * palette.length)];
    const k = 0.35 + bright * 1.7;
    col.push(tint[0] * k, tint[1] * k, tint[2] * k);
    size.push(1.2 + bright * 4.5);
  }
  return pointsGeometry(pos, col, size);
}

// Spiral galaxies built from points: warm bulge, blue arms, pink star-forming knots.
function makeGalaxies() {
  const rand = mulberry32(17);
  const pos: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  const list = [
    { dir: [-0.6, -0.22, -0.77], radius: 55, arms: 2, tilt: [0.9, 0.2, 0.4] },
    { dir: [0.55, -0.3, -0.78], radius: 38, arms: 3, tilt: [0.3, 0.8, -0.5] },
    { dir: [-0.12, -0.82, -0.56], radius: 30, arms: 2, tilt: [-0.4, 0.9, 0.2] },
    { dir: [0.8, 0.25, 0.55], radius: 45, arms: 4, tilt: [0.5, 0.6, 0.6] },
    { dir: [-0.7, 0.4, 0.6], radius: 34, arms: 2, tilt: [-0.7, 0.5, 0.5] },
  ];
  for (const g of list) {
    const centre = new THREE.Vector3(...(g.dir as [number, number, number])).normalize().multiplyScalar(450);
    const up = new THREE.Vector3(...(g.tilt as [number, number, number])).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    for (let i = 0; i < 6000; i++) {
      const core = i < 1500;
      const t = core ? Math.abs(gauss(rand)) * 0.12 : Math.pow(rand(), 0.8);
      const arm = (Math.floor(rand() * g.arms) / g.arms) * Math.PI * 2;
      const angle = core ? rand() * Math.PI * 2 : arm + t * 4.6 + gauss(rand) * 0.22;
      const r = t * g.radius;
      const p = new THREE.Vector3(Math.cos(angle) * r, gauss(rand) * g.radius * 0.025, Math.sin(angle) * r)
        .applyQuaternion(q)
        .add(centre);
      pos.push(p.x, p.y, p.z);
      const knot = !core && rand() > 0.93;
      const c = core ? [1.0, 0.82, 0.55] : knot ? [1.0, 0.45, 0.65] : [0.5, 0.68, 1.0];
      const k = core ? 0.55 : 0.5 * (1.1 - t);
      col.push(c[0] * k, c[1] * k, c[2] * k);
      size.push(knot ? 3.2 : 1.4 + rand() * 1.4);
    }
  }
  return pointsGeometry(pos, col, size);
}

// Dust inside the system, lit by the ambient sky plus sunlight with forward scattering.
const DUST_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  float dist = length(wp.xyz);
  float falloff = 1.0 / (1.0 + pow(dist / 22.0, 2.0));
  float c = dot(normalize(wp.xyz), normalize(cameraPosition - wp.xyz));
  float g = 0.55;
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  vec3 ambient = vec3(0.20, 0.24, 0.42);
  vec3 sunlight = vec3(1.0, 0.68, 0.36) * falloff * phase * 1.6;
  vColor = aColor * (ambient + sunlight);
  float px = aSize * uScale / max(-mv.z, 0.1);
  gl_PointSize = min(px, 160.0);
  vAlpha = smoothstep(4.0, 18.0, -mv.z);       // no big blobs right in front of the camera
  gl_Position = projectionMatrix * mv;
}
`;

const DUST_FRAG = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(1.0 - d, 0.0), 2.0) * uOpacity * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`;

function makeDust(seed: number, count: number, minSize: number, maxSize: number) {
  const rand = mulberry32(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 5 + Math.pow(rand(), 0.8) * 85;
    // gentle clumping so the dust forms wisps rather than an even fog
    const wisp = Math.sin(angle * 3 + r * 0.14) * 2.2;
    pos.push(Math.cos(angle) * r, gauss(rand) * 2.6 + wisp * 0.5, Math.sin(angle) * r);
    const k = 0.5 + rand() * 0.8;
    col.push(k, k * 0.95, k * 0.9);
    size.push(minSize + rand() * (maxSize - minSize));
  }
  return pointsGeometry(pos, col, size);
}

function Dust({ geometry, opacity, speed }: { geometry: THREE.BufferGeometry; opacity: number; speed: number }) {
  const ref = useRef<THREE.Points>(null);
  const uniforms = useMemo(() => ({ uScale: { value: 600 }, uOpacity: { value: opacity } }), [opacity]);
  useFrame(({ size, camera, gl }, dt) => {
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
    uniforms.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(fov / 2));
    if (ref.current) ref.current.rotation.y += speed * dt;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false} raycast={() => null}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={DUST_VERT}
        fragmentShader={DUST_FRAG}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export default function Space() {
  const gl = useThree((s) => s.gl);
  const sky = useMemo(() => bake(gl, 'sky', SKY_FRAG, 0, 2048), [gl]);
  const stars = useMemo(makeStars, []);
  const galaxies = useMemo(makeGalaxies, []);
  const motes = useMemo(() => makeDust(41, 5000, 0.08, 0.3), []);
  const clouds = useMemo(() => makeDust(42, 450, 3, 9), []);

  return (
    <>
      <mesh raycast={() => null}>
        <sphereGeometry args={[900, 64, 48]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <DistantPoints geometry={stars} />
      <DistantPoints geometry={galaxies} />
      <Dust geometry={motes} opacity={0.7} speed={0.006} />
      <Dust geometry={clouds} opacity={0.05} speed={0.003} />
    </>
  );
}
