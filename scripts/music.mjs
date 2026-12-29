// Makes three seamless 8-bar music loops at 116 BPM, so there is nothing to license.
import { writeFileSync } from "node:fs";
const SR = 44100, TAU = Math.PI * 2, beat = 60 / 116, bars = 8, len = Math.round(beat * 4 * bars * SR);
const save = (name, x) => {
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round((v / peak) * 29000), 44 + i * 2));
  writeFileSync(`public/sfx/${name}.wav`, b);
};
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const kick = (t) => Math.sin(TAU * (47 * t + (110 / 32) * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 9);
const beds = [
  { chords: [[45, 57, 60, 64, 69], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67]], riff: [1, 0, 3, 2, 0, 4, 3, 2, 1, 0, 3, 4, 0, 3, 2, 3] },
  { chords: [[50, 57, 62, 65, 69], [46, 58, 62, 65, 70], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67]], riff: [4, 0, 2, 0, 3, 2, 0, 1, 4, 0, 2, 3, 0, 4, 3, 2] },
  { chords: [[52, 59, 64, 67, 71], [48, 60, 64, 67, 72], [43, 59, 62, 67, 71], [50, 57, 62, 66, 69]], riff: [1, 2, 3, 0, 4, 0, 3, 2, 1, 2, 4, 0, 3, 0, 2, 4] },
];
beds.forEach(({ chords, riff }, k) => {
  const x = new Float32Array(len);
  const add = (at, sec, fn) => { const s = Math.round(at * SR), n = Math.round(sec * SR); for (let i = 0; i < n; i++) x[(s + i) % len] += fn(i / SR); };
  for (let bar = 0; bar < bars; bar++) {
    const c = chords[bar % 4], t0 = bar * beat * 4, last = bar % 4 === 3;
    for (const b of [0.5, 1.5, 2.5, 3.5]) for (const n of c.slice(1)) { const f = hz(n); add(t0 + b * beat, 0.3, (t) => 0.05 * (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t)) * Math.exp(-t * 9) * Math.min(1, t * 300)); }
    for (const b of [0, 0.75, 1.5, 2.5, 3.25]) { const f = hz(c[0] - 12); add(t0 + b * beat, 0.4, (t) => 0.3 * Math.tanh(2 * Math.sin(TAU * f * t)) * Math.exp(-t * 6) * Math.min(1, t * 300)); }
    riff.forEach((r, i) => { if (!r) return; const f = hz(c[r] + 12), v = i % 4 ? 0.1 : 0.15; add(t0 + (i * beat) / 4, 0.5, (t) => v * (Math.sin(TAU * f * t) * Math.exp(-t * 10) + 0.3 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 26)) * Math.min(1, t * 900)); });
    for (const b of last ? [0, 1, 2, 3, 3.5] : [0, 1, 2, 3]) add(t0 + b * beat, 0.35, (t) => 0.5 * kick(t));
    for (const b of [1, 3]) for (const d of [0, 0.011, 0.022]) { let q = 0; add(t0 + b * beat + d, 0.14, (t) => { const r = rnd(), h = r - 0.6 * q; q = r; return 0.1 * h * Math.exp(-t * (d > 0.02 ? 26 : 90)); }); }
    for (let i = 0; i < 16; i++) { let q = 0; add(t0 + (i * beat) / 4, 0.05, (t) => { const r = rnd(), h = r - q; q = r; return (i % 4 === 2 ? 0.07 : 0.025) * h * Math.exp(-t * (i % 4 === 2 ? 45 : 110)); }); }
  }
  save(`bed-${k}`, x);
});
