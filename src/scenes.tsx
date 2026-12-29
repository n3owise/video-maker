import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { At, Backdrop, clamp, Picture, Stage, useSpring, Words } from "./parts";
import { Ground, theme } from "./theme";
import { SceneData } from "./timing";

type P = { s: SceneData; g: Ground; next: Ground; pic: (n?: string) => string; variant: number };
const fit = (t: string, big: number) => (t.length > 20 ? big * 0.72 : t.length > 12 ? big * 0.86 : big);

export const Hook: React.FC<P> = ({ s, g, pic }) => (<>
  <At x={540} y={750}><Stage g={g} src={pic(s.picture)} r={360} delay={-22} motion={s.motion} /></At>
  <At x={540} y={1420}><Words text={s.headline!} size={fit(s.headline!, 158)} delay={4} color={g.text} /></At>
</>);

/** The second picture arrives halfway through the line. */
export const detailAt = (s: SceneData, fps: number) => Math.round((s.at + (s.seconds - s.at) * 0.48) * fps);
const Medal: React.FC<{ g: Ground; src: string; delay: number }> = ({ g, src, delay }) => {
  const p = useSpring(delay, theme.spring.bouncy);
  return <div style={{ width: 300, height: 300, borderRadius: 150, background: g.text, border: `14px solid ${g.bg}`, display: "flex", alignItems: "center", justifyContent: "center", opacity: Math.min(1, p * 2), transform: `scale(${p}) rotate(${interpolate(p, [0, 1], [40, 0])}deg)` }}><Picture src={src} size={190} delay={delay + 4} motion="swing" /></div>;
};

export const PictureScene: React.FC<P> = ({ s, g, pic, variant }) => {
  const { fps } = useVideoConfig(), top = variant % 2 === 0, y = top ? 1090 : 800, second = detailAt(s, fps);
  return (<>
    <At x={540} y={y}><Stage g={g} src={pic(s.picture)} r={385} delay={6} motion={s.motion} clear={top ? "top" : "bottom"} /></At>
    {s.detail && <At x={825} y={y + (top ? 290 : 265)}><Medal g={g} src={pic(s.detail)} delay={second} /></At>}
    <At x={540} y={top ? 420 : 1450}><Words text={s.label!} size={fit(s.label!, 140)} delay={12} color={g.text} /></At>
  </>);
};

