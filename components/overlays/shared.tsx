'use client';

import type { ContentBundle, Creature, Figure } from '@/lib/content/schema';
import { useApp } from '@/lib/store';

export function findEntity(content: ContentBundle, id: string): Figure | Creature | null {
  return (
    content.figures.find((f) => f.id === id) ??
    content.creatures.find((c) => c.id === id) ??
    null
  );
}

export function entityName(content: ContentBundle, id: string | null): string | null {
  if (!id) return null;
  const e = findEntity(content, id);
  if (e) return e.name;
  return content.quests.find((q) => q.id === id)?.title ?? null;
}

export function Backdrop({
  children,
  onClose,
  className = '',
}: {
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  const closeOverlay = useApp((s) => s.closeOverlay);
  const close = onClose ?? closeOverlay;
  return (
    <div
      className="overlay-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={`sheet ${className}`}>
        <button className="close-button no-print" onClick={close} aria-label="Close">
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}
