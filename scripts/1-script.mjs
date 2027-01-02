// Topic -> script.json + post.json: a Hinglish finance explainer.
// Facts come from the topic line (after |) or from Wikipedia, where each is backed by
// a quote that is checked. Growth sums are worked out here, never by the LLM.
import { writeFileSync } from "node:fs";
import { withLLM } from "./llm.mjs";
import { PICTURES } from "./pictures.mjs";
import { speakable, words } from "./hindi.mjs";

const str = (maxLength, minLength = 1) => ({ type: "string", minLength, maxLength });
const obj = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const list = (items, min, max) => ({ type: "array", items, minItems: min, maxItems: max });
const int = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const picture = { type: "string", enum: PICTURES };
// Patterns bind the LLM while it writes: speech has no small English letters and ends properly, screen text is English letters only.
const spokenLine = (min, max) => ({ type: "string", pattern: `^[^a-z"\\\\\\n]{${min},${max}}[।?!]$` });
const screen = (min, max) => ({ type: "string", pattern: `^[A-Z0-9₹][A-Za-z0-9 ?!&%₹,.-]{${min - 1},${max - 1}}$` });
const say = spokenLine(11, 108), short = spokenLine(6, 62), title = screen(3, 24), label = screen(2, 16);
const part = obj({ label, say: short, picture });

const planSchema = obj({ question: str(120), article: str(60), other_article: str(60), keywords: list(str(24), 4, 8) });
const factSchema = obj({ answers_topic: { type: "boolean" }, facts: list(obj({ quote: str(220, 15), fact: str(170, 10) }), 4, 6) });
const kinds = {
  picture: { title, say, picture, detail: picture },
  number: { title, say, value: { type: "number" }, unit: { type: "string", enum: ["%", "rupees", "lakh rupees", "crore rupees", "saal", "mahine", "din", "x"] }, picture },
  steps: { title, items: list(part, 3, 3) },
  compare: { title, items: list(part, 2, 2) },
  myth: { items: list(part, 2, 2) },
  chart: { title, say, trend: { type: "string", enum: ["up", "down", "up_and_down", "crash_then_recover"] }, picture },
  flow: { title, say, from: label, from_picture: picture, to: label, to_picture: picture },
  growth: { title, kind: { type: "string", enum: ["sip", "lumpsum", "inflation"] }, amount: int(10, 1000000), years: int(1, 40), rate: int(3, 12) },
};
const scriptSchema = obj({
  file_name: { type: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+){1,4}$" },
  hook: obj({ headline: screen(4, 30), say, picture, detail: picture }),
  scenes: list({ anyOf: Object.entries(kinds).map(([k, v]) => obj({ type: { const: k }, ...v })) }, 6, 7),
  outro: obj({ headline: screen(4, 26), say: spokenLine(11, 90) }),
  post: obj({ youtube_title: str(80, 15), description: str(420, 80), instagram_caption: str(420, 80), hashtags: list({ type: "string", pattern: "^[A-Za-z]{3,24}$" }, 6, 8) }),
});

