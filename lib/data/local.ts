import type {
  Artifact,
  Discovery,
  OracleMessage,
  QuestLogEntry,
} from '@/lib/types';
import type { DataStore } from './types';

/**
 * Local demo store: rows in localStorage, media blobs in IndexedDB.
 * Lets the whole app run (and be tested on an iPad) before Supabase is configured.
 */

const LS_PREFIX = 'sanctuary.';
const PROFILE_ID = 'local-kid';

function read<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(window.localStorage.getItem(LS_PREFIX + key) ?? '[]') as T[];
  } catch {
    return [];
  }
}

function write<T>(key: string, rows: T[]) {
  window.localStorage.setItem(LS_PREFIX + key, JSON.stringify(rows));
}

function uid() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// --- IndexedDB blob store -------------------------------------------------

const DB_NAME = 'sanctuary-media';
const STORE = 'blobs';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putBlob(key: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getBlob(key: string): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error);
  });
}

// ---------------------------------------------------------------------------

export class LocalStore implements DataStore {
  readonly mode = 'local' as const;
  private urlCache = new Map<string, string>();

  async listDiscoveries() {
    return read<Discovery>('discoveries');
  }

  async addDiscovery(entityId: string, method: Discovery['method']) {
    const rows = read<Discovery>('discoveries');
    const existing = rows.find((r) => r.entity_id === entityId);
    if (existing) return existing;
    const row: Discovery = {
      id: uid(),
      profile_id: PROFILE_ID,
      entity_id: entityId,
      discovered_at: new Date().toISOString(),
      method,
    };
    write('discoveries', [...rows, row]);
    return row;
  }

  async listQuests() {
    return read<QuestLogEntry>('quests');
  }

  async upsertQuest(
    questId: string,
    status: QuestLogEntry['status'],
    oracleContext?: { speech?: string }
  ) {
    const rows = read<QuestLogEntry>('quests');
    let row = rows.find((r) => r.quest_id === questId);
    if (row) {
      row.status = status;
      if (status === 'completed') row.completed_at = new Date().toISOString();
      if (oracleContext) row.oracle_context = oracleContext;
    } else {
      row = {
        id: uid(),
        profile_id: PROFILE_ID,
        quest_id: questId,
        status,
        offered_at: new Date().toISOString(),
        completed_at: status === 'completed' ? new Date().toISOString() : null,
        oracle_context: oracleContext ?? null,
      };
      rows.push(row);
    }
    write('quests', rows);
    return row;
  }

  async listArtifacts() {
    return read<Artifact>('artifacts').sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async addArtifact(input: Parameters<DataStore['addArtifact']>[0]): Promise<Artifact> {
    const id = uid();
    let storagePath: string | null = null;
    if (input.blob) {
      storagePath = `local/${id}`;
      await putBlob(storagePath, input.blob);
    }
    const row: Artifact = {
      id,
      profile_id: PROFILE_ID,
      created_at: new Date().toISOString(),
      kind: input.kind,
      storage_path: storagePath,
      text_content: input.textContent ?? null,
      transcript: input.transcript ?? null,
      linked_entity: input.linkedEntity ?? null,
      title: input.title,
      duration_seconds: input.durationSeconds ?? null,
    };
    write('artifacts', [...read<Artifact>('artifacts'), row]);
    return row;
  }

  async getMediaUrl(artifact: Artifact) {
    if (!artifact.storage_path) return null;
    const cached = this.urlCache.get(artifact.storage_path);
    if (cached) return cached;
    const blob = await getBlob(artifact.storage_path);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    this.urlCache.set(artifact.storage_path, url);
    return url;
  }

  async getMediaBlob(artifact: Artifact) {
    if (!artifact.storage_path) return null;
    return getBlob(artifact.storage_path);
  }

  async logOracleMessage(sessionId: string, role: 'user' | 'oracle', content: string) {
    const rows = read<OracleMessage>('oracle_messages');
    rows.push({
      id: uid(),
      profile_id: PROFILE_ID,
      session_id: sessionId,
      created_at: new Date().toISOString(),
      role,
      content,
    });
    write('oracle_messages', rows);
  }

  async listOracleMessages() {
    return read<OracleMessage>('oracle_messages');
  }
}
