import { Easing } from "remotion";
import { loadFont } from "@remotion/google-fonts/BricolageGrotesque";
const { fontFamily } = loadFont("normal", { weights: ["600", "800"], subsets: ["latin"] });

export const theme = {
  colors: { bg: "#07130F", primary: "#C8F751", accent: "#2FA37C", text: "#F3F8EF", textDim: "#7F9A8D", track: "#1D3329" },
  font: fontFamily,
  ease: { out: Easing.bezier(0.16, 1, 0.3, 1), inOut: Easing.bezier(0.83, 0, 0.17, 1), in: Easing.bezier(0.7, 0, 0.84, 0) },
  spring: {
    snappy: { damping: 14, stiffness: 160, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 11, stiffness: 170, mass: 0.7 },
  },
} as const;
