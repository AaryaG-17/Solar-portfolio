import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface AsteroidBeltProps {
  innerRadius: number;
  outerRadius: number;
  count?: number;
  speed?: number; // radians per second for the whole belt
}

// Small seeded PRNG so the belt looks the same on every load.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VARIANTS = 6;
const BASE_SIZE = 0.15;
const COLORS = ['#3d3835', '#635347', '#7d736a'];

// A lumpy, lopsided rock: broad lobes and dents plus per-vertex roughness.
function makeRock(seed: number) {
  const rand = mulberry32(seed);
  const raw = new THREE.IcosahedronGeometry(1, 2);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const geo = mergeVertices(raw); // shared vertices give smooth normals
  raw.dispose();
  const lobes = Array.from({ length: 9 }, () => ({
    dir: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    amp: (rand() - 0.45) * 0.9,
    sharp: 2 + rand() * 5,
  }));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1 + (rand() - 0.5) * 0.34;
    for (const l of lobes) r += l.amp * Math.pow(Math.max(v.dot(l.dir), 0), l.sharp);
    v.multiplyScalar(Math.max(r, 0.45));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export default function AsteroidBelt({
  innerRadius,
  outerRadius,
  count = 1800,
  speed = 0.12,
}: AsteroidBeltProps) {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const rocks = useMemo(() => Array.from({ length: VARIANTS }, (_, i) => makeRock(100 + i)), []);
  const perVariant = Math.floor(count / VARIANTS);

  useLayoutEffect(() => {
    const rand = mulberry32(42);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const width = outerRadius - innerRadius;

    meshes.current.forEach((instanced) => {
      if (!instanced) return;
      for (let i = 0; i < perVariant; i++) {
        const angle = rand() * Math.PI * 2;
        const radius = innerRadius + width * ((rand() + rand()) / 2);
        // ~85% pebbles, ~15% larger rocks, each skewed toward the small end
        const size = BASE_SIZE * (rand() < 0.85
          ? 0.15 + 0.2 * Math.pow(rand(), 2)
          : 0.5 + 0.7 * Math.pow(rand(), 2.5));
        dummy.position.set(Math.cos(angle) * radius, (rand() - 0.5) * 0.8, Math.sin(angle) * radius);
        dummy.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);
        dummy.scale.set(size * (0.7 + rand() * 0.8), size * (0.55 + rand() * 0.6), size * (0.7 + rand() * 0.7));
        dummy.updateMatrix();
        instanced.setMatrixAt(i, dummy.matrix);
        color.set(COLORS[Math.floor(rand() * COLORS.length)]).multiplyScalar(0.85 + rand() * 0.3);
        instanced.setColorAt(i, color);
      }
      instanced.instanceMatrix.needsUpdate = true;
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    });
  }, [perVariant, innerRadius, outerRadius]);

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += speed * dt;
  });

  const dustUniforms = useMemo(
    () => ({ uIn: { value: innerRadius }, uOut: { value: outerRadius } }),
    [innerRadius, outerRadius]
  );

  return (
    <group ref={group}>
      {rocks.map((geo, i) => (
        <instancedMesh
          key={i}
          ref={(el) => { meshes.current[i] = el; }}
          args={[geo, undefined, perVariant]}
          raycast={() => null}
          frustumCulled={false}
        >
          {/* warm tint gives golden highlights on the Sun-facing side */}
          <meshStandardMaterial color="#ffe0ad" roughness={0.9} metalness={0.08} />
        </instancedMesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} raycast={() => null}>
        <ringGeometry args={[innerRadius - 1, outerRadius + 1, 192, 8]} />
        <shaderMaterial
          uniforms={dustUniforms}
          vertexShader={`varying float vR; void main(){ vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
          fragmentShader={`uniform float uIn; uniform float uOut; varying float vR;
            void main(){ float t = (vR - uIn + 1.0) / (uOut - uIn + 2.0);
              gl_FragColor = vec4(0.55, 0.42, 0.30, 0.08 * pow(max(sin(t * 3.14159), 0.0), 1.5)); }`}
          side={THREE.DoubleSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
