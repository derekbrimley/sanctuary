'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { ContentBundle, Zone } from '@/lib/content/schema';
import { useApp } from '@/lib/store';
import Statue from './Statue';

export const ZONE_Y: Record<Zone, number> = {
  olympus: 16,
  sanctuary: 0,
  underworld: -16,
};

const TINT: Record<Zone, string> = {
  olympus: '#e8d9a8',
  sanctuary: '#d8b98a',
  underworld: '#a98ac9',
};

/** Spread statues along an arc on the far side of the platform, facing the camera. */
function arcPositions(count: number, radius: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = count === 1 ? 0 : -Math.PI * 0.72 + (Math.PI * 1.44 * i) / (count - 1);
    out.push([radius * Math.sin(a), 0, -radius * Math.cos(a)]);
  }
  return out;
}

function Platform({ color, radius = 9 }: { color: string; radius?: number }) {
  return (
    <mesh position={[0, -0.5, 0]}>
      <cylinderGeometry args={[radius, radius * 0.82, 1, 24]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

/* ============================== OLYMPUS ============================== */

export function OlympusZone({ content }: { content: ContentBundle }) {
  const entities = [
    ...content.figures.filter((f) => f.zone === 'olympus'),
    ...content.creatures.filter((c) => c.zone === 'olympus'),
  ];
  const positions = arcPositions(entities.length, 6.6);

  return (
    <group>
      <Platform color="#e9e2d2" />
      <Clouds />
      {/* columns flanking the arc */}
      {[-7.6, 7.6].map((x) => (
        <group key={x} position={[x, 0, 1.5]}>
          <mesh position={[0, 1.8, 0]}>
            <cylinderGeometry args={[0.42, 0.5, 3.6, 8]} />
            <meshStandardMaterial color="#f1ead9" flatShading />
          </mesh>
          <mesh position={[0, 3.8, 0]}>
            <boxGeometry args={[1.3, 0.4, 1.3]} />
            <meshStandardMaterial color="#e3d9c0" flatShading />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 7, 3]} intensity={2.6} distance={22} color="#ffe9b0" />
      {entities.map((e, i) => (
        <Statue key={e.id} entity={e} position={positions[i]} tint={TINT.olympus} />
      ))}
    </group>
  );
}

function Clouds() {
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        pos: [
          Math.sin(i * 2.4) * (8 + (i % 3)),
          0.4 + (i % 3) * 0.5,
          Math.cos(i * 1.7) * (8 + ((i + 1) % 3)),
        ] as [number, number, number],
        scale: 1.2 + (i % 4) * 0.5,
        speed: 0.02 + (i % 3) * 0.012,
      })),
    []
  );
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.012;
  });
  return (
    <group ref={group}>
      {puffs.map((p, i) => (
        <mesh key={i} position={p.pos} scale={[p.scale * 1.8, p.scale * 0.7, p.scale]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color="#f7f3ea" flatShading transparent opacity={0.92} />
        </mesh>
      ))}
    </group>
  );
}

/* ============================= SANCTUARY ============================= */

export function SanctuaryZone({ content }: { content: ContentBundle }) {
  const openOverlay = useApp((s) => s.openOverlay);
  const entities = [
    ...content.figures.filter((f) => f.zone === 'sanctuary'),
    ...content.creatures.filter((c) => c.zone === 'sanctuary'),
  ];
  const positions = arcPositions(entities.length, 7);

  return (
    <group>
      <Platform color="#cdb892" />

      {/* The Oracle — glowing brazier, centre-front */}
      <Brazier position={[0, 0, 3.2]} onTap={() => openOverlay({ kind: 'oracle' })} />

      {/* Bestiary temple wing (left) */}
      <TempleWing
        position={[-5.4, 0, 0.4]}
        label="Bestiary"
        color="#e3d3b2"
        onTap={() => openOverlay({ kind: 'bestiary' })}
      />

      {/* Treasury (right) */}
      <TempleWing
        position={[5.4, 0, 0.4]}
        label="Treasury"
        color="#dec79a"
        gold
        onTap={() => openOverlay({ kind: 'treasury' })}
      />
      <TreasuryPedestals position={[5.4, 0, 3.4]} />

      {entities.map((e, i) => (
        <Statue key={e.id} entity={e} position={positions[i]} tint={TINT.sanctuary} />
      ))}
    </group>
  );
}

