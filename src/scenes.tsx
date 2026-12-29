import React from "react";
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { At, Backdrop, clamp, Picture, Rain, Stage, useSpring, Words } from "./parts";
import { Ground, theme } from "./theme";
import { SceneData, sceneFrames } from "./timing";

export type P = { s: SceneData; g: Ground; next: Ground; pic: (n?: string) => string; variant: number };
const fit = (t: string, big: number) => (t.length > 20 ? big * 0.76 : t.length > 13 ? big * 0.88 : big);
const FROM = ["left", "right", "spin", "below"] as const;
/** The second picture arrives halfway through the line. */
export const detailAt = (s: SceneData, fps: number) => Math.round((s.at + (s.seconds - s.at) * 0.45) * fps);

/** Big picture that swaps to a second one, hard, halfway through. */
const Swap: React.FC<P & { y: number; r: number; first: number }> = ({ s, g, pic, variant, y, r, first }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), at = detailAt(s, fps), go = useSpring(at, theme.spring.smooth);
  return (<>
    {go < 0.98 && <At x={540 - go * 1100} y={y} style={{ transform: `rotate(${-14 * go}deg)`, transformOrigin: "0 0" }}><Stage g={g} src={pic(s.picture)} r={r} delay={first} look={variant} from={FROM[variant % 4]} /></At>}
    {f >= at - 2 && <At x={540} y={y}><Stage g={g} src={pic(s.detail)} r={r} delay={at} look={variant + 1} from="right" /></At>}
  </>);
};

export const Hook: React.FC<P> = (p) => (<>
  <Rain src={p.pic("rupee-coin")} />
  <Swap {...p} y={1130} r={365} first={-12} />
  <At x={540} y={480}><Words text={p.s.headline!} size={fit(p.s.headline!, 168)} delay={0} g={p.g} /></At>
</>);

export const PictureScene: React.FC<P> = (p) => {
  const top = p.variant % 2 === 0;
  return (<><Swap {...p} y={top ? 1110 : 790} r={380} first={2} /><At x={540} y={top ? 460 : 1420}><Words text={p.s.title!} size={fit(p.s.title!, 146)} delay={4} g={p.g} /></At></>);
};

