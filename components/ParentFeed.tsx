'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ContentBundle } from '@/lib/content/schema';
import { getStore } from '@/lib/data';
import { formatDate, formatDuration } from '@/lib/format';
import type { Artifact, OracleMessage } from '@/lib/types';

/**
 * The archive we'll treasure in ten years: a clean chronological feed of
 * every artifact — playable recordings with transcripts, photos, quest
 * completions, Oracle conversations — printable, with one-click zip export.
 */
export default function ParentFeed({ content }: { content: ContentBundle }) {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [oracleMessages, setOracleMessages] = useState<OracleMessage[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState(false);
  const [mode, setMode] = useState<'supabase' | 'local' | null>(null);

  useEffect(() => {
    const store = getStore();
    setMode(store.mode);
    store.listArtifacts().then(async (rows) => {
      setArtifacts(rows);
      const entries: Record<string, string> = {};
      await Promise.all(
        rows
          .filter((a) => a.storage_path)
          .map(async (a) => {
            const u = await store.getMediaUrl(a);
            if (u) entries[a.id] = u;
          })
      );
      setUrls(entries);
    });
    store.listOracleMessages().then(setOracleMessages);
  }, []);

  const sessions = useMemo(() => {
    const bySession = new Map<string, OracleMessage[]>();
    for (const m of oracleMessages) {
      const list = bySession.get(m.session_id) ?? [];
      list.push(m);
      bySession.set(m.session_id, list);
    }
    // Keep conversations with substance (more than a single exchange).
    return [...bySession.values()].filter((msgs) => msgs.length >= 4);
  }, [oracleMessages]);

  const linkedName = (id: string | null) => {
    if (!id) return null;
    return (
      content.figures.find((f) => f.id === id)?.name ??
      content.creatures.find((c) => c.id === id)?.name ??
      content.quests.find((q) => q.id === id)?.title ??
      null
    );
  };

  const exportAll = async () => {
    setExporting(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const store = getStore();

      zip.file(
        'treasury.json',
        JSON.stringify({ exported_at: new Date().toISOString(), artifacts, oracle_messages: oracleMessages }, null, 2)
      );

      let readme = '# The Treasury — Family Archive\n\n';
      for (const a of artifacts) {
        readme += `- ${formatDate(a.created_at)} — ${a.title}`;
        if (a.transcript) readme += `\n  > ${a.transcript}`;
        readme += '\n';
      }
      zip.file('README.md', readme);

      const media = zip.folder('media')!;
      for (const a of artifacts) {
        if (!a.storage_path) continue;
        const blob = await store.getMediaBlob(a);
        if (!blob) continue;
        const ext =
          a.kind === 'audio_recording'
            ? blob.type.includes('webm')
              ? 'webm'
              : 'm4a'
            : blob.type.includes('png')
              ? 'png'
              : 'jpg';
        const safeTitle = a.title.replace(/[^a-z0-9 \-_]/gi, '').slice(0, 60);
        media.file(`${a.created_at.slice(0, 10)} ${safeTitle}.${ext}`, blob);
      }

      const out = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(out);
      a.download = `treasury-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="parent-page">
      <div className="parent-inner">
        <h1>The Treasury</h1>
        <p className="parent-sub">
          Every artifact, in order. {mode === 'local' && '(demo mode — stored on this device only)'}
        </p>

        <div className="no-print" style={{ display: 'flex', gap: '0.8rem', marginBottom: '2rem' }}>
          <button className="pill-button gold" onClick={exportAll} disabled={exporting}>
            {exporting ? 'Bundling…' : '⬇ Download everything (.zip)'}
          </button>
          <button className="pill-button ghost" onClick={() => window.print()}>
            🖨 Print
          </button>
          <a className="pill-button ghost" href="/" style={{ textDecoration: 'none' }}>
            ← Back to the world
          </a>
        </div>

        {artifacts.length === 0 && (
          <p>Nothing here yet. The Treasury fills as she explores, records, and completes quests.</p>
        )}

        {artifacts.map((a) => (
          <article key={a.id} className="feed-item">
            <h3>{a.title}</h3>
            <div className="when">
              {formatDate(a.created_at)}
              {a.duration_seconds ? ` · ${formatDuration(a.duration_seconds)}` : ''}
              {linkedName(a.linked_entity) ? ` · ${linkedName(a.linked_entity)}` : ''}
            </div>
            {a.kind === 'audio_recording' && urls[a.id] && <audio controls src={urls[a.id]} />}
            {(a.kind === 'photo' || a.kind === 'drawing') && urls[a.id] && (
              <img src={urls[a.id]} alt={a.title} />
            )}
            {a.text_content && <p>{a.text_content}</p>}
            {a.transcript && <p className="transcript">“{a.transcript}”</p>}
          </article>
        ))}

        {sessions.length > 0 && (
          <>
            <h1 style={{ fontSize: '1.7rem', marginTop: '3rem' }}>Oracle conversations</h1>
            {sessions.map((msgs) => (
              <article key={msgs[0].session_id} className="feed-item">
                <div className="when">{formatDate(msgs[0].created_at)}</div>
                {msgs.map((m) => (
                  <p key={m.id} style={{ margin: '0.35rem 0' }}>
                    <strong>{m.role === 'oracle' ? 'Oracle' : 'Her'}:</strong> {m.content}
                  </p>
                ))}
              </article>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
