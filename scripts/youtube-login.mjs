// One time, on your Mac: node scripts/youtube-login.mjs
// You approve on Google's page; the keys go straight into this repository's GitHub secrets and are never shown.
// Needs the "Desktop app" client file (client_secret_….json) in Downloads.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";

const CHANNEL = "UCAqVzyf1p5WZMbM-GZYJzUA", dl = `${homedir()}/Downloads`;
const file = readdirSync(dl).filter((f) => /^client_secret_.*\.json$/.test(f)).map((f) => `${dl}/${f}`).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
if (!file) { console.error("No client_secret_….json in Downloads. Download it from Google Cloud first."); process.exit(1); }
const { client_id, client_secret } = JSON.parse(readFileSync(file, "utf8")).installed ?? {};
if (!client_id) { console.error("That file is not for a Desktop app."); process.exit(1); }

const state = randomBytes(16).toString("hex"), verifier = randomBytes(32).toString("base64url");
const server = createServer().listen(0, "127.0.0.1", () => {
  const redirect_uri = `http://127.0.0.1:${server.address().port}`;
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id, redirect_uri, response_type: "code", access_type: "offline", prompt: "consent select_account", state, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly" })}`;
  console.log(`Opening Google. Choose your new Gmail, then the MR. Finance Guru channel.\nIf nothing opens, open this address:\n${url}\n`);
  try { execFileSync("open", [url]); } catch {}
  server.on("request", async (req, res) => {
    const q = new URL(req.url, redirect_uri).searchParams;
    if (q.get("state") !== state) { res.writeHead(404).end(); return; }
    const end = (text, code) => { res.end(text); console.log(text); server.close(); setTimeout(() => process.exit(code), 300); };
    try {
      if (!q.get("code")) return end("Google did not give permission. Nothing was saved.", 1);
      const t = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ client_id, client_secret, code: q.get("code"), code_verifier: verifier, redirect_uri, grant_type: "authorization_code" }) }).then((r) => r.json());
      if (!t.refresh_token) return end("Google gave no lasting key. Please run this again.", 1);
      const me = await fetch("https://www.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true", { headers: { authorization: `Bearer ${t.access_token}` } }).then((r) => r.json());
      if (me.items?.[0]?.id !== CHANNEL) return end(`That is "${me.items?.[0]?.snippet.title ?? "no channel"}", not MR. Finance Guru. Nothing was saved. Run it again and choose the other channel.`, 1);
      for (const [name, input] of [["YT_CLIENT_ID", client_id], ["YT_CLIENT_SECRET", client_secret], ["YT_REFRESH_TOKEN", t.refresh_token]]) execFileSync("gh", ["secret", "set", name, "-R", "n3owise/video-maker"], { input, stdio: ["pipe", "ignore", "inherit"] });
      end("Connected to MR. Finance Guru. You can close this page.", 0);
    } catch (e) { end(`Something went wrong: ${e.message.slice(0, 100)}`, 1); }
  });
});
