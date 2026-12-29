// Synthesises every sound, so there is nothing to license.
import { mkdirSync, writeFileSync } from "node:fs";
const SR = 44100, TAU = Math.PI * 2;
const save = (name, x) => {
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round((v / (peak || 1)) * 29000), 44 + i * 2));
  writeFileSync(`public/sfx/${name}.wav`, b);
};
const make = (sec, fn) => Float32Array.from({ length: Math.floor(sec * SR) }, (_, i) => fn(i / SR));
mkdirSync("public/sfx", { recursive: true });
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const chirp = (f0, f1, k) => { let p = 0; return (t) => { p += (TAU * (f1 + (f0 - f1) * Math.exp(-t * k))) / SR; return Math.sin(p); }; };

let lp = 0, hp = 0;
save("whoosh", make(0.6, (t) => { const e = Math.sin(Math.PI * Math.min(1, t / 0.6)) ** 2; lp += (0.03 + 0.3 * e) * (rnd() - lp); hp += 0.01 * (lp - hp); return (lp - hp) * e; }));
const p1 = chirp(900, 300, 40); save("pop", make(0.18, (t) => p1(t) * Math.exp(-t * 28) * Math.min(1, t * 900)));
save("tick", make(0.05, (t) => (Math.sin(TAU * 2100 * t) + 0.4 * rnd()) * Math.exp(-t * 140)));
save("ding", make(1.3, (t) => [[1046.5, 1, 4], [1568, 0.55, 5], [2093, 0.35, 7], [3140, 0.12, 10]].reduce((s, [f, a, d]) => s + a * Math.sin(TAU * f * t) * Math.exp(-t * d), 0) * Math.min(1, t * 700)));
const p2 = chirp(170, 46, 22); save("hit", make(0.55, (t) => p2(t) * Math.exp(-t * 8) + 0.25 * rnd() * Math.exp(-t * 70)));

// Three seamless 8-bar loops at 100 BPM: marimba, soft bass, light drums.
const hz = (n) => 440 * 2 ** ((n - 69) / 12), beat = 0.6, bars = 8, len = Math.round(beat * 4 * bars * SR);
const beds = [
  { chords: [[48, 60, 64, 67, 71], [45, 57, 60, 64, 67], [53, 57, 60, 65, 69], [43, 59, 62, 67, 69]], riff: [1, 3, 2, 4, 3, 2, 4, 1] },
  { chords: [[50, 62, 65, 69, 72], [46, 58, 62, 65, 69], [53, 57, 60, 65, 69], [48, 60, 64, 67, 72]], riff: [1, 2, 4, 2, 3, 4, 2, 3] },
  { chords: [[45, 57, 60, 64, 71], [53, 57, 60, 65, 72], [48, 60, 64, 67, 71], [43, 59, 62, 67, 74]], riff: [4, 2, 3, 1, 4, 3, 2, 3] },
];
beds.forEach(({ chords, riff }, k) => {
  const x = new Float32Array(len);
  const add = (at, sec, fn) => { const s = Math.round(at * SR), n = Math.round(sec * SR); for (let i = 0; i < n; i++) x[(s + i) % len] += fn(i / SR); };
  for (let bar = 0; bar < bars; bar++) {
    const c = chords[bar % 4], t0 = bar * beat * 4;
    for (const n of c.slice(1)) { const f = hz(n); add(t0, beat * 4 + 0.5, (t) => 0.035 * (Math.sin(TAU * f * t) + Math.sin(TAU * f * 1.004 * t)) * Math.min(1, t / 0.4, (beat * 4 + 0.5 - t) / 0.5)); }
    for (const [b, o] of [[0, 0], [1.5, 0], [2.5, 7]]) { const f = hz(c[0] - 12 + o); add(t0 + b * beat, 0.7, (t) => 0.3 * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t)) * Math.exp(-t * 4.5) * Math.min(1, t * 200)); }
    riff.forEach((r, i) => { if (bar % 4 === 3 && i === 7) return; const f = hz(c[r] + 12), v = i % 2 ? 0.1 : 0.15; add(t0 + i * beat / 2 + (i % 2 ? 0.03 : 0), 0.7, (t) => v * (Math.sin(TAU * f * t) * Math.exp(-t * 7) + 0.3 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 22)) * Math.min(1, t * 900)); });
    for (const b of [0, 2]) { const s = chirp(130, 48, 30); add(t0 + b * beat, 0.35, (t) => 0.42 * s(t) * Math.exp(-t * 11)); }
    for (const b of [1, 3]) { let q = 0; add(t0 + b * beat, 0.15, (t) => { const r = rnd(); const h = r - q; q = r; return 0.09 * h * Math.exp(-t * 38); }); }
    for (let i = 0; i < 8; i++) { let q = 0; add(t0 + i * beat / 2, 0.05, (t) => { const r = rnd(); const h = r - q; q = r; return (i % 2 ? 0.05 : 0.025) * h * Math.exp(-t * 90); }); }
  }
  save(`bed-${k}`, x);
});
