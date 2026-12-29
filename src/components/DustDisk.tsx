import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOISE_GLSL } from './sun/shaders';

const VERT = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vPos;
${NOISE_GLSL}
void main() {
  float r = length(vPos);
  float a = atan(vPos.y, vPos.x) + r * 0.09 - uTime * 0.012; // swirl
  vec2 c = vec2(cos(a), sin(a)); // seamless around the circle
  float warp = snoise(vec3(c * 2.0, r * 0.08));
  float bands = snoise(vec3(c * 0.6, r * 0.45 + warp)) * 0.6 + snoise(vec3(c * 1.8, r * 1.3 + warp)) * 0.3;
  float grain = snoise(vec3(c * 7.0, r * 0.5));
  float density = clamp(0.65 + 0.55 * bands + 0.12 * grain, 0.0, 1.0);
  float fade = smoothstep(3.4, 7.5, r) * (1.0 - smoothstep(34.0, 60.0, r));
  vec3 col = mix(vec3(1.0, 0.48, 0.10), vec3(0.45, 0.22, 0.08), smoothstep(6.0, 24.0, r));
  col = mix(col, vec3(0.20, 0.17, 0.15), smoothstep(24.0, 46.0, r));
  float alpha = 0.17 * density * fade * mix(1.0, 0.65, smoothstep(8.0, 45.0, r));
  gl_FragColor = vec4(col, alpha);
}
`;

// Faint zodiacal cloud lying in the orbital plane.
export default function DustDisk() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-1} raycast={() => null}>
      <ringGeometry args={[3.2, 60, 160, 24]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={VERT}
        fragmentShader={FRAG}
        side={THREE.DoubleSide}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
