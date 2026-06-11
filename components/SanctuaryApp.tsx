'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import type { ContentBundle } from '@/lib/content/schema';
import { useApp } from '@/lib/store';
import TitleScreen from './TitleScreen';
import Hud from './Hud';
import StoryCard from './overlays/StoryCard';
import Bestiary from './overlays/Bestiary';
import OracleOverlay from './overlays/Oracle';
import TreasuryOverlay from './overlays/Treasury';
import QuestsOverlay from './overlays/Quests';
import CaptureSheet from './overlays/CaptureSheet';

// r3f must never render on the server.
const WorldCanvas = dynamic(() => import('./world/WorldCanvas'), { ssr: false });

export default function SanctuaryApp({ content }: { content: ContentBundle }) {
  const phase = useApp((s) => s.phase);
  const overlay = useApp((s) => s.overlay);
  const hydrate = useApp((s) => s.hydrate);

  useEffect(() => {
    hydrate().catch((e) => console.error('hydrate failed', e));
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [hydrate]);

  return (
    <>
      {phase === 'world' && <WorldCanvas content={content} />}
      {phase === 'world' && <Hud content={content} />}
      {phase === 'title' && <TitleScreen />}

      {overlay.kind === 'story' && <StoryCard content={content} entityId={overlay.entityId} />}
      {overlay.kind === 'bestiary' && <Bestiary content={content} />}
      {overlay.kind === 'oracle' && <OracleOverlay content={content} />}
      {overlay.kind === 'treasury' && (
        <TreasuryOverlay content={content} artifactId={overlay.artifactId} />
      )}
      {overlay.kind === 'quests' && <QuestsOverlay content={content} />}
      {overlay.kind === 'capture' && <CaptureSheet content={content} options={overlay} />}
    </>
  );
}
