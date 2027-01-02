// The Telegram side. Needs TELEGRAM_BOT_TOKEN, and TELEGRAM_CHAT_ID (the only chat it obeys).
//   node scripts/telegram.mjs poll                 read new messages and button taps
//   node scripts/telegram.mjs send <video> <post.json> <run id> [true]    send a finished video with buttons (true: it is being posted already)
//   node scripts/telegram.mjs posted <result> <run id> <failed>    say where it was posted
//   node scripts/telegram.mjs say "<message>"
//   node scripts/telegram.mjs link <code> <file>   write the chat id of whoever sent "/start <code>" to a file
// Logs are public: never print messages, names, chat ids or the token.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

const { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: OWNER, GITHUB_REPOSITORY: REPO } = process.env;
async function tg(method, body) {
  const form = body instanceof FormData;
  let res;
  for (let i = 1; !res; i++) {
    try {
      res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: "POST", ...(form ? { body } : { body: JSON.stringify(body ?? {}), headers: { "content-type": "application/json" } }), signal: AbortSignal.timeout(120000) });
    } catch (e) {
      // The connection sometimes drops for a moment. After a timeout the message may have arrived, so do not send it twice.
      const why = e.cause?.code ?? e.name;
      if (i === 5 || e.name === "TimeoutError") throw new Error(`Telegram ${method}: no answer (${why})`);
      console.log(`  Telegram ${method}: no connection (${why}), trying again`);
      await new Promise((r) => setTimeout(r, i * (Number(process.env.TG_WAIT) || 3000)));
    }
  }
  const d = await res.json().catch(() => ({}));
  if (!d.ok) throw new Error(`Telegram ${method}: error ${d.error_code ?? res.status}`);
  return d.result;
}
const say = (text, extra = {}) => tg("sendMessage", { chat_id: OWNER, text, ...extra });
const topics = () => readFileSync("topics.txt", "utf8").split(/\r?\n/).filter((r) => r.trim() && !r.startsWith("#"));
const names = () => topics().map((t, i) => `${i + 1}. ${t.split("|")[0].trim()}`).join("\n");
const dispatch = (file, inputs) => execFileSync("gh", ["workflow", "run", file, "-R", REPO, "--json"], { input: JSON.stringify(inputs), stdio: ["pipe", "ignore", "inherit"] });

const choice = (run) => ({ inline_keyboard: [[{ text: "✅ OK, post it", callback_data: `ok:${run}` }, { text: "❌ Skip", callback_data: `skip:${run}` }]] });

const HELP = "Send me a topic and I will make a video about it (usually 3 to 10 minutes, up to 25 when the free AI is busy). I look for messages about every 10 minutes, sometimes later.\n\nFor exact facts, add them after a |\nExample: PPF kya hai | fact one ; fact two\n\n/next  make the next topic from the list\n/list  show the list\n/add <topic>  add to the list without making it now";

/** What one message asks for. */
export function read(text = "") {
  const t = text.trim(), [, cmd, rest] = t.match(/^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/) ?? [];
  const clean = (x) => x.replace(/\s+/g, " ").trim().slice(0, 1500);
  if (!cmd) return clean(t).length < 4 ? { do: "help" } : { do: "make", topic: clean(t) };
  if (cmd === "next" || cmd === "list") return { do: cmd };
  if (cmd === "add" && clean(rest).length >= 4) return { do: "add", topic: clean(rest) };
  return { do: "help" };
}

