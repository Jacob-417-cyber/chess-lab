type Kind = "move" | "capture" | "mate" | "wrong";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function playSound(kind: Kind) {
  const context = audio();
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
