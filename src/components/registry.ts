import type * as THREE from 'three';

// Live meshes keyed by body id, used to read world positions each frame.
export const registry: Record<string, THREE.Object3D | null> = {};
