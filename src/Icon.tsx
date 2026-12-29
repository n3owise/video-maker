import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "./theme";

const c = theme.colors;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const line = { fill: "none", stroke: c.primary, strokeWidth: 8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Icons draw in a 200x200 box. `t` runs 0..1 over the scene's main action. */
const icons: Record<string, (t: number, frame: number) => React.ReactNode> = {
  battery: (t) => (<>
    <rect x="22" y="58" width="144" height="84" rx="20" {...line} />
    <path d="M182 86v28" {...line} />
    <rect x="38" y="74" width={interpolate(t, [0, 1], [112, 16])} height="52" rx="8" fill={c.primary} />
  </>),
  sun: (t) => (<>
    <circle cx="100" cy="100" r={interpolate(t, [0, 1], [38, 30])} fill={c.primary} />
    {Array.from({ length: 8 }).map((_, i) => (
      <path key={i} d={`M100 ${100 - 56}V${100 - interpolate(t, [0, 1], [88, 60])}`} {...line} transform={`rotate(${i * 45} 100 100)`} />
    ))}
  </>),
  moon: (t) => (<>
    <path d="M132 28a76 76 0 1 0 42 104A62 62 0 0 1 132 28z" fill={c.primary} transform={`rotate(${interpolate(t, [0, 1], [-24, 0])} 100 100)`} />
    {[[150, 52, 7], [176, 84, 5], [142, 94, 4]].map(([x, y, r], i) => (
      <circle key={i} cx={x} cy={y} r={r * interpolate(t, [0.2 + i * 0.2, 0.5 + i * 0.2], [0, 1], { ...clamp, easing: theme.ease.out })} fill={c.text} />
    ))}
  </>),
  refresh: (t) => {
    const cut = interpolate(t, [0.45, 0.75], [0, 1], { ...clamp, easing: theme.ease.out });
    return (<>
      <g transform={`rotate(${interpolate(t, [0, 0.6], [0, 300], { ...clamp, easing: theme.ease.out })} 100 100)`} opacity={1 - cut * 0.55}>
        <path d="M160 74A66 66 0 0 0 42 68M40 126a66 66 0 0 0 118 6" {...line} />
        <path d="M42 36v34h34M158 164v-34h-34" {...line} />
      </g>
      {cut > 0 && <path d={`M34 34L${34 + 132 * cut} ${34 + 132 * cut}`} {...line} stroke={c.text} strokeWidth={11} />}
    </>);
  },
  wifi: () => <path d="M24 82a108 108 0 0 1 152 0M50 110a71 71 0 0 1 100 0M76 137a34 34 0 0 1 48 0M100 162v1" {...line} />,
  bell: (_t, f) => <g transform={`rotate(${Math.sin(f / 4) * 8 * Math.exp(-f / 40)} 100 30)`}><path d="M46 142h108c-12-14-14-30-14-52a40 40 0 0 0-80 0c0 22-2 38-14 52zM84 164a17 17 0 0 0 32 0" {...line} /></g>,
  lock: () => <><rect x="42" y="88" width="116" height="84" rx="18" {...line} /><path d="M66 88V64a34 34 0 0 1 68 0v24M100 122v18" {...line} /></>,
  clock: (t) => <><circle cx="100" cy="100" r="74" {...line} /><path d="M100 56v44" {...line} transform={`rotate(${t * 360} 100 100)`} /><path d="M100 100h28" {...line} /></>,
  phone: () => <><rect x="56" y="20" width="88" height="160" rx="20" {...line} /><path d="M90 156h20" {...line} /></>,
  bolt: () => <path d="M112 20L48 112h44l-8 68 68-96h-46z" fill={c.primary} />,
  star: () => <path d="M100 22l24 50 54 7-40 38 10 54-48-27-48 27 10-54-40-38 54-7z" fill={c.primary} />,
  heart: () => <path d="M100 170C20 112 26 40 70 40c16 0 26 10 30 22 4-12 14-22 30-22 44 0 50 72-30 130z" fill={c.primary} />,
};

export const Icon: React.FC<{ name?: string; size: number; delay?: number }> = ({ name = "star", size, delay = 0 }) => {
  const frame = useCurrentFrame() - delay;
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: theme.spring.bouncy });
  const t = interpolate(frame, [0.4 * fps, 2.2 * fps], [0, 1], { ...clamp, easing: theme.ease.inOut });
  return (
    <div style={{
      width: size, height: size, opacity: Math.min(1, enter),
      transform: `translateY(${interpolate(enter, [0, 1], [80, 0]) + Math.sin(frame / 26) * 6}px) scale(${interpolate(enter, [0, 1], [0.7, 1])}) rotate(${interpolate(enter, [0, 1], [-10, 0])}deg)`,
    }}>
      <svg viewBox="0 0 200 200" width={size} height={size}>{(icons[name] ?? icons.star)(t, Math.max(0, frame))}</svg>
    </div>
  );
};
