'use client';

import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Figure, Creature } from '@/lib/content/schema';
import { useApp, isDiscovered } from '@/lib/store';

const SILHOUETTE = '#1d1726';

interface StatueProps {
  entity: Figure | Creature;
  position: [number, number, number];
  tint: string;
}

/**
 * A tappable low-poly statue. Silhouette until discovered; tapping a figure
 * silhouette IS its discovery moment ('found_in_world'). Locked creatures
 * stay silhouettes and the story card shows their hint instead.
 */
export default function Statue({ entity, position, tint }: StatueProps) {
  const discoveries = useApp((s) => s.discoveries);
  const justRevealed = useApp((s) => s.justRevealed);
  const discover = useApp((s) => s.discover);
  const openOverlay = useApp((s) => s.openOverlay);
  const [pressed, setPressed] = useState(false);

  const isFigure = entity.id.startsWith('figure.');
  const discovered = isDiscovered(discoveries, entity.id);
  const revealing = justRevealed.includes(entity.id);

  const color = discovered ? tint : SILHOUETTE;

  const handleTap = async (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (isFigure && !discovered) {
      await discover(entity.id, 'found_in_world');
    }
    openOverlay({ kind: 'story', entityId: entity.id });
  };

  return (
    <group position={position}>
      <group
        onClick={handleTap}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerOut={() => setPressed(false)}
        scale={pressed ? 0.94 : 1}
      >
        {/* plinth */}
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.85, 1, 0.6, 6]} />
          <meshStandardMaterial color={discovered ? '#cfc5ae' : '#2a2233'} flatShading />
        </mesh>
        {/* body */}
        <mesh position={[0, 1.5, 0]}>
          <coneGeometry args={[0.62, 1.9, 6]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
        {/* head */}
        <mesh position={[0, 2.75, 0]}>
          <sphereGeometry args={[0.38, 12, 10]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
        {/* generous invisible tap target for small fingers */}
        <mesh position={[0, 1.6, 0]} visible={false}>
          <cylinderGeometry args={[1.3, 1.3, 3.6, 6]} />
          <meshBasicMaterial />
        </mesh>
      </group>

      {discovered && <pointLight position={[0, 3.6, 0.6]} intensity={2.2} distance={4} color={tint} />}
      {revealing && <RevealBurst color={tint} entityId={entity.id} />}

      <Html
        center
        position={[0, -0.35, 0]}
        style={{
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
          fontFamily: 'var(--font-display)',
          fontSize: '13px',
          letterSpacing: '0.08em',
          color: discovered ? '#f6f0e4' : 'rgba(246,240,228,0.45)',
          textShadow: '0 1px 8px rgba(0,0,0,0.6)',
        }}
      >
        {discovered || isFigure ? entity.name : '· · ·'}
      </Html>
    </group>
  );
}

/** Small golden particle flourish for the silhouette → revealed moment. */
function RevealBurst({ color, entityId }: { color: string; entityId: string }) {
  const points = useRef<THREE.Points>(null);
  const start = useRef<number | null>(null);
  const clearRevealed = useApp((s) => s.clearRevealed);

  const { positions, velocities } = useMemo(() => {
    const n = 60;
    const positions = new Float32Array(n * 3);
    const velocities: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      positions.set([0, 1.6, 0], i * 3);
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.6 + 0.4,
        (Math.random() - 0.5) * 2
      ).normalize();
      velocities.push(dir.multiplyScalar(1.2 + Math.random() * 1.8));
    }
    return { positions, velocities };
  }, []);

  useFrame((state) => {
    if (!points.current) return;
    if (start.current === null) start.current = state.clock.elapsedTime;
    const t = state.clock.elapsedTime - start.current;
    const attr = points.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < velocities.length; i++) {
      attr.setXYZ(
        i,
        velocities[i].x * t,
        1.6 + velocities[i].y * t - 0.9 * t * t,
        velocities[i].z * t
      );
    }
    attr.needsUpdate = true;
    const mat = points.current.material as THREE.PointsMaterial;
    mat.opacity = Math.max(0, 1 - t / 2.2);
    if (t > 2.4) clearRevealed();
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.12} color={color} transparent opacity={1} depthWrite={false} />
    </points>
  );
}
