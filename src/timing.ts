export type Motion = "float" | "spin" | "pulse" | "shake" | "rise" | "swing";
export type Line = { say: string; wav: string; at: number; label?: string; picture?: string };
export type SceneData = Line & {
  type: "hook" | "picture" | "number" | "steps" | "compare" | "outro";
  seconds: number; headline?: string; motion?: Motion; detail?: string; value?: number; unit?: string; items?: Line[];
};
export type Script = { topic: string; seed: number; scenes: SceneData[]; pictures: Record<string, string> };
export type Props = { job: string; script?: Script };
export const FPS = 30;
export const WIPE = 16; // frames the next scene takes to cover this one
export const sceneFrames = (s: SceneData, fps: number) => Math.ceil(s.seconds * fps);
export const totalFrames = (s: Script, fps: number) => s.scenes.reduce((n, x) => n + sceneFrames(x, fps), 0);
