import { create } from 'zustand';
import type { Zone } from '@/lib/content/schema';
import type { Artifact, Discovery, QuestLogEntry } from '@/lib/types';
import { getStore } from '@/lib/data';

export type Overlay =
  | { kind: 'none' }
  | { kind: 'story'; entityId: string }
  | { kind: 'bestiary' }
  | { kind: 'oracle' }
  | { kind: 'treasury'; artifactId?: string }
  | { kind: 'quests' }
  | {
      kind: 'capture';
      mode: 'photo' | 'recording' | 'photo_or_recording';
      title: string;
      linkedEntity: string | null;
      questId?: string; // completing this quest
    };

interface AppState {
  phase: 'title' | 'world';
  zone: Zone;
  overlay: Overlay;
  discoveries: Discovery[];
  quests: QuestLogEntry[];
  artifacts: Artifact[];
  /** entity ids revealed this session — drives the reveal flourish in 3D */
  justRevealed: string[];

  enterWorld: () => void;
  setZone: (zone: Zone) => void;
  openOverlay: (overlay: Overlay) => void;
  closeOverlay: () => void;
  hydrate: () => Promise<void>;
  discover: (entityId: string, method: Discovery['method']) => Promise<void>;
  setQuest: (
    questId: string,
    status: QuestLogEntry['status'],
    oracleContext?: { speech?: string }
  ) => Promise<void>;
  addArtifactRow: (artifact: Artifact) => void;
  clearRevealed: () => void;
}

export const useApp = create<AppState>((set, get) => ({
  phase: 'title',
  zone: 'sanctuary',
  overlay: { kind: 'none' },
  discoveries: [],
  quests: [],
  artifacts: [],
  justRevealed: [],

  enterWorld: () => set({ phase: 'world' }),
  setZone: (zone) => set({ zone }),
  openOverlay: (overlay) => set({ overlay }),
  closeOverlay: () => set({ overlay: { kind: 'none' } }),

  hydrate: async () => {
    const store = getStore();
    const [discoveries, quests, artifacts] = await Promise.all([
      store.listDiscoveries(),
      store.listQuests(),
      store.listArtifacts(),
    ]);
    set({ discoveries, quests, artifacts });
  },

  discover: async (entityId, method) => {
    const { discoveries } = get();
    if (discoveries.some((d) => d.entity_id === entityId)) return;
    const row = await getStore().addDiscovery(entityId, method);
    set((s) => ({
      discoveries: [...s.discoveries, row],
      justRevealed: [...s.justRevealed, entityId],
    }));
  },

  setQuest: async (questId, status, oracleContext) => {
    const row = await getStore().upsertQuest(questId, status, oracleContext);
    set((s) => ({
      quests: [...s.quests.filter((q) => q.quest_id !== questId), row],
    }));
  },

  addArtifactRow: (artifact) =>
    set((s) => ({ artifacts: [artifact, ...s.artifacts] })),

  clearRevealed: () => set({ justRevealed: [] }),
}));

export function isDiscovered(discoveries: Discovery[], entityId: string) {
  return discoveries.some((d) => d.entity_id === entityId);
}
