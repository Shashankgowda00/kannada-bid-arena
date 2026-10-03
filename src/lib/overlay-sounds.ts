/** Synthesized broadcast cues (no audio files needed). Browser-only. */
let ctx: AudioContext | null = null;
let masterVolume = 0.8;

export function setCueVolume(v: number) {
  masterVolume = Math.min(1, Math.max(0, v));
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain = 0.25) {
  gain *= masterVolume;
  if (!ctx) ctx = new AudioContext();
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function playCue(kind: "bid" | "sold" | "unsold") {
  try {
    if (kind === "bid") {
      tone(880, 0, 0.12, "triangle");
      tone(1320, 0.08, 0.15, "triangle", 0.18);
    } else if (kind === "sold") {
      tone(120, 0, 0.25, "square", 0.35); // hammer thud
      tone(523, 0.2, 0.2, "triangle");
      tone(659, 0.35, 0.2, "triangle");
      tone(784, 0.5, 0.45, "triangle");
    } else {
      tone(392, 0, 0.3, "sawtooth", 0.15);
      tone(262, 0.28, 0.5, "sawtooth", 0.15);
    }
  } catch {
    /* audio unavailable */
  }
}
