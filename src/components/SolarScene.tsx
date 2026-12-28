import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { bodies } from '../data/bodies';
import { useStore } from '../store';
import AsteroidBelt from './AsteroidBelt';

// Live meshes keyed by body id, used to read world positions each frame.
const registry: Record<string, THREE.Object3D | null> = {};

const OVERVIEW_POSITION = new THREE.Vector3(0, 40, 60);
const TRANSITION_SECONDS = 1.8;

// Global multipliers for orbital speed. Lower = slower revolution.
const PLANET_SPEED_SCALE = 0.3;
const MOON_SPEED_SCALE = 1;

// The Sun's own light source: a shadow-casting point light plus a soft glow.
function SunLight({ radius, color }: { radius: number; color: string }) {
  return (
    <>
      <pointLight
        intensity={150}
        decay={1.4}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={150}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
      />
      <mesh raycast={() => null}>
        <sphereGeometry args={[radius * 1.15, 48, 48]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.25}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh raycast={() => null}>
        <sphereGeometry args={[radius * 1.5, 48, 48]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

function BodyNode({ id }: { id: string }) {
  const body = bodies.find((b) => b.id === id)!;
  const focus = useStore((s) => s.focus);
  const pivot = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Mesh>(null);
  const children = bodies.filter((b) => b.parent === id);
  const r = body.orbitRadius;
  const speedScale =
    body.parent === 'sun' ? PLANET_SPEED_SCALE : body.parent ? MOON_SPEED_SCALE : 1;

  useFrame((_, dt) => {
    if (pivot.current) pivot.current.rotation.y += body.orbitSpeed * speedScale * dt;
    if (spin.current) spin.current.rotation.y += 0.15 * dt;
  });

  useEffect(() => {
    registry[id] = spin.current;
    return () => { registry[id] = null; };
  }, [id]);

  return (
    <group rotation-y={body.phase}>
      {/* Orbit path, drawn around the parent's centre */}
      {r > 0 && (
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[r - 0.03, r + 0.03, 160]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.12} side={THREE.DoubleSide} />
        </mesh>
      )}

      <group ref={pivot}>
        <group position-x={r}>
          <group rotation-z={body.tilt ?? 0}>
            <mesh
              ref={spin}
              castShadow={!body.emissive}
              receiveShadow={!body.emissive}
              onClick={(e) => { e.stopPropagation(); focus(id); }}
              onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
              onPointerOut={() => { document.body.style.cursor = 'auto'; }}
            >
              <sphereGeometry args={[body.radius, 48, 48]} />
              {body.emissive ? (
                <meshBasicMaterial color={body.color} />
              ) : (
                <meshStandardMaterial color={body.color} roughness={0.9} metalness={0} />
              )}
            </mesh>
            {body.rings && (
              <mesh rotation-x={Math.PI / 2} castShadow receiveShadow>
                <ringGeometry args={[body.radius * 1.3, body.radius * 2.2, 128]} />
                <meshStandardMaterial
                  color="#d9c59a"
                  roughness={1}
                  transparent
                  opacity={0.7}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>

          {body.emissive && <SunLight radius={body.radius} color={body.color} />}

          {children.map((c) => (
            <BodyNode key={c.id} id={c.id} />
          ))}
        </group>
      </group>
    </group>
  );
}

// Moves the camera to the selected body, then keeps it locked on that body
// while the user orbits around it. Overview is the same mechanism with no body.
function CameraRig() {
  const controls = useThree((s) => s.controls) as any;
  const camera = useThree((s) => s.camera);
  const look = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const delta = useMemo(() => new THREE.Vector3(), []);
  const moving = useRef(true);
  const elapsed = useRef(0);
  const lastId = useRef<string | null | undefined>(undefined);

  useFrame((_, dt) => {
    if (!controls) return;
    const { focusedId, setSettled } = useStore.getState();

    if (lastId.current !== focusedId) {
      lastId.current = focusedId;
      moving.current = true;
      elapsed.current = 0;
    }

    const mesh = focusedId ? registry[focusedId] : null;
    if (focusedId && !mesh) return;

    const body = focusedId ? bodies.find((b) => b.id === focusedId) : null;
    if (mesh) mesh.getWorldPosition(look);
    else look.set(0, 0, 0);

    if (body) offset.set(0.35, 0.45, 1).normalize().multiplyScalar(body.focusDistance);
    else offset.copy(OVERVIEW_POSITION);
    desired.copy(look).add(offset);

    if (moving.current) {
      // Ease toward the body's current position; it keeps orbiting while we travel.
      const k = 1 - Math.exp(-3 * dt);
      controls.target.lerp(look, k);
      camera.position.lerp(desired, k);
      controls.enabled = false;

      elapsed.current += dt;
      if (elapsed.current > TRANSITION_SECONDS) {
        moving.current = false;
        controls.enabled = true;
        setSettled(true);
      }
    } else {
      // Locked: carry the camera along with the body so the user's orbit angle is kept.
      delta.copy(look).sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
    }
    controls.update();
  });

  return null;
}

export default function SolarScene() {
  return (
    <Canvas shadows="soft" camera={{ position: [0, 40, 60], fov: 45, near: 0.1, far: 2000 }}>
      <color attach="background" args={['#02030a']} />
      <Stars radius={300} depth={60} count={5000} factor={4} saturation={0} fade />
      <ambientLight intensity={0.08} />

      {/* The Sun carries its own light; see SunLight above. */}
      <BodyNode id="sun" />
      <AsteroidBelt innerRadius={21} outerRadius={23.2} speed={0.4 * PLANET_SPEED_SCALE} />
      <CameraRig />
      <OrbitControls makeDefault enablePan={false} minDistance={1.5} maxDistance={160} />
    </Canvas>
  );
}
