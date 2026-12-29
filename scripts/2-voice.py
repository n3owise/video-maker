"""script.json -> one Hindi wav per spoken line, with start times (props.json for Remotion)."""
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

script_file, out_dir, props_file = sys.argv[1:4]
script = json.load(open(script_file, encoding="utf-8"))
kokoro = Kokoro("models/voice/kokoro.onnx", "models/voice/voices.bin")
VOICE = os.environ.get("HINDI_VOICE", "hm_omega")  # also hm_psi, hf_alpha, hf_beta
LEAD, GAP = 0.45, 0.28  # silence before the first line and between items

total = 0
for i, sc in enumerate(script["scenes"]):
    t = LEAD
    for j, line in enumerate(sc.get("items") or [sc]):
        audio, rate = kokoro.create(line["say"], voice=VOICE, speed=1.05, lang="hi")
        loud = np.flatnonzero(np.abs(audio) > 0.01)
        if len(loud) < rate // 2:
            raise SystemExit(f"No speech was made for: {line['say']}")
        audio = audio[max(0, loud[0] - rate // 50): loud[-1] + rate // 12]
        audio = audio * min(8.0, 0.18 / np.sqrt(np.mean(audio ** 2)))  # even loudness across lines
        over = np.abs(audio) > 0.6  # soft limiter: round off peaks instead of clipping
        audio[over] = np.sign(audio[over]) * (0.6 + 0.3 * np.tanh((np.abs(audio[over]) - 0.6) / 0.3))
        line["wav"] = f"voice-{i}-{j}.wav"
        sf.write(os.path.join(out_dir, line["wav"]), audio, rate)
        line["at"], t = round(t, 3), t + len(audio) / rate + GAP
    sc["seconds"] = round(t - GAP + (1.5 if sc["type"] == "outro" else 0.55), 3)
    total += sc["seconds"]
print(f"  {total:.1f}s of video, voice {VOICE}")
json.dump(script, open(props_file, "w", encoding="utf-8"), ensure_ascii=False)
