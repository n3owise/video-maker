# Video maker

Topic + three key points → LLM script → voice → timed captions → Remotion video → Oracle Object Storage.

## Make a video

```bash
npm run make -- "topic" "point 1" "point 2" "point 3" --script
```

Check and edit `out/<job>/script.json` (wording, facts, icons), then:

```bash
npm run make -- --resume <job>
```

Leave out `--script` to run everything without stopping. The key points carry the
facts: the 2B model invents wrong ones if left to choose its own.

Icons: battery, sun, moon, refresh, wifi, bell, lock, clock, phone, bolt, star, heart.

## Make a video on GitHub (no Mac needed)

Actions > **Make a video** > **Run workflow**, fill in the topic and three points.
The finished video goes to the private Oracle bucket. This repository is public, so
the topic, script and logs can be seen by anyone. There is no script check in
between: watch the video before posting it.

The upload link is the encrypted repository secret `OCI_UPLOAD_URL`.

## Automatic upload

`.env` holds `OCI_UPLOAD_URL`, a write-only pre-authenticated request for the
private `video-exports` bucket. Finished videos upload by themselves. Treat the
link like a password. It expires on 28 January 2027: then create a new one in Oracle
(bucket > Management > Pre-authenticated requests > Permit object writes) and
replace the line in `.env`.

Upload one existing file: `node scripts/3-upload.mjs out/<job>/<job>.mp4`

## Settings

| Variable | Purpose |
|---|---|
| `LLM_URL`, `LLM_MODEL` | Use another OpenAI-compatible server, e.g. Ollama at `http://localhost:11434/v1` |
| `PIPER_VOICE` | Path to another Piper `.onnx` voice |
| `WHISPER_MODEL` | e.g. `base.en` for a slower machine |
| `BROWSER_PATH` | Chrome Headless Shell to render with |

## Set up on another machine

Needs Node 22+, uv, and either llama.cpp with a `.gguf` in `models/` or `LLM_URL`.

```bash
npm install && uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
```
