// A local LLM behind llama-server, or any OpenAI-compatible LLM_URL.
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";

export async function withLLM(fn) {
  let base = process.env.LLM_URL, server;
  if (!base) {
    const model = readdirSync("models").find((f) => f.endsWith(".gguf"));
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
  try { return await fn((system, user, schema, opts) => ask(base, system, user, schema, opts)); } finally { server?.kill(); }
}

// Streams, because a slow CPU can take longer than fetch's 5-minute limit to finish.
async function ask(base, system, user, schema, { temperature = 0.3, max = 1800 } = {}) {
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
  console.log(`  LLM: ${n} tokens in ${((Date.now() - t) / 1000).toFixed(0)}s`);
  return JSON.parse(text);
}
