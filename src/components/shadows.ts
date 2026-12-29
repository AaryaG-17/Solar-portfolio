import { useCallback, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bodies, type Body } from '../data/bodies';
import { registry } from './registry';

type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };

const MAX_OCCLUDERS = 4;

// Soft eclipse shadows between a planet and its own moons, computed analytically.
// A shadow map from one point light would stretch every planet's shadow across the
// whole (distance-compressed) system, so only bodies in the same family can occlude.
export function useEclipseShadows(body: Body, extra?: (shader: Shader) => void) {
  const uniforms = useMemo(
    () => ({ uOcc: { value: Array.from({ length: MAX_OCCLUDERS }, () => new THREE.Vector4(0, 0, 0, 0)) } }),
    []
  );
  const occluders = useMemo(
    () =>
      bodies
        .filter((b) => b.id !== 'sun' && (b.id === body.parent || b.parent === body.id))
        .slice(0, MAX_OCCLUDERS),
    [body]
  );
  const position = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    occluders.forEach((o, i) => {
      const mesh = registry[o.id];
      if (!mesh) return;
      mesh.getWorldPosition(position);
      uniforms.uOcc.value[i].set(position.x, position.y, position.z, o.radius);
    });
  });

  return useCallback(
    (shader: Shader) => {
      extra?.(shader);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        'varying vec3 vEclipseWorld;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvEclipseWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );
      shader.fragmentShader =
        `uniform vec4 uOcc[${MAX_OCCLUDERS}];\nvarying vec3 vEclipseWorld;\n` +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
{
  vec3 toSun = normalize(-vEclipseWorld);
  float visible = 1.0;
  for (int i = 0; i < ${MAX_OCCLUDERS}; i++) {
    if (uOcc[i].w <= 0.0) continue;
    vec3 oc = uOcc[i].xyz - vEclipseWorld;
    float t = dot(oc, toSun);
    if (t <= 0.0) continue;
    float miss = length(oc - toSun * t);
    visible *= mix(0.12, 1.0, smoothstep(uOcc[i].w * 0.7, uOcc[i].w * 1.3, miss));
  }
  reflectedLight.directDiffuse *= visible;
  reflectedLight.directSpecular *= visible;
}`
        );
    },
    [uniforms, extra]
  );
}
