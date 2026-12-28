import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { Body } from '../data/bodies';
import { visuals } from '../data/textures';
import { ATMO_FRAG, ATMO_VERT } from './sun/shaders';

function Atmosphere({ radius, color, scale, intensity, power = 2.5 }: {
  radius: number; color: string; scale: number; intensity: number; power?: number;
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uIntensity: { value: intensity },
    }),
    [color, power, intensity]
  );
  return (
    <mesh raycast={() => null}>
      <sphereGeometry args={[radius * scale, 64, 64]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={ATMO_VERT}
        fragmentShader={ATMO_FRAG}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

function Clouds({ radius, alphaMap, opacity, speed }: {
  radius: number; alphaMap: string; opacity: number; speed: number;
}) {
  const map = useTexture(alphaMap);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += speed * dt;
  });
  return (
    <mesh ref={ref} raycast={() => null}>
      <sphereGeometry args={[radius * 1.012, 64, 64]} />
      <meshStandardMaterial
        color="#ffffff"
        alphaMap={map}
        transparent
        opacity={opacity}
        depthWrite={false}
        roughness={1}
      />
    </mesh>
  );
}

// Saturn's ring strip maps radius to texture U, so build UVs from distance to the centre.
function Ring({ radius, map, inner, outer }: { radius: number; map: string; inner: number; outer: number }) {
  const texture = useTexture(map);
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
  return (
    <mesh rotation-x={Math.PI / 2} geometry={geometry} castShadow receiveShadow raycast={() => null}>
      <meshStandardMaterial
        map={texture}
        side={THREE.DoubleSide}
        transparent
        alphaTest={0.05}
        roughness={1}
        metalness={0}
      />
    </mesh>
  );
}

export default function PlanetExtras({ body }: { body: Body }) {
  const v = visuals[body.id];
  if (!v) return null;
  return (
    <>
      {v.clouds && (
        <Suspense fallback={null}>
          <Clouds radius={body.radius} {...v.clouds} />
        </Suspense>
      )}
      {v.ring && (
        <Suspense fallback={null}>
          <Ring radius={body.radius} {...v.ring} />
        </Suspense>
      )}
      {v.atmosphere && <Atmosphere radius={body.radius} {...v.atmosphere} />}
    </>
  );
}
