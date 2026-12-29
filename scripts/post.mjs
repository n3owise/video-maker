// Posts one approved video to YouTube Shorts and Instagram Reels.
//   node scripts/post.mjs <folder with post.json and the .mp4> <id>   post it; posted.txt remembers what is done
//   node scripts/post.mjs check                                       sign in to both and post nothing
//   node scripts/post.mjs refresh                                     keep the Instagram token alive (it lasts 60 days)
// Secrets: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, IG_TOKEN, STATE_KEY. Logs are public: never print them.
import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const env = process.env, YT_CHANNEL = "UCAqVzyf1p5WZMbM-GZYJzUA", IG_NAME = "mr.finance.guru";
const IG = env.IG_API ?? "https://graph.instagram.com/v27.0", FB = env.FB_API ?? "https://graph.facebook.com/v27.0", G = env.GOOGLE_API ?? "https://www.googleapis.com", OAUTH = env.GOOGLE_OAUTH ?? "https://oauth2.googleapis.com/token";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Errors name the step and the platform's own short reason, never the request, which holds the token. */
async function call(step, url, opt = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(300000), ...opt }).catch(() => { throw new Error(`${step}: no answer`); });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${step}: ${res.status} ${String(d.error?.errors?.[0]?.reason ?? d.error?.message ?? d.error_description ?? d.error ?? "").slice(0, 200)}`);
  return { d, res };
}

// ---- YouTube
async function ytAuth() {
  const { d: t } = await call("YouTube sign-in", OAUTH, { method: "POST", body: new URLSearchParams({ client_id: env.YT_CLIENT_ID, client_secret: env.YT_CLIENT_SECRET, refresh_token: env.YT_REFRESH_TOKEN, grant_type: "refresh_token" }) });
  const auth = { authorization: `Bearer ${t.access_token}` };
  const { d: me } = await call("YouTube channel", `${G}/youtube/v3/channels?part=id&mine=true`, { headers: auth });
  if (me.items?.[0]?.id !== YT_CHANNEL) throw new Error("YouTube: signed in to a different channel, so nothing was posted");
  return auth;
}
export async function youtube(file, post) {
  const auth = await ytAuth();
  const body = readFileSync(file), clean = (s) => s.replace(/[<>]/g, "");
  const { res } = await call("YouTube start", `${G}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, {
    method: "POST", headers: { ...auth, "content-type": "application/json", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(body.length) },
    body: JSON.stringify({
      snippet: { title: clean(post.youtube_title).slice(0, 100), description: clean(post.youtube_description).slice(0, 4900), categoryId: "27", defaultLanguage: "hi", defaultAudioLanguage: "hi" },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
    }),
  });
  const { d } = await call("YouTube upload", res.headers.get("location"), { method: "PUT", headers: { ...auth, "content-type": "video/mp4" }, body });
  return `https://youtube.com/shorts/${d.id}`;
}

