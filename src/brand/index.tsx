// Logo and banner of MR. Finance Guru, in the same colours as the videos.
//   npx remotion still src/brand/index.tsx logo brand/logo.png   (or: banner brand/banner.png)
import React from "react";
import { AbsoluteFill, Composition, registerRoot } from "remotion";
import { theme } from "../theme";

const NAVY = "#17254E", SHAPE = "#20336A", GOLD = "#F7B733", LIGHT = "#FFD36B", RIM = "#D98E1F", MILK = "#FFF6E3", RED = "#CF3D2B";
/** MR. Finance Guru: a rupee coin with glasses and a big moustache. A cartoon on purpose, never a real-looking person. */
const Guru: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="92" fill={RIM} />
    <circle cx="100" cy="100" r="82" fill={GOLD} />
    <path d="M38 66A72 72 0 0 1 84 30" fill="none" stroke={LIGHT} strokeWidth="8" strokeLinecap="round" />
    <g fill="none" stroke={RED} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M86 26H114M86 37H114M86 26H95C110 26 110 48 95 48H88L108 65" />
    </g>
    <g fill={MILK} stroke={NAVY} strokeWidth="8">
      <circle cx="66" cy="92" r="24" /><circle cx="134" cy="92" r="24" />
    </g>
    <path d="M90 90Q100 82 110 90" fill="none" stroke={NAVY} strokeWidth="8" strokeLinecap="round" />
    <circle cx="70" cy="93" r="9" fill={NAVY} /><circle cx="130" cy="93" r="9" fill={NAVY} />
    <circle cx="73" cy="89" r="3" fill={MILK} /><circle cx="133" cy="89" r="3" fill={MILK} />
    <path d="M100 128C88 114 66 118 58 132C52 142 40 142 34 134C36 156 62 162 80 152C90 147 97 142 100 138C103 142 110 147 120 152C138 162 164 156 166 134C160 142 148 142 142 132C134 118 112 114 100 128Z" fill={NAVY} />
    <path d="M86 162Q100 172 114 162" fill="none" stroke={NAVY} strokeWidth="6" strokeLinecap="round" />
  </svg>
);
const Logo = () => (
  <AbsoluteFill style={{ background: NAVY, alignItems: "center", justifyContent: "center" }}>
    <div style={{ position: "absolute", width: 960, height: 960, borderRadius: "50%", background: SHAPE }} />
    <div style={{ position: "relative" }}><Guru size={780} /></div>
  </AbsoluteFill>
);
// YouTube shows only the middle 1235x338 of the banner on phones.
const Banner = () => (
  <AbsoluteFill style={{ background: NAVY, alignItems: "center", justifyContent: "center", overflow: "hidden", fontFamily: theme.font }}>
    <div style={{ position: "absolute", width: 1500, height: 1500, borderRadius: "50%", background: SHAPE, left: -500, top: 300 }} />
    <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", background: SHAPE, right: -300, top: -420 }} />
    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 44 }}>
      <Guru size={290} />
      <div style={{ color: MILK, whiteSpace: "nowrap" }}>
        <div style={{ fontSize: 112, fontWeight: 800, lineHeight: 1 }}>MR. <span style={{ color: GOLD }}>Finance Guru</span></div>
        <div style={{ fontSize: 50, fontWeight: 600, marginTop: 16 }}>Paise ki baat, ek minute mein</div>
      </div>
    </div>
  </AbsoluteFill>
);
registerRoot(() => (<>
  <Composition id="logo" component={Logo} width={1024} height={1024} fps={30} durationInFrames={1} />
  <Composition id="banner" component={Banner} width={2560} height={1440} fps={30} durationInFrames={1} />
</>));
