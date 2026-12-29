import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Body } from '../data/bodies';
import { visuals } from '../data/textures';
import { ATMO_FRAG, ATMO_VERT } from './sun/shaders';
import { bake } from './procedural/bake';
import { PLANET_FRAGMENTS } from './procedural/planetShaders';
import Rings from './Rings';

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

function Clouds({ id, radius, width, opacity, speed }: {
  id: string; radius: number; width: number; opacity: number; speed: number;
}) {
  const gl = useThree((s) => s.gl);
  const map = useMemo(() => bake(gl, id, PLANET_FRAGMENTS[id], 2, width), [gl, id, width]);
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

export default function PlanetExtras({ body }: { body: Body }) {
  const v = visuals[body.id];
  if (!v) return null;
  return (
    <>
      {v.planet?.clouds && (
        <Clouds id={body.id} radius={body.radius} width={v.planet.width} {...v.planet.clouds} />
      )}
      {v.ring && <Rings radius={body.radius} {...v.ring} />}
      {v.atmosphere && <Atmosphere radius={body.radius} {...v.atmosphere} />}
    </>
  );
}
