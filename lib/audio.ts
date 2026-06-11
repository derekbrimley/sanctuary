/**
 * Audio plumbing for iOS Safari.
 * - iOS requires a user gesture before any audio: unlockAudio() runs inside the
 *   "light the torch" tap and primes both an AudioContext and an <audio> element.
 * - Narration: plays /audio/<file> if present; falls back to speechSynthesis so
 *   the app is fully testable before the ElevenLabs MP3s are generated.
 * - "Echo of the gods": playback of her recordings through a gentle reverb.
 */

let ctx: AudioContext | null = null;
let unlocked = false;
let sharedAudio: HTMLAudioElement | null = null;

export function isAudioUnlocked() {
  return unlocked;
}

export async function unlockAudio(): Promise<void> {
  if (unlocked) return;
  const AC = window.AudioContext ?? (window as any).webkitAudioContext;
  ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume();
  // Prime a shared element with a silent buffer so later .play() calls
  // (outside a gesture) are allowed by iOS.
  sharedAudio = new Audio();
  sharedAudio.muted = true;
  sharedAudio.setAttribute('playsinline', '');
  try {
    await sharedAudio.play();
  } catch {
    /* primed enough */
  }
  sharedAudio.pause();
  sharedAudio.muted = false;
  unlocked = true;
}

export function getAudioContext(): AudioContext | null {
  return ctx;
}

let activeSpeech: SpeechSynthesisUtterance | null = null;

export function stopAllNarration() {
  if (sharedAudio) {
    sharedAudio.pause();
    sharedAudio.src = '';
  }
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  activeSpeech = null;
}

/**
 * Plays a narration mp3 from /public/audio, or speaks `fallbackText`
 * via speechSynthesis when the file is missing. Resolves when done.
 */
export async function playNarration(file: string | undefined, fallbackText: string): Promise<void> {
  stopAllNarration();
  if (file) {
    const ok = await playUrl(`/audio/${file}`);
    if (ok) return;
  }
  return speak(fallbackText);
}

export function playUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const el = sharedAudio ?? new Audio();
    el.src = url;
    el.setAttribute('playsinline', '');
    el.onended = () => resolve(true);
    el.onerror = () => resolve(false);
    el.play().catch(() => resolve(false));
  });
}

export function speak(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === 'undefined') return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.92;
    u.pitch = 1.0;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    activeSpeech = u;
    speechSynthesis.speak(u);
  });
}

/** Plays a recorded blob with a tasteful temple-echo (feedback delay, kept subtle). */
export async function playWithReverb(blob: Blob): Promise<void> {
  if (!ctx) {
    // No AudioContext (shouldn't happen post-unlock) — play plainly.
    await playUrl(URL.createObjectURL(blob));
    return;
  }
  const buf = await blob.arrayBuffer();
  const audioBuf = await ctx.decodeAudioData(buf);

  const source = ctx.createBufferSource();
  source.buffer = audioBuf;

  const dry = ctx.createGain();
  dry.gain.value = 0.9;

  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = 0.22;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2400;

  source.connect(dry).connect(ctx.destination);
  source.connect(delay);
  delay.connect(damp).connect(feedback).connect(delay);
  delay.connect(wet).connect(ctx.destination);

  return new Promise((resolve) => {
    source.onended = () => setTimeout(resolve, 900); // let the tail ring out
    source.start();
  });
}
