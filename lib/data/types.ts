import type {
  Artifact,
  ArtifactKind,
  Discovery,
  DiscoveryMethod,
  OracleMessage,
  QuestLogEntry,
  QuestStatus,
} from '@/lib/types';

/**
 * The data layer. Two implementations:
 *  - supabase.ts  (production: Postgres + Storage)
 *  - local.ts     (demo/dev: localStorage + IndexedDB, no account needed)
 * Picked at runtime in index.ts based on env config.
 */
export interface DataStore {
  readonly mode: 'supabase' | 'local';

  listDiscoveries(): Promise<Discovery[]>;
  addDiscovery(entityId: string, method: DiscoveryMethod): Promise<Discovery>;

  listQuests(): Promise<QuestLogEntry[]>;
  upsertQuest(
    questId: string,
    status: QuestStatus,
    oracleContext?: { speech?: string }
  ): Promise<QuestLogEntry>;

  listArtifacts(): Promise<Artifact[]>;
  /** Stores blob (if any) and the artifact row. Returns the saved artifact. */
  addArtifact(input: {
    kind: ArtifactKind;
    blob?: Blob;
    textContent?: string;
    linkedEntity?: string | null;
    title: string;
    durationSeconds?: number | null;
    transcript?: string | null;
  }): Promise<Artifact>;
  /** Resolves a playable/displayable URL for an artifact's media. */
  getMediaUrl(artifact: Artifact): Promise<string | null>;
  /** Raw blob for export. */
  getMediaBlob(artifact: Artifact): Promise<Blob | null>;

  logOracleMessage(sessionId: string, role: 'user' | 'oracle', content: string): Promise<void>;
  listOracleMessages(): Promise<OracleMessage[]>;
}