function Brazier({ position, onTap }: { position: [number, number, number]; onTap: () => void }) {
  const flame = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = 1 + Math.sin(t * 7) * 0.07 + Math.sin(t * 13) * 0.05;
    if (flame.current) flame.current.scale.set(s, s * (1 + Math.sin(t * 5) * 0.1), s);
    if (light.current) light.current.intensity = 3.2 + Math.sin(t * 9) * 0.7;
  });
  return (
    <group position={position} onClick={(e) => (e.stopPropagation(), onTap())}>
      {/* tripod legs */}
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 0.45, 0.55, Math.cos(a) * 0.45]} rotation={[0.22 * Math.cos(a), 0, -0.22 * Math.sin(a)]}>
            <cylinderGeometry args={[0.06, 0.08, 1.2, 6]} />
            <meshStandardMaterial color="#5c4327" flatShading />
          </mesh>
        );
      })}
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.7, 0.45, 0.45, 10]} />
        <meshStandardMaterial color="#8a6a3b" flatShading />
      </mesh>
      <mesh ref={flame} position={[0, 1.75, 0]}>
        <coneGeometry args={[0.42, 1.0, 7]} />
        <meshStandardMaterial color="#f2a14e" emissive="#e07b39" emissiveIntensity={1.6} flatShading />
      </mesh>
      <pointLight ref={light} position={[0, 2.2, 0]} distance={9} color="#ffb866" />
      {/* tap halo */}
      <mesh position={[0, 1.2, 0]} visible={false}>
        <sphereGeometry args={[1.6, 8, 8]} />
        <meshBasicMaterial />
      </mesh>
      <Html
        center
        position={[0, -0.4, 0]}
        style={{
          pointerEvents: 'none',
          fontFamily: 'var(--font-display)',
          fontSize: '13px',
          letterSpacing: '0.12em',
          color: '#ffd98a',
          textShadow: '0 1px 8px rgba(0,0,0,0.7)',
        }}
      >
        The Oracle
      </Html>
    </group>
  );
}

function TempleWing({
  position,
  label,
  color,
  gold = false,
  onTap,
}: {
  position: [number, number, number];
  label: string;
  color: string;
  gold?: boolean;
  onTap: () => void;
}) {
  return (
    <group position={position} onClick={(e) => (e.stopPropagation(), onTap())}>
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[3.2, 2.2, 2.4]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      {/* pediment */}
      <mesh position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.35, 1.0, 4]} />
        <meshStandardMaterial color={gold ? '#c9a227' : '#d9c8a4'} flatShading />
      </mesh>
      {/* doorway */}
      <mesh position={[0, 0.85, 1.21]}>
        <boxGeometry args={[1.0, 1.7, 0.06]} />
        <meshStandardMaterial color={gold ? '#3b2d14' : '#322617'} />
      </mesh>
      {gold && <pointLight position={[0, 1.2, 1.8]} intensity={1.6} distance={5} color="#ffd98a" />}
      <Html
        center
        position={[0, 3.6, 0]}
        style={{
          pointerEvents: 'none',
          fontFamily: 'var(--font-display)',
          fontSize: '13px',
          letterSpacing: '0.14em',
          color: '#f6f0e4',
          textShadow: '0 1px 8px rgba(0,0,0,0.6)',
        }}
      >
        {label}
      </Html>
    </group>
  );
}

/**
 * The kid-facing Treasury: artifacts appear as objects on pedestals beside the
 * treasure room. Amphorae for recordings, framed pieces for photos, scrolls
 * for text. Watching this row fill up over months IS the progression system.
 */
function TreasuryPedestals({ position }: { position: [number, number, number] }) {
  const artifacts = useApp((s) => s.artifacts);
  const openOverlay = useApp((s) => s.openOverlay);
  const recent = artifacts.slice(0, 6);

  return (
    <group position={position}>
      {recent.map((a, i) => {
        const x = (i % 3) * 1.5 - 1.5;
        const z = Math.floor(i / 3) * 1.5;
        return (
          <group
            key={a.id}
            position={[x, 0, z]}
            onClick={(e) => (e.stopPropagation(), openOverlay({ kind: 'treasury', artifactId: a.id }))}
          >
            <mesh position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.3, 0.38, 0.7, 6]} />
              <meshStandardMaterial color="#d9c8a4" flatShading />
            </mesh>
            {a.kind === 'audio_recording' ? (
              <Amphora />
            ) : a.kind === 'text' ? (
              <Scroll />
            ) : (
              <FramedPiece />
            )}
          </group>
        );
      })}
    </group>
  );
}

