// Zmenšení videa v prohlížeči (PWA v Safari na iPhonu, Chrome…) před nahráním.
// Video se přehraje do <canvas> v max. 1280×720 a znovu nahraje přes MediaRecorder s nižším datovým tokem.
// Zvuk se dekóduje přes WebAudio (Safari neumí video.captureStream). Trvá zhruba tak dlouho jako video.
// Při jakékoli chybě, nepodpoře nebo když by výsledek nebyl menší vrátí null → nahraje se původní soubor.
export interface CompressedVideo {
  uri: string;
  mimeType: string;
  size: number;
  thumbnailUri: string | null;
}

const MAX_W = 1280;
const MAX_H = 720;
const VIDEO_BPS = 2_500_000;
const AUDIO_BPS = 128_000;
const SKIP_BELOW = 8 * 1024 * 1024; // malá videa nemá smysl překódovat

function pickMime(): string | null {
  const MR = (globalThis as any).MediaRecorder;
  if (!MR?.isTypeSupported) return null;
  for (const m of ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']) {
    if (MR.isTypeSupported(m)) return m;
  }
  return null;
}

export function canCompressVideo() {
  if (typeof document === 'undefined') return false;
  const c = document.createElement('canvas') as any;
  return !!pickMime() && typeof c.captureStream === 'function';
}

function once(el: HTMLElement, ok: string, ms = 15000) {
  return new Promise<void>((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout ' + ok)), ms);
    el.addEventListener(ok, () => (clearTimeout(t), res()), { once: true });
    el.addEventListener('error', () => (clearTimeout(t), rej(new Error('media error'))), { once: true });
  });
}

/** Počká na první snímek; událost mohla proběhnout už dřív (video se načítá od nastavení src). */
function ready(v: HTMLVideoElement) {
  return v.readyState >= 2 ? Promise.resolve() : once(v, 'loadeddata');
}

function fit(w: number, h: number) {
  const s = Math.min(1, MAX_W / Math.max(w, h), MAX_H / Math.min(w, h));
  // kodeky chtějí sudé rozměry
  return { w: Math.max(2, Math.round((w * s) / 2) * 2), h: Math.max(2, Math.round((h * s) / 2) * 2) };
}

function loadVideo(uri: string) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  v.crossOrigin = 'anonymous';
  v.src = uri;
  return v;
}

async function snapshot(v: HTMLVideoElement, w: number, h: number): Promise<string | null> {
  try {
    const c = document.createElement('canvas');
    c.width = Math.min(w, 540);
    c.height = Math.round((h * c.width) / w);
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.7));
    return blob ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}

/** Náhled (JPEG) z ~1. sekundy videa; null pokud to prohlížeč nezvládne. */
export async function webThumbnail(uri: string): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const v = loadVideo(uri);
  try {
    await ready(v);
    v.currentTime = Math.min(1, (v.duration || 2) / 2);
    await once(v, 'seeked');
    const { w, h } = fit(v.videoWidth, v.videoHeight);
    return await snapshot(v, w, h);
  } catch {
    return null;
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}

export async function compressVideo(
  uri: string,
  opts: { onProgress?: (p: number) => void; originalSize?: number | null } = {},
): Promise<CompressedVideo | null> {
  if (!canCompressVideo()) return null;
  const mime = pickMime()!;
  // AudioContext vytvořit hned (ještě v obsluze klepnutí), jinak ho iOS nespustí
  const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
  let ac: AudioContext | null = null;
  try {
    ac = AC ? new AC() : null;
    void ac?.resume();
  } catch {
    ac = null;
  }
  const v = loadVideo(uri);
  let stopDraw = false;
  try {
    if (!ac) return null;
    if (ac.state !== 'running') {
      await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 1000))]);
      // bez běžícího AudioContextu by video přišlo o zvuk → raději nahrát originál
      if ((ac.state as string) !== 'running') return null;
    }
    const original = await (await fetch(uri)).blob();
    const origSize = opts.originalSize ?? original.size;
    if (origSize < SKIP_BELOW) return null;

    await ready(v);
    if (!v.videoWidth || !v.videoHeight || !isFinite(v.duration) || v.duration <= 0) return null;
    const { w, h } = fit(v.videoWidth, v.videoHeight);

    // náhled
    v.currentTime = Math.min(1, v.duration / 2);
    await once(v, 'seeked');
    const thumbnailUri = await snapshot(v, w, h);
    v.currentTime = 0;
    await once(v, 'seeked');

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(v, 0, 0, w, h);
    const stream: MediaStream = (canvas as any).captureStream(30);

    // zvuk: dekódovat z původního souboru a přehrát synchronně s videem do streamu
    let audioSrc: AudioBufferSourceNode | null = null;
    {
      try {
        const buf = await ac.decodeAudioData(await original.arrayBuffer());
        const dest = ac.createMediaStreamDestination();
        audioSrc = ac.createBufferSource();
        audioSrc.buffer = buf;
        audioSrc.connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {
        audioSrc = null; // video bez zvukové stopy nebo nepodporovaný kodek – pokračujeme bez zvuku
      }
    }

    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((res, rej) => {
      rec.onstop = () => res();
      rec.onerror = () => rej(new Error('recorder'));
    });

    const draw = () => {
      if (stopDraw) return;
      ctx.drawImage(v, 0, 0, w, h);
      opts.onProgress?.(Math.min(1, v.currentTime / v.duration));
      if ('requestVideoFrameCallback' in v) (v as any).requestVideoFrameCallback(draw);
      else requestAnimationFrame(draw);
    };

    rec.start(1000);
    await v.play();
    audioSrc?.start(0, v.currentTime);
    draw();

    const limit = setTimeout(() => rec.state !== 'inactive' && rec.stop(), (v.duration * 2 + 20) * 1000);
    await new Promise<void>((res) => {
      v.addEventListener('ended', () => res(), { once: true });
      v.addEventListener('error', () => res(), { once: true });
      // když Safari přehrávání pozastaví (aplikace na pozadí), skončíme a použijeme originál
      v.addEventListener('pause', () => !v.ended && res(), { once: true });
    });
    const finished = v.ended;
    stopDraw = true;
    try {
      audioSrc?.stop();
    } catch {}
    if (rec.state !== 'inactive') rec.stop();
    await done;
    clearTimeout(limit);
    stream.getTracks().forEach((t) => t.stop());
    if (!finished) return null;

    const type = mime.split(';')[0];
    const out = new Blob(chunks, { type });
    if (!out.size || out.size >= origSize * 0.9) return null;
    opts.onProgress?.(1);
    return { uri: URL.createObjectURL(out), mimeType: type, size: out.size, thumbnailUri };
  } catch {
    return null;
  } finally {
    stopDraw = true;
    v.pause();
    v.removeAttribute('src');
    v.load();
    void ac?.close().catch(() => {});
  }
}
