// Logo and banner, in the same colours as the videos.
import React from "react";
import { AbsoluteFill, Composition, registerRoot } from "remotion";
import { theme } from "../theme";

const NAVY = "#17254E", SHAPE = "#20336A", GOLD = "#F7B733", MILK = "#FFF6E3";
/** A stopwatch whose face is a rupee coin; the red arc is the minute running. */
const Mark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 200 200">
    <rect x="88" y="10" width="24" height="22" rx="6" fill={MILK} />
    <rect x="76" y="4" width="48" height="14" rx="7" fill={MILK} />
    <circle cx="100" cy="110" r="78" fill={MILK} />
    <circle cx="100" cy="110" r="64" fill={GOLD} />
    <circle cx="100" cy="110" r="71" fill="none" stroke="#CF3D2B" strokeWidth="14" strokeDasharray="334.6 446.1" transform="rotate(-90 100 110)" />
    <g fill="none" stroke={NAVY} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
      <path d="M74 78H126M74 97H126M74 78H92C120 78 120 116 92 116H76L112 148" />
    </g>
  </svg>
);
const Logo = () => (
  <AbsoluteFill style={{ background: NAVY, alignItems: "center", justifyContent: "center" }}>
    <div style={{ position: "absolute", width: 860, height: 860, borderRadius: "50%", background: SHAPE }} />
    <div style={{ position: "relative", marginTop: -36 }}><Mark size={760} /></div>
  </AbsoluteFill>
);
// YouTube shows only the middle 1235x338 of the banner on phones.
const Banner = () => (
  <AbsoluteFill style={{ background: NAVY, alignItems: "center", justifyContent: "center", overflow: "hidden", fontFamily: theme.font }}>
    <div style={{ position: "absolute", width: 1500, height: 1500, borderRadius: "50%", background: SHAPE, left: -500, top: 300 }} />
    <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", background: SHAPE, right: -300, top: -420 }} />
    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 48 }}>
      <Mark size={290} />
      <div style={{ color: MILK }}>
        <div style={{ fontSize: 150, fontWeight: 800, lineHeight: 1 }}>Paisa <span style={{ color: GOLD }}>Ghadi</span></div>
        <div style={{ fontSize: 54, fontWeight: 600, marginTop: 14 }}>Paise ki baat, ek minute mein</div>
      </div>
    </div>
  </AbsoluteFill>
);
registerRoot(() => (<>
  <Composition id="logo" component={Logo} width={1024} height={1024} fps={30} durationInFrames={1} />
  <Composition id="banner" component={Banner} width={2560} height={1440} fps={30} durationInFrames={1} />
</>));
