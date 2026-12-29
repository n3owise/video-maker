"""script.json -> one Hinglish wav per spoken line, with start times (props.json for Remotion)."""
import json, os, subprocess, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

script_file, out_dir, props_file = sys.argv[1:4]
script = json.load(open(script_file, encoding="utf-8"))
kokoro = Kokoro("models/voice/kokoro.onnx", "models/voice/voices.bin")
VOICE = os.environ.get("HINDI_VOICE", "hm_psi")  # also hm_omega, hf_alpha, hf_beta
LEAD, GAP, TAIL = 0.2, 0.08, 0.16  # tight, for fast cuts
BRIGHT = 1.05  # played back this much faster than recorded: a livelier, higher voice
SHORTEST, LONGEST = 30, 44

lines = [l for sc in script["scenes"] for l in (sc.get("items") or [sc])]
spoken = json.loads(subprocess.run(["node", "-e", 'import("./scripts/hindi.mjs").then((m)=>console.log(JSON.stringify(JSON.parse(process.argv[1]).map(m.speakable))))', json.dumps([l["say"] for l in lines])], capture_output=True, text=True, check=True).stdout)

def record(speed):
    clips = []
    for text in spoken:
        audio, rate = kokoro.create(text, voice=VOICE, speed=speed / BRIGHT, lang="hi")
        loud = np.flatnonzero(np.abs(audio) > 0.01)
        if len(loud) < rate // 3:
            raise SystemExit(f"No speech was made for: {text}")
        audio = audio[max(0, loud[0] - rate // 50): loud[-1] + rate // 16]
        audio = np.interp(np.arange(0, len(audio) - 1, BRIGHT), np.arange(len(audio)), audio)
        audio = audio * min(8.0, 0.19 / np.sqrt(np.mean(audio ** 2)))  # even loudness across lines
        over = np.abs(audio) > 0.55  # soft limiter: round off peaks instead of clipping
        audio[over] = np.sign(audio[over]) * (0.55 + 0.35 * np.tanh((np.abs(audio[over]) - 0.55) / 0.35))
        clips.append(audio)
    silence = sum(LEAD + TAIL + GAP * (len(sc.get("items") or [sc]) - 1) for sc in script["scenes"]) + 0.9
    talk = sum(len(c) for c in clips) / rate
    return clips, rate, talk, silence

speed = 1.16
clips, rate, talk, silence = record(speed)
fit = min(1.32, max(1.0, speed * talk / (min(LONGEST, max(SHORTEST, talk + silence)) - silence)))
if abs(fit - speed) > 0.01:
    speed = fit
    clips, rate, talk, silence = record(speed)

n = 0
for i, sc in enumerate(script["scenes"]):
    t = LEAD
    for j, line in enumerate(sc.get("items") or [sc]):
        line["wav"] = f"voice-{i}-{j}.wav"
        sf.write(os.path.join(out_dir, line["wav"]), clips[n], rate)
        line["at"], t = round(t, 3), t + len(clips[n]) / rate + GAP
        n += 1
    sc["seconds"] = round(t - GAP + TAIL + (0.9 if sc["type"] == "outro" else 0), 3)
total = sum(sc["seconds"] for sc in script["scenes"])
print(f"  {total:.1f}s of video, voice {VOICE}, speed {speed:.2f}")
if not 25 <= total <= 50:
    raise SystemExit("The video would not be 30 to 45 seconds long")
json.dump(script, open(props_file, "w", encoding="utf-8"), ensure_ascii=False)
