"""script.json -> one Hinglish wav per spoken line, with start times (props.json for Remotion)."""
import base64, io, json, os, subprocess, sys, time, urllib.error, urllib.request
import numpy as np
import soundfile as sf

script_file, out_dir, props_file = sys.argv[1:4]
script = json.load(open(script_file, encoding="utf-8"))
VOICE = os.environ.get("HINDI_VOICE", "hm_psi")  # Kokoro, the backup: also hm_omega, hf_alpha, hf_beta
GEMINI_VOICE = os.environ.get("GEMINI_VOICE") or "hi-in-podcaster-8"  # a Delhi radio host; ids: GET /v1beta/voices?language_code=hi-IN
GEMINI_TTS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]
STYLE = "excited, fast-talking young Indian creator explaining money to a friend; playful, expressive, big ups and downs in pitch, quick pace"
LEAD, GAP, TAIL = 0.2, 0.08, 0.16  # tight, for fast cuts
BRIGHT = 1.05  # played back this much faster than recorded: a livelier, higher voice
SHORTEST, LONGEST = 30, 44

lines = [l for sc in script["scenes"] for l in (sc.get("items") or [sc])]
spoken = json.loads(subprocess.run(["node", "-e", 'import("./scripts/hindi.mjs").then((m)=>console.log(JSON.stringify(JSON.parse(process.argv[1]).map(m.speakable))))', json.dumps([l["say"] for l in lines])], capture_output=True, text=True, check=True).stdout)

