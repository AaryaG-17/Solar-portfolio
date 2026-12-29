import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { bodies } from '../data/bodies';
import { useStore } from '../store';
import AsteroidBelt from './AsteroidBelt';
import { BodyGeometry, BodyMaterial } from './PlanetSurface';
import PlanetExtras from './PlanetExtras';
import Effects from './Effects';
import { SunEffects, SunSurfaceMaterial, SUN_SPIN } from './sun/Sun';
import Space from './Space';
import DustDisk from './DustDisk';
import { visuals } from '../data/textures';
import { registry } from './registry';

// Low, three-quarter hero view: Sun off-centre with the orbits sweeping past it.
const OVERVIEW_TARGET = new THREE.Vector3(5, -2, 2);
const OVERVIEW_OFFSET = new THREE.Vector3(-30, 15, 52);
const INTRO_SECONDS = 4; // slow fly-in on first load
const PAN_LIMIT = 70; // how far the overview can be panned from the Sun
const TRANSITION_SECONDS = 1.8;

// Global multipliers for orbital speed. Lower = slower revolution.
const PLANET_SPEED_SCALE = 0.3;
const MOON_SPEED_SCALE = 0.25;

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
    if (spin.current) spin.current.rotation.y += (body.emissive ? SUN_SPIN : 0.15) * dt;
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
          <ringGeometry args={[r - 0.018, r + 0.018, 192]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.12} side={THREE.DoubleSide} />
        </mesh>
      )}

      <group ref={pivot}>
        <group position-x={r}>
          <group rotation-z={visuals[id]?.tilt ?? body.tilt ?? 0}>
            <mesh
              ref={spin}
              onClick={(e) => {
                e.stopPropagation();
                if (e.delta < 6) focus(id); // ignore the click that ends a drag
              }}
              onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
              onPointerOut={() => { document.body.style.cursor = 'auto'; }}
            >
              <BodyGeometry body={body} />
              {body.emissive ? <SunSurfaceMaterial /> : <BodyMaterial body={body} />}
            </mesh>
            {!body.emissive && <PlanetExtras body={body} />}
          </group>

          {body.emissive && <SunEffects radius={body.radius} />}

          {children.map((c) => (
            <BodyNode key={c.id} id={c.id} />
          ))}
        </group>
      </group>
    </group>
  );
}

// Moves the camera to the selected body and follows it. In the overview the camera
// eases to the home view once, then is free to rotate, pan and zoom.
function CameraRig() {
  const controls = useThree((s) => s.controls) as any;
  const camera = useThree((s) => s.camera);
  const look = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const delta = useMemo(() => new THREE.Vector3(), []);
  const moving = useRef(true);
  const elapsed = useRef(0);
  const lastRequest = useRef(-1);
  const lastAzimuth = useRef(0);

  useFrame((_, dt) => {
    if (!controls) return;
    const { focusedId, request, setSettled } = useStore.getState();

    if (lastRequest.current !== request) {
      lastRequest.current = request;
      moving.current = true;
      elapsed.current = 0;
    }

    const mesh = focusedId ? registry[focusedId] : null;
    if (focusedId && !mesh) return;

    const body = focusedId ? bodies.find((b) => b.id === focusedId) : null;
    if (mesh) mesh.getWorldPosition(look);
    else look.copy(OVERVIEW_TARGET);

    if (!body) {
      // Pull back on narrow (portrait) screens so the system still fits.
      const aspect = (camera as THREE.PerspectiveCamera).aspect;
      offset.copy(OVERVIEW_OFFSET).multiplyScalar(Math.max(1, Math.min(1.9, 1.3 / aspect)));
    } else {
      if (body.id === 'sun') {
        offset.set(0.35, 0.45, 1);
      } else {
        // View from the sunward side so the focused body shows mostly daylight.
        const len = Math.hypot(look.x, look.z) || 1;
        const sx = -look.x / len;
        const sz = -look.z / len;
        offset.set(sx * 0.75 - sz * 0.62, 0.38, sz * 0.75 + sx * 0.62);
      }
      offset.normalize().multiplyScalar(body.focusDistance);
    }
    desired.copy(look).add(offset);

    controls.enablePan = !focusedId;
    controls.zoomToCursor = !focusedId;

    if (moving.current) {
      // Ease toward the body's current position; it keeps orbiting while we travel.
      const intro = request === 0;
      const k = 1 - Math.exp((intro ? -1.1 : -3) * dt);
      controls.target.lerp(look, k);
      camera.position.lerp(desired, k);
      controls.enabled = false;

      elapsed.current += dt;
      if (elapsed.current > (intro ? INTRO_SECONDS : TRANSITION_SECONDS)) {
        moving.current = false;
        controls.enabled = true;
        setSettled(true);
      }
    } else if (focusedId) {
      // Locked: carry the camera along with the body so the user's orbit angle is kept.
      delta.copy(look).sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
      // Turn with the orbit too, so the side lit by the Sun stays in view.
      const turn = Math.atan2(look.z, look.x) - lastAzimuth.current;
      if (focusedId !== 'sun') {
        delta.copy(camera.position).sub(controls.target).applyAxisAngle(camera.up, -turn);
        camera.position.copy(controls.target).add(delta);
      }
    } else if (controls.target.length() > PAN_LIMIT) {
      // Free overview: only stop the view from wandering off into empty space.
      delta.copy(controls.target).setLength(PAN_LIMIT).sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
    }
    lastAzimuth.current = Math.atan2(look.z, look.x);
    controls.update();
  });

  return null;
}

function SceneContents() {
  // The god-ray pass needs a mesh at the Sun's position. The Sun never moves, so it sits at the origin.
  const [sunEmitter, setSunEmitter] = useState<THREE.Mesh | null>(null);
  const sunRadius = bodies.find((b) => b.id === 'sun')!.radius;

  return (
    <>
      <color attach="background" args={['#02030a']} />
      <Space />
      <DustDisk />
      <ambientLight intensity={0.08} />

      <BodyNode id="sun" />
      <mesh ref={setSunEmitter} raycast={() => null}>
        <sphereGeometry args={[sunRadius * 0.92, 32, 32]} />
        <meshBasicMaterial color="#ffd9a0" transparent depthWrite={false} />
      </mesh>

      <AsteroidBelt innerRadius={21} outerRadius={23.2} speed={0.4 * PLANET_SPEED_SCALE} />
      <CameraRig />
      <OrbitControls makeDefault minDistance={1.5} maxDistance={220} />
      <Effects sun={sunEmitter} />
    </>
  );
}

export default function SolarScene() {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [-75, 55, 115], fov: 45, near: 0.1, far: 2000 }}
    >
      <SceneContents />
    </Canvas>
  );
}
