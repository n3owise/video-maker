import React from "react";
import { AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Ground, theme } from "./theme";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const useSpring = (delay: number, config: { damping: number; stiffness: number; mass: number } = theme.spring.snappy) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config });
};
/** Centres its children on a point. */
export const At: React.FC<{ x: number; y: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, children, style }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, display: "flex", alignItems: "center", justifyContent: "center", ...style }}><div style={{ flexShrink: 0 }}>{children}</div></div>
);

export const Backdrop: React.FC<{ g: Ground; variant: number }> = ({ g, variant }) => {
  const f = useCurrentFrame(), a = Math.sin(f / 28) * 30, b = Math.cos(f / 34) * 30;
  return (
    <AbsoluteFill style={{ background: g.bg }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        {variant % 4 === 0 && <><circle cx={130 + a} cy={330 + b} r={420} fill={g.shape} /><circle cx={1010 - b} cy={1700 + a} r={520} fill={g.shape} /></>}
        {variant % 4 === 1 && <g transform="rotate(-18 540 960)">{[-900, -340, 220, 780, 1340, 1900].map((y) => <rect key={y} x={-500} y={y + (f * 2.2) % 560} width={2100} height={250} fill={g.shape} />)}</g>}
        {variant % 4 === 2 && Array.from({ length: 16 }).map((_, i) => <path key={i} d="M540 900L-160 -900H200Z" fill={i % 2 ? "none" : g.shape} transform={`rotate(${i * 22.5 + f * 0.25} 540 900)`} />)}
        {variant % 4 === 3 && Array.from({ length: 77 }).map((_, i) => { const x = i % 7, y = Math.floor(i / 7); return <circle key={i} cx={x * 180} cy={y * 192} r={34 + 22 * Math.sin(f / 12 + x * 0.7 + y * 0.6)} fill={g.shape} />; })}
      </svg>
    </AbsoluteFill>
  );
};

export const Finish: React.FC = () => (<>
  <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 62%, rgba(20,8,30,.2) 100%)" }} />
  <AbsoluteFill style={{ backgroundImage: `url(${staticFile("grain.png")})`, opacity: 0.03 }} />
</>);

/** Rupee coins falling behind the action. */
export const Rain: React.FC<{ src: string; from?: number; n?: number }> = ({ src, from = 0, n = 13 }) => {
  const f = useCurrentFrame() - from;
  if (f < 0) return null;
  return <AbsoluteFill>{Array.from({ length: n }).map((_, i) => {
    const size = 70 + random(`s${i}`) * 90, x = random(`x${i}`) * 1080, v = 13 + random(`v${i}`) * 13, y = ((f * v + random(`y${i}`) * 2300) % 2300) - 200;
    return <Img key={i} src={src} style={{ position: "absolute", left: x - size / 2, top: y, width: size, height: size, opacity: Math.min(0.9, f / 6), transform: `rotate(${f * (3 + i % 4)}deg) scaleX(${Math.cos(f / 7 + i)})` }} />;
  })}</AbsoluteFill>;
};

export const Picture: React.FC<{ src: string; size: number; delay: number; from?: "below" | "left" | "right" | "spin" }> = ({ src, size, delay, from = "below" }) => {
  const f = useCurrentFrame(), p = useSpring(delay, theme.spring.bouncy), t = Math.max(0, f - delay), off = interpolate(p, [0, 1], [1, 0]);
  const x = from === "left" ? -700 * off : from === "right" ? 700 * off : 0, y = from === "below" ? size * 0.7 * off : 0;
  return <Img src={src} style={{ width: size, height: size, opacity: Math.min(1, p * 3), filter: "drop-shadow(0 22px 18px rgba(20,8,30,.28))", transform: `translate(${x}px, ${y + Math.sin(t / 9) * 9}px) rotate(${(from === "spin" ? -200 : -22) * off + Math.sin(t / 13) * 4}deg) scale(${0.35 + 0.65 * p})` }} />;
};

/** A picture on a disc with rays or a ring, and shapes thrown out as it lands. */
export const Stage: React.FC<{ g: Ground; src: string; r: number; delay: number; look?: number; from?: "below" | "left" | "right" | "spin" }> = ({ g, src, r, delay, look = 0, from }) => {
  const f = useCurrentFrame(), disc = useSpring(delay, theme.spring.smooth), burst = useSpring(delay + 3, theme.spring.smooth), box = r * 3.2;
  const fade = interpolate(f - delay, [10, 26], [1, 0], clamp);
  return (
    <div style={{ position: "relative", width: box, height: box, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`} width={box} height={box} style={{ position: "absolute", inset: 0 }}>
        {look % 3 === 0 && <circle r={Math.max(0, r * disc)} fill={g.disc} />}
        {look % 3 === 1 && <path transform={`rotate(${f * 0.8}) scale(${Math.max(0, disc)})`} fill={g.disc} d={Array.from({ length: 24 }, (_, i) => { const q = i % 2 ? r * 0.9 : r * 1.12, a = (i * Math.PI) / 12; return `${i ? "L" : "M"}${Math.cos(a) * q} ${Math.sin(a) * q}`; }).join("") + "Z"} />}
        {look % 3 === 2 && <><circle r={Math.max(0, r * disc)} fill={g.disc} /><circle r={r * 1.16} fill="none" stroke={g.line} strokeWidth={8} strokeDasharray="46 30" transform={`rotate(${f * 1.2}) scale(${Math.max(0, disc)})`} /></>}
        {fade > 0 && Array.from({ length: 12 }).map((_, i) => <g key={i} transform={`rotate(${i * 30 + 8}) translate(${interpolate(burst, [0, 1], [r * 0.7, r * 1.42])} 0)`} opacity={fade}><rect x={-26} y={-6} width={52} height={12} rx={6} fill={g.line} /></g>)}
      </svg>
      <Picture src={src} size={r * 1.55} delay={delay + 1} from={from} />
    </div>
  );
};

/** Words slam in one by one; the longest one gets a marker-style highlight. */
export const Words: React.FC<{ text: string; size: number; delay: number; g: Ground; width?: number; mark?: boolean }> = ({ text, size, delay, g, width = 940, mark = true }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), list = text.split(" ");
  const hot = mark && list.length > 1 ? list.reduce((k, w, i) => (w.length > list[k].length ? i : k), 0) : -1;
  return (
    <div style={{ width, textAlign: "center", textWrap: "balance", fontSize: size, fontWeight: 800, lineHeight: 1.12, letterSpacing: "-0.02em", color: g.text }}>
      {list.map((w, i) => {
        const p = spring({ frame: f - delay - i * 2, fps, config: theme.spring.snappy }), m = spring({ frame: f - delay - list.length * 2 - 2, fps, config: theme.spring.smooth });
        return <React.Fragment key={i}><span style={{ position: "relative", display: "inline-block", padding: i === hot ? `0 ${size * 0.13}px` : 0, opacity: Math.min(1, p * 2), color: i === hot && m > 0.5 ? g.on : undefined, transform: `translateY(${interpolate(p, [0, 1], [size * 0.5, 0])}px) scale(${interpolate(p, [0, 1], [1.5, 1])})` }}>
          {i === hot && <span style={{ position: "absolute", inset: `${size * 0.02}px 0 ${size * 0.1}px`, borderRadius: size * 0.16, background: g.pill, transform: `rotate(-1.5deg) scaleX(${m})`, transformOrigin: "0 50%" }} />}
          <span style={{ position: "relative" }}>{w}</span></span> </React.Fragment>;
      })}
    </div>
  );
};
