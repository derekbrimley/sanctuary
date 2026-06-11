'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useApp } from '@/lib/store';
import { ZONE_Y } from './Zones';

const ZONE_SKY: Record<string, string> = {
  olympus: '#aebfd9',
  sanctuary: '#c9a98a',
  underworld: '#241a2e',
};

const tmpColor = new THREE.Color();

/**
 * Constrained orbit (one-finger drag = orbit, pinch = zoom, no pan) plus an
 * animated glide between zones: when the zone changes we damp the controls
 * target to the new platform and carry the camera along by the same delta,
 * preserving whatever orbit angle she had.
 */
export default function CameraRig() {
  const zone = useApp((s) => s.zone);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { scene } = useThree();

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const targetY = ZONE_Y[zone] + 2.2;
    const current = controls.target.y;
    const next = THREE.MathUtils.damp(current, targetY, 3.2, delta);
    const dy = next - current;
    controls.target.y = next;
    state.camera.position.y += dy;
    controls.update();

    // Sky / fog glide with the camera.
    tmpColor.set(ZONE_SKY[zone]);
    if (!(scene.background instanceof THREE.Color)) scene.background = tmpColor.clone();
    (scene.background as THREE.Color).lerp(tmpColor, Math.min(1, delta * 2.2));
    if (!scene.fog) scene.fog = new THREE.Fog(tmpColor.clone(), 14, 46);
    (scene.fog as THREE.Fog).color.copy(scene.background as THREE.Color);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, ZONE_Y.sanctuary + 2.2, 0]}
      enablePan={false}
      enableZoom
      minDistance={8}
      maxDistance={19}
      minPolarAngle={0.85}
      maxPolarAngle={1.42}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
    />
  );
}
