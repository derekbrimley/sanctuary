/** State & artifact types. Mirrors the Supabase schema in /supabase/migrations. */

export type Role = 'kid' | 'parent';

export type DiscoveryMethod = 'retelling' | 'drawing' | 'quest' | 'found_in_world';

export interface Discovery {
  id: string;
  profile_id: string;
  entity_id: string; // e.g. 'creature.hydra'
  discovered_at: string; // ISO timestamp
  method: DiscoveryMethod;
}

export type QuestStatus = 'offered' | 'accepted' | 'completed';

export interface QuestLogEntry {
  id: string;
  profile_id: string;
  quest_id: string;
  status: QuestStatus;
  offered_at: string;
  completed_at: string | null;
  oracle_context: { speech?: string } | null;
}

export type ArtifactKind = 'audio_recording' | 'photo' | 'drawing' | 'text';

export interface Artifact {
  id: string;
  profile_id: string;
  created_at: string;
  kind: ArtifactKind;
  storage_path: string | null;
  text_content: string | null;
  transcript: string | null;
  linked_entity: string | null; // e.g. 'creature.pegasus' or 'quest.pomegranate'
  title: string;
  duration_seconds: number | null;
}

export interface OracleMessage {
  id: string;
  profile_id: string;
  session_id: string;
  created_at: string;
  role: 'user' | 'oracle';
  content: string;
}

export interface OracleAction {
  type: 'offer_quest' | 'grant_discovery' | 'request_recording';
  id?: string;
  title?: string;
}

export interface OracleReply {
  speech: string;
  action: OracleAction | null;
}
