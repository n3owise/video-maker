export type Line = { say: string; wav: string; at: number; label?: string; picture?: string };
export type SceneData = Line & {
  type: "hook" | "picture" | "number" | "steps" | "compare" | "myth" | "chart" | "flow" | "growth" | "outro";
  seconds: number; headline?: string; title?: string; detail?: string; items?: Line[];
  value?: number; unit?: string; note?: string; kind?: "sip" | "lumpsum" | "inflation"; amount?: number; years?: number; points?: { put: number; value: number }[];
  trend?: "up" | "down" | "up_and_down" | "crash_then_recover";
  from?: string; to?: string; from_picture?: string; to_picture?: string;
};
export type Script = { topic: string; seed: number; scenes: SceneData[]; pictures: Record<string, string> };
export type Props = { job: string; script?: Script };
export const FPS = 30;
export const WIPE = 9; // frames the next scene takes to cover this one
export const sceneFrames = (s: SceneData, fps: number) => Math.ceil(s.seconds * fps);
export const totalFrames = (s: Script, fps: number) => s.scenes.reduce((n, x) => n + sceneFrames(x, fps), 0);
/** Frames where the camera punches in, about every 1.5 s, so long lines still feel cut. */
export const punches = (s: SceneData, fps: number) => {
  if (s.items) return s.items.slice(1).map((i) => Math.round(i.at * fps));
  const len = sceneFrames(s, fps), n = Math.max(1, Math.round(len / (1.5 * fps)));
  return Array.from({ length: n - 1 }, (_, i) => Math.round((len * (i + 1)) / n));
};
