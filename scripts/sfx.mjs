// Synthesises whoosh, pop and a soft music bed, so there is nothing to license.
import { mkdirSync, writeFileSync } from "node:fs";
const SR = 44100;
const save = (name, sec, fn) => {
  const n = Math.floor(sec * SR), b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, fn(i / SR, i))) * 32000), 44 + i * 2);
  writeFileSync(`public/sfx/${name}.wav`, b);
};
mkdirSync("public/sfx", { recursive: true });
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
let lp = 0;
save("whoosh", 0.45, (t) => { const e = Math.sin(Math.PI * t / 0.45) ** 2; lp += (0.04 + 0.22 * e) * (rnd() - lp); return lp * e * 0.9; });
let ph = 0;
save("pop", 0.16, (t) => { ph += 2 * Math.PI * (220 + 620 * Math.exp(-t * 45)) / SR; return Math.sin(ph) * Math.exp(-t * 32) * 0.7; });
const chords = [[110, 220, 277.18, 329.63], [92.5, 185, 220, 277.18], [73.42, 146.83, 220, 293.66], [82.41, 164.81, 207.65, 246.94]];
save("bed", 48, (t) => {
  const bar = 3, c = chords[Math.floor(t / bar) % 4], u = t % bar, env = Math.min(1, u / 0.25, (bar - u) / 0.25);
  let s = 0; for (const f of c) s += Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.003 * t);
  const beat = t % 0.75, kick = Math.sin(2 * Math.PI * 52 * beat) * Math.exp(-beat * 14);
  const p = t % 0.375, note = c[1 + Math.floor(t / 0.375) % 3] * 2, pluck = Math.sin(2 * Math.PI * note * p) * Math.exp(-p * 11);
  return s * 0.05 * env + kick * 0.3 + pluck * 0.13;
});
