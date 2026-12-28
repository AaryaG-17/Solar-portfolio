import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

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

export default function AsteroidBelt({
  innerRadius,
  outerRadius,
  count = 1800,
  speed = 0.12,
}: AsteroidBeltProps) {
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;

    const rand = mulberry32(42);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const width = outerRadius - innerRadius;

    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      // Averaging two samples concentrates rocks toward the middle of the belt.
      const radius = innerRadius + width * ((rand() + rand()) / 2);
      const height = (rand() - 0.5) * 0.8;
      const size = 0.03 + Math.pow(rand(), 3) * 0.12;

      dummy.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.08, 0.12, 0.28 + rand() * 0.22);
      instanced.setColorAt(i, color);
    }

    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  }, [count, innerRadius, outerRadius]);

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += speed * dt;
  });

  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, undefined, count]} raycast={() => null}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={1} metalness={0} flatShading />
      </instancedMesh>
    </group>
  );
}
