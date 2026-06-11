'use client';

import { useEffect, useState } from 'react';
import type { ContentBundle } from '@/lib/content/schema';
import { getStore } from '@/lib/data';
import { formatDate, formatDuration } from '@/lib/format';
import { useApp } from '@/lib/store';
import type { Artifact } from '@/lib/types';
import { Backdrop, entityName } from './shared';

const KIND_ICON: Record<Artifact['kind'], string> = {
  audio_recording: '🏺',
  photo: '🖼',
  drawing: '🖼',
  text: '📜',
};

/** Kid-facing treasure gallery. The full archival feed lives at /parent. */
export default function TreasuryOverlay({
  content,
  artifactId,
}: {
  content: ContentBundle;
  artifactId?: string;
}) {
  const artifacts = useApp((s) => s.artifacts);
  const [openId, setOpenId] = useState<string | null>(artifactId ?? null);

  return (
    <Backdrop>
      <h2>The Treasury</h2>
      <p className="pronunciation">
        {artifacts.length === 0
          ? 'Empty for now — every story you tell and quest you finish fills this room.'
          : `${artifacts.length} treasure${artifacts.length === 1 ? '' : 's'}, kept forever.`}
      </p>
      <div className="artifact-strip">
        {artifacts.map((a) => (
          <ArtifactRow
            key={a.id}
            artifact={a}
            linkedName={entityName(content, a.linked_entity)}
            open={openId === a.id}
            onToggle={() => setOpenId(openId === a.id ? null : a.id)}
          />
        ))}
      </div>
    </Backdrop>
  );
}

function ArtifactRow({
  artifact,
  linkedName,
  open,
  onToggle,
}: {
  artifact: Artifact;
  linkedName: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || url || !artifact.storage_path) return;
    getStore().getMediaUrl(artifact).then(setUrl);
  }, [open, url, artifact]);

  return (
    <div>
      <button className="artifact-row" onClick={onToggle}>
        <span style={{ fontSize: '1.4rem' }}>{KIND_ICON[artifact.kind]}</span>
        <span>
          {artifact.title}
          <div className="meta">
            {formatDate(artifact.created_at)} {formatDuration(artifact.duration_seconds)}
            {linkedName ? ` · ${linkedName}` : ''}
          </div>
        </span>
      </button>
      {open && (
        <div style={{ padding: '0.6rem 0.4rem' }}>
          {artifact.kind === 'audio_recording' && url && (
            <audio controls src={url} style={{ width: '100%' }} />
          )}
          {(artifact.kind === 'photo' || artifact.kind === 'drawing') && url && (
            <img src={url} alt={artifact.title} style={{ maxWidth: '100%', borderRadius: 12 }} />
          )}
          {artifact.kind === 'text' && <p className="story">{artifact.text_content}</p>}
          {!url && artifact.storage_path && <div className="meta">fetching…</div>}
        </div>
      )}
    </div>
  );
}
