// The writer. With GEMINI_API_KEY it uses Gemini's free models, one after another if a
// limit is reached; otherwise, or if they all fail, a local model behind llama-server.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { availableParallelism } from "node:os";

const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELS = (process.env.GEMINI_MODELS || "gemini-4-hydrogen,gemini-3.8-flash,gemini-3.5-flash-lite").split(",");

export async function withLLM(fn) {
  if (process.env.GEMINI_API_KEY) {
    try { return await fn(gemini); } catch (e) {
      console.log(`  Gemini did not work out (${e.message.slice(0, 300)}); using the local model`);
    }
  }
  return withLocal(fn);
}

/** Our schemas are too big for Gemini to enforce, so it reads this short form and the caller checks the result. */
function simple(s) {
  if (Array.isArray(s)) return s.map(simple);
  if (!s || typeof s !== "object") return s;
  if ("const" in s) return { type: "string", enum: [s.const] };
  if (s.enum?.length > 50) return { type: "string", description: "one name from the PICTURES list, spelled exactly the same" };
  const { pattern, minLength, maxLength, ...rest } = s;
  const max = maxLength ?? pattern?.match(/\{\d+,(\d+)\}/)?.[1];
  const out = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, k === "properties" ? Object.fromEntries(Object.entries(v).map(([n, p]) => [n, simple(p)])) : typeof v === "object" ? simple(v) : v]));
  if (max) out.description = `at most ${max} characters`;
  return out;
}

const spent = new Set(); // models that hit a limit in this run
const slow = new Set(); // models that gave no answer in time: asked last from then on
let giveUp = 0; // when to stop trying Gemini and use the local model
async function gemini(system, user, schema, { temperature = 0.3 } = {}) {
  const errors = [], shape = `\n\nAnswer with one JSON object that fits this JSON Schema:\n${JSON.stringify(simple(schema))}`;
  giveUp ||= Date.now() + Number(process.env.GEMINI_MAX_MS || 300000);
  for (const pause of [0, 15, 30, 60]) { // free models are often busy for a moment: try each, then wait
    if (pause && MODELS.every((m) => spent.has(m))) break;
    if (pause) await new Promise((r) => setTimeout(r, pause * 1000));
    for (const model of [...MODELS].sort((a, b) => slow.has(a) - slow.has(b))) {
      if (spent.has(model)) continue;
      if (Date.now() > giveUp) throw new Error("busy for too long");
      const t = Date.now();
      const res = await fetch(`${GEMINI}/${model}:generateContent`, {
        method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, signal: AbortSignal.timeout(70000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system + shape }] }, contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature, maxOutputTokens: 16000, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "medium" } },
        }),
      }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
      const took = ((Date.now() - t) / 1000).toFixed(0);
      if (res.ok) {
        const d = await res.json(), u = d.usageMetadata ?? {}, text = (d.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
        console.log(`  ${model}: ${u.promptTokenCount} tokens in, ${u.candidatesTokenCount} out, ${u.thoughtsTokenCount ?? 0} thinking, ${took}s`);
        try { return JSON.parse(text); } catch { errors.push(`${model}: unreadable answer (${d.candidates?.[0]?.finishReason})`); continue; }
      }
      const why = (await res.text()).replace(/\s+/g, " ");
      console.log(`  ${model}: ${res.status || "no answer"} after ${took}s ${res.status === 503 ? "(busy)" : why.slice(0, 700)}`);
      errors.push(`${model}: ${res.status}`);
      if (!res.status) slow.add(model);
      if (res.status >= 400 && res.status < 500) spent.add(model);
    }
  }
  throw new Error(errors.join(", ") || "all models are at their limit");
}

async function withLocal(fn) {
  let base = process.env.LLM_URL, server;
  if (!base) {
    const find = () => existsSync("models") && readdirSync("models").find((f) => f.endsWith(".gguf"));
    if (!find() && process.env.LLM_REPO) { // on GitHub: fetched only when it is needed
      const { LLM_FILE: f, LLM_REPO: repo, LLM_SHA256: sum } = process.env;
      mkdirSync("models", { recursive: true });
      execFileSync("bash", ["-c", 'set -e; curl -fsSL --retry 3 -o "models/$0.part" "$1/$0"; echo "$2  models/$0.part" | sha256sum -c -; mv "models/$0.part" "models/$0"', f, repo, sum], { stdio: "inherit" });
    }
    const model = find();
    if (!model) throw new Error("No .gguf model in models/");
    const port = 8791, n = availableParallelism();
    // Writing is quickest on the real cores, reading the prompt on all of them (measured on GitHub).
    const threads = process.platform === "linux" ? ["-t", String(Math.max(1, n / 2)), "-tb", String(n)] : [];
    server = spawn("llama-server", ["-m", `models/${model}`, "--host", "127.0.0.1", "--port", String(port), "-c", "12288", "-np", "1", ...threads], { stdio: "ignore" });
    let dead = false;
    server.on("error", () => { dead = true; }); server.on("exit", () => { dead = true; });
    base = `http://127.0.0.1:${port}/v1`;
    let up = false;
    for (let i = 0; i < 180 && !up && !dead; i++) {
      up = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false);
      if (!up) await new Promise((r) => setTimeout(r, 1000));
    }
    if (!up) { server.kill(); throw new Error("LLM did not start"); }
  }
  try { return await fn((system, user, schema, opts) => local(base, system, user, schema, opts)); } finally { server?.kill(); }
}

// Streams, because a slow CPU can take longer than fetch's 5-minute limit to finish.
async function local(base, system, user, schema, { temperature = 0.3, max = 1800 } = {}) {
  const t = Date.now();
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.LLM_MODEL ?? "local", temperature, max_tokens: max, stream: true,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: "json_schema", json_schema: { name: "out", strict: true, schema } },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`LLM error ${res.status}: ${await res.text()}`);
  let text = "", buf = "", n = 0;
  const dec = new TextDecoder();
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split("\n"); buf = lines.pop();
    for (const l of lines) if (l.startsWith("data: {")) { const d = JSON.parse(l.slice(6)).choices?.[0]?.delta?.content; if (d) { text += d; n++; } }
  }
  console.log(`  local model: ${n} tokens in ${((Date.now() - t) / 1000).toFixed(0)}s`);
  return JSON.parse(text);
}
