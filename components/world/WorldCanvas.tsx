'use client';

import { Canvas } from '@react-three/fiber';
import type { ContentBundle } from '@/lib/content/schema';
import CameraRig from './CameraRig';
import { OlympusZone, SanctuaryZone, UnderworldZone, ZONE_Y } from './Zones';

/**
 * One scene, three vertically stacked zones the camera glides between.
 * A diorama you orbit and tap into — not a free-roam world.
 */
export default function WorldCanvas({ content }: { content: ContentBundle }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 4.5, 13], fov: 46, near: 0.5, far: 80 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }}
    >
      <CameraRig />

      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 20, 8]} intensity={1.1} color="#fff3dd" />

      <group position={[0, ZONE_Y.olympus, 0]}>
        <OlympusZone content={content} />
      </group>
      <group position={[0, ZONE_Y.sanctuary, 0]}>
        <SanctuaryZone content={content} />
      </group>
      <group position={[0, ZONE_Y.underworld, 0]}>
        <UnderworldZone content={content} />
      </group>
    </Canvas>
  );
}
