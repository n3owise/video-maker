// Turns numbers and capital-letter short forms into words the Hindi voice reads well.
const N = "ज़ीरो एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे".split(" ");
export function words(n) {
  if (n === 100) return "सौ";
  if (n === 1.5) return "डेढ़";
  if (n === 2.5) return "ढाई";
  if (n > 3 && n % 1 === 0.5) return `साढ़े ${words(Math.floor(n))}`;
  if (!Number.isInteger(n)) { const [a, b] = String(n).split("."); return `${words(+a)} पॉइंट ${[...b].map((d) => N[+d]).join(" ")}`; }
  const out = [];
  for (const [size, name] of [[1e7, "करोड़"], [1e5, "लाख"], [1000, "हज़ार"], [100, "सौ"]]) if (n >= size) { out.push(words(Math.floor(n / size)), name); n %= size; }
  if (n || !out.length) out.push(N[n]);
  return out.join(" ");
}
const L = { A: "ए", B: "बी", C: "सी", D: "डी", E: "ई", F: "एफ़", G: "जी", H: "एच", I: "आई", J: "जे", K: "के", L: "एल", M: "एम", N: "एन", O: "ओ", P: "पी", Q: "क्यू", R: "आर", S: "एस", T: "टी", U: "यू", V: "वी", W: "डब्ल्यू", X: "एक्स", Y: "वाय", Z: "ज़ेड" };
const spoken = { SEBI: "सेबी", CIBIL: "सिबिल", PAN: "पैन", NIFTY: "निफ़्टी", SENSEX: "सेंसेक्स" };
export const speakable = (s) => s
  .replace(/\*/g, "").replace(/₹\s?([\d,.]*\d)/g, "$1 रुपये").replace(/%/g, " परसेंट").replace(/(\d),(?=\d)/g, "$1")
  .replace(/\d+(\.\d+)?/g, (d) => words(+d)).replace(/[A-Z]{2,}/g, (w) => spoken[w] ?? [...w].map((c) => L[c]).join(" ")).replace(/\s+/g, " ").trim();
