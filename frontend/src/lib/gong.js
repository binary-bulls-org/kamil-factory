/** A soft synthesised bowl/gong sound. No audio files needed. */

let context = null;

function getContext() {
  const Ctor = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  return context;
}

/** Call from a click handler so browsers allow sound later. */
export function unlockAudio() {
  const ctx = getContext();
  if (ctx && ctx.state === "suspended") ctx.resume();
}

const PARTIALS = [
  { ratio: 1, gain: 0.5, decay: 4.5 },
  { ratio: 2.76, gain: 0.22, decay: 2.8 },
  { ratio: 5.4, gain: 0.1, decay: 1.6 },
  { ratio: 8.93, gain: 0.05, decay: 0.9 },
];

export function playGong({ frequency = 196, volume = 0.6 } = {}) {
  const ctx = getContext();
  if (!ctx) return false;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  for (const partial of PARTIALS) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency * partial.ratio;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(partial.gain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + partial.decay + 0.1);
  }
  return true;
}