/** Where a value breaks the schema. The local model cannot break it; Gemini only sees part of it. */
function faults(v, s, at = "script") {
  if (s.anyOf) { const b = s.anyOf.find((x) => x.properties.type.const === v?.type); return b ? faults(v, b, `${at} (${v.type})`) : [`${at}: unknown type ${v?.type}`]; }
  if (s.type === "object") return Object.entries(s.properties).flatMap(([k, p]) => (v?.[k] === undefined ? [`${at}.${k} is missing`] : faults(v[k], p, `${at}.${k}`)));
  if (s.type === "array") return [...(v.length < s.minItems || v.length > s.maxItems ? [`${at} needs ${s.minItems} to ${s.maxItems} items`] : []), ...v.flatMap((x, i) => faults(x, s.items, `${at}[${i + 1}]`))];
  if (s.enum && !s.enum.includes(v)) return [`${at}: "${v}" is not in the list`];
  if (s.maxLength && v.length > s.maxLength) return [`${at} is ${v.length} characters, at most ${s.maxLength}: "${v}"`];
  if (s.pattern && !new RegExp(s.pattern, "u").test(v)) { return [`${at} does not fit ${at.endsWith("file_name") ? "\"two-to-four-words\" joined with hyphens" : `the pattern ${s.pattern} (it has ${v.length} characters)`}: "${v}"`]; }
  return [];
}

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
  const keys = [...plan.keywords, ...plan.question.split(/\s+/)].map(squash).filter((w) => w.length > 3);
  const parts = [];
  for (const [n, t] of titles.entries()) {
    const text = (await wiki({ action: "query", prop: "extracts", explaintext: "1", redirects: "1", titles: t })).query.pages[0]?.extract ?? "";
    const paras = text.split(/\n+/).filter((p) => p.length > 120 && !p.startsWith("="));
    const score = (p) => keys.filter((w) => squash(p).includes(w)).length / Math.sqrt(p.length / 300 + 1);
    const best = paras.slice(1).sort((a, b) => score(b) - score(a)).slice(0, n ? 2 : 4);
    parts.push([paras[0] ?? "", ...best].map((p) => p.slice(0, 700)).join("\n").slice(0, n ? 1400 : 3000));
  }
  return { titles, text: parts.join("\n") };
}

/** Works out the sum, then writes both spoken lines from the rounded result. */
export function grow(s) {
  const { kind, amount, years, rate } = s, i = rate / 1200;
  const at = (y) => (kind === "sip" ? amount * (((1 + i) ** (y * 12) - 1) / i) * (1 + i) : amount * (1 + rate / 100) ** y);
  const v = at(years), a = words(amount), y = words(years), p = words(rate);
  const near = (x, n) => Math.round(x / n) * n;
  const [num, unit, hindi] = v >= 1e7 ? [near(v / 1e7, 0.1), " crore", "करोड़"] : v >= 1e5 ? [near(v / 1e5, v >= 1e6 ? 1 : 0.1), " lakh", "लाख"] : [near(v, v >= 1e4 ? 1000 : v >= 1000 ? 100 : 1), "", ""];
  const n = +num.toFixed(1), result = `${words(n)}${hindi ? ` ${hindi}` : ""}`;
  s.points = Array.from({ length: 7 }, (_, k) => ({ put: kind === "sip" ? (amount * 12 * years * k) / 6 : amount, value: at((years * k) / 6) }));
  Object.assign(s, { value: n, unit, note: kind === "inflation" ? `${rate}% mehngai maan kar` : `${rate}% return maan kar, guaranteed nahi` });
  s.items = kind === "inflation"
    ? [{ say: `आज जो चीज़ ${a} रुपये की है, ${p} परसेंट महंगाई पर` }, { say: `${y} साल बाद क़रीब ${result} रुपये की होगी!` }]
    : [{ say: kind === "sip" ? `मान लो हर महीने ${a} रुपये, ${y} साल तक डाले, ${p} परसेंट रिटर्न पर।` : `मान लो ${a} रुपये एक बार लगाए, ${y} साल के लिए, ${p} परसेंट पर।` }, { say: `तो बन सकते हैं क़रीब ${result} रुपये!` }];
  return s;
}

const lines = (s) => [s.hook, ...s.scenes, s.outro].flatMap((x) => x.items ?? [x]).filter((x) => x.say);
const count = (s) => lines(s).reduce((n, l) => n + speakable(l.say).split(" ").length, 0);
const plain = (t) => t.normalize("NFD").replace(/\u093C/g, "").replace(/\u0901/g, "\u0902");
const NUMBER_WORDS = [...new Set(Array.from({ length: 100 }, (_, n) => words(n)))].map(plain);
const AMOUNT = new RegExp(`(?<!\\p{L}|\\p{M})(${NUMBER_WORDS.sort((a, b) => b.length - a.length).join("|")})\\s+(?:से\\s+\\S+\\s+)?(?:लाख|करोड|हजार|परसेंट|प्रतिशत)`, "gu");
/** Amounts said in words ("पाँच लाख") that the facts do not have. */
const madeUp = (say, numbers) => [...plain(say).matchAll(AMOUNT)].filter((m) => !numbers.some((n) => ` ${plain(words(n))} `.includes(` ${m[1]} `))).map((m) => m[0]);