export const countStart = 14, countFrames = 44;
export const NumberScene: React.FC<P> = ({ s, g, pic }) => {
  const f = useCurrentFrame(), v = s.value!, year = Number.isInteger(v) && v >= 1500 && v <= 2100;
  const p = interpolate(f, [countStart, countStart + countFrames], [0, 1], { ...clamp, easing: theme.ease.out });
  const land = useSpring(countStart + countFrames - 8, theme.spring.bouncy), box = useSpring(8, theme.spring.smooth);
  const dec = (String(v).split(".")[1] ?? "").length;
  const show = (n: number) => (year ? String(Math.round(n)) : n.toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  const size = Math.min(330, 720 / (show(v).length * 0.62)), R = 430, len = 2 * Math.PI * R;
  return (<>
    <At x={540} y={370}><Words text={s.label!} size={fit(s.label!, 118)} delay={6} color={g.text} /></At>
    <AbsoluteFill><svg viewBox="0 0 1080 1920" width="100%" height="100%">
      <circle cx={540} cy={1000} r={Math.max(0, R * box)} fill={g.shape} />
      <circle cx={540} cy={1000} r={R} fill="none" stroke={g.line} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${len * p} ${len}`} transform="rotate(-90 540 1000)" opacity={p > 0 ? 1 : 0} />
    </svg></AbsoluteFill>
    <At x={540} y={1000}><div style={{ fontSize: size, fontWeight: 800, lineHeight: 1, color: g.text, fontVariantNumeric: "tabular-nums", opacity: Math.min(1, box), transform: `scale(${0.92 + 0.08 * land})` }}>{show(year ? v - 60 * (1 - p) : v * p)}</div></At>
    {s.unit && <At x={540} y={1000 + Math.max(150, size * 0.55)}><Words text={s.unit} size={84} width={640} delay={countStart + countFrames - 12} color={g.text} /></At>}
    <At x={830} y={1410}><Picture src={pic(s.picture)} size={330} delay={26} motion="swing" /></At>
  </>);
};

export const Steps: React.FC<P> = ({ s, g, pic }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const at = s.items!.map((i) => Math.round(i.at * fps)), spots = [[290, 670], [790, 1050], [290, 1430]];
  return (<>
    <At x={540} y={330}><Words text={s.label!} size={fit(s.label!, 112)} delay={4} color={g.text} /></At>
    <AbsoluteFill><svg viewBox="0 0 1080 1920" width="100%" height="100%">
      {["M290 670C290 900 790 820 790 1050", "M790 1050C790 1280 290 1200 290 1430"].map((d, i) => {
        const p = interpolate(f, [at[i + 1] - 16, at[i + 1] + 2], [0, 1], { ...clamp, easing: theme.ease.inOut });
        return p > 0 && <path key={d} d={d} pathLength={1} fill="none" stroke={g.line} strokeWidth={14} strokeLinecap="round" strokeDasharray={`${p} 1`} />;
      })}
    </svg></AbsoluteFill>
    {s.items!.map((it, i) => <Step key={i} g={g} x={spots[i][0]} y={spots[i][1]} n={i + 1} label={it.label!} src={pic(it.picture)} at={at[i]} until={at[i + 1] ?? 1e6} />)}
  </>);
};
const Step: React.FC<{ g: Ground; x: number; y: number; n: number; label: string; src: string; at: number; until: number }> = ({ g, x, y, n, label, src, at, until }) => {
  const f = useCurrentFrame(), badge = useSpring(at + 9, theme.spring.bouncy), left = x < 540;
  const active = interpolate(f, [at, at + 12, until, until + 12], [0, 1, 1, 0], { ...clamp, easing: theme.ease.inOut });
  return (<>
    <At x={x} y={y} style={{ transform: `scale(${1 + active * 0.08})`, transformOrigin: "0 0" }}><Stage g={g} src={src} r={175} delay={at - 4} orbit={false} motion={active > 0.5 ? "pulse" : "float"} /></At>
    <At x={x + (left ? -135 : 135)} y={y - 135}><div style={{ width: 84, height: 84, borderRadius: 42, background: g.text, color: g.bg, fontSize: 56, fontWeight: 800, lineHeight: "92px", textAlign: "center", opacity: Math.min(1, badge), transform: `scale(${badge})` }}>{n}</div></At>
    <At x={left ? 755 : 325} y={y}><Words text={label} size={label.length > 11 ? 82 : 98} width={450} align="center" delay={at + 5} color={g.text} /></At>
  </>);
};

export const Compare: React.FC<P> = ({ s, g, next, pic, variant }) => {
  const { fps } = useVideoConfig(), [a, b] = s.items!, at = Math.round(b.at * fps);
  const split = useSpring(at - 14, theme.spring.smooth), h = interpolate(split, [0, 1], [1920, 960]), pill = useSpring(at + 4, theme.spring.bouncy);
  return (<>
    <At x={540} y={interpolate(split, [0, 1], [900, 510])} style={{ transform: `scale(${interpolate(split, [0, 1], [1.3, 1])})`, transformOrigin: "0 0" }}><Stage g={g} src={pic(a.picture)} r={225} delay={4} orbit={false} motion="float" /></At>
    <At x={540} y={interpolate(split, [0, 1], [1360, 810])}><Words text={a.label!} size={fit(a.label!, 108)} delay={10} color={g.text} /></At>
    <div style={{ position: "absolute", left: 0, right: 0, top: h, height: 960, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, height: 1920 }}><Backdrop g={next} variant={variant + 1} /></div>
      <At x={540} y={330}><Stage g={next} src={pic(b.picture)} r={225} delay={at - 2} orbit={false} motion="float" /></At>
      <At x={540} y={630}><Words text={b.label!} size={fit(b.label!, 108)} delay={at + 6} color={next.text} /></At>
    </div>
    <At x={540} y={960}><div style={{ padding: "14px 48px 6px", borderRadius: 70, background: "#FFF6E3", color: "#2A1B3D", fontSize: 68, fontWeight: 800, lineHeight: 1.3, whiteSpace: "nowrap", opacity: Math.min(1, pill), transform: `translateY(${interpolate(pill, [0, 1], [40, 0])}px) scale(${interpolate(pill, [0, 1], [0.6, 1])})` }}>{s.label}</div></At>
  </>);
};

export const Outro: React.FC<P & { all: string[] }> = ({ s, g, pic, all }) => {
  const f = useCurrentFrame();
  return (<>
    <At x={540} y={790}><Stage g={g} src={pic(all[0])} r={225} delay={4} orbit={false} motion="pulse" /></At>
    {all.slice(1, 8).map((n, i, l) => {
      const t = (i / l.length) * 2 * Math.PI - Math.PI / 2 + f / 160;
      return <At key={n} x={540 + Math.cos(t) * 375} y={790 + Math.sin(t) * 375}><Picture src={pic(n)} size={185} delay={12 + i * 4} /></At>;
    })}
    <At x={540} y={1430}><Words text={s.headline!} size={fit(s.headline!, 140)} delay={10} color={g.text} /></At>
  </>);
};
