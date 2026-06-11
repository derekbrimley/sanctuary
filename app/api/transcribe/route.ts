import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

/**
 * Whisper transcription. The raw recording is always the artifact;
 * the transcript is just metadata — so failure here is soft (null).
 */
export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ transcript: null });

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: 'missing file' }, { status: 400 });
  }

  const upstream = new FormData();
  // iOS MediaRecorder gives audio/mp4 — name it .m4a so Whisper accepts it.
  const ext = file.type.includes('webm') ? 'webm' : 'm4a';
  upstream.append('file', file, `recording.${ext}`);
  upstream.append('model', 'whisper-1');

  try {
    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstream,
    });
    if (!res.ok) return NextResponse.json({ transcript: null });
    const data = await res.json();
    return NextResponse.json({ transcript: data.text ?? null });
  } catch {
    return NextResponse.json({ transcript: null });
  }
}
