"""script.json -> one wav per scene + word timings (props.json for Remotion)."""
import difflib, json, os, re, sys, wave
import numpy as np
from faster_whisper import WhisperModel
from piper import PiperVoice, SynthesisConfig

script_file, out_dir, props_file = sys.argv[1:4]
script = json.load(open(script_file))
voice = PiperVoice.load(os.path.expanduser(os.environ.get(
    "PIPER_VOICE", "~/.piper/models/en_US-lessac-medium.onnx")))
whisper = WhisperModel(os.environ.get("WHISPER_MODEL", "small.en"), device="cpu", compute_type="int8")
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())

for i, sc in enumerate(script["scenes"]):
    path = os.path.join(out_dir, f"voice-{i}.wav")
    with wave.open(path, "wb") as w:
        voice.synthesize_wav(sc["say"], w, syn_config=SynthesisConfig(length_scale=1.0))
    with wave.open(path) as w:
        rate, pcm = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
    dur = len(pcm) / rate
    # Whisper wants 16 kHz samples.
    audio = np.interp(np.arange(0, dur, 1 / 16000), np.arange(len(pcm)) / rate, pcm).astype(np.float32)
    segs, _ = whisper.transcribe(audio, language="en", word_timestamps=True, beam_size=1)
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in s.words]
    words = sc["say"].split()
    # Show the script's own words; borrow timing from what Whisper heard.
    starts = [None] * len(words)
    m = difflib.SequenceMatcher(None, [norm(w) for w in words], [h[0] for h in heard], autojunk=False)
    for b in m.get_matching_blocks():
        for k in range(b.size):
            starts[b.a + k] = heard[b.b + k][1]
    matched = sum(s is not None for s in starts)
    if starts[0] is None: starts[0] = 0.0
    known = [k for k, s in enumerate(starts) if s is not None] + [len(words)]
    ends = starts + [dur]
    for a, b in zip(known, known[1:]):
        for k in range(a + 1, b):
            starts[k] = ends[a] + (ends[b] - ends[a]) * (k - a) / (b - a)
    sc["words"] = [{"text": w, "start": round(s, 3)} for w, s in zip(words, starts)]
    sc["voiceSeconds"] = round(dur, 3)
    print(f"  scene {i + 1}: {dur:.1f}s, {matched}/{len(words)} words matched")
json.dump(script, open(props_file, "w"), indent=2)
