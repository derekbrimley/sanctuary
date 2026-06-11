/**
 * `npm run generate-audio` — pre-generates narration MP3s via ElevenLabs and
 * writes them to /public/audio/<file> as named in each entry's `audio:` field.
 * Commit the MP3s; they ship as static assets. Skips files that already exist
 * (delete one to regenerate it after editing a story).
 *
 * Requires ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in the environment.
 */
import fs from 'fs';
import path from 'path';
import { loadContent } from '../lib/content/load';

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID;
const OUT_DIR = path.join(process.cwd(), 'public', 'audio');

async function tts(text: string): Promise<Buffer> {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': API_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.35 },
      }),
    }
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  if (!API_KEY || !VOICE_ID) {
    console.error('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID first.');
    console.error('(Until then the app narrates via the browser speechSynthesis fallback.)');
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const bundle = loadContent();
  const entries = [...bundle.figures, ...bundle.creatures].filter((e) => e.audio);

  for (const e of entries) {
    const out = path.join(OUT_DIR, e.audio!);
    if (fs.existsSync(out)) {
      console.log(`· ${e.audio} exists, skipping`);
      continue;
    }
    process.stdout.write(`→ ${e.name} (${e.audio}) ... `);
    const intro = `${e.name}. ${e.story}`;
    fs.writeFileSync(out, await tts(intro));
    console.log('done');
  }
  console.log('✓ all narration generated');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
