import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A 1D strip: left = inner edge, right = outer edge. Alpha is ring density.
function paintRingStrip(style: 'saturn' | 'uranus') {
  const w = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(style === 'saturn' ? 11 : 12);
  const fill = (x: number, width: number, rgb: number[], alpha: number) => {
    ctx.fillStyle = `rgba(${rgb.map(Math.round).join(',')},${Math.min(Math.max(alpha, 0), 1)})`;
    ctx.fillRect(x, 0, width, 4);
  };

  if (style === 'uranus') {
    [0.04, 0.18, 0.32, 0.46, 0.6, 0.72].forEach((t) => fill(t * w, 26 + rand() * 24, [86, 96, 104], 0.5));
    fill(0.88 * w, 120, [104, 114, 122], 0.65); // the broadest, epsilon-like ring
  } else {
    const gold = [226, 205, 158];
    const silver = [210, 208, 200];
    const tan = [176, 148, 112];
    let ringlet = 0.5;
    for (let x = 0; x < w; x++) {
      const t = x / w;
      if (x % 5 === 0) ringlet = rand(); // hundreds of fine concentric ringlets
      let rgb = tan;
      let alpha = 0.28;                                   // C ring
      if (t > 0.24) { rgb = ringlet > 0.45 ? gold : tan; alpha = 0.92; } // B ring
      if (t > 0.63) { rgb = tan; alpha = 0.07; }          // Cassini division
      if (t > 0.70) { rgb = ringlet > 0.5 ? silver : gold; alpha = 0.74; } // A ring
      if (t > 0.89 && t < 0.905) alpha = 0.03;            // Encke gap
      if (t > 0.96) alpha = 0.0;
      const edge = Math.min(1, t / 0.03);
      const shade = 0.82 + 0.3 * rand() * ringlet;
      fill(x, 1, rgb.map((c) => Math.min(255, c * shade)), alpha * (0.6 + 0.55 * ringlet) * edge);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Shared between Saturn's surface and ring materials so shadows are computed analytically
// (crisp at any distance, unlike a shadow map).
const shadowUniforms = {
  uRingMap: { value: null as THREE.Texture | null },
  uRingCenter: { value: new THREE.Vector3() },
  uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
  uPlanetR: { value: 1 },
  uInner: { value: 1.24 },
  uOuter: { value: 2.3 },
};

// Passed to Saturn's MeshStandardMaterial: darkens sunlight where the rings block it.
export function addRingShadow(shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) {
  Object.assign(shader.uniforms, shadowUniforms);
  shader.vertexShader =
    'varying vec3 vSatWorld;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvSatWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
    );
  shader.fragmentShader =
    `uniform sampler2D uRingMap;
uniform vec3 uRingCenter;
uniform vec3 uRingNormal;
uniform float uPlanetR;
uniform float uInner;
uniform float uOuter;
varying vec3 vSatWorld;
` +
    shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  vec3 sunDir = normalize(-vSatWorld);
  float denom = dot(sunDir, uRingNormal);
  float t = dot(uRingCenter - vSatWorld, uRingNormal) / (abs(denom) < 1e-4 ? 1e-4 : denom);
  if (t > 0.0) {
    float u = (length(vSatWorld + sunDir * t - uRingCenter) / uPlanetR - uInner) / (uOuter - uInner);
    if (u > 0.0 && u < 1.0) {
      float s = 1.0 - 0.92 * texture2D(uRingMap, vec2(u, 0.5)).a;
      reflectedLight.directDiffuse *= s;
      reflectedLight.directSpecular *= s;
    }
  }
}`
    );
}

const RING_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RING_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uRingCenter;
uniform vec3 uRingNormal;
uniform float uPlanetR;
uniform float uPlanetShadow;
uniform float uGlow;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec4 ring = texture2D(uMap, vUv);
  if (ring.a < 0.02) discard;
  vec3 sunDir = normalize(-vWorld);
  float lit = 0.55 + 0.55 * abs(dot(uRingNormal, sunDir));
  // the planet's own shadow across the back of the rings
  vec3 oc = vWorld - uRingCenter;
  float b = dot(oc, sunDir);
  float disc = b * b - (dot(oc, oc) - uPlanetR * uPlanetR);
  if (disc > 0.0 && -b - sqrt(disc) > 0.0) lit *= 1.0 - uPlanetShadow;
  gl_FragColor = vec4(ring.rgb * lit * uGlow, ring.a);
}
`;

export default function Rings({ style, radius, inner, outer }: {
  style: 'saturn' | 'uranus'; radius: number; inner: number; outer: number;
}) {
  const anchor = useRef<THREE.Group>(null);
  const texture = useMemo(() => paintRingStrip(style), [style]);

  const geometry = useMemo(() => {
    const g = new THREE.RingGeometry(radius * inner, radius * outer, 192, 1);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      uv.setXY(i, (v.length() - radius * inner) / (radius * (outer - inner)), 0.5);
    }
    return g;
  }, [radius, inner, outer]);

  const uniforms = useMemo(
    () => ({
      uMap: { value: texture },
      uRingCenter: { value: new THREE.Vector3() },
      uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
      uPlanetR: { value: radius },
      uPlanetShadow: { value: 0.9 },
      uGlow: { value: style === 'saturn' ? 1.15 : 1.0 },
    }),
    [texture, radius, style]
  );

  const quaternion = useMemo(() => new THREE.Quaternion(), []);
  useFrame(() => {
    if (!anchor.current) return;
    anchor.current.getWorldPosition(uniforms.uRingCenter.value);
    anchor.current.getWorldQuaternion(quaternion);
    uniforms.uRingNormal.value.set(0, 1, 0).applyQuaternion(quaternion);
    if (style === 'saturn') {
      shadowUniforms.uRingMap.value = texture;
      shadowUniforms.uRingCenter.value.copy(uniforms.uRingCenter.value);
      shadowUniforms.uRingNormal.value.copy(uniforms.uRingNormal.value);
      shadowUniforms.uPlanetR.value = radius;
      shadowUniforms.uInner.value = inner;
      shadowUniforms.uOuter.value = outer;
    }
  });

  return (
    <group ref={anchor}>
      <mesh rotation-x={-Math.PI / 2} geometry={geometry} raycast={() => null}>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={RING_VERT}
          fragmentShader={RING_FRAG}
          side={THREE.DoubleSide}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