/** Small slips that need no slow rewrite: missing full stops, "follow" lines before the end, number scenes without a real number. */
function tidy(s, facts) {
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 4).join("-");
  s.file_name = [s.file_name, s.post.youtube_title].map(slug).find((x) => x.includes("-")) ?? "finance-video";
  const known = numbersIn(facts);
  s.scenes = s.scenes.map((x) => x.type === "number" && !known.includes(x.value) ? { type: "picture", title: x.title, say: x.say, picture: x.picture, detail: x.picture === "light-bulb" ? "bullseye" : "light-bulb" } : x);
  const kept = s.scenes.filter((x) => !(x.items ?? [x]).some((l) => /फ[ॉ़ो]*लो कर/.test(l.say ?? "")));
  if (kept.length >= 4) s.scenes = kept;
  for (const l of lines(s)) l.say = /[।?!.,]$/.test(l.say.trim()) ? l.say.trim() : `${l.say.trim()}।`;
}
/** Returns [must be fixed, better if fixed]. */
const numbersIn = (facts) => (facts.join(" ").replace(/(\d),(?=\d)/g, "$1").match(/\d+(\.\d+)?/g) ?? []).map(Number);
function problems(s, facts) {
  const bad = [], soft = [], numbers = numbersIn(facts), known = facts.join(" ").replace(/(\d),(?=\d)/g, "$1");
  const has = (n) => new RegExp(`(^|[^\\d.])${String(n).replace(".", "\\.")}([^\\d]|$)`).test(known);
  for (const l of lines(s)) {
    if (/[a-z]/.test(l.say)) bad.push(`"say" must be in Devanagari (only short forms like SIP in capitals): "${l.say}"`);
    for (const w of l.say.match(/[A-Z]{6,}/g) ?? []) if (!["SENSEX"].includes(w)) bad.push(`Write ${w} in Devanagari`);
    if (l.say.length >= 110) bad.push(`Too long, it was cut off: "${l.say}"`);
    if (l.label && /^(step|myth|truth|sach|asli sach|common belief|action|good|bad|item)\b ?\d*$/i.test(l.label)) soft.push(`Label "${l.label}" says nothing; name the thing itself`);
    if (!s.scenes.some((x) => x.type === "growth" && x.items?.includes(l))) for (const m of madeUp(l.say, numbers)) bad.push(`"${m}" is not in the facts: "${l.say}"`);
    for (const d of l.say.match(/\d+(\.\d+)?/g) ?? []) if (!has(d)) bad.push(`The number ${d} is not in the facts`);
  }
  for (const x of [s.hook, ...s.scenes, s.outro]) for (const t of [x.title, x.headline, x.from, x.to, ...(x.items ?? []).map((i) => i.label)]) if (t && /[\u0900-\u097F]/.test(t)) bad.push(`On-screen text must use English letters: "${t}"`);
  for (const x of s.scenes) {
    if (x.type === "number" && !has(x.value)) bad.push(`The number ${x.value} is not in the facts; use another scene type`);
    if (x.type === "growth" && x.kind === "inflation" && x.rate > 7) bad.push("Use an inflation rate from 4 to 7");
  }
  const types = s.scenes.map((x) => x.type);
  if (new Set(types).size < 4) soft.push("Use at least four different scene types");
  if (types.some((t, i) => t === types[i - 1])) soft.push("Do not use the same scene type twice in a row");
  if (types.filter((t) => t === "growth").length > 1) bad.push("Use growth at most once");
  if (/guarantee|sure shot|pakka return|double/i.test(s.post.youtube_title)) bad.push("The title must not promise returns");
  for (const d of `${s.post.youtube_title} ${s.post.description} ${s.post.instagram_caption}`.replace(/(\d),(?=\d)/g, "$1").match(/\d+(\.\d+)?/g) ?? []) if (!has(d) && +d > 10 && +d !== 100 && !s.scenes.some((x) => x.type === "growth" && [x.amount, x.years, x.rate, x.value].includes(+d))) bad.push(`The number ${d} in the post is not in the facts`);
  bad.push(...faults(s, scriptSchema));
  const n = count(s);
  if (n > 138) soft.push(`Too long: ${n} spoken words. Shorten the lines to about 105 in total`);
  if (n < 72) soft.push(`Too short: ${n} spoken words. Write about 105 in total`);
  const said = lines(s).map((l) => squash(l.say));
  if (new Set(said).size < said.length) bad.push("Two lines say the same thing. Every line must be different");
  if (n > 150 || n < 55) bad.push(`The script has ${n} spoken words; it must have about 105`);
  return [bad, soft];
}

