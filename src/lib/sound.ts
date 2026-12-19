type Kind = "move" | "capture" | "mate" | "wrong";

const FILES: Record<Kind, string> = {
  move: "Move.mp3",
  capture: "Capture.mp3",
  wrong: "Error.mp3",
  mate: "GenericNotify.mp3",
};

const POOL_SIZE = 4;
const pools: Partial<Record<Kind, HTMLAudioElement[]>> = {};
const cursor: Record<Kind, number> = { move: 0, capture: 0, mate: 0, wrong: 0 };

let unlocked = false;
let primed = false;
let ctx: AudioContext | null = null;

function soundUrl(kind: Kind) {
  return `${import.meta.env.BASE_URL}sounds/${FILES[kind]}`;
}

function makeClip(kind: Kind) {
  const audio = new Audio(soundUrl(kind));
  audio.preload = "auto";
  audio.setAttribute("playsinline", "true");
  return audio;
}

function poolFor(kind: Kind) {
  const existing = pools[kind];
  if (existing) return existing;
  const pool = Array.from({ length: POOL_SIZE }, () => makeClip(kind));
  pools[kind] = pool;
  return pool;
}

function audioContext(): AudioContext | null {
  try {
    const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function fallbackTone(kind: Kind) {
  const context = audioContext();
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  let stopAt = now + 0.1;
  osc.connect(gain);
  gain.connect(context.destination);
  gain.gain.setValueAtTime(0.0001, now);
  if (kind === "move") {
    osc.frequency.setValueAtTime(540, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  } else if (kind === "capture") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    stopAt = now + 0.15;
  } else if (kind === "mate") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(659, now + 0.12);
    osc.frequency.setValueAtTime(784, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    stopAt = now + 0.42;
  } else {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, now);
    gain.gain.exponentialRampToValueAtTime(0.03, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    stopAt = now + 0.17;
  }
  osc.start(now);
  osc.stop(stopAt);
}

function unlockClip(audio: HTMLAudioElement) {
  const previousMuted = audio.muted;
  audio.muted = true;
  const play = audio.play();
  const restore = () => {
    audio.pause();
    audio.currentTime = 0;
    audio.muted = previousMuted;
  };
  if (play) void play.then(restore).catch(() => {
    audio.muted = previousMuted;
  });
  else restore();
}

export function primeSounds() {
  if (typeof window === "undefined" || primed) return;
  primed = true;
  (Object.keys(FILES) as Kind[]).forEach((kind) => {
    poolFor(kind).forEach((clip) => clip.load());
  });
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    audioContext();
    (Object.keys(FILES) as Kind[]).forEach((kind) => unlockClip(makeClip(kind)));
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("touchstart", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
}

export function playSound(kind: Kind) {
  if (typeof window === "undefined") return;
  primeSounds();
  try {
    const pool = poolFor(kind);
    const audio = pool[cursor[kind] % pool.length];
    cursor[kind] += 1;
    audio.pause();
    audio.currentTime = 0;
    audio.muted = false;
    const play = audio.play();
    if (play) {
      void play.catch(() => {
        fallbackTone(kind);
      });
    }
  } catch {
    fallbackTone(kind);
  }
}
