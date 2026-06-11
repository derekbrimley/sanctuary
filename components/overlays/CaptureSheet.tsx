'use client';

import { useEffect, useRef, useState } from 'react';
import type { ContentBundle } from '@/lib/content/schema';
import { playWithReverb } from '@/lib/audio';
import { getStore } from '@/lib/data';
import { VoiceRecorder } from '@/lib/recorder';
import { useApp, Overlay } from '@/lib/store';
import { Backdrop } from './shared';

type CaptureOptions = Extract<Overlay, { kind: 'capture' }>;

/**
 * The capture flow — must be effortless: camera or mic in one tap.
 * Always keeps the raw recording; the Whisper transcript is just metadata.
 * Completing a quest ripples its unlock into the world.
 */
export default function CaptureSheet({
  content,
  options,
}: {
  content: ContentBundle;
  options: CaptureOptions;
}) {
  const { closeOverlay, addArtifactRow, setQuest, discover } = useApp();
  const [recState, setRecState] = useState<'idle' | 'recording' | 'preview' | 'saving'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<{ blob: Blob; durationSeconds: number } | null>(null);
  const recorder = useRef(new VoiceRecorder());
  const fileInput = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      recorder.current.cancel();
      if (timer.current) clearInterval(timer.current);
    },
    []
  );

  const quest = options.questId ? content.quests.find((q) => q.id === options.questId) : null;

  const finalize = async (input: {
    kind: 'audio_recording' | 'photo';
    blob: Blob;
    durationSeconds?: number;
  }) => {
    setRecState('saving');
    const store = getStore();

    let transcript: string | null = null;
    if (input.kind === 'audio_recording') {
      try {
        const form = new FormData();
        form.append('file', input.blob);
        const res = await fetch('/api/transcribe', { method: 'POST', body: form });
        transcript = (await res.json()).transcript ?? null;
      } catch {
        transcript = null; // the recording itself is the artifact
      }
    }

    const artifact = await store.addArtifact({
      kind: input.kind,
      blob: input.blob,
      linkedEntity: options.linkedEntity,
      title: options.title,
      durationSeconds: input.durationSeconds ?? null,
      transcript,
    });
    addArtifactRow(artifact);

    if (quest) {
      await setQuest(quest.id, 'completed');
      if (quest.unlocks) {
        await discover(quest.unlocks, 'quest');
      }
    } else if (options.linkedEntity?.startsWith('creature.')) {
      // Retelling/drawing a creature counts as discovering it.
      await discover(
        options.linkedEntity,
        input.kind === 'audio_recording' ? 'retelling' : 'drawing'
      );
    }
    closeOverlay();
  };

  const startRecording = async () => {
    try {
      await recorder.current.start();
      setSeconds(0);
      setRecState('recording');
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      alert('The flame cannot hear you — microphone permission is needed.');
    }
  };

  const stopRecording = async () => {
    if (timer.current) clearInterval(timer.current);
    const result = await recorder.current.stop();
    setRecording({ blob: result.blob, durationSeconds: result.durationSeconds });
    setRecState('preview');
  };

  const onPhotoChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await finalize({ kind: 'photo', blob: file });
  };

  const showMic = options.mode !== 'photo';
  const showCamera = options.mode !== 'recording';

  return (
    <Backdrop>
      <h2>{quest ? quest.title : 'For the Treasury'}</h2>
      <p className="pronunciation">{options.title}</p>
      {quest && <p className="story">{quest.summary}</p>}

      {recState === 'idle' && (
        <div className="capture-actions">
          {showMic && (
            <button className="pill-button gold" onClick={startRecording}>
              🎙 Speak into the flame
            </button>
          )}
          {showCamera && (
            <button className="pill-button gold" onClick={() => fileInput.current?.click()}>
              📷 Capture a photo
            </button>
          )}
        </div>
      )}

      {recState === 'recording' && (
        <div style={{ textAlign: 'center', marginTop: '1rem' }}>
          <div className="record-timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </div>
          <div className="embers">
            <span /> <span /> <span />
          </div>
          <button className="pill-button" onClick={stopRecording}>
            ⏹ Finished
          </button>
        </div>
      )}

      {recState === 'preview' && recording && (
        <div className="capture-actions">
          <button className="pill-button ghost" onClick={() => playWithReverb(recording.blob)}>
            🔊 Hear the echo
          </button>
          <button
            className="pill-button gold"
            onClick={() =>
              finalize({
                kind: 'audio_recording',
                blob: recording.blob,
                durationSeconds: recording.durationSeconds,
              })
            }
          >
            ✦ Keep it forever
          </button>
          <button
            className="pill-button ghost"
            onClick={() => {
              setRecording(null);
              setRecState('idle');
            }}
          >
            ↻ Try again
          </button>
        </div>
      )}

      {recState === 'saving' && (
        <div className="embers">
          <span /> <span /> <span />
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={onPhotoChosen}
      />
    </Backdrop>
  );
}