async function poll() {
  const updates = await tg("getUpdates", { timeout: 0, allowed_updates: ["message", "callback_query"] });
  // Confirm first: a message that breaks something must not come back every ten minutes.
  if (updates.length) await tg("getUpdates", { offset: updates.at(-1).update_id + 1, timeout: 0 });
  const approved = new Set(); // two taps, one post
  let added = false, making = 0;
  for (const u of updates) {
    const from = u.message?.chat ?? u.callback_query?.message?.chat;
    if (String(from?.id) !== OWNER || from.type !== "private") continue; // strangers get no answer
    if (u.callback_query) {
      const q = u.callback_query, id = q.data?.match(/^ok:(\d+)$/)?.[1], ok = Boolean(id);
      const [, what, run] = q.data?.match(/^(skip|undo):(\d+)$/) ?? [];
      if (!ok && !what && q.data !== "skip") continue;
      await tg("answerCallbackQuery", { callback_query_id: q.id }).catch(() => {}); // too old after a while
      await tg("editMessageReplyMarkup", { chat_id: OWNER, message_id: q.message.message_id, reply_markup: what === "undo" ? choice(run) : { inline_keyboard: [[{ text: ok ? "✅ Approved" : "❌ Skipped", callback_data: "none" }, ...(run ? [{ text: "↩️ Undo", callback_data: `undo:${run}` }] : [])]] } }).catch(() => {});
      if (ok && !approved.has(id)) { approved.add(id); dispatch("post.yml", { run_id: id }); await say("Approved. Posting it now, I will send you the links."); }
      continue;
    }
    if (!u.message.text) { await say(HELP); continue; }
    const a = read(u.message.text);
    if (a.do === "help") await say(HELP);
    if (a.do === "list") await say(names() || "The list is empty.");
    if (a.do === "add") { appendFileSync("topics.txt", `${a.topic}\n`); added = true; await say(`Added: ${a.topic.split("|")[0].trim()}`); }
    if (a.do === "make" || a.do === "next") {
      if (making++) { await say("One video at a time, please. Send this again when the first one arrives, or use /add."); continue; }
      if (a.do === "next" && !topics().length) { await say("The list is empty. Send me a topic."); continue; }
      dispatch("make-video.yml", a.topic ? { topic: a.topic } : {});
      await say(`Making it now: ${(a.topic ?? topics()[0]).split("|")[0].trim()}\nYou will get it here, usually in 3 to 10 minutes, or up to 25 when the free AI is busy.`);
    }
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `added=${added}\n`);
  console.log(`${updates.length} updates`);
}

async function send(video, postFile, run, auto) {
  const p = JSON.parse(readFileSync(postFile, "utf8")), f = new FormData();
  await say(`Script:\n\n${p.script.join("\n")}`.slice(0, 4000));
  await say(`YouTube description:\n\n${p.youtube_description}`.slice(0, 4000));
  await say(`Instagram caption:\n\n${p.instagram_caption}`.slice(0, 4000));
  if (p.warnings?.length) await say(`⚠️ Please check these before you post:\n\n${p.warnings.map((w) => `- ${w}`).join("\n")}`.slice(0, 4000));
  f.set("chat_id", OWNER); f.set("caption", `${p.youtube_title}\n\n${auto === "true" ? "The fact check found no problems, so this is being posted now. The links come next." : "Check the facts. OK posts it publicly on YouTube and Instagram."}`.slice(0, 1000));
  f.set("supports_streaming", "true"); f.set("width", "1080"); f.set("height", "1920");
  if (auto !== "true") f.set("reply_markup", JSON.stringify(choice(run)));
  f.set("video", new Blob([readFileSync(video)], { type: "video/mp4" }), basename(video)); // bots may send up to 50 MB
  await tg("sendVideo", f);
  console.log("  sent to Telegram");
}

async function posted(file, run, failed) {
  const text = existsSync(file) ? readFileSync(file, "utf8") : "❌ Posting did not work: the video could not be fetched. Videos are kept for 14 days.";
  const again = failed !== "false" || text.includes("⏳");
  await say(text, again ? { reply_markup: { inline_keyboard: [[{ text: "🔁 Try again", callback_data: `ok:${run}` }]] } } : {});
}

async function link(code, file) {
  const hit = (await tg("getUpdates", { timeout: 25, allowed_updates: ["message", "callback_query"] })).find((u) => u.message?.chat.type === "private" && u.message.text?.trim() === `/start ${code}`);
  if (!hit) throw new Error("No /start with this code yet");
  writeFileSync(file, String(hit.message.chat.id));
  await tg("sendMessage", { chat_id: hit.message.chat.id, text: `Connected. From now on I obey only this chat.\n\n${HELP}` });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, ...a] = process.argv.slice(2);
  if (!TOKEN) { console.log("Telegram is not set up"); process.exit(0); }
  if (cmd !== "link" && !OWNER) { console.log("No Telegram chat is linked yet"); process.exit(0); }
  await { poll, send, posted, say, link }[cmd](...a);
}
