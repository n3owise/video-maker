// Topic -> script.json, using a local LLM.
// By default starts llama.cpp with the model in models/. On the VM, set
// LLM_URL (e.g. http://localhost:11434/v1 for Ollama) and LLM_MODEL instead.
import { spawn } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";

export const ICONS = ["battery", "sun", "moon", "refresh", "wifi", "bell", "lock", "clock", "phone", "bolt", "star", "heart"];
const scene = (extra = {}, req = []) => ({
  type: "object", additionalProperties: false, required: ["title", "say", ...req],
  properties: { title: { type: "string", maxLength: 22 }, say: { type: "string", maxLength: 130 }, ...extra },
});
const icon = { icon: { type: "string", enum: ICONS } };
const schema = {
  type: "object", additionalProperties: false, required: ["hook", "tips", "outro"],
  properties: {
    hook: scene(icon, ["icon"]),
    tips: { type: "array", minItems: 3, maxItems: 3, items: scene(icon, ["icon"]) },
    outro: scene(),
  },
};

export async function writeScript(topic, points, outFile) {
  let base = process.env.LLM_URL, server;
  if (!base) {
    const model = readdirSync("models").find((f) => f.endsWith(".gguf"));
    if (!model) throw new Error("No .gguf model in models/");
    const port = 8791;
    server = spawn("llama-server", ["-m", `models/${model}`, "--host", "127.0.0.1", "--port", String(port), "-c", "4096"], { stdio: "ignore" });
    server.on("error", (e) => { console.error(e.message); process.exit(1); });
    base = `http://127.0.0.1:${port}/v1`;
    let up = false;
    for (let i = 0; i < 90 && !up; i++) {
      up = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false);
      if (!up) await new Promise((r) => setTimeout(r, 1000));
    }
    if (!up) { server.kill(); throw new Error("LLM did not start"); }
  }
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.LLM_MODEL ?? "local", temperature: 0.4, max_tokens: 700,
        chat_template_kwargs: { enable_thinking: false },
        response_format: { type: "json_schema", json_schema: { name: "script", strict: true, schema } },
        messages: [
          { role: "system", content: `You write voiceover scripts for 20-second vertical videos. Plain spoken English, accurate, no hype, no emoji, no hashtags.
"title" is on-screen text: 2 to 4 words, no full stop. "say" is the spoken line: one or two short sentences, 8 to 16 words.
hook: a question or problem the viewer recognises. tips: use the three key points you are given, in order, one per tip. Reword them naturally but add no new facts, reasons or claims. Do not number them. outro: a short friendly sign-off.
"icon" must suit the scene.
Style example, for the topic "sleep better": hook title "Still awake at 2 am?", say "Still awake at two in the morning? Three small changes can help."; tip title "Cool your room", say "Keep your bedroom cool. Your body sleeps better when it isn't hot."; outro title "Sleep well tonight", say "Pick one and try it tonight. Sleep well."` },
          { role: "user", content: `Topic: ${topic}\nKey points:\n${points.map((p) => `- ${p}`).join("\n")}` },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM error ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const s = JSON.parse(data.choices[0].message.content);
    const out = { topic, scenes: [{ kind: "hook", ...s.hook }, ...s.tips.map((t) => ({ kind: "tip", ...t })), { kind: "outro", ...s.outro }] };
    writeFileSync(outFile, JSON.stringify(out, null, 2));
    if (data.timings) console.log(`  LLM speed: ${data.timings.predicted_per_second.toFixed(1)} tokens/s`);
    return out;
  } finally { server?.kill(); }
}
