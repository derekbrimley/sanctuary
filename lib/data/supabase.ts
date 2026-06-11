import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  Artifact,
  Discovery,
  OracleMessage,
  QuestLogEntry,
} from '@/lib/types';
import type { DataStore } from './types';

/**
 * Supabase-backed store. One shared family account (anonymous-or-email session),
 * profile rows distinguish kid vs parent. RLS scopes all rows to the family.
 */

const RECORDINGS_BUCKET = 'recordings';
const PHOTOS_BUCKET = 'photos';

export class SupabaseStore implements DataStore {
  readonly mode = 'supabase' as const;
  private client: SupabaseClient;
  private profileId: string | null = null;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey);
  }

  /** Ensures a session + kid profile exist. Anonymous sign-in keeps v1 friction-free. */
  private async ensureProfile(): Promise<string> {
    if (this.profileId) return this.profileId;

    const { data: sessionData } = await this.client.auth.getSession();
    if (!sessionData.session) {
      const { error } = await this.client.auth.signInAnonymously();
      if (error) throw new Error(`Supabase sign-in failed: ${error.message}`);
    }

    const { data: profiles, error: profErr } = await this.client
      .from('profiles')
      .select('id, role')
      .eq('role', 'kid')
      .limit(1);
    if (profErr) throw profErr;

    if (profiles && profiles.length > 0) {
      this.profileId = profiles[0].id;
      return this.profileId!;
    }

    // First run for this family: create family + kid + parent profiles.
    const { data: family, error: famErr } = await this.client
      .from('families')
      .insert({})
      .select('id')
      .single();
    if (famErr) throw famErr;

    const { data: kid, error: kidErr } = await this.client
      .from('profiles')
      .insert([
        { family_id: family.id, name: 'Explorer', role: 'kid' },
        { family_id: family.id, name: 'Parent', role: 'parent' },
      ])
      .select('id, role');
    if (kidErr) throw kidErr;
    this.profileId = kid!.find((p) => p.role === 'kid')!.id;
    return this.profileId!;
  }

  async listDiscoveries() {
    await this.ensureProfile();
    const { data, error } = await this.client.from('discoveries').select('*');
    if (error) throw error;
    return (data ?? []) as Discovery[];
  }

  async addDiscovery(entityId: string, method: Discovery['method']) {
    const profileId = await this.ensureProfile();
    const { data, error } = await this.client
      .from('discoveries')
      .upsert(
        { profile_id: profileId, entity_id: entityId, method },
        { onConflict: 'profile_id,entity_id', ignoreDuplicates: false }
      )
      .select()
      .single();
    if (error) throw error;
    return data as Discovery;
  }

  async listQuests() {
    await this.ensureProfile();
    const { data, error } = await this.client.from('quests_log').select('*');
    if (error) throw error;
    return (data ?? []) as QuestLogEntry[];
  }

  async upsertQuest(
    questId: string,
    status: QuestLogEntry['status'],
    oracleContext?: { speech?: string }
  ) {
    const profileId = await this.ensureProfile();
    const patch: Record<string, unknown> = {
      profile_id: profileId,
      quest_id: questId,
      status,
    };
    if (status === 'completed') patch.completed_at = new Date().toISOString();
    if (oracleContext) patch.oracle_context = oracleContext;
    const { data, error } = await this.client
      .from('quests_log')
      .upsert(patch, { onConflict: 'profile_id,quest_id' })
      .select()
      .single();
    if (error) throw error;
    return data as QuestLogEntry;
  }

  async listArtifacts() {
    await this.ensureProfile();
    const { data, error } = await this.client
      .from('artifacts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as Artifact[];
  }

  async addArtifact(input: Parameters<DataStore['addArtifact']>[0]): Promise<Artifact> {
    const profileId = await this.ensureProfile();
    let storagePath: string | null = null;

    if (input.blob) {
      const bucket = input.kind === 'audio_recording' ? RECORDINGS_BUCKET : PHOTOS_BUCKET;
      const ext = extensionFor(input.blob.type, input.kind);
      storagePath = `${bucket}/${profileId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${ext}`;
      const pathInBucket = storagePath.slice(bucket.length + 1);
      const { error: upErr } = await this.client.storage
        .from(bucket)
        .upload(pathInBucket, input.blob, { contentType: input.blob.type });
      if (upErr) throw upErr;
    }

    const { data, error } = await this.client
      .from('artifacts')
      .insert({
        profile_id: profileId,
        kind: input.kind,
        storage_path: storagePath,
        text_content: input.textContent ?? null,
        transcript: input.transcript ?? null,
        linked_entity: input.linkedEntity ?? null,
        title: input.title,
        duration_seconds: input.durationSeconds ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return data as Artifact;
  }

  private splitPath(storagePath: string): { bucket: string; path: string } {
    const slash = storagePath.indexOf('/');
    return { bucket: storagePath.slice(0, slash), path: storagePath.slice(slash + 1) };
  }

  async getMediaUrl(artifact: Artifact) {
    if (!artifact.storage_path) return null;
    const { bucket, path } = this.splitPath(artifact.storage_path);
    const { data, error } = await this.client.storage.from(bucket).createSignedUrl(path, 3600);
    if (error) return null;
    return data.signedUrl;
  }

  async getMediaBlob(artifact: Artifact) {
    if (!artifact.storage_path) return null;
    const { bucket, path } = this.splitPath(artifact.storage_path);
    const { data, error } = await this.client.storage.from(bucket).download(path);
    if (error) return null;
    return data;
  }

  async logOracleMessage(sessionId: string, role: 'user' | 'oracle', content: string) {
    const profileId = await this.ensureProfile();
    await this.client
      .from('oracle_messages')
      .insert({ profile_id: profileId, session_id: sessionId, role, content });
  }

  async listOracleMessages() {
    await this.ensureProfile();
    const { data, error } = await this.client
      .from('oracle_messages')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as OracleMessage[];
  }
}

function extensionFor(mime: string, kind: string): string {
  if (mime.includes('mp4')) return 'm4a'; // iOS Safari MediaRecorder
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('png')) return 'png';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('heic')) return 'heic';
  return kind === 'audio_recording' ? 'm4a' : 'bin';
}
