import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Icon } from "./Icon";
import { theme } from "./theme";
import { LEAD, Props, SceneData, sceneFrames, Word } from "./timing";

const c = theme.colors;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const MARGIN = 90;

const Background: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: c.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px circle at ${540 + Math.sin(f / 55) * 160}px ${640 + Math.cos(f / 70) * 90}px, ${c.accent}66, transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(800px circle at ${900 + Math.cos(f / 80) * 120}px 1900px, ${c.accent}33, transparent 70%)` }} />
    </AbsoluteFill>
  );
};

const Finish: React.FC = () => {
  const f = useCurrentFrame();
  return (<>
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.18), transparent 25%, transparent 72%, rgba(0,0,0,.3))" }} />
    <AbsoluteFill style={{ backgroundImage: `url(${staticFile("grain.png")})`, backgroundPosition: `${(f * 71) % 256}px ${(f * 113) % 256}px`, opacity: 0.03 }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,.32) 100%)" }} />
  </>);
};

const Progress: React.FC<{ frames: number[] }> = ({ frames }) => {
  const f = useCurrentFrame();
  let start = 0;
  return (
    <div style={{ position: "absolute", top: 236, left: MARGIN, right: MARGIN, display: "flex", gap: 12 }}>
      {frames.map((n, i) => {
        const p = Math.min(1, Math.max(0, (f - start) / n));
        start += n;
        return <div key={i} style={{ flex: 1, height: 8, borderRadius: 4, background: c.track, overflow: "hidden" }}><div style={{ width: `${p * 100}%`, height: "100%", background: c.text }} /></div>;
      })}
    </div>
  );
};

const Title: React.FC<{ text: string; size: number; delay: number }> = ({ text, size, delay }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: size * 0.24, fontSize: size, fontWeight: 800, letterSpacing: "-0.035em", lineHeight: 1.02, color: c.text }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - delay - i * 3, fps, config: theme.spring.snappy });
        return <span key={i} style={{ display: "inline-block", opacity: Math.min(1, p), transform: `translateY(${interpolate(p, [0, 1], [60, 0])}px) scale(${interpolate(p, [0, 1], [0.9, 1])})` }}>{w}</span>;
      })}
    </div>
  );
};

/** Splits at punctuation, then divides long phrases evenly so no word is stranded. */
const pages = (words: Word[]) => {
  const phrases: Word[][] = [[]];
  for (const w of words) {
    phrases[phrases.length - 1].push(w);
    if (/[.,?!]$/.test(w.text)) phrases.push([]);
  }
  return phrases.filter((p) => p.length).flatMap((p) => {
    const total = p.reduce((n, w) => n + w.text.length + 1, 0), parts = Math.ceil(total / 27);
    const out: Word[][] = Array.from({ length: parts }, () => []);
    let used = 0;
    for (const w of p) {
      out[Math.min(parts - 1, Math.floor(((used + w.text.length / 2) / total) * parts))].push(w);
      used += w.text.length + 1;
    }
    return out.filter((x) => x.length);
  });
};

const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = f / fps - LEAD;
  const all = pages(words);
  const idx = all.reduce((k, p, i) => (now >= p[0].start - 0.06 ? i : k), -1);
  if (idx < 0) return null;
  const page = all[idx];
  const enter = spring({ frame: f - Math.round((page[0].start - 0.06 + LEAD) * fps), fps, config: theme.spring.snappy });
  return (
    <div style={{ textAlign: "center", textWrap: "balance", fontSize: 66, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.18, transform: `translateY(${interpolate(enter, [0, 1], [22, 0])}px) scale(${interpolate(enter, [0, 1], [0.96, 1])})`, opacity: Math.min(1, 0.3 + enter) }}>
      {page.map((w, i) => <span key={i} style={{ color: now >= w.start - 0.03 ? c.text : c.textDim }}>{w.text} </span>)}
    </div>
  );
};

const Scene: React.FC<{ scene: SceneData; tip?: number; first: boolean; last: boolean }> = ({ scene, tip, first, last }) => {
  const f = useCurrentFrame();
  const { fps, durationInFrames: d } = useVideoConfig();
  const out = interpolate(f, [d - 8, d], [0, 1], { ...clamp, easing: theme.ease.in });
  const delay = first ? 0 : 2;
  const size = scene.title.length > 18 ? 106 : 138;
  const n = spring({ frame: f - delay - 6, fps, config: theme.spring.snappy });
  return (
    <AbsoluteFill style={{ opacity: 1 - out, transform: `translateY(${-70 * out}px) scale(${1 - 0.05 * out})` }}>
      {scene.icon && <div style={{ position: "absolute", top: 370, width: "100%", display: "flex", justifyContent: "center" }}><Icon name={scene.icon} size={430} delay={delay} /></div>}
      <div style={{ position: "absolute", top: scene.icon ? 860 : 620, left: MARGIN, right: MARGIN, height: 380, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}>
        {tip && <div style={{ fontSize: 60, fontWeight: 600, color: c.textDim, opacity: Math.min(1, n), transform: `translateY(${interpolate(n, [0, 1], [30, 0])}px)` }}>{tip} of 3</div>}
        <Title text={scene.title} size={last ? 160 : size} delay={delay + 5} />
      </div>
      <div style={{ position: "absolute", top: scene.icon ? 1320 : 1080, left: MARGIN, right: MARGIN }}><Captions words={scene.words} /></div>
    </AbsoluteFill>
  );
};

export const Short: React.FC<Props> = ({ job, script }) => {
  const { fps, durationInFrames } = useVideoConfig();
  if (!script) return <Background />;
  const frames = script.scenes.map((s) => sceneFrames(s, fps));
  const starts = frames.map((_, i) => frames.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ fontFamily: theme.font }}>
      <Background />
      {script.scenes.map((s, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={frames[i]}>
          <Scene scene={s} first={i === 0} last={i === frames.length - 1} tip={s.kind === "tip" ? i : undefined} />
          <Sequence from={Math.round(LEAD * fps)}><Audio src={staticFile(`jobs/${job}/voice-${i}.wav`)} /></Sequence>
          <Sequence from={2}><Audio src={staticFile("sfx/pop.wav")} volume={0.25} /></Sequence>
        </Sequence>
      ))}
      {starts.slice(1).map((s) => <Sequence key={s} from={s - 7}><Audio src={staticFile("sfx/whoosh.wav")} volume={0.35} /></Sequence>)}
      <Audio src={staticFile("sfx/bed.wav")} volume={(f) => 0.16 * interpolate(f, [0, 10, durationInFrames - 35, durationInFrames - 2], [0, 1, 1, 0], clamp)} />
      <Progress frames={frames} />
      <Finish />
    </AbsoluteFill>
  );
};
