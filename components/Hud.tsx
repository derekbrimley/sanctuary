'use client';

import type { ContentBundle, Zone } from '@/lib/content/schema';
import { useApp } from '@/lib/store';

const ZONE_ORDER: Zone[] = ['olympus', 'sanctuary', 'underworld'];
const ZONE_LABEL: Record<Zone, string> = {
  olympus: 'Olympus',
  sanctuary: 'The Sanctuary',
  underworld: 'The Underworld',
};

export default function Hud({ content }: { content: ContentBundle }) {
  const zone = useApp((s) => s.zone);
  const setZone = useApp((s) => s.setZone);
  const openOverlay = useApp((s) => s.openOverlay);

  const idx = ZONE_ORDER.indexOf(zone);

  return (
    <div className="hud">
      <div className="zone-name">{ZONE_LABEL[zone]}</div>
      <div className="zone-nav">
        <button
          aria-label="Ascend"
          disabled={idx === 0}
          onClick={() => setZone(ZONE_ORDER[idx - 1])}
        >
          ↑
        </button>
        <button
          aria-label="Quests"
          onClick={() => openOverlay({ kind: 'quests' })}
          style={{ fontSize: '1.2rem' }}
        >
          ✦
        </button>
        <button
          aria-label="Descend"
          disabled={idx === ZONE_ORDER.length - 1}
          onClick={() => setZone(ZONE_ORDER[idx + 1])}
        >
          ↓
        </button>
      </div>
    </div>
  );
}
