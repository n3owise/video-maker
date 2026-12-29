// Topic -> script.json. Facts come from Wikipedia (or from you), each backed by
// a quote that is checked against the source; the Hindi is written only from those.
import { writeFileSync } from "node:fs";
import { withLLM } from "./llm.mjs";
import { PICTURES } from "./pictures.mjs";

const str = (maxLength, minLength = 1) => ({ type: "string", minLength, maxLength });
const obj = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const list = (items, min, max) => ({ type: "array", items, minItems: min, maxItems: max });
const picture = { type: "string", enum: PICTURES };
const motion = { type: "string", enum: ["float", "spin", "pulse", "shake", "rise", "swing"] };
const say = str(170, 20), label = str(26, 2);

const planSchema = obj({ question: str(120), article: str(60), other_article: str(60), keywords: list(str(24), 4, 8), file_name: { type: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+){1,5}$" } });
const factSchema = obj({ answers_topic: { type: "boolean" }, facts: list(obj({ quote: str(260, 15), fact: str(200, 10) }), 4, 7) });
const scriptSchema = obj({
  hook: obj({ headline: str(30, 4), say, picture, motion }),
  scenes: list({ anyOf: [
    obj({ type: { const: "picture" }, label, say, picture, motion, detail: picture }),
    obj({ type: { const: "number" }, label, say, value: { type: "number" }, unit: str(16, 0), picture }),
    obj({ type: { const: "steps" }, label, items: list(obj({ label: str(18, 2), say: str(110, 12), picture }), 3, 3) }),
    obj({ type: { const: "compare" }, label, items: list(obj({ label: str(18, 2), say: str(110, 12), picture }), 2, 2) }),
  ] }, 4, 4),
  outro: obj({ headline: str(30, 4), say: str(120, 12) }),
});

const squash = (s) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const wiki = async (params) => {
  const u = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let i = 0; ; i++) {
    const r = await fetch(u, { headers: { "user-agent": "video-maker/1.0" } }).catch(() => null);
    if (r?.ok) return r.json();
    if (i === 3) throw new Error("Wikipedia did not answer");
    await new Promise((ok) => setTimeout(ok, 2000 * 2 ** i));
  }
};

/** The article intro plus the paragraphs that best match the keywords. */
async function research(plan) {
  const titles = [];
  for (const q of [plan.article, plan.other_article]) {
    const hit = (await wiki({ action: "query", list: "search", srsearch: q, srlimit: "1" })).query.search[0]?.title;
    if (hit && !titles.includes(hit)) titles.push(hit);
  }
  const words = [...plan.keywords, ...plan.question.split(/\s+/)].map(squash).filter((w) => w.length > 3);
  const parts = [];
  for (const [n, t] of titles.entries()) {
    const text = (await wiki({ action: "query", prop: "extracts", explaintext: "1", redirects: "1", titles: t })).query.pages[0]?.extract ?? "";
    const paras = text.split(/\n+/).filter((p) => p.length > 120 && !p.startsWith("="));
    const score = (p) => words.filter((w) => squash(p).includes(w)).length / Math.sqrt(p.length / 300 + 1);
    const best = paras.slice(1).sort((a, b) => score(b) - score(a)).slice(0, n ? 3 : 6);
    parts.push([paras[0] ?? "", ...best].map((p) => p.slice(0, 900)).join("\n").slice(0, n ? 2200 : 5000));
  }
  return { titles, text: parts.join("\n") };
}

function problems(s, facts) {
  const bad = [], known = facts.join(" ").replace(/(\d),(?=\d)/g, "$1");
  const lines = [s.hook, ...s.scenes.flatMap((x) => x.items ?? [x]), s.outro];
  for (const l of lines) {
    const text = `${l.label ?? ""} ${l.headline ?? ""} ${l.say}`;
    if (/[A-Za-z]{2,}/.test(text)) bad.push(`Use Devanagari only, not Latin letters: "${text.trim()}"`);
    for (const d of text.match(/\d+(\.\d+)?/g) ?? []) if (!known.includes(d)) bad.push(`The number ${d} is not in the facts`);
  }
  for (const x of s.scenes.filter((x) => x.type === "number")) if (!new RegExp(`(^|[^\\d.])${String(x.value).replace(".", "\\.")}([^\\d]|$)`).test(known)) bad.push(`The number ${x.value} is not in the facts; use another scene type`);
  if (new Set(s.scenes.map((x) => x.type)).size < 2) bad.push("Use at least two different scene types");
  if (!s.scenes.some((x) => x.items)) bad.push("Include one steps or compare scene");
  return bad;
}

export async function writeScript(line, outFile) {
  const [topic, own] = line.split("|").map((x) => x.trim());
  return withLLM(async (ask) => {
    const plan = await ask("You plan short educational videos. Work out what the topic asks and which English Wikipedia articles answer it best. question: the topic as a clear English question. article: the most relevant article title. other_article: a second useful one. keywords: English words likely to appear in the paragraphs that answer it. file_name: 2 to 5 English words joined with hyphens.", `Topic: ${topic}`, planSchema);
    console.log(`  question: ${plan.question}`);
    let facts, sources = [];
    if (own) facts = own.split(";").map((x) => x.trim()).filter(Boolean);
    else {
      const src = await research(plan), flat = squash(src.text);
      sources = src.titles;
      console.log(`  sources: ${sources.join(", ")}`);
      const r = await ask("Pick the facts that best answer the question for a curious general audience, in a logical order, most surprising details included. Use only the source text. quote: copied word for word from the source. fact: the same information in one plain English sentence, keeping any number exactly as written. answers_topic: false if the source does not answer the question.", `Question: ${plan.question}\n\nSource:\n${src.text}`, factSchema);
      const ok = r.facts.filter((f) => flat.includes(squash(f.quote)));
      console.log(`  facts: ${ok.length} of ${r.facts.length} confirmed in the source`);
      if (!r.answers_topic || ok.length < 3) throw new Error("Wikipedia did not have enough confirmed facts for this topic. Add your own after a | in topics.txt");
      facts = ok.map((f) => f.fact);
    }
    const system = `You write voiceovers for 40-second Hindi explainer videos with motion graphics. The voice and the pictures tell the story; there are no subtitles.
Language: simple, warm, spoken Hindi in Devanagari, the way a good teacher talks to a friend. Common English words are fine, written in Devanagari (ऑक्सीजन, ग्रैविटी). Correct grammar and gender. Never use Latin letters. In "say", write every number in Hindi words.
Facts: use only the facts given. Add no other claims, numbers or reasons.
"say" is one or two short sentences, 10 to 22 words. Each line leads into the next; do not repeat yourself.
"label", "headline" and "unit" are short on-screen text, 1 to 4 words, no full stop.
hook: a surprising question that makes people stay. outro: one line that sums up the answer.
scenes: exactly 4, in an order that explains the answer. Types:
- picture: one idea, one big picture, plus detail: a second, different picture for the later part of the line.
- number: only when a fact has a striking number. value is that number exactly as in the facts, unit is what it counts, in Hindi.
- steps: a process or three parts, 3 items, each with its own short say.
- compare: two things side by side, 2 items, each with its own short say.
Use at least one steps or compare scene, and at least two types.
picture: the object that best shows what is being said. Use a different one each time where you can. motion: how that object would naturally move.
Pictures to choose from: ${PICTURES.join(", ")}`;
    const user = `Topic: ${topic}\nQuestion: ${plan.question}\nFacts:\n${facts.map((f) => `- ${f}`).join("\n")}`;
    let s, bad = [];
    for (let i = 0; i < 3; i++) {
      s = await ask(system, bad.length ? `${user}\n\nYour last version had these problems, fix them:\n${bad.join("\n")}` : user, scriptSchema, { temperature: 0.4 + i * 0.15 });
      bad = problems(s, facts);
      if (!bad.length) break;
      console.log(`  rewriting: ${bad.join("; ")}`);
    }
    if (bad.length) throw new Error(`Script still had problems: ${bad.join("; ")}`);
    const out = { topic, file: plan.file_name, sources, facts, scenes: [{ type: "hook", ...s.hook }, ...s.scenes, { type: "outro", ...s.outro }] };
    writeFileSync(outFile, JSON.stringify(out, null, 2));
    return out;
  });
}
