'use client';

import type { ContentBundle } from '@/lib/content/schema';
import { autoTitle } from '@/lib/format';
import { useApp } from '@/lib/store';
import { Backdrop, entityName } from './shared';

/** The quest scroll: everything the Oracle has offered, and how to finish it. */
export default function QuestsOverlay({ content }: { content: ContentBundle }) {
  const quests = useApp((s) => s.quests);
  const setQuest = useApp((s) => s.setQuest);
  const openOverlay = useApp((s) => s.openOverlay);

  const entries = quests
    .map((log) => ({ log, quest: content.quests.find((q) => q.id === log.quest_id) }))
    .filter((e) => e.quest)
    .sort((a, b) => (a.log.status === 'completed' ? 1 : 0) - (b.log.status === 'completed' ? 1 : 0));

  return (
    <Backdrop>
      <h2>Quests</h2>
      {entries.length === 0 && (
        <p className="story">
          No quests yet — visit the Oracle at her flame. She has adventures waiting.
        </p>
      )}
      <div className="quest-list">
        {entries.map(({ log, quest }) => {
          const completion = quest!.completion;
          return (
          <div key={log.id} className={`quest-card ${log.status === 'completed' ? 'completed' : ''}`}>
            <div className="quest-status">
              {log.status === 'completed' ? '✦ completed' : log.status}
            </div>
            <h3>{quest!.title}</h3>
            <p>{quest!.summary}</p>
            {log.status === 'offered' && (
              <button className="pill-button gold" onClick={() => setQuest(quest!.id, 'accepted')}>
                Accept
              </button>
            )}
            {log.status === 'accepted' && completion !== 'retelling' && (
              <button
                className="pill-button gold"
                onClick={() =>
                  openOverlay({
                    kind: 'capture',
                    mode: completion,
                    title: autoTitle('Quest', quest!.title),
                    linkedEntity: quest!.unlocks ?? quest!.id,
                    questId: quest!.id,
                  })
                }
              >
                ✦ I did it!
              </button>
            )}
            {log.status === 'accepted' && completion === 'retelling' && (
              <button className="pill-button ghost" onClick={() => openOverlay({ kind: 'oracle' })}>
                Tell the Oracle
              </button>
            )}
            {quest!.unlocks && log.status === 'completed' && (
              <div className="quest-status">revealed: {entityName(content, quest!.unlocks)}</div>
            )}
          </div>
          );
        })}
      </div>
    </Backdrop>
  );
}
