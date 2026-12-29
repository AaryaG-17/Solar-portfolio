import * as THREE from 'three';
import { BAKE_VERT } from './planetShaders';

// Renders a fragment shader into a texture once. Results are cached per renderer and
// never disposed, so React StrictMode remounts cannot leave a planet with a dead texture.
const cache = new WeakMap<THREE.WebGLRenderer, Map<string, THREE.Texture>>();

export function bake(
  gl: THREE.WebGLRenderer,
  key: string,
  fragmentShader: string,
  mode: number,
  width: number
): THREE.Texture {
  let store = cache.get(gl);
  if (!store) cache.set(gl, (store = new Map()));
  const id = `${key}:${mode}`;
  const hit = store.get(id);
  if (hit) return hit;

  const target = new THREE.WebGLRenderTarget(width, width / 2, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    vertexShader: BAKE_VERT,
    fragmentShader,
    uniforms: { uMode: { value: mode } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);

  const previous = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.render(scene, new THREE.Camera());
  gl.setRenderTarget(previous);

  quad.geometry.dispose();
  material.dispose();
  store.set(id, target.texture);
  return target.texture;
}
