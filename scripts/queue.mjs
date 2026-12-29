// topics.txt helper: next | done "<line>" <file> | later "<line>"
import { readFileSync, writeFileSync } from "node:fs";
const [cmd, line, file] = process.argv.slice(2), F = "topics.txt";
const rows = readFileSync(F, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
const live = (r) => r.trim() && !r.trim().startsWith("#");
if (cmd === "next") process.stdout.write(rows.find(live)?.trim() ?? "");
else {
  const i = rows.findIndex((r) => live(r) && r.trim() === line);
  if (i >= 0) rows.splice(i, 1); // already gone if you edited the list meanwhile
  while (rows.length && !rows.at(-1).trim()) rows.pop();
  if (cmd === "later" && i >= 0) rows.push(line);
  writeFileSync(F, rows.join("\n") + "\n");
  if (cmd === "done") writeFileSync("done.md", readFileSync("done.md", "utf8").trimEnd() + `\n- ${new Date().toISOString().slice(0, 10)}: ${line.split("|")[0].trim()} (\`${file}\`)\n`);
}
