# /public/audio

Pre-generated narration MP3s live here, one per figure/creature, named by the
`audio:` field in its `/content` YAML (e.g. `persephone.mp3`).

Generate them with:

```sh
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... npm run generate-audio
```

Until then, the app falls back to the browser's built-in speechSynthesis for
narration — everything stays testable.
