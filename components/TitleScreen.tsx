'use client';

import { unlockAudio } from '@/lib/audio';
import { useApp } from '@/lib/store';

/** iOS Safari requires a user gesture before audio — the torch tap is that gesture. */
export default function TitleScreen() {
  const enterWorld = useApp((s) => s.enterWorld);

  const lightTorch = async () => {
    try {
      await unlockAudio();
    } finally {
      enterWorld();
    }
  };

  return (
    <div className="title-screen">
      <div className="subtitle">A world of myths awaits</div>
      <h1>The Sanctuary</h1>
      <button className="torch-button" onClick={lightTorch} aria-label="Light the torch to begin">
        <svg className="torch-flame" viewBox="0 0 64 64" fill="none">
          <path
            d="M32 6c4 9 14 13 14 26a14 14 0 1 1-28 0c0-6 3-9 6-13 1 5 3 7 5 8-1-8 0-15 3-21z"
            fill="#E07B39"
          />
          <path
            d="M32 22c2 5 8 8 8 14a8 8 0 1 1-16 0c0-4 2-6 4-8 .5 3 1.5 4 3 5-.5-4 0-7 1-11z"
            fill="#F2C14E"
          />
        </svg>
        <span className="torch-label">Light the torch</span>
      </button>
    </div>
  );
}