// ---- Instagram. The renewed token is kept in the repository, encrypted with STATE_KEY.
const STATE = "state/instagram.json", key = () => createHash("sha256").update(env.STATE_KEY).digest(), seed = () => createHash("sha256").update(`${env.STATE_KEY}:${env.IG_TOKEN}`).digest("hex");
export function loadToken() {
  if (!existsSync(STATE)) return { token: env.IG_TOKEN, at: 0 };
  const s = JSON.parse(readFileSync(STATE, "utf8"));
  if (s.seed !== seed()) return { token: env.IG_TOKEN, at: 0 }; // you saved a new IG_TOKEN
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(s.iv, "base64")); d.setAuthTag(Buffer.from(s.tag, "base64"));
  return { token: Buffer.concat([d.update(Buffer.from(s.data, "base64")), d.final()]).toString(), at: s.at };
}
export function saveToken(token) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv), data = Buffer.concat([c.update(token), c.final()]);
  mkdirSync("state", { recursive: true });
  writeFileSync(STATE, JSON.stringify({ seed: seed(), at: Date.now(), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") }) + "\n");
}
/** Instagram Login keys start with "IG" and need renewing. Unified Login keys do not, and use Facebook's address. */
const isOld = (token) => token.startsWith("IG");
async function igToken() {
  if (!isOld(env.IG_TOKEN)) return env.IG_TOKEN;
  const { token, at } = loadToken();
  if (Date.now() - at < 7 * 864e5) return token;
  try { // a token younger than a day cannot be renewed yet
    const { d } = await call("Instagram renew", `${IG.replace(/\/v[\d.]+$/, "")}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
    saveToken(d.access_token); return d.access_token;
  } catch (e) { console.log(`  ${e.message}`); return token; }
}
async function igAccount() {
  const token = await igToken(), headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const base = isOld(token) ? IG : FB;
  const { d: who } = await call("Instagram account", isOld(token) ? `${IG}/me?fields=user_id,username` : `${FB}/me/assigned_instagram_accounts?fields=id,username&limit=100`, { headers });
  const me = (who.data ?? [who]).find((a) => a.username === IG_NAME), user = me?.user_id ?? me?.id;
  if (!user) throw new Error("Instagram: signed in to a different account, so nothing was posted");
  return { base, headers, user };
}
export async function instagram(videoUrl, post, pause = 10000) {
  const { base, headers, user } = await igAccount();
  const { d: box } = await call("Instagram start", `${base}/${user}/media`, { method: "POST", headers, body: JSON.stringify({ media_type: "REELS", video_url: videoUrl, caption: post.instagram_caption.slice(0, 2200), share_to_feed: true, is_ai_generated: true }) });
  for (let i = 0; ; i++) {
    const { d } = await call("Instagram check", `${base}/${box.id}?fields=status_code,status`, { headers });
    if (d.status_code === "FINISHED") break;
    if (d.status_code === "ERROR" || d.status_code === "EXPIRED" || i > 40) throw new Error(`Instagram could not use the video: ${String(d.status ?? d.status_code).slice(0, 200)}`);
    await wait(pause);
  }
  const { d: done } = await call("Instagram publish", `${base}/${user}/media_publish`, { method: "POST", headers, body: JSON.stringify({ creation_id: box.id }) });
  const link = await call("Instagram link", `${base}/${done.id}?fields=permalink`, { headers }).catch(() => null);
  return link?.d.permalink ?? `https://www.instagram.com/${IG_NAME}/`;
}

/** Instagram fetches the video itself, so it gets a public address for a few minutes: a GitHub release, then removed. */
async function withPublicUrl(file, id, fn) {
  const tag = `post-${id}`, gh = (...a) => execFileSync("gh", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const drop = () => { try { gh("release", "delete", tag, "--yes", "--cleanup-tag"); } catch {} };
  drop();
  try { gh("release", "create", tag, file, "--prerelease", "--title", "Temporary", "--notes", "Removed after posting"); return await fn(JSON.parse(gh("release", "view", tag, "--json", "assets")).assets[0].url); } finally { drop(); }
}

const LOG = "posted.txt";
const before = (id, where) => existsSync(LOG) && readFileSync(LOG, "utf8").split("\n").find((l) => l.startsWith(`${id} ${where} `))?.split(" ")[2];
async function main(dir, id) {
  const all = readdirSync(dir, { recursive: true }), at = (end) => `${dir}/${all.find((f) => f.endsWith(end))}`; // GitHub keeps the job folder
  const file = at(".mp4"), post = JSON.parse(readFileSync(at("post.json"), "utf8")), lines = [];
  let failed = false;
  for (const [where, ready, go] of [
    ["YouTube", env.YT_REFRESH_TOKEN, () => youtube(file, post)],
    ["Instagram", env.IG_TOKEN && env.STATE_KEY, () => withPublicUrl(file, id, (url) => instagram(url, post))],
  ]) {
    const old = before(id, where);
    if (old) { lines.push(`✅ ${where}: ${old}`); continue; }
    if (!ready) { lines.push(`⏳ ${where}: not connected yet`); continue; }
    try { const url = await go(); appendFileSync(LOG, `${id} ${where} ${url}\n`); lines.push(`✅ ${where}: ${url}`); } catch (e) { failed = true; lines.push(`❌ ${where}: ${e.message}`); }
  }
  const text = lines.join("\n"); console.log(text);
  writeFileSync(`${dir}/result.txt`, text);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `failed=${failed}\n`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [a, id] = process.argv.slice(2);
  if (a === "check") {
    for (const [where, go] of [["YouTube", ytAuth], ["Instagram", igAccount]]) await go().then(() => console.log(`✅ ${where}: signed in to the right account`), (e) => { console.log(`❌ ${e.message}`); process.exitCode = 1; });
  } else if (a === "refresh") { if (env.IG_TOKEN && env.STATE_KEY) await igToken(); } else await main(a, id);
}
