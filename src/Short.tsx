import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, clamp, Finish } from "./parts";
import { Compare, countFrames, countStart, detailAt, Hook, NumberScene, Outro, PictureScene, Steps } from "./scenes";
import { Ground, theme } from "./theme";
import { Props, SceneData, sceneFrames, Script, WIPE } from "./timing";

const Sfx: React.FC<{ at: number; name: string; volume: number }> = ({ at, name, volume }) => <Sequence from={Math.max(0, at)}><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>;

const Scene: React.FC<{ s: SceneData; i: number; script: Script; grounds: Ground[]; len: number }> = ({ s, i, script, grounds, len }) => {
  const f = useCurrentFrame(), g = grounds[i], next = grounds[(i + 1) % grounds.length];
  // The scene opens as a circle; once covered by the next one it sits still underneath.
  const open = i === 0 ? 1 : interpolate(f, [0, WIPE], [0, 1], { ...clamp, easing: theme.ease.inOut });
  const push = interpolate(f, [0, len + WIPE], [1, 1.035], { ...clamp, easing: theme.ease.out });
  const p = { s, g, next, variant: i, pic: (n?: string) => script.pictures[n ?? "sparkles"] };
  const all = [...new Set(script.scenes.flatMap((x) => (x.items ?? [x]).map((l) => l.picture).concat(x.detail)).filter((x): x is string => Boolean(x)))];
  return (
    <AbsoluteFill style={{ clipPath: open < 1 ? `circle(${open * 1250}px at 50% ${i % 2 ? 62 : 42}%)` : undefined }}>
      <Backdrop g={g} variant={i} />
      <AbsoluteFill style={{ transform: s.type === "compare" ? undefined : `scale(${push})` }}>
        {s.type === "hook" && <Hook {...p} />}
        {s.type === "picture" && <PictureScene {...p} />}
        {s.type === "number" && <NumberScene {...p} />}
        {s.type === "steps" && <Steps {...p} />}
        {s.type === "compare" && <Compare {...p} />}
        {s.type === "outro" && <Outro {...p} all={all} />}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Sounds: React.FC<{ s: SceneData; job: string; i: number }> = ({ s, job, i }) => {
  const { fps } = useVideoConfig();
  return (<>
    {(s.items ?? [s]).map((l, j) => (
      <React.Fragment key={j}>
        <Sequence from={Math.round(l.at * fps)}><Audio src={staticFile(`jobs/${job}/${l.wav}`)} /></Sequence>
        {s.items && <Sfx at={Math.round(l.at * fps) - 5} name="pop" volume={0.45} />}
        {s.items && j > 0 && <Sfx at={Math.round(l.at * fps) - 16} name="whoosh" volume={0.22} />}
      </React.Fragment>
    ))}
    {i === 0 ? <Sfx at={0} name="hit" volume={0.6} /> : !s.items && <Sfx at={7} name="pop" volume={0.45} />}
    {s.type === "number" && <>
      {[0, 0.05, 0.1, 0.16, 0.23, 0.31, 0.41, 0.54, 0.72].map((t) => <Sfx key={t} at={countStart + Math.round(t * countFrames)} name="tick" volume={0.24} />)}
      <Sfx at={countStart + countFrames - 9} name="ding" volume={0.32} />
    </>}
    {s.type === "picture" && s.detail && <Sfx at={detailAt(s, fps)} name="pop" volume={0.45} />}
    {s.type === "outro" && <Sfx at={10} name="ding" volume={0.3} />}
  </>);
};

export const Short: React.FC<Props> = ({ job, script }) => {
  const { fps, durationInFrames: end } = useVideoConfig();
  if (!script) return <AbsoluteFill />;
  const grounds = theme.orders[script.seed % theme.orders.length];
  const frames = script.scenes.map((s) => sceneFrames(s, fps));
  const starts = frames.map((_, i) => frames.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ fontFamily: theme.font, background: grounds[0].bg }}>
      {script.scenes.map((s, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={frames[i] + (i < frames.length - 1 ? WIPE : 0)}>
          <Scene s={s} i={i} script={script} grounds={grounds} len={frames[i]} />
          <Sounds s={s} job={job} i={i} />
        </Sequence>
      ))}
      {starts.slice(1).map((s) => <Sfx key={s} at={s - 3} name="whoosh" volume={0.45} />)}
      <Audio loop src={staticFile(`sfx/bed-${script.seed % 3}.wav`)} volume={(f) => 0.2 * interpolate(f, [0, 8, end - 36, end - 2], [0, 1, 1, 0], clamp)} />
      <Finish />
    </AbsoluteFill>
  );
};