function Amphora() {
  return (
    <group position={[0, 0.95, 0]}>
      <mesh>
        <sphereGeometry args={[0.26, 10, 8]} />
        <meshStandardMaterial color="#b3622f" flatShading />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.1, 0.16, 0.3, 8]} />
        <meshStandardMaterial color="#b3622f" flatShading />
      </mesh>
    </group>
  );
}

function FramedPiece() {
  return (
    <mesh position={[0, 1.0, 0]} rotation={[-0.15, 0, 0]}>
      <boxGeometry args={[0.55, 0.7, 0.06]} />
      <meshStandardMaterial color="#c9a227" flatShading />
    </mesh>
  );
}

function Scroll() {
  return (
    <mesh position={[0, 0.85, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.12, 0.12, 0.6, 8]} />
      <meshStandardMaterial color="#f1e8d2" flatShading />
    </mesh>
  );
}

/* ============================ UNDERWORLD ============================ */

export function UnderworldZone({ content }: { content: ContentBundle }) {
  const entities = [
    ...content.figures.filter((f) => f.zone === 'underworld'),
    ...content.creatures.filter((c) => c.zone === 'underworld'),
  ];
  const positions = arcPositions(entities.length, 6);

  return (
    <group>
      <Platform color="#3a2c44" />
      {/* the river Styx */}
      <Styx />
      <CharonBoat position={[2.4, 0.02, 4.6]} />
      {/* warm, mysterious — never scary */}
      <pointLight position={[0, 4, 2]} intensity={2.0} distance={16} color="#9a78c9" />
      <pointLight position={[-4, 2, 5]} intensity={1.2} distance={10} color="#e08a4e" />
      {entities.map((e, i) => (
        <Statue key={e.id} entity={e} position={positions[i]} tint={TINT.underworld} />
      ))}
    </group>
  );
}

function Styx() {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (mat.current)
      mat.current.emissiveIntensity = 0.5 + Math.sin(state.clock.elapsedTime * 1.4) * 0.18;
  });
  return (
    <mesh position={[0, 0.02, 4.8]} rotation={[-Math.PI / 2, 0, 0.12]}>
      <planeGeometry args={[19, 2.6, 1, 1]} />
      <meshStandardMaterial ref={mat} color="#1d2c4d" emissive="#2c4a7a" emissiveIntensity={0.5} />
    </mesh>
  );
}

function CharonBoat({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.9) * 0.06;
      ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.7) * 0.03;
    }
  });
  return (
    <group ref={ref} position={position} rotation={[0, 0.6, 0]}>
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[1.9, 0.32, 0.62]} />
        <meshStandardMaterial color="#4a3424" flatShading />
      </mesh>
      {/* prow + stern */}
      {[-1.05, 1.05].map((x) => (
        <mesh key={x} position={[x, 0.36, 0]} rotation={[0, 0, x > 0 ? -0.5 : 0.5]}>
          <boxGeometry args={[0.5, 0.28, 0.5]} />
          <meshStandardMaterial color="#4a3424" flatShading />
        </mesh>
      ))}
      {/* the ferryman, hooded */}
      <mesh position={[0, 0.75, 0]}>
        <coneGeometry args={[0.26, 0.85, 6]} />
        <meshStandardMaterial color="#2c2233" flatShading />
      </mesh>
      {/* pole */}
      <mesh position={[0.35, 0.85, 0.1]} rotation={[0, 0, 0.35]}>
        <cylinderGeometry args={[0.03, 0.03, 1.8, 5]} />
        <meshStandardMaterial color="#6b5c44" flatShading />
      </mesh>
      <pointLight position={[-0.9, 0.8, 0]} intensity={0.9} distance={3.5} color="#ffc46b" />
    </group>
  );
}
