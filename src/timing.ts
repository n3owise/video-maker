export type Word = { text: string; start: number };
export type SceneData = { kind: "hook" | "tip" | "outro"; title: string; say: string; icon?: string; words: Word[]; voiceSeconds: number };
export type Script = { topic: string; scenes: SceneData[] };
export type Props = { job: string; script?: Script };
export const FPS = 30;
export const LEAD = 0.3; // seconds before the voice starts in each scene
const tail = (s: SceneData) => (s.kind === "outro" ? 1.4 : 0.45);
export const sceneFrames = (s: SceneData, fps: number) => Math.ceil(Math.max(1.8, LEAD + s.voiceSeconds + tail(s)) * fps);
export const totalFrames = (s: Script, fps: number) => s.scenes.reduce((n, x) => n + sceneFrames(x, fps), 0);