export const countStart = 4, countFrames = 26;
const show = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const Big: React.FC<{ text: string; size: number; color: string }> = ({ text, size, color }) => <div style={{ fontSize: size, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.03em", color, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{text}</div>;

export const NumberScene: React.FC<P> = ({ s, g, pic }) => {
  const f = useCurrentFrame(), v = s.value!, year = Number.isInteger(v) && v >= 1900 && v <= 2100;
  const p = interpolate(f, [countStart, countStart + countFrames], [0, 1], { ...clamp, easing: theme.ease.out }), land = useSpring(countStart + countFrames - 6, theme.spring.bouncy);
  const now = year ? String(Math.round(v - 40 * (1 - p))) : show(Number.isInteger(v) ? Math.round(v * p) : +(v * p).toFixed(1)), u = s.unit ?? "";
  const full = (n: string) => `${u.includes("rupees") ? "₹" : ""}${n}${u === "%" || u === "x" ? u : ""}`, word = u.replace("rupees", "").trim(), R = 420, len = 2 * Math.PI * R;
  const size = Math.min(330, 700 / (full(year ? "2000" : show(v)).length * 0.6));
  return (<>
    <At x={540} y={400}><Words text={s.title!} size={fit(s.title!, 128)} delay={2} g={g} /></At>
    <AbsoluteFill><svg viewBox="0 0 1080 1920" width="100%" height="100%"><circle cx={540} cy={1020} r={R} fill={g.shape} /><circle cx={540} cy={1020} r={R} fill="none" stroke={g.line} strokeWidth={30} strokeLinecap="round" strokeDasharray={`${len * p} ${len}`} transform="rotate(-90 540 1020)" /></svg></AbsoluteFill>
    <At x={540} y={word && u !== "%" && u !== "x" ? 970 : 1020} style={{ transform: `scale(${0.82 + 0.18 * land})`, transformOrigin: "0 0" }}><Big text={full(now)} size={size} color={g.text} /></At>
    {word && u !== "%" && u !== "x" && <At x={540} y={1190}><Words text={word} size={110} width={600} delay={18} g={g} /></At>}
    <At x={850} y={1420}><Picture src={pic(s.picture)} size={390} delay={12} from="right" /></At>
  </>);
};

export const Steps: React.FC<P> = ({ s, g, pic, variant }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), at = s.items!.map((i) => Math.round(i.at * fps) - 3), ys = [640, 1040, 1440];
  return (<>
    <At x={540} y={330}><Words text={s.title!} size={fit(s.title!, 124)} delay={0} g={g} /></At>
    {ys.map((y, i) => f < at[i] + 6 && <div key={`w${i}`} style={{ position: "absolute", left: 60, right: 60, top: y - 170, height: 340, borderRadius: 60, border: `8px dashed ${g.disc}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 170, fontWeight: 800, color: g.disc, transform: `scale(${1 + 0.012 * Math.sin(f / 5 + i)})` }}>?</div>)}
    {s.items!.map((it, i) => {
      const p = spring({ frame: f - at[i], fps, config: theme.spring.snappy }), on = f >= at[i] && f < (at[i + 1] ?? 1e6), left = (i + variant) % 2 === 0;
      const k = interpolate(f, [at[i + 1] ?? 1e6, (at[i + 1] ?? 1e6) + 6], [1, 0], clamp);
      return p > 0 && <div key={i} style={{ position: "absolute", left: 60, right: 60, top: ys[i] - 170, height: 340, borderRadius: 60, background: on ? g.disc : g.shape, transform: `translateX(${(left ? -1 : 1) * 1100 * (1 - p)}px) scale(${0.95 + 0.05 * k}) rotate(${(left ? -1 : 1) * 1.2 * k}deg)` }}>
        <div style={{ position: "absolute", left: 30, top: 25 }}><Picture src={pic(it.picture)} size={290} delay={at[i] + 3} from="below" /></div>
        <div style={{ position: "absolute", left: 330, right: 30, top: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: it.label!.length > 11 ? 88 : 108, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.05, color: on && ["#FFF4DA", "#FFE7C9", "#FFD27A"].includes(g.disc) ? "#1D1538" : g.text }}>{it.label}</div>
        <div style={{ position: "absolute", left: -22, top: -22, width: 96, height: 96, borderRadius: 48, background: g.pill, color: g.on, fontSize: 64, fontWeight: 800, lineHeight: "104px", textAlign: "center" }}>{i + 1}</div>
      </div>;
    })}
  </>);
};

export const Compare: React.FC<P> = ({ s, g, next, pic, variant }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), [a, b] = s.items!, at = Math.round(b.at * fps) - 3, myth = s.type === "myth";
  const split = useSpring(at, theme.spring.snappy), h = interpolate(split, [0, 1], [1920, 960]), pill = useSpring(at + 3, theme.spring.bouncy), strike = interpolate(f, [at - 2, at + 7], [0, 1], { ...clamp, easing: theme.ease.out });
  const Stamp: React.FC<{ ok: boolean; delay: number }> = ({ ok, delay }) => {
    const p = useSpring(delay, theme.spring.bouncy);
    return <div style={{ padding: "16px 34px 4px", border: `14px solid ${ok ? theme.up : theme.down}`, borderRadius: 26, background: "#FFF6E3", color: ok ? theme.up : theme.down, fontSize: 92, fontWeight: 800, lineHeight: 1.1, opacity: Math.min(1, p * 2), transform: `rotate(${ok ? 7 : -9}deg) scale(${2.4 - 1.4 * p})` }}>{ok ? "SACH" : "MYTH"}</div>;
  };
  return (<>
    <At x={540} y={interpolate(split, [0, 1], [860, 420])} style={{ transform: `scale(${interpolate(split, [0, 1], [1.45, 1])})`, transformOrigin: "0 0" }}><Stage g={g} src={pic(a.picture)} r={205} delay={1} look={variant} from="left" /></At>
    <At x={540} y={interpolate(split, [0, 1], [1420, 795])}><div style={{ position: "relative" }}><Words text={a.label!} size={fit(a.label!, 122)} delay={3} g={g} mark={false} />{myth && <div style={{ position: "absolute", left: "12%", width: `${76 * strike}%`, top: "44%", height: 20, borderRadius: 10, background: g.line, transform: "rotate(-3deg)" }} />}</div></At>
    {myth && <At x={interpolate(split, [0, 1], [790, 850])} y={interpolate(split, [0, 1], [480, 300])}><Stamp ok={false} delay={12} /></At>}
    <div style={{ position: "absolute", left: 0, right: 0, top: h, height: 960, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, height: 1920 }}><Backdrop g={next} variant={variant + 1} /></div>
      <At x={540} y={350}><Stage g={next} src={pic(b.picture)} r={205} delay={at + 1} look={variant + 1} from="right" /></At>
      <At x={540} y={725}><Words text={b.label!} size={fit(b.label!, 122)} delay={at + 4} g={next} mark={false} /></At>
      {myth && <At x={850} y={200}><Stamp ok delay={at + 10} /></At>}
    </div>
    {!myth && <At x={540} y={960}><div style={{ padding: "16px 50px 4px", borderRadius: 70, background: "#FFF6E3", color: "#1D1538", fontSize: 76, fontWeight: 800, lineHeight: 1.25, whiteSpace: "nowrap", opacity: Math.min(1, pill), transform: `rotate(-2deg) scale(${pill})` }}>{s.title}</div></At>}
  </>);
};

const SHAPES = {
  up: [0.1, 0.24, 0.18, 0.4, 0.34, 0.56, 0.5, 0.74, 0.7, 0.96], down: [0.94, 0.8, 0.86, 0.62, 0.68, 0.46, 0.5, 0.28, 0.32, 0.08],
  up_and_down: [0.4, 0.72, 0.3, 0.66, 0.2, 0.6, 0.36, 0.86, 0.44, 0.7], crash_then_recover: [0.62, 0.74, 0.7, 0.36, 0.1, 0.22, 0.4, 0.58, 0.8, 0.98],
};
export const Chart: React.FC<P> = ({ s, g, pic }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), v = SHAPES[s.trend ?? "up"], X = (i: number) => 150 + (i * 720) / 9, Y = (n: number) => 1480 - n * 720;
  const end = sceneFrames(s, fps) * 0.72, t = interpolate(f, [3, end], [0, 9], { ...clamp, easing: theme.ease.inOut }), k = Math.min(8, Math.floor(t)), hx = X(t), hy = Y(v[k] + (v[k + 1] - v[k]) * (t - k)), box = useSpring(0, theme.spring.smooth);
  return (<>
    <At x={540} y={400}><Words text={s.title!} size={fit(s.title!, 134)} delay={2} g={g} /></At>
    <AbsoluteFill style={{ opacity: Math.min(1, box), transform: `translateY(${120 * (1 - box)}px)` }}><svg viewBox="0 0 1080 1920" width="100%" height="100%">
      <rect x={60} y={640} width={960} height={960} rx={60} fill="#FFFDF6" />
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M110 ${Y(i / 4)}H970`} stroke="#E7DFCD" strokeWidth={4} />)}
      {v.map((n, i) => { if (!i) return null; const p = spring({ frame: f - 3 - (i / 9) * (end - 3) * 0.86, fps, config: theme.spring.bouncy }), up = n >= v[i - 1], top = Y(Math.max(n, v[i - 1])), h = Math.max(24, Math.abs(Y(n) - Y(v[i - 1]))), c = up ? theme.up : theme.down; return p > 0 && <g key={i} transform={`translate(${X(i - 0.5)} ${top + h / 2}) scale(1 ${p})`}><path d={`M0 ${-h / 2 - 34}V${h / 2 + 34}`} stroke={c} strokeWidth={7} opacity={0.55} /><rect x={-25} y={-h / 2} width={50} height={h} rx={9} fill={c} opacity={0.55} /></g>; })}
      <path d={`M${v.slice(0, k + 1).map((n, i) => `${X(i)} ${Y(n)}`).join("L")}L${hx} ${hy}`} fill="none" stroke="#17254E" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
    </svg></AbsoluteFill>
    <At x={hx} y={hy - 60}><Picture src={pic(s.picture)} size={270} delay={3} from="spin" /></At>
  </>);
};

export const Flow: React.FC<P> = ({ s, g, pic, variant }) => {
  const f = useCurrentFrame(), draw = interpolate(f, [8, 24], [0, 1], { ...clamp, easing: theme.ease.inOut }), q = (t: number) => { const a = [300, 760], c = [980, 960], b = [780, 1330], u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; };
  return (<>
    <At x={540} y={350}><Words text={s.title!} size={fit(s.title!, 126)} delay={0} g={g} /></At>
    <AbsoluteFill><svg viewBox="0 0 1080 1920" width="100%" height="100%"><path d="M300 760Q980 960 780 1330" pathLength={1} fill="none" stroke={g.line} strokeWidth={20} strokeLinecap="round" strokeDasharray={`${draw} 1`} opacity={0.6} /></svg></AbsoluteFill>
    <At x={300} y={760}><Stage g={g} src={pic(s.from_picture)} r={215} delay={2} look={variant} from="left" /></At>
    <At x={300} y={1115}><Words text={s.from!} size={fit(s.from!, 86)} width={460} delay={6} g={g} mark={false} /></At>
    <At x={780} y={1330}><Stage g={g} src={pic(s.to_picture)} r={215} delay={16} look={variant + 1} from="right" /></At>
    <At x={770} y={1665}><Words text={s.to!} size={fit(s.to!, 86)} width={460} delay={20} g={g} mark={false} /></At>
    {f > 18 && [0, 1, 2, 3].map((i) => { const t = ((f - 18) / 30 + i / 4) % 1; if (f - 18 < i * 7.5 && t < i / 4 + 0.001) return null; const [x, y] = q(0.16 + 0.68 * t); return <At key={i} x={x} y={y}><Img src={pic("rupee-coin")} style={{ width: 118, height: 118, opacity: Math.min(1, t * 8, (1 - t) * 8), transform: `rotate(${f * 9 + i * 40}deg)` }} /></At>; })}
  </>);
};

export const Growth: React.FC<P> = ({ s, g, pic }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), at = Math.round(s.items![1].at * fps), pts = s.points!, max = pts[6].value, inf = s.kind === "inflation";
  const p = interpolate(f, [at, at + 26], [0, 1], { ...clamp, easing: theme.ease.out }), big = useSpring(at, theme.spring.bouncy), text = (n: number) => `₹${show(n)}${s.unit}`;
  const chip = [inf ? `Aaj ₹${show(s.amount!)}` : `₹${show(s.amount!)}${s.kind === "sip" ? "/mahina" : " ek baar"}`, `${s.years} saal`], size = Math.min(250, 900 / (text(s.value!).length * 0.56));
  return (<>
    {p > 0 && <Rain src={pic("rupee-coin")} from={at} n={16} />}
    <At x={540} y={320}><Words text={s.title!} size={fit(s.title!, 118)} delay={0} g={g} /></At>
    {f < at && <At x={430} y={850} style={{ transform: `scale(${interpolate(f, [0, at], [0.75, 1.2])})`, transformOrigin: "0 0" }}><Picture src={pic(inf ? "shopping-cart" : "piggy-bank")} size={400} delay={6} /></At>}
    {f < at && !inf && [0, 1, 2, 3, 4, 5, 6].map((i) => { const t = (f - 14 - i * 9) / 14; return t > 0 && t < 1 && <At key={i} x={440 + (i % 2 ? 1 : -1) * 90 * (1 - t)} y={600 + 130 * t * t}><Img src={pic("rupee-coin")} style={{ width: 110, height: 110, transform: `rotate(${f * 12}deg)` }} /></At>; })}
    <AbsoluteFill style={{ top: 480, height: 100, flexDirection: "row", justifyContent: "center", gap: 26 }}>{chip.map((c, i) => { const q = spring({ frame: f - 6 - i * Math.round(at * 0.42), fps, config: theme.spring.bouncy }); return <div key={c} style={{ padding: "18px 34px 6px", borderRadius: 60, background: g.pill, color: g.on, fontSize: 64, fontWeight: 800, lineHeight: 1.2, whiteSpace: "nowrap", opacity: Math.min(1, q * 2), transform: `scale(${q})` }}>{c}</div>; })}</AbsoluteFill>
    <AbsoluteFill><svg viewBox="0 0 1080 1920" width="100%" height="100%">
      {pts.slice(1).map((d, i) => { const q = Math.max(0, spring({ frame: f - 10 - i * ((at - 4) / 6), fps, config: theme.spring.snappy })), h = (d.value / max) * 640 * q, low = (Math.min(d.put, d.value) / max) * 640 * q, x = 90 + i * 153; return <g key={i}><rect x={x} y={1640 - h} width={130} height={h} rx={20} fill={inf ? theme.down : theme.up} /><rect x={x} y={1640 - low} width={130} height={low} rx={20} fill={g.line} /></g>; })}
      <path d="M70 1646H1010" stroke={g.text} strokeWidth={10} strokeLinecap="round" />
    </svg></AbsoluteFill>
    {p > 0 && <At x={540} y={790} style={{ transform: `scale(${0.5 + 0.5 * big})`, transformOrigin: "0 0" }}><div style={{ background: g.bg, borderRadius: 60, padding: "20px 40px 0" }}><Big text={text(p === 1 ? s.value! : Number.isInteger(s.value!) ? Math.round(s.value! * p) : +(s.value! * p).toFixed(1))} size={size} color={g.text} /></div></At>}
    <At x={540} y={1700}><div style={{ fontSize: 40, fontWeight: 600, color: g.text, whiteSpace: "nowrap" }}>{s.note}</div></At>
  </>);
};

export const Outro: React.FC<P & { all: string[] }> = ({ s, g, pic, all }) => {
  const f = useCurrentFrame(), b = useSpring(14, theme.spring.bouncy);
  return (<>
    <At x={540} y={830}><Stage g={g} src={pic(all[0])} r={235} delay={0} look={1} from="spin" /></At>
    {all.slice(1, 9).map((n, i, l) => { const t = (i / l.length) * 2 * Math.PI - Math.PI / 2 + f / 90; return <At key={n} x={540 + Math.cos(t) * 390} y={830 + Math.sin(t) * 390}><Picture src={pic(n)} size={190} delay={3 + i * 2} /></At>; })}
    <At x={540} y={1430}><Words text={s.headline!} size={fit(s.headline!, 140)} delay={4} g={g} /></At>
    <At x={540} y={1610}><div style={{ padding: "18px 56px 4px", borderRadius: 70, background: g.pill, color: g.on, fontSize: 78, fontWeight: 800, lineHeight: 1.25, opacity: Math.min(1, b * 2), transform: `scale(${b * (1 + 0.04 * Math.sin(f / 4))})` }}>Follow karo</div></At>
    <At x={540} y={1735}><div style={{ fontSize: 38, fontWeight: 600, color: g.text, whiteSpace: "nowrap", opacity: 0.85 }}>Sirf education ke liye, investment advice nahi</div></At>
  </>);
};
