import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, clamp, Finish } from "./parts";
import { Chart, Compare, countFrames, countStart, detailAt, Flow, Growth, Hook, NumberScene, Outro, P, PictureScene, Steps } from "./scenes";
import { Ground, theme } from "./theme";
import { Props, punches, SceneData, sceneFrames, Script, WIPE } from "./timing";

const Sfx: React.FC<{ at: number; name: string; volume: number }> = ({ at, name, volume }) => <Sequence from={Math.max(0, at)}><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>;
const VIEWS: Partial<Record<SceneData["type"], React.FC<P>>> = { hook: Hook, picture: PictureScene, number: NumberScene, steps: Steps, compare: Compare, myth: Compare, chart: Chart, flow: Flow, growth: Growth };

/** Four ways in: circle, slide up, slide across, slanted wipe. */
const entrance = (kind: number, p: number): React.CSSProperties => p >= 1 ? {} : [
  { clipPath: `circle(${p * 1250}px at 50% 50%)` }, { transform: `translateY(${(1 - p) * 1920}px)` }, { transform: `translateX(${(1 - p) * 1080}px)` },
  { clipPath: `polygon(0 0, ${p * 160}% 0, ${p * 160 - 60}% 100%, 0 100%)` },
][kind % 4];

const Scene: React.FC<{ s: SceneData; i: number; script: Script; grounds: Ground[] }> = ({ s, i, script, grounds }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), g = grounds[i % grounds.length], next = grounds[(i + 2) % grounds.length];
  const open = i === 0 ? 1 : interpolate(f, [0, WIPE], [0, 1], { ...clamp, easing: theme.ease.out });
  // Each punch snaps the camera between a wide and a closer, slightly tilted view.
  const cam = punches(s, fps).reduce((v, at, k) => v + (k % 2 ? -1 : 1) * spring({ frame: f - at, fps, config: theme.spring.snappy }), 0), split = s.type === "compare" || s.type === "myth";
  const p = { s, g, next, variant: i, pic: (n?: string) => script.pictures[n ?? "rupee-coin"] ?? script.pictures["rupee-coin"] }, View = VIEWS[s.type];
  const all = [...new Set(script.scenes.flatMap((x) => [x.picture, x.detail, x.from_picture, x.to_picture, ...(x.items ?? []).map((l) => l.picture)]).filter((x): x is string => Boolean(x)))];
  return (
    <AbsoluteFill style={{ overflow: "hidden", ...entrance(i, open) }}>
      <Backdrop g={g} variant={i} />
      <AbsoluteFill style={{ transform: split ? undefined : `scale(${1 + 0.05 * cam + f * 0.0002}) rotate(${(i % 2 ? 1 : -1) * 0.9 * cam}deg)` }}>{View ? <View {...p} /> : <Outro {...p} all={all} />}</AbsoluteFill>
    </AbsoluteFill>
  );
};

const Sounds: React.FC<{ s: SceneData; job: string; i: number }> = ({ s, job, i }) => {
  const { fps } = useVideoConfig(), at = (s.items ?? []).map((l) => Math.round(l.at * fps)), pop = `pop-${(i % 3) + 1}`;
  return (<>
    {(s.items ?? [s]).map((l, j) => <Sequence key={j} from={Math.round(l.at * fps)}><Audio src={staticFile(`jobs/${job}/${l.wav}`)} /></Sequence>)}
    {s.type === "hook" && <><Sfx at={0} name="hit" volume={0.65} /><Sfx at={4} name="coins" volume={0.3} /></>}
    {(s.type === "hook" || s.type === "picture") && <><Sfx at={detailAt(s, fps) - 2} name="cut-3" volume={0.35} /><Sfx at={detailAt(s, fps) + 1} name={pop} volume={0.45} /></>}
    {s.type === "picture" && <Sfx at={4} name={pop} volume={0.45} />}
    {s.type === "steps" && at.map((a, j) => <React.Fragment key={j}><Sfx at={a - 4} name={`cut-${(j % 3) + 1}`} volume={0.28} /><Sfx at={a} name={`pop-${(j % 3) + 1}`} volume={0.5} /></React.Fragment>)}
    {s.type === "compare" && <><Sfx at={4} name={pop} volume={0.45} /><Sfx at={at[1] - 3} name="hit" volume={0.4} /></>}
    {s.type === "myth" && <><Sfx at={12} name="stamp" volume={0.5} /><Sfx at={15} name="wrong" volume={0.35} /><Sfx at={at[1] - 3} name="cut-1" volume={0.35} /><Sfx at={at[1] + 7} name="stamp" volume={0.5} /><Sfx at={at[1] + 9} name="ding" volume={0.35} /></>}
    {s.type === "number" && <>{[0, 0.08, 0.17, 0.27, 0.4, 0.58, 0.8].map((t) => <Sfx key={t} at={countStart + Math.round(t * countFrames)} name="tick" volume={0.35} />)}<Sfx at={countStart + countFrames - 6} name="stamp" volume={0.45} /></>}
    {s.type === "chart" && <>{[1, 2, 3, 4, 5, 6, 7, 8].map((k) => <Sfx key={k} at={Math.round(3 + (k / 9) * sceneFrames(s, fps) * 0.62)} name="tick" volume={0.32} />)}<Sfx at={Math.round(sceneFrames(s, fps) * 0.7)} name={s.trend === "down" ? "wrong" : "ding"} volume={0.32} /></>}
    {s.type === "flow" && [18, 25, 33, 40, 48].map((a, k) => <Sfx key={a} at={a} name={`coin-${(k % 2) + 1}`} volume={0.3} />)}
    {s.type === "growth" && <>{[0, 1, 2, 3, 4, 5].map((k) => <Sfx key={k} at={Math.round(10 + (k * (at[1] - 4)) / 6)} name={`coin-${(k % 2) + 1}`} volume={0.26} />)}<Sfx at={at[1] - 17} name="rise" volume={0.3} /><Sfx at={at[1]} name="cash" volume={0.55} /><Sfx at={at[1] + 10} name="coins" volume={0.35} /></>}
    {s.type === "outro" && <><Sfx at={1} name="ding" volume={0.35} /><Sfx at={14} name="pop-2" volume={0.5} /></>}
  </>);
};

export const Short: React.FC<Props> = ({ job, script }) => {
  const { fps, durationInFrames: end } = useVideoConfig();
  if (!script) return <AbsoluteFill />;
  const grounds = theme.orders[script.seed % theme.orders.length], frames = script.scenes.map((s) => sceneFrames(s, fps));
  const starts = frames.map((_, i) => frames.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ fontFamily: theme.font, background: grounds[0].bg }}>
      {script.scenes.map((s, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={frames[i] + (i < frames.length - 1 ? WIPE : 0)}>
          <Scene s={s} i={i} script={script} grounds={grounds} /><Sounds s={s} job={job} i={i} />
        </Sequence>
      ))}
      {starts.slice(1).map((s, i) => <Sfx key={s} at={s - 4} name={`cut-${(i % 3) + 1}`} volume={0.5} />)}
      <Audio loop src={staticFile(`sfx/bed-${script.seed % 3}.wav`)} volume={(f) => 0.17 * interpolate(f, [0, 4, end - 20, end - 2], [0, 1, 1, 0], clamp)} />
      <Finish />
    </AbsoluteFill>
  );
};