def level(audio, rate):
    """Trim the ends, even out loudness, round off peaks."""
    loud = np.flatnonzero(np.abs(audio) > 0.01)
    if len(loud) < rate // 3:
        raise ValueError("A line came out silent")
    audio = audio[max(0, loud[0] - rate // 50): loud[-1] + rate // 16]
    audio = audio * min(8.0, 0.19 / np.sqrt(np.mean(audio ** 2)))
    over = np.abs(audio) > 0.55
    audio[over] = np.sign(audio[over]) * (0.55 + 0.35 * np.tanh((np.abs(audio[over]) - 0.55) / 0.35))
    return audio

def faster(x, k, rate):
    """Play k times faster at the same pitch (WSOLA)."""
    n, seek = int(rate * 0.03) // 2 * 2, int(rate * 0.008)
    hop, win = n // 2, np.hanning(n)
    x = np.concatenate([np.zeros(n), x, np.zeros(n * 2)])
    out, norm, prev = np.zeros(int(len(x) / k) + n * 2), np.zeros(int(len(x) / k) + n * 2), None
    for i in range(int((len(x) - n * 2 - seek * 2) / (hop * k))):
        p = int(i * hop * k) + seek
        if prev is not None:
            want = x[prev + hop: prev + hop + n]
            p += int(np.argmax(np.correlate(x[p - seek: p + seek + n], want, "valid"))) - seek
        if p + n > len(x): break
        out[i * hop: i * hop + n] += x[p: p + n] * win
        norm[i * hop: i * hop + n] += win
        prev = p
    return out / np.maximum(norm, 0.1)

def split(audio, rate):
    """Cut one recording into its lines: pick the pauses that best fit how long each line should take."""
    step = rate // 100
    env = np.array([np.sqrt(np.mean(audio[i:i + step] ** 2)) for i in range(0, len(audio) - step, step)])
    quiet, gaps, start = env < max(0.004, env.max() * 0.03), [], None
    for i, q in enumerate(np.append(quiet, False)):
        if q and start is None: start = i
        if not q and start is not None:
            if i - start >= 18 and start > 0 and i < len(env): gaps.append(((start + i) / 2, i - start))
            start = None
    size = np.array([len(t) + 4 for t in spoken], float); m = len(spoken) - 1
    if len(gaps) < m: raise ValueError(f"only {len(gaps)} pauses for {m} cuts")
    want = np.cumsum(size)[:-1] / size.sum() * len(env)
    cost = lambda g, j: ((gaps[g][0] - want[j]) / 100) ** 2 - 0.05 * min(gaps[g][1], 120)
    best = [[1e18] * len(gaps) for _ in range(m)]; back = [[-1] * len(gaps) for _ in range(m)]
    for j in range(m):
        low, at = (0, -1) if j == 0 else (1e18, -1)
        for g in range(len(gaps)):
            if j and g and best[j - 1][g - 1] < low: low, at = best[j - 1][g - 1], g - 1
            if low < 1e17: best[j][g], back[j][g] = low + cost(g, j), at
    g, cuts = int(np.argmin(best[m - 1])), []
    for j in range(m - 1, -1, -1): cuts.append(int(gaps[g][0] * step)); g = back[j][g]
    parts = np.split(audio, cuts[::-1])
    pace = np.array([len(level(p, rate)) / rate / n for p, n in zip(parts, size)])
    if (pace / np.median(pace)).max() > 1.9 or (pace / np.median(pace)).min() < 0.5: raise ValueError("the cuts do not fit the lines")
    return parts

def with_gemini():
    body = {"contents": [{"role": "user", "parts": [{"text": " <long pause> ".join(spoken), "speech_metadata": {"style": STYLE}}]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": GEMINI_VOICE}}}}
    for model, wait in [(GEMINI_TTS[0], 0), (GEMINI_TTS[1], 0), (GEMINI_TTS[0], 20), (GEMINI_TTS[1], 0)]:  # one good answer covers the whole video
        time.sleep(wait)
        try:
            req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", json.dumps(body).encode(), {"content-type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
            got = json.load(urllib.request.urlopen(req, timeout=180))
            data = next(p["inlineData"]["data"] for p in got["candidates"][0]["content"]["parts"] if "inlineData" in p)
            audio, rate = sf.read(io.BytesIO(base64.b64decode(data)), dtype="float64")
            sf.write(os.path.join(os.path.dirname(script_file), "voice-full.wav"), audio, rate)
            parts = [level(p, rate) for p in split(audio, rate)]
            print(f"  {model}, voice {GEMINI_VOICE}: {len(audio) / rate:.1f}s recorded")
            return lambda speed: ([level(faster(p, speed, rate), rate) for p in parts], rate), 1.0, 1.35, f"Gemini {GEMINI_VOICE}"
        except urllib.error.HTTPError as e:
            print(f"  {model}: error {e.code} {' '.join(e.read().decode(errors='replace').split())[:700]}")
        except Exception as e:
            print(f"  {model}: {type(e).__name__} {str(e)[:200]}")
    return None

def with_kokoro():
    from kokoro_onnx import Kokoro
    kokoro = Kokoro("models/voice/kokoro.onnx", "models/voice/voices.bin")
    def record(speed):
        clips = []
        for text in spoken:
            audio, rate = kokoro.create(text, voice=VOICE, speed=speed / BRIGHT, lang="hi")
            clips.append(level(np.interp(np.arange(0, len(audio) - 1, BRIGHT), np.arange(len(audio)), audio), rate))
        return clips, rate
    return record, 1.16, 1.32, f"Kokoro {VOICE}"

record, speed, top, name = (os.environ.get("GEMINI_API_KEY") and with_gemini()) or with_kokoro()
silence = sum(LEAD + TAIL + GAP * (len(sc.get("items") or [sc]) - 1) for sc in script["scenes"]) + 0.9
clips, rate = record(speed)
talk = sum(len(c) for c in clips) / rate
fit = min(top, max(1.0, speed * talk / (min(LONGEST, max(SHORTEST, talk + silence)) - silence)))
if abs(fit - speed) > 0.01:
    speed = fit
    clips, rate = record(speed)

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
print(f"  {total:.1f}s of video, {name}, speed {speed:.2f}")
if not 25 <= total <= 55:
    raise SystemExit("The video would not be 30 to 45 seconds long")
json.dump(script, open(props_file, "w", encoding="utf-8"), ensure_ascii=False)
