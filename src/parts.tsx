import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Ground, theme } from "./theme";
import { Motion } from "./timing";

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
  const f = useCurrentFrame(), a = Math.sin(f / 60) * 26, b = Math.cos(f / 75) * 26;
  return (
    <AbsoluteFill style={{ background: g.bg }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        {variant % 3 === 0 && <><circle cx={130 + a} cy={330 + b} r={420} fill={g.shape} /><circle cx={1010 - b} cy={1700 + a} r={520} fill={g.shape} /></>}
        {variant % 3 === 1 && <g transform={`rotate(${-18 + a / 14} 540 960)`}>{[-300, 260, 820, 1380, 1940].map((y) => <rect key={y} x={-400} y={y + b} width={1900} height={250} fill={g.shape} />)}</g>}
        {variant % 3 === 2 && [980, 760, 540].map((r, i) => <circle key={r} cx={540} cy={900} r={r + a * (i + 1) * 0.4} fill={i % 2 ? g.bg : g.shape} />)}
      </svg>
    </AbsoluteFill>
  );
};

export const Finish: React.FC = () => {
  // The grain stays still: moving grain made files three times larger.
  return (<>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 62%, rgba(20,8,30,.2) 100%)" }} />
    <AbsoluteFill style={{ backgroundImage: `url(${staticFile("grain.png")})`, opacity: 0.035 }} />
  </>);
};

const idle = (m: Motion, f: number) => ({
  float: `translateY(${Math.sin(f / 16) * 16}px)`,
  spin: `rotate(${f * 0.9}deg)`,
  pulse: `scale(${1 + Math.max(0, Math.sin(f / 7)) ** 3 * 0.08})`,
  shake: `rotate(${Math.sin(f / 2.4) * 5 * Math.max(0, Math.sin(f / 24)) ** 2}deg)`,
  rise: `translateY(${-22 * Math.sin(f / 30)}px) scale(${1 + 0.05 * Math.sin(f / 30)})`,
  swing: `rotate(${Math.sin(f / 18) * 8}deg)`,
}[m]);

export const Picture: React.FC<{ src: string; size: number; delay: number; motion?: Motion }> = ({ src, size, delay, motion = "float" }) => {
  const f = useCurrentFrame(), p = useSpring(delay, theme.spring.bouncy);
  return (
    <div style={{ width: size, height: size, opacity: Math.min(1, p * 2), transform: `translateY(${interpolate(p, [0, 1], [size * 0.3, 0])}px) scale(${interpolate(p, [0, 1], [0.35, 1])}) rotate(${interpolate(p, [0, 1], [-18, 0])}deg)` }}>
      <Img src={src} style={{ width: size, height: size, transform: idle(motion, Math.max(0, f - delay - 12)) }} />
    </div>
  );
};

/** A picture on a disc, with a drawn orbit and small shapes thrown out as it lands. */
export const Stage: React.FC<{ g: Ground; src: string; r: number; delay: number; motion?: Motion; orbit?: boolean; clear?: "top" | "bottom" }> = ({ g, src, r, delay, motion, orbit = true, clear = "bottom" }) => {
  const f = useCurrentFrame(), disc = useSpring(delay, theme.spring.smooth), ring = useSpring(delay + 8, theme.spring.smooth), burst = useSpring(delay + 6, theme.spring.smooth);
  const R = r * 1.2, len = 2 * Math.PI * R, box = r * 3.2;
  return (
    <div style={{ position: "relative", width: box, height: box, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`} width={box} height={box} style={{ position: "absolute", inset: 0 }}>
        <circle r={Math.max(0, r * disc)} fill={g.disc} />
        {orbit && <>
          <g transform={`rotate(${-90 + f * 0.35})`}><circle r={R} fill="none" stroke={g.line} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${len * 0.72 * Math.max(0, Math.min(1, ring))} ${len}`} opacity={0.9} /></g>
          <circle r={18} fill={g.text} transform={`rotate(${f * 1.4}) translate(${R} 0) scale(${Math.max(0, ring)})`} />
          {/* keep the side with the title empty */}
          {[8, 172, 208, 243, 292, 330].map((d0) => (clear === "top" ? -d0 : d0)).map((deg, i) => {
            const d = interpolate(burst, [0, 1], [r * 0.7, R * (1.13 + (i % 3) * 0.07)]);
            return <g key={deg} transform={`rotate(${deg + Math.sin(f / 50 + i) * 5}) translate(${d} 0) rotate(${f * (i % 2 ? 1 : -1)}) scale(${Math.max(0, burst)})`}>
              {i % 3 === 0 ? <rect x={-13} y={-13} width={26} height={26} rx={5} fill={g.line} /> : i % 3 === 1 ? <path d="M-16 0H16M0-16V16" stroke={g.text} strokeWidth={8} strokeLinecap="round" /> : <circle r={11} fill="none" stroke={g.text} strokeWidth={6} />}
            </g>;
          })}
        </>}
      </svg>
      <Picture src={src} size={r * 1.42} delay={delay + 3} motion={motion} />
    </div>
  );
};

/** Devanagari needs room above and below, so no tight leading or tracking. */
export const Words: React.FC<{ text: string; size: number; delay: number; color: string; width?: number; align?: "center" | "left" | "right" }> = ({ text, size, delay, color, width = 920, align = "center" }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ width, textAlign: align, textWrap: "balance", fontSize: size, fontWeight: 800, lineHeight: 1.2, color }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - delay - i * 4, fps, config: theme.spring.snappy });
        return <React.Fragment key={i}><span style={{ display: "inline-block", opacity: Math.min(1, p), transform: `translateY(${interpolate(p, [0, 1], [size * 0.6, 0])}px) scale(${interpolate(p, [0, 1], [0.85, 1])})` }}>{w}</span> </React.Fragment>;
      })}
    </div>
  );
};
