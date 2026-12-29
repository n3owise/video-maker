// npm run make                     take the next topic from topics.txt
// npm run make -- "topic"          make this topic instead (facts optional: "topic | fact ; fact ; fact")
//   add --script to stop after the script, so you can check and edit it
// npm run make -- --resume <job>   carry on from an edited script
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, globSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { writeScript } from "./1-script.mjs";
import { canUpload, upload } from "./3-upload.mjs";
import { svg } from "./pictures.mjs";

const args = process.argv.slice(2), r = args.indexOf("--resume");
const run = (cmd, a) => execFileSync(cmd, a, { stdio: "inherit" });
const step = async (name, fn) => { console.log(`> ${name}`); const t = Date.now(); const out = await fn(); console.log(`  done in ${((Date.now() - t) / 1000).toFixed(1)}s`); return out; };

let job = r >= 0 ? args[r + 1] : undefined;
if (!job) {
  const topic = args.find((a) => !a.startsWith("--")) ?? execFileSync("node", ["scripts/queue.mjs", "next"], { encoding: "utf8" });
  if (!topic) { console.error("topics.txt has no topics left"); process.exit(1); }
  console.log(`Topic: ${topic}`);
  mkdirSync("out", { recursive: true });
  const { file } = await step("Finding facts and writing the script", () => writeScript(topic, "out/script.tmp"));
  job = `${new Date().toISOString().slice(0, 10)}-${file}`;
  for (let n = 2, base = job; existsSync(`out/${job}`); n++) job = `${base}-${n}`;
  mkdirSync(`out/${job}`); renameSync("out/script.tmp", `out/${job}/script.json`);
}
const dir = `out/${job}`, pub = `public/jobs/${job}`, props = `${pub}/props.json`;
mkdirSync(pub, { recursive: true });
const { scenes, post } = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
for (const s of scenes) { console.log(`  [${s.type}] ${s.headline ?? s.title ?? "Myth / Sach"}${s.value ? ` (${s.value} ${s.unit})` : ""}`); for (const l of s.items ?? [s]) console.log(`     ${l.say}`); }
if (args.includes("--script")) { console.log(`Edit ${dir}/script.json, then: npm run make -- --resume ${job}`); process.exit(0); }

await step("Voice", () => run(".venv/bin/python", ["scripts/2-voice.py", `${dir}/script.json`, pub, props]));
const p = JSON.parse(readFileSync(props, "utf8"));
p.seed = [...p.topic].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7);
p.pictures = Object.fromEntries(p.scenes.flatMap((s) => [s, ...(s.items ?? [])]).flatMap((l) => ["rupee-coin", "piggy-bank", "shopping-cart", l.picture, l.detail, l.from_picture, l.to_picture]).filter(Boolean).map((n) => [n, svg(n)]));
writeFileSync(props, JSON.stringify(p));

const video = `${dir}/${job}.mp4`;
// Reuse a browser already on this Mac if there is one; otherwise Remotion fetches its own.
const shell = process.env.BROWSER_PATH ?? globSync(`${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell`).sort().at(-1);
const render = ["npx", "remotion", "render", "src/index.ts", "Short", video, `--props=${JSON.stringify({ job })}`, "--codec=h264", "--crf=22", `--concurrency=${process.platform === "darwin" ? "50%" : "100%"}`, "--log=error", ...(shell ? [`--browser-executable=${shell}`] : [])];
if (process.platform === "darwin") render.unshift("caffeinate", "-i"); // stop the Mac idling to sleep mid-render
await step("Making the video", () => run(render[0], render.slice(1)));
if (post) {
  const text = `YOUTUBE TITLE\n${post.youtube_title}\n\nYOUTUBE DESCRIPTION\n${post.youtube_description}\n\nINSTAGRAM CAPTION\n${post.instagram_caption}\n`;
  writeFileSync(`${dir}/${job}.txt`, text); console.log(text);
  // What Telegram shows and scripts/post.mjs posts.
  writeFileSync(`${dir}/post.json`, JSON.stringify({ ...post, script: scenes.flatMap((s) => (s.items ?? [s]).map((l) => l.say)).filter(Boolean) }, null, 2));
}
console.log(`  ${video} (${(statSync(video).size / 1e6).toFixed(1)} MB)`);

if (args.includes("--no-upload")) console.log("  Not uploaded (--no-upload)");
else if (canUpload()) await step("Uploading to Object Storage", async () => { await upload(video); if (post) await upload(`${dir}/${job}.txt`); });
else console.log("  Not uploaded: OCI_UPLOAD_URL is not set");
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `file=${job}.mp4\n`);
