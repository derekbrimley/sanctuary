-- The Sanctuary — schema v1
-- Curated content lives in /content config files, NOT the DB.
-- The DB stores only state and artifacts.
--
-- Auth model (v1): one shared family account (anonymous or email sign-in).
-- A `families` row is owned by the auth user; profiles/rows hang off it and
-- RLS scopes everything to that owner.

create extension if not exists "pgcrypto";

create table families (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families(id) on delete cascade,
  name text not null,
  role text not null check (role in ('kid', 'parent')),
  created_at timestamptz not null default now()
);

create table discoveries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  entity_id text not null,                     -- matches content config id, e.g. 'creature.hydra'
  discovered_at timestamptz not null default now(),
  method text not null check (method in ('retelling', 'drawing', 'quest', 'found_in_world')),
  unique (profile_id, entity_id)
);

create table quests_log (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  quest_id text not null,                      -- matches content config
  status text not null check (status in ('offered', 'accepted', 'completed')),
  offered_at timestamptz not null default now(),
  completed_at timestamptz,
  oracle_context jsonb,                        -- what the Oracle said when offering it
  unique (profile_id, quest_id)
);

create table artifacts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('audio_recording', 'photo', 'drawing', 'text')),
  storage_path text,                           -- '<bucket>/<path>' (null for kind='text')
  text_content text,
  transcript text,                             -- optional Whisper transcript of audio
  linked_entity text,                          -- e.g. 'creature.pegasus', 'quest.pomegranate'
  title text not null,
  duration_seconds int
);

create table oracle_messages (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  session_id uuid not null,
  created_at timestamptz not null default now(),
  role text not null check (role in ('user', 'oracle')),
  content text not null
);

create index artifacts_created_idx on artifacts (created_at desc);
create index oracle_messages_session_idx on oracle_messages (session_id, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security: everything scoped to the family owned by auth.uid().
-- ---------------------------------------------------------------------------

alter table families enable row level security;
alter table profiles enable row level security;
alter table discoveries enable row level security;
alter table quests_log enable row level security;
alter table artifacts enable row level security;
alter table oracle_messages enable row level security;

create policy "own family" on families
  for all using (owner = auth.uid()) with check (owner = auth.uid());

create policy "family profiles" on profiles
  for all using (family_id in (select id from families where owner = auth.uid()))
  with check (family_id in (select id from families where owner = auth.uid()));

-- helper predicate, inlined per-table: profile must belong to caller's family
create policy "family rows" on discoveries
  for all using (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()))
  with check (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()));

create policy "family rows" on quests_log
  for all using (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()))
  with check (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()));

create policy "family rows" on artifacts
  for all using (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()))
  with check (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()));

create policy "family rows" on oracle_messages
  for all using (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()))
  with check (profile_id in (
    select p.id from profiles p join families f on p.family_id = f.id where f.owner = auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: recordings/ and photos/ buckets, private, authenticated-only.
-- v1 is a single-family deployment, so "any authenticated user" == the family.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values
  ('recordings', 'recordings', false),
  ('photos', 'photos', false)
on conflict (id) do nothing;

create policy "family media rw" on storage.objects
  for all using (bucket_id in ('recordings', 'photos') and auth.role() = 'authenticated')
  with check (bucket_id in ('recordings', 'photos') and auth.role() = 'authenticated');