const checkSchema = obj({ problems: list(obj({ line: int(1, 30), why: str(200, 5) }), 0, 6) });
const CHECK = `You are a strict fact checker for short Indian finance videos, spoken in Hinglish. You get the facts and the numbered lines a voice will say, one after another, with no subtitles. List only real problems, at most 6:
- a line says something the facts do not support, or that is wrong or outdated in India
- a line is too broad ("anyone", "always") when the rule has limits, or implies that one group cannot use something it can use
- a line tells the viewer what to choose, buy or do with their money (asking to follow is fine, and so is explaining a rule or limit, such as the smallest yearly deposit, or saying "understand it first")
- a wrong belief is said without making clear that people wrongly believe it
- a listener cannot tell what the line is about ("this is only for...") or it contradicts another line
Lines marked (sum) are worked out by a program: skip them. Style is not a problem, and neither is leaving something out. If all is fine, return an empty list. why: one short plain English sentence that says what to change.`;

const SYSTEM = `You write viral but honest 35-second Hinglish finance Shorts for young Indians. Fast motion graphics show what the voice says; there are no subtitles.

VOICE ("say"): natural Hinglish as young Indians speak, like a smart friend: everyday Hindi mixed with common English words (पैसा, सेविंग, इन्वेस्ट, मार्केट, रिटर्न, टैक्स, सैलरी, रिस्क). Never bookish Hindi such as निवेश, मुद्रास्फीति, बचत, अर्थव्यवस्था. Write it all in Devanagari, English words too. Only short forms stay in capitals: SIP, GST, ITR, FD, RBI, SEBI. Write numbers in Hindi words. Speak to the viewer as तुम. Short punchy complete sentences, 6 to 13 words. Each line must add something new and lead to the next: question, then answer; but, so, because. Never say "this is called..." before explaining the thing. No claims or benefits that are not in the facts. No repeating, no greetings.
SCREEN TEXT (title, headline, label, from, to): Hinglish in English letters, 1 to 4 words, no full stop. Titles are Hinglish, not English: "Paisa Kahan Jata Hai?", "Asli Khel Time Ka", not "How It Works". A label names the thing itself ("Salary Slip", "Bade Paise Chahiye"), never "Step 1", "Myth", "Truth", "Good" or "Bad"

FACTS: keep words like "often" and "around" (अक्सर, क़रीब): never turn an estimate into a fixed rule. Keep who a rule is for: "residents of India" or "salaried people" never becomes "anyone" (कोई भी, सबके लिए). If the facts have numbers, say the one or two most useful. Use only the facts given, plus everyday examples (chai, rent, phone, salary) without new numbers. Never promise returns, never name a company, fund or app to buy, never tell the viewer to buy something. Explain; do not advise.

STORY: hook = a shocking or personal question that makes people stop, not "kya aap jaante hain". Then 6 or 7 scenes: the problem, how it works, an everyday example, the surprising part, what to remember. outro = one-line takeaway that is true for every viewer, never which product to choose, plus asking to follow for more.
About 105 spoken words in the whole video.

SCENES: at least 4 different types, never the same type twice in a row.
- picture: one idea. picture is shown first, detail pops up halfway.
- number: one striking number that is in the facts. value and unit.
- steps: 3 parts in order. Each item: label, say (4 to 8 words), picture. If the say has an amount, the label shows it: "Min ₹500", "Max ₹1.5 Lakh".
- compare: two things side by side, each item with its own say (4 to 9 words).
- myth: item 1 is a common wrong belief and its say must start by blaming people for it ("लोग सोचते हैं", "सब कहते हैं"), so nobody hears it as true; item 2 directly corrects that same belief and says why.
- chart: a price or value line. trend is its shape.
- flow: money or goods moving from one thing to another. from = who gives it, to = who receives it; coins are drawn travelling from "from" to "to", so the direction must be true (in an IPO, money goes from the public to the company).
- growth: a money sum over time. Give kind, amount in rupees, years, rate; the sum and its voice line are made for you. sip = every month, lumpsum = once (rate up to 12); inflation = a price rising (rate 4 to 7). Use it once when the topic is about growing or losing value over time, not otherwise.

EXAMPLE of the voice, for another topic (rent or buy a home). Match this energy, never copy it:
hook: "हर महीने रेंट देकर पैसा बर्बाद हो रहा है? रुको, पूरी बात सुनो!"
myth: "सब कहते हैं, रेंट मतलब पैसा पानी में।" / "पर लोन का इंटरेस्ट भी तो वापस नहीं आता!"
flow: "ईएमआई का बड़ा हिस्सा शुरू में सीधा इंटरेस्ट में जाता है।"
compare: "रेंट पर हो, तो जॉब बदली और घर बदल लिया।" / "घर ख़रीदा, तो सालों तक ईएमआई पक्की।"
outro: "घर दिल से नहीं, हिसाब से लो। ऐसे और वीडियो के लिए फॉलो करो!"

PICTURES: pick what is literally being talked about. Do not repeat a picture in the next scene. Choose from: ${PICTURES.join(", ")}

POST: youtube_title: Hinglish in English letters, curious, honest, under 70 characters. description: 2 or 3 sentences in Hinglish (English letters) about what the video explains. instagram_caption: a hook line, 2 short lines, then a question for comments, English letters, a few emoji. hashtags: without #.
file_name: 2 to 4 English words joined with hyphens.`;

