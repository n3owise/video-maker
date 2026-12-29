import { Easing } from "remotion";
import { loadFont } from "@remotion/google-fonts/AnekDevanagari";
const { fontFamily } = loadFont("normal", { weights: ["600", "800"], subsets: ["devanagari", "latin", "latin-ext"] });

const INK = "#1D1538", MILK = "#FFF6E3";
/** disc: behind pictures. pill/on: the highlighted word. */
export type Ground = { bg: string; shape: string; disc: string; text: string; line: string; pill: string; on: string };
const navy = { bg: "#17254E", shape: "#20336A", disc: "#30488F", text: MILK, line: "#F7B733", pill: "#F7B733", on: INK };
const marigold = { bg: "#F7B733", shape: "#FFC65C", disc: "#FFF4DA", text: INK, line: INK, pill: INK, on: "#FFD36B" };
const teal = { bg: "#0C5F5D", shape: "#13736F", disc: "#1B8A84", text: MILK, line: "#FFD694", pill: "#FFD694", on: INK };
const coral = { bg: "#CF3D2B", shape: "#DD5340", disc: "#FFE7C9", text: MILK, line: "#FFE7C9", pill: MILK, on: "#B02A1A" };
const cream = { bg: "#FFF1D9", shape: "#FFE2B3", disc: "#FFD27A", text: "#17254E", line: "#CF3D2B", pill: "#CF3D2B", on: MILK };
const plum = { bg: "#43204D", shape: "#562C62", disc: "#6E3C7C", text: MILK, line: "#FFB48A", pill: "#FFB48A", on: INK };

export const theme = {
  // One order is picked per topic; neighbours always contrast, also when it repeats.
  orders: [[navy, marigold, teal, cream, coral], [plum, cream, navy, coral, marigold], [teal, coral, cream, plum, marigold]] as Ground[][],
  font: fontFamily, up: "#1FA36B", down: "#E5484D",
  ease: { out: Easing.bezier(0.16, 1, 0.3, 1), inOut: Easing.bezier(0.83, 0, 0.17, 1), in: Easing.bezier(0.7, 0, 0.84, 0) },
  spring: {
    snappy: { damping: 15, stiffness: 220, mass: 0.5 },
    smooth: { damping: 20, stiffness: 140, mass: 0.8 },
    bouncy: { damping: 10, stiffness: 210, mass: 0.6 },
  },
};
