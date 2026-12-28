import { EffectComposer, N8AO, GodRays, Bloom } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import type * as THREE from 'three';

// Ambient occlusion, volumetric light shafts from the Sun, and bloom for the glow.
export default function Effects({ sun }: { sun: THREE.Mesh | null }) {
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={0.5} distanceFalloff={1} intensity={3} quality="medium" halfRes />
      {sun ? (
        <GodRays
          sun={sun}
          blendFunction={BlendFunction.SCREEN}
          samples={60}
          density={0.96}
          decay={0.93}
          weight={0.4}
          exposure={0.5}
          clampMax={1}
          blur
        />
      ) : (
        <></>
      )}
      <Bloom intensity={1.0} luminanceThreshold={1.0} luminanceSmoothing={0.25} mipmapBlur />
    </EffectComposer>
  );
}
