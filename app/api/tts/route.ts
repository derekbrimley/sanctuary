import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

/**
 * Live TTS for the Oracle's dynamic lines (ElevenLabs). Scripted narration is
 * pre-generated at build time instead (scripts/generate-audio.ts).
 * Returns 503 when unconfigured; the client falls back to speechSynthesis.
 */
export async function POST(req: NextRequest) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!apiKey || !voiceId) {
    return NextResponse.json({ error: 'tts not configured' }, { status: 503 });
  }

  const { text } = await req.json();
  if (!text || typeof text !== 'string' || text.length > 1000) {
    return NextResponse.json({ error: 'invalid text' }, { status: 400 });
  }

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream?output_format=mp3_44100_64`,
    {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_turbo_v2_5',
        voice_settings: { stability: 0.5, similarity_boost: 0.7, style: 0.3 },
      }),
    }
  );

  if (!res.ok || !res.body) {
    return NextResponse.json({ error: 'tts failed' }, { status: 502 });
  }
  return new NextResponse(res.body, {
    headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
  });
}
