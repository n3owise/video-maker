// Pictures the LLM may choose from. assets/pictures.json holds Microsoft Fluent
// Emoji (MIT) plus our own Indian finance drawings, all as vector artwork.
import { readFileSync } from "node:fs";
const all = JSON.parse(readFileSync("assets/pictures.json", "utf8"));
export const PICTURES = Object.keys(all);
export const svg = (n) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 32 32">${all[n]}</svg>`).toString("base64")}`;
