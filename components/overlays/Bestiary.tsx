'use client';

import { useState } from 'react';
import type { ContentBundle, Creature } from '@/lib/content/schema';
import { playNarration, playWithReverb, speak, stopAllNarration } from '@/lib/audio';
import { getStore } from '@/lib/data';
import { autoTitle, formatDate, formatDuration } from '@/lib/format';
import { useApp, isDiscovered } from '@/lib/store';
import { Backdrop } from './shared';

/**
 * The codex: illuminated-manuscript-meets-field-guide. Silhouettes when
 * locked, full art when discovered. Each entry carries every artifact
 * she's attached — playback with the "echo of the gods" reverb.
 */
export default function Bestiary({ content }: { content: ContentBundle }) {
  const [selected, setSelected] = useState<Creature | null>(null);

  if (selected) {
    return (
      <Entry
        creature={selected}
        onBack={() => {
          stopAllNarration();
          setSelected(null);
        }}
      />
    );
  }

  return (
    <Backdrop>
      <h2>Bestiary</h2>
      <p className="pronunciation">Creatures reveal themselves to those who seek.</p>
      <div className="bestiary-grid">
        {content.creatures.map((c) => (
          <BestiaryCard key={c.id} creature={c} onTap={() => setSelected(c)} />
        ))}
      </div>
    </Backdrop>
  );
}

function BestiaryCard({ creature, onTap }: { creature: Creature; onTap: () => void }) {
  const discoveries = useApp((s) => s.discoveries);
  const discovered = isDiscovered(discoveries, creature.id);
  return (
    <button className={`bestiary-card ${discovered ? '' : 'locked'}`} onClick={onTap}>
      {creature.art && <img src={`/art/${creature.art}`} alt="" />}
      <span className="name">{discovered ? creature.name : '? ? ?'}</span>
    </button>
  );
}

function Entry({ creature, onBack }: { creature: Creature; onBack: () => void }) {
  const discoveries = useApp((s) => s.discoveries);
  const artifacts = useApp((s) => s.artifacts);
  const openOverlay = useApp((s) => s.openOverlay);
  const discovered = isDiscovered(discoveries, creature.id);
  const discovery = discoveries.find((d) => d.entity_id === creature.id);
  const attached = artifacts.filter((a) => a.linked_entity === creature.id);
  const [echoing, setEchoing] = useState<string | null>(null);

  const playEcho = async (artifactId: string) => {
    const artifact = attached.find((a) => a.id === artifactId);
    if (!artifact) return;
    const blob = await getStore().getMediaBlob(artifact);
    if (!blob) return;
    setEchoing(artifactId);
    try {
      await playWithReverb(blob);
    } finally {
      setEchoing(null);
    }
  };

  return (
    <Backdrop onClose={onBack}>
      {creature.art && (
        <img
          className="entry-art"
          src={`/art/${creature.art}`}
          alt={discovered ? creature.name : 'A mystery'}
          style={discovered ? undefined : { filter: 'brightness(0) opacity(0.3)' }}
        />
      )}
      {discovered ? (
        <>
          <h2>{creature.name}</h2>
          <button
            className="pronunciation"
            onClick={() => speak(creature.pronunciation.replace(/-/g, ' '))}
          >
            {creature.pronunciation} 🔉
          </button>
          {discovery && (
            <p className="pronunciation">Discovered {formatDate(discovery.discovered_at)}</p>
          )}
          <p className="story">{creature.story}</p>
          <div className="capture-actions">
            <button
              className="pill-button gold"
              onClick={() => playNarration(creature.audio, creature.story)}
            >
              ▷ Hear the story
            </button>
            <button
              className="pill-button ghost"
              onClick={() =>
                openOverlay({
                  kind: 'capture',
                  mode: 'recording',
                  title: autoTitle('Retelling', creature.name),
                  linkedEntity: creature.id,
                })
              }
            >
              🎙 Add your telling
            </button>
          </div>
          {attached.length > 0 && (
            <div className="artifact-strip">
              {attached.map((a) => (
                <button
                  key={a.id}
                  className="artifact-row"
                  onClick={() => (a.kind === 'audio_recording' ? playEcho(a.id) : openOverlay({ kind: 'treasury', artifactId: a.id }))}
                >
                  <span>{a.kind === 'audio_recording' ? (echoing === a.id ? '🔊' : '🏺') : '🖼'}</span>
                  <span>
                    {a.title}
                    <div className="meta">
                      {formatDate(a.created_at)} {formatDuration(a.duration_seconds)}
                      {a.kind === 'audio_recording' && ' · echo of the gods'}
                    </div>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <h2>? ? ?</h2>
          <p className="story">{creature.discover_hint}</p>
        </>
      )}
    </Backdrop>
  );
}
