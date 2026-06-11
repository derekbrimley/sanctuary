'use client';

import { useEffect, useState } from 'react';
import type { ContentBundle } from '@/lib/content/schema';
import { playNarration, speak, stopAllNarration } from '@/lib/audio';
import { autoTitle } from '@/lib/format';
import { useApp, isDiscovered } from '@/lib/store';
import { Backdrop, findEntity } from './shared';

/**
 * Tapping a statue opens this: narrated story + minimal caption with the
 * name shown phonetically ("Persephone · per-SEF-uh-nee").
 * Locked creatures show only their silhouette and discovery hint.
 */
export default function StoryCard({
  content,
  entityId,
}: {
  content: ContentBundle;
  entityId: string;
}) {
  const discoveries = useApp((s) => s.discoveries);
  const openOverlay = useApp((s) => s.openOverlay);
  const entity = findEntity(content, entityId);
  const [playing, setPlaying] = useState(false);

  const isCreature = entityId.startsWith('creature.');
  const discovered = isDiscovered(discoveries, entityId) || !isCreature;
  const art = entity && 'art' in entity ? entity.art : undefined;

  useEffect(() => {
    if (!entity || !discovered) return;
    setPlaying(true);
    playNarration(entity.audio, entity.story).finally(() => setPlaying(false));
    return () => stopAllNarration();
  }, [entity, discovered]);

  if (!entity) return null;

  if (!discovered) {
    return (
      <Backdrop>
        {art && <img className="entry-art" src={`/art/${art}`} alt="" style={{ filter: 'brightness(0) opacity(0.3)' }} />}
        <h2>A mystery...</h2>
        <p className="story">{(entity as { discover_hint?: string }).discover_hint}</p>
      </Backdrop>
    );
  }

  return (
    <Backdrop>
      {art && <img className="entry-art" src={`/art/${art}`} alt={entity.name} />}
      <h2>{entity.name}</h2>
      <button
        className="pronunciation"
        onClick={() => speak(entity.pronunciation.replace(/-/g, ' '))}
      >
        {entity.name} · {entity.pronunciation} 🔉
      </button>
      <p className="story">{entity.story}</p>
      <div className="capture-actions">
        <button
          className="pill-button gold"
          onClick={() => {
            setPlaying(true);
            playNarration(entity.audio, entity.story).finally(() => setPlaying(false));
          }}
        >
          {playing ? '… telling …' : '▷ Hear the story'}
        </button>
        <button
          className="pill-button ghost"
          onClick={() =>
            openOverlay({
              kind: 'capture',
              mode: 'recording',
              title: autoTitle('Retelling', entity.name),
              linkedEntity: entity.id,
            })
          }
        >
          🎙 Tell it your way
        </button>
      </div>
    </Backdrop>
  );
}