export async function writeScript(line, outFile) {
  const [topic, own] = line.split("|").map((x) => x.trim());
  return withLLM(async (ask) => {
    let facts, sources = [];
    if (own) facts = own.split(";").map((x) => x.trim()).filter(Boolean);
    else {
      const plan = await ask("You plan short videos about personal finance in India. question: the topic as a clear English question, about India. article: the English Wikipedia article that answers it best. other_article: a second useful one, preferably about India. keywords: English words likely to appear in the answer.", `Topic: ${topic}`, planSchema);
      const src = await research(plan), flat = squash(src.text);
      sources = src.titles;
      console.log(`  question: ${plan.question}\n  sources: ${sources.join(", ")}`);
      const r = await ask("Pick the facts that best answer the question for young Indians. Use only the source text. Prefer concrete facts: who can use it, how long it lasts, what happens to the money. Keep any limit on who it is for. Skip tax rates, limits, dates and prices that change every year. quote: copied word for word from the source. fact: the same in one plain English sentence. answers_topic: false if the source does not answer the question.", `Question: ${plan.question}\n\nSource:\n${src.text}`, factSchema);
      const ok = r.facts.filter((f) => flat.includes(squash(f.quote)));
      console.log(`  facts: ${ok.length} of ${r.facts.length} confirmed in the source`);
      if (!r.answers_topic || ok.length < 3) throw new Error("Wikipedia did not have enough confirmed facts for this topic. Add your own after a | in topics.txt");
      facts = ok.map((f) => f.fact);
    }
    const user = `Topic: ${topic}\nFacts:\n${facts.map((f) => `- ${f}`).join("\n")}`;
    let s, best, bad = [], soft = [];
    for (let i = 0; i < 4; i++) {
      const next = await ask(SYSTEM, i ? `${user}\n\nYour last version:\n${JSON.stringify(s)}\n\nFix these problems and keep what was good:\n${[...bad, ...soft].join("\n")}` : user, scriptSchema, { temperature: 0.6, max: 2200 }).catch((e) => { if (best) return null; throw e; });
      if (!next) break; // the AI is busy: use the good version it already wrote
      s = next;
      const broken = faults(s, scriptSchema).filter((f) => /missing|unknown type|needs/.test(f));
      if (broken.length) { bad = broken; soft = []; console.log(`  must fix: ${bad.join("; ")}`); continue; }
      for (const x of s.scenes) if (x.type === "growth") grow(x);
      for (const x of [s.hook, ...s.scenes]) for (const y of [x, ...(x.items ?? [])]) for (const k of ["picture", "detail", "from_picture", "to_picture"]) if (y[k] && !PICTURES.includes(y[k])) y[k] = PICTURES.find((n) => n.includes(y[k]) || y[k].includes(n)) ?? "light-bulb";
      tidy(s, facts);
      [bad, soft] = problems(s, facts);
      // The backup model once put an investing sum into a video about ITR.
      if (s.scenes.some((x) => x.type === "growth") && !/invest|nivesh|sip|fund|bachat|bacha|sav|\bfd\b|\brd\b|ppf|nps|return|interest|byaj|inflation|mehengai|compound|loan|emi|gold|sona/i.test(topic)) bad.push("the growth scene does not belong to this topic: use another scene type");
      for (const x of s.scenes) if (x.type === "myth" && !/सोच|कह|मान|लगता/.test(x.items[0].say)) bad.push(`The wrong belief must start with "लोग सोचते हैं" or "सब कहते हैं": "${x.items[0].say}"`);
      if (!bad.length) {
        const all = lines(s), sums = s.scenes.filter((x) => x.type === "growth").flatMap((x) => x.items);
        const check = () => ask(CHECK, `${user}\n\nLines:\n${all.map((l, n) => `${n + 1}. ${sums.includes(l) ? "(sum) " : ""}${l.say}`).join("\n")}`, checkSchema, { temperature: 0.1, max: 700 })
          .then((c) => c.problems.map((x) => `"${all[x.line - 1]?.say ?? "script"}": ${x.why}`), () => null);
        const found = await check() ?? (await new Promise((r) => setTimeout(r, 60000)), await check()); // the free AI is often busy for a moment
        const warnings = found ?? ["The automatic fact check could not run. Please check every line yourself."];
        console.log(`  fact check: ${found ? `${found.length} problems` : "did not run"}${found?.length ? ` - ${found.join("; ")}` : ""}`);
        if (!best || warnings.length <= best.warnings.length) best = { s: structuredClone(s), warnings };
        if (found?.length) soft.push(...found);
      }
      if (soft.length) console.log(`  could be better: ${soft.join("; ")}`);
      if (!bad.length && (!soft.length || (i && !best.warnings.length))) break; // one extra try for style, more only for real faults
      if (bad.length) console.log(`  must fix: ${bad.join("; ")}`);
      if (i === 3) break;
      for (const x of s.scenes) if (x.type === "growth") for (const k of ["points", "value", "unit", "note", "items"]) delete x[k];
    }
    if (best) { s = best.s; bad = []; } // the version with the fewest problems
    if (bad.length) throw new Error(`Script still had problems: ${bad.join("; ")}`);
    for (const k of ["description", "instagram_caption"]) s.post[k] = s.post[k].replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim(); // hashtags are added once, below
    const { post } = s, tags = [...new Set([...post.hashtags, "Shorts"])].map((t) => `#${t}`).join(" ");
    const note = "Yeh video AI ki madad se bana hai. Sirf education ke liye, investment ya tax advice nahi.";
    const out = {
      topic, file: s.file_name, sources, facts,
      post: { warnings: best?.warnings ?? [], youtube_title: post.youtube_title, youtube_description: `${post.description}\n\n${note}\n\n${tags}`, instagram_caption: `${post.instagram_caption}\n\n${note}\n\n${tags.replace(" #Shorts", " #Reels")}` },
      scenes: [{ type: "hook", ...s.hook }, ...s.scenes, { type: "outro", ...s.outro }],
    };
    writeFileSync(outFile, JSON.stringify(out, null, 2));
    return out;
  });
}
