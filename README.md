# The Sanctuary

A tablet-first PWA: a small explorable 3D world of Greek mythology for a young
scholar. An **Oracle** she can talk to, a **Bestiary** she fills through
discovery, **quests** that send her into the real world — and everything she
creates preserved as timestamped artifacts in the family **Treasury**.

No points, no streaks, no dark patterns. Discovery and collection are the only
reward loops.

## Quick start

```sh
npm install
npm run dev          # → http://localhost:3000
```

With **no env vars at all**, the app runs in *local demo mode*: state and media
persist in the browser (localStorage + IndexedDB), narration uses the browser's
speechSynthesis, and the Oracle replies with a gentle "the flame is low"
message. That's enough to test the whole world on an iPad immediately.

Add keys in `.env.local` (see `.env.example`) to light everything up:

| Env var | Powers |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `..._ANON_KEY` | Real persistence (Postgres + Storage). Setup: `supabase/README.md` |
| `ANTHROPIC_API_KEY` | The Oracle (server-side route only — never shipped to the client) |
| `ELEVENLABS_API_KEY` / `ELEVENLABS_VOICE_ID` | Live TTS for the Oracle + `npm run generate-audio` for narration MP3s |
| `OPENAI_API_KEY` | Whisper transcription (the raw recording is always kept; transcripts are metadata) |

## Commands

```sh
npm run dev               # develop
npm run build && npm start
npm run typecheck
npm run validate-content  # Zod-validates every YAML file in /content
npm run generate-audio    # pre-generates narration MP3s → /public/audio (commit them)
npm run generate-icons    # regenerates PWA icons
```

## How it's put together

```
content/            ALL mythology content (YAML, Zod-validated; no myths in code)
  figures/  creatures/  quests/
app/
  page.tsx          kid world (server-loads content → client shell)
  parent/           the family archive feed (chronological, printable, zip export)
  api/oracle        Claude route: context assembly + structured {speech, action} output
  api/tts           ElevenLabs proxy for the Oracle's live lines
  api/transcribe    Whisper (soft-fails to null transcript)
components/
  world/            r3f diorama: three stacked zones, camera glide, statues,
                    brazier, treasury pedestals, reveal particles
  overlays/         story card, bestiary codex, oracle chat, treasury, quests, capture
lib/
  content/          Zod schemas + server-side loader
  data/             DataStore interface → SupabaseStore | LocalStore (demo)
  audio.ts          iOS audio unlock, narration + speechSynthesis fallback, echo reverb
  recorder.ts       MediaRecorder (handles iOS audio/mp4)
supabase/           migration SQL (tables, RLS, storage buckets) + setup notes
scripts/            generate-audio, validate-content, generate-icons
```

### Choices made along the way (flagging for review)

- **Seed content is all marked `placeholder: true`** — every story/quest is mine
  to rewrite; `npm run validate-content` reports how many remain.
- **Silhouettes** are the full-art SVGs rendered with a CSS brightness filter
  rather than separate silhouette files — half the assets, same effect. The
  schema still accepts a `silhouette:` field if you want bespoke ones later.
- **Local demo mode** (no Supabase env) exists so the world is iPad-testable
  before any accounts/keys exist. The parent feed labels it clearly.
- **Supabase auth**: v1 uses anonymous sign-in (one tap, zero friction); each
  device gets its own family. Swap to one shared email/password login for a
  single cross-device Treasury — notes in `supabase/README.md`.
- **Voice → Oracle** uses Whisper when configured; otherwise the overlay falls
  back to a typed "whisper to the Oracle" input so conversation still works.
- **Figures discover by tapping** their silhouette in the world
  (`found_in_world`); creatures only unlock via retelling/drawing/quest, per
  the spec. Tapping a locked creature shows its hint.
- **Zip export runs client-side** (jszip) so it works in both storage modes.
- **Oracle conversations** appear in the parent feed when they have ≥2 exchanges.

## iPad Safari test checklists

### Phase 1 — the shell (world, zones, audio unlock)
- [ ] Open in iPad Safari (landscape). Title screen shows; **tap "Light the torch"** → world appears and a later statue tap produces sound (audio unlocked by the gesture).
- [ ] One-finger drag orbits the diorama; pinch zooms; nothing pans off into space.
- [ ] ↑ / ↓ arrows glide the camera Olympus ↔ Sanctuary ↔ Underworld; sky color shifts per zone; fog hides the seams.
- [ ] Tap a god statue on Olympus → it reveals (gold flourish) and the story card opens, narrating (speechSynthesis until MP3s are generated). Caption shows "Name · pro-nun-see-AY-shun".
- [ ] Underworld: river shimmers, Charon's boat bobs; palette is warm-dark, not scary.
- [ ] Share → Add to Home Screen → opens standalone, landscape, with the torch icon.
- [ ] Performance: orbiting stays smooth (target 60fps on iPad Air) in all three zones.

### Phase 2 — Bestiary + Treasury + capture
- [ ] Sanctuary: tap the **Bestiary** wing → codex grid; locked entries are dark silhouettes labeled "? ? ?".
- [ ] Tap a locked entry → hint text only (no story leak).
- [ ] From a discovered figure's story card, tap **"Tell it your way"** → mic permission prompt → record → **"Hear the echo"** plays your voice with subtle reverb → **"Keep it forever"** saves.
- [ ] The new recording appears: on a Treasury pedestal (amphora), in the Treasury overlay, and on `/parent`.
- [ ] Photo capture: from Quests, "I did it!" → camera opens in one tap; photo lands in Treasury + parent feed.
- [ ] `/parent`: feed is chronological with dates/durations; recordings play; **Download everything (.zip)** produces a zip with `media/`, `treasury.json`, `README.md`; Print looks sane.
- [ ] Kill and relaunch the PWA → everything persisted.

### Phase 3 — the Oracle
- [ ] Tap the brazier → overlay opens, flame invites her to speak.
- [ ] **Hold** the flame button, talk, release → embers "think" → reply appears as caption and is spoken aloud (ElevenLabs if configured, otherwise device voice).
- [ ] Ask "how do you say Persephone?" → Oracle models pronunciation rather than riddling.
- [ ] Ask about something not in /content (e.g. Thor) → "the mists hide it".
- [ ] Ask directly "who is Hades?" → Oracle riddles/redirects instead of lecturing (1–3 sentences).
- [ ] Conversation shows up in `/parent` under Oracle conversations.
- [ ] Without `OPENAI_API_KEY`: the typed input fallback appears and conversation still works.

### Phase 4 — quests + discovery ripple
- [ ] Chat toward pomegranates/Persephone → Oracle offers "The Six Seeds" → **Accept** → it appears in the ✦ quest scroll.
- [ ] Complete it with a photo → quest marked completed → **Persephone's statue reveals in the Underworld with the particle flourish**.
- [ ] Retell the Hydra's story to the Oracle in her own words → Oracle celebrates, grants the discovery → Hydra art unlocks in the Bestiary.
- [ ] Oracle "speak it into the sacred flame" moments open the recorder; saved tellings land in the Treasury with auto-titles like "Retelling: The Hydra — June 2026".
- [ ] Invalid Oracle actions (nonexistent ids) are silently dropped (check server logs).

## Out of scope for v1
Multi-language, multiplayer, accounts beyond one family, procedural 3D,
in-app drawing canvas (paper + camera is better anyway), Android.
