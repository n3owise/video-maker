import { Easing } from "remotion";
import { loadFont } from "@remotion/google-fonts/AnekDevanagari";
const { fontFamily } = loadFont("normal", { weights: ["600", "800"], subsets: ["devanagari", "latin"] });

export type Ground = { bg: string; shape: string; disc: string; text: string; line: string };
const navy = { bg: "#17254E", shape: "#20336A", disc: "#F7B733", text: "#FFF6E3", line: "#F7B733" };
const marigold = { bg: "#F7B733", shape: "#FFC65C", disc: "#FFF4DA", text: "#2A1B3D", line: "#2A1B3D" };
const teal = { bg: "#0C5F5D", shape: "#13736F", disc: "#FFD694", text: "#FFF6E3", line: "#FFD694" };
const coral = { bg: "#D9432F", shape: "#E55A44", disc: "#FFE7C9", text: "#FFF6E3", line: "#FFE7C9" };
const cream = { bg: "#FFF1D9", shape: "#FFE2B3", disc: "#17254E", text: "#17254E", line: "#D9432F" };
const plum = { bg: "#43204D", shape: "#562C62", disc: "#FFB48A", text: "#FFF6E3", line: "#FFB48A" };

export const theme = {
  // One order is picked per topic; neighbours always contrast.
  orders: [
    [navy, marigold, teal, cream, coral, navy],
    [plum, cream, coral, navy, marigold, plum],
    [teal, coral, cream, plum, marigold, teal],
  ] as Ground[][],
  font: fontFamily,
  ease: { out: Easing.bezier(0.16, 1, 0.3, 1), inOut: Easing.bezier(0.83, 0, 0.17, 1), in: Easing.bezier(0.7, 0, 0.84, 0) },
  spring: {
    snappy: { damping: 15, stiffness: 170, mass: 0.6 },
    smooth: { damping: 22, stiffness: 90, mass: 1 },
    bouncy: { damping: 10, stiffness: 150, mass: 0.7 },
  },
};
