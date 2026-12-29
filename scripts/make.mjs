// npm run make -- "topic" "point 1" "point 2" "point 3"   full run
//   add --script to stop after the script, so you can check and edit it
// The points carry the facts; the small LLM only does the wording.
// npm run make -- --resume <job>          carry on from an edited script
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, globSync } from "node:fs";
import { homedir } from "node:os";
import { writeScript } from "./1-script.mjs";
import { canUpload, upload } from "./3-upload.mjs";

const args = process.argv.slice(2), resume = args.indexOf("--resume");
const [topic, ...points] = args.filter((a) => !a.startsWith("--"));
if (!topic || (resume < 0 && points.length !== 3)) { console.error('Usage: npm run make -- "topic" "point 1" "point 2" "point 3" [--script]'); process.exit(1); }
const job = resume >= 0 ? args[resume + 1] : `${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}-${Date.now().toString(36)}`;
const dir = `out/${job}`, pub = `public/jobs/${job}`;
mkdirSync(dir, { recursive: true }); mkdirSync(pub, { recursive: true });
const run = (cmd, a) => execFileSync(cmd, a, { stdio: "inherit" });
const step = async (name, fn) => { console.log(`> ${name}`); const t = Date.now(); const r = await fn(); console.log(`  done in ${((Date.now() - t) / 1000).toFixed(1)}s`); return r; };

if (resume < 0) await step("Writing script", () => writeScript(topic, points, `${dir}/script.json`));
for (const s of JSON.parse(readFileSync(`${dir}/script.json`)).scenes) console.log(`  [${s.title}] ${s.say}`);
if (args.includes("--script")) { console.log(`Edit ${dir}/script.json, then: npm run make -- --resume ${job}`); process.exit(0); }

if (!existsSync("public/sfx/bed.wav")) run("node", ["scripts/sfx.mjs"]);
await step("Voice and captions", () => run(".venv/bin/python", ["scripts/2-voice.py", `${dir}/script.json`, pub, `${pub}/props.json`]));
const video = `${dir}/${job}.mp4`;
// Reuse a browser already on this Mac if there is one; otherwise Remotion fetches its own.
const shell = process.env.BROWSER_PATH ?? globSync(`${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell`).sort().at(-1);
const render = ["npx", "remotion", "render", "src/index.ts", "Short", video, `--props=${JSON.stringify({ job })}`, "--codec=h264", "--crf=25", "--log=error", ...(shell ? [`--browser-executable=${shell}`] : [])];
if (process.platform === "darwin") render.unshift("caffeinate", "-i"); // stop the Mac idling to sleep mid-render
await step("Rendering", () => run(render[0], render.slice(1)));
console.log(`  ${video} (${(statSync(video).size / 1e6).toFixed(1)} MB)`);

if (canUpload()) await step("Uploading to Object Storage", () => upload(video));
else console.log("  Not uploaded: OCI_UPLOAD_URL is not set");
