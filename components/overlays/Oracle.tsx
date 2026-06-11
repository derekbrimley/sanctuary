'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ContentBundle } from '@/lib/content/schema';
import { playUrl, speak } from '@/lib/audio';
import { getStore } from '@/lib/data';
import { VoiceRecorder } from '@/lib/recorder';
import { useApp } from '@/lib/store';
import type { OracleReply } from '@/lib/types';
import { Backdrop, entityName } from './shared';

interface Line {
  role: 'user' | 'oracle';
  text: string;
}

/**
 * The Oracle conversation: hold the flame to talk, release, embers think,
 * the Oracle replies with live TTS + caption. Everything is logged to
 * oracle_messages — those conversations are artifacts too.
 */
export default function OracleOverlay({ content }: { content: ContentBundle }) {
  const { discoveries, quests, discover, setQuest, openOverlay } = useApp();
  const [lines, setLines] = useState<Line[]>([]);
  const [state, setState] = useState<'idle' | 'recording' | 'thinking' | 'speaking'>('idle');
  const [pendingQuest, setPendingQuest] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const recorder = useRef(new VoiceRecorder());
  const sessionId = useMemo(
    () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}`),
    []
  );
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: 99999, behavior: 'smooth' });
  }, [lines, state]);

  useEffect(() => () => recorder.current.cancel(), []);

  const send = async (text: string) => {
    if (!text.trim()) {
      setState('idle');
      return;
    }
    const userLine: Line = { role: 'user', text: text.trim() };
    const history = [...lines, userLine];
    setLines(history);
    setState('thinking');
    getStore().logOracleMessage(sessionId, 'user', userLine.text);

    try {
      const res = await fetch('/api/oracle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history.map((l) => ({
            role: l.role === 'oracle' ? 'assistant' : 'user',
            content: l.text,
          })),
          discovered: discoveries.map((d) => d.entity_id),
          activeQuests: quests
            .filter((q) => q.status === 'offered' || q.status === 'accepted')
            .map((q) => q.quest_id),
          completedQuests: quests.filter((q) => q.status === 'completed').map((q) => q.quest_id),
        }),
      });
      const reply: OracleReply = await res.json();
      setLines((ls) => [...ls, { role: 'oracle', text: reply.speech }]);
      getStore().logOracleMessage(sessionId, 'oracle', reply.speech);

      // Apply validated actions.
      if (reply.action?.type === 'offer_quest' && reply.action.id) {
        await setQuest(reply.action.id, 'offered', { speech: reply.speech });
        setPendingQuest(reply.action.id);
      } else if (reply.action?.type === 'grant_discovery' && reply.action.id) {
        await discover(reply.action.id, 'retelling');
      }

      setState('speaking');
      await speakReply(reply.speech);

      if (reply.action?.type === 'request_recording') {
        openOverlay({
          kind: 'capture',
          mode: 'recording',
          title: reply.action.title ?? 'Spoken into the sacred flame',
          linkedEntity: null,
        });
        return;
      }
    } catch {
      setLines((ls) => [...ls, { role: 'oracle', text: 'The mists are thick today... try once more.' }]);
    } finally {
      setState('idle');
    }
  };

  const speakReply = async (text: string) => {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const blob = await res.blob();
        await playUrl(URL.createObjectURL(blob));
        return;
      }
    } catch {
      /* fall through to speechSynthesis */
    }
    await speak(text);
  };

  const startTalk = async () => {
    if (state !== 'idle') return;
    try {
      await recorder.current.start();
      setState('recording');
    } catch {
      setVoiceUnavailable(true);
    }
  };

  const stopTalk = async () => {
    if (state !== 'recording') return;
    setState('thinking');
    try {
      const { blob } = await recorder.current.stop();
      const form = new FormData();
      form.append('file', blob);
      const res = await fetch('/api/transcribe', { method: 'POST', body: form });
      const { transcript } = await res.json();
      if (transcript) {
        await send(transcript);
      } else {
        // Whisper unconfigured or inaudible — fall back to the keyboard.
        setVoiceUnavailable(true);
        setState('idle');
      }
    } catch {
      setVoiceUnavailable(true);
      setState('idle');
    }
  };

  const acceptQuest = async () => {
    if (!pendingQuest) return;
    await setQuest(pendingQuest, 'accepted');
    setPendingQuest(null);
  };

  return (
    <Backdrop className="oracle-sheet">
      <h2>The Oracle</h2>
      <div className="oracle-transcript" ref={transcriptRef}>
        {lines.length === 0 && (
          <div className="oracle-line oracle">The flame leans toward you, listening...</div>
        )}
        {lines.map((l, i) => (
          <div key={i} className={`oracle-line ${l.role}`}>
            {l.text}
          </div>
        ))}
        {state === 'thinking' && (
          <div className="embers">
            <span /> <span /> <span />
          </div>
        )}
      </div>

      {pendingQuest && (
        <button className="pill-button gold" onClick={acceptQuest} style={{ marginBottom: '1rem' }}>
          ✦ Accept the quest: {entityName(content, pendingQuest) ?? pendingQuest}
        </button>
      )}

      {!voiceUnavailable ? (
        <>
          <button
            className={`talk-button ${state === 'recording' ? 'recording' : ''}`}
            onPointerDown={startTalk}
            onPointerUp={stopTalk}
            onPointerLeave={() => state === 'recording' && stopTalk()}
            aria-label="Hold to talk to the Oracle"
          >
            🎙
          </button>
          <div className="talk-hint">
            {state === 'recording' ? 'release when finished…' : 'hold the flame and speak'}
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = typed;
            setTyped('');
            send(t);
          }}
          style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Whisper to the Oracle…"
            style={{
              flex: 1,
              maxWidth: 420,
              padding: '0.8rem 1.1rem',
              borderRadius: 999,
              border: 'none',
              fontSize: '1rem',
              fontFamily: 'inherit',
            }}
          />
          <button className="pill-button gold" type="submit" disabled={state !== 'idle'}>
            Speak
          </button>
        </form>
      )}
    </Backdrop>
  );
}
