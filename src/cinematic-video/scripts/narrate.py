# -*- coding: utf-8 -*-
"""Hebrew narration for a cinematic deck: Gemini TTS per line, verified by a Hebrew Whisper pass.

    python -X utf8 narrate.py <deckDir> [--only id1,id2] [--force]

Same TTS model and voice as a proven course pipeline, WAV unwrapping (the container header causes clicks), edge trimming with ffmpeg,
consonant-similarity + word-count check with retakes, and script-to-heard word alignment.
This file is self-contained.

Input : <deckDir>/video/narration.he.json  {voice, tempo, lines:[{id, scene, beat, text, spoken?}]}
        `text` may contain {display|spoken}: captions show `display`, TTS says `spoken`.
        `spoken` (optional) is the whole line with full niqqud, word for word; it is what the voice
        reads. Stress marks (U+05AB mil'el, U+05BD meteg) may be written there for the human reviewer;
        they are removed before TTS (they garbled neighbouring words in earlier projects) unless
        the file sets "stressToVoice": true.
Output: <deckDir>/video/build/audio/<id>.wav (48 kHz mono s16) and <deckDir>/video/build/words.json
Cache : keyed by sha1(voice + model + tempo + spoken text); unchanged lines are not regenerated.
"""
import argparse
import base64
import difflib
import glob
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ENV_PATH = Path(os.environ.get("NARRATE_ENV_FILE", ".env"))  # optional file with GOOGLE_API_KEY=...
TTS_MODEL = "gemini-3.8-flash-tts"
DEFAULT_VOICE = "Charon"
STYLE = ""
SAMPLE_RATE = 24000
OUT_RATE = 48000
MAX_TAKES = 4
MIN_RATIO = 0.80
WORD_RANGE = (0.85, 1.18)
WHISPER = "ivrit-ai/whisper-large-v3-turbo-ct2"
TTS_WORKERS = 3
TTS_RETRIES = 6
TTS_RETRY_CODES = (429, 500, 503)
TTS_TIMEOUT_S = 300
EDGE_DB = "-45dB"
FADE_S = 0.012
UNKNOWN_WORD_S = 0.35
MARKUP = re.compile(r"\{([^|{}]+)\|([^|{}]+)\}")
STRESS_MARKS = re.compile("[\u05ab\u05bd]")  # ole (mil'el) and meteg
NIQQUD = re.compile("[\u0591-\u05c7]")
NON_HEB = re.compile("[^\u05d0-\u05ea ]")
MATRES = re.compile("[וי]")
TRANSLIT = {
    "claude": "קלוד", "code": "קוד", "opus": "אופוס", "sonnet": "סונט", "haiku": "הייקו", "windows": "ווינדוס",
    "mac": "מק", "pro": "פרו", "max": "מקס", "manual": "מנואל", "auto": "אוטו", "plan": "פלאן", "word": "וורד",
    "excel": "אקסל", "chatgpt": "צטגיפיטי", "google": "גוגל", "gmail": "גימייל", "youtube": "יוטיוב",
    "whatsapp": "ווטסאפ", "pdf": "פידיאף", "ai": "איאי", "skills": "סקילס", "skill": "סקיל", "new": "ניו",
    "accept": "אקספט", "edits": "אדיטס", "bypass": "ביפאס", "permissions": "פרמישנס", "download": "דאונלוד",
    "folder": "פולדר", "open": "אופן", "allow": "אלאו", "deny": "דיני", "chat": "צט", "settings": "סטינגס",
    "privacy": "פרייבסי", "connectors": "קונקטורס", "scheduled": "סקדולד", "this": "דיס", "computer": "קומפיוטר",
    "md": "אמדי", "claudemd": "קלודאמדי", "rewind": "ריוויינד", "usage": "יוסג", "model": "מודל",
    "improvement": "אימפרובמנט", "drive": "דרייב", "calendar": "קלנדר", "routine": "רוטין", "routines": "רוטינס",
}


def fail(msg):
    raise SystemExit(f"narrate: {msg}")


# ---------- text ----------
def units(text):
    """[(display_words, spoken_words)] for one line."""
    out, pos = [], 0
    for m in MARKUP.finditer(text):
        out += [([w], [w]) for w in text[pos:m.start()].split()]
        out.append((m.group(1).split(), m.group(2).split()))
        pos = m.end()
    out += [([w], [w]) for w in text[pos:].split()]
    return [u for u in out if u[0]]


def spoken_text(text):
    return MARKUP.sub(lambda m: m.group(2), text)


def display_text(text):
    return MARKUP.sub(lambda m: m.group(1), text)


def key(word):
    """Comparison key: no niqqud, Latin words transliterated, consonants only."""
    w = NIQQUD.sub("", word).lower()
    latin = re.sub(r"[^a-z]", "", w)
    if latin and latin in TRANSLIT:
        w = TRANSLIT[latin]
    return MATRES.sub("", NON_HEB.sub("", w.replace("-", "")))


def score(expected_words, heard_words):
    e = " ".join(k for k in map(key, expected_words) if k)
    h = " ".join(k for k in map(key, heard_words) if k)
    return difflib.SequenceMatcher(None, e, h, autojunk=False).ratio(), len(h.split()) / max(1, len(e.split()))


# ---------- environment ----------
def load_key():
    value = os.environ.get("GOOGLE_API_KEY", "").strip()
    if value:
        return value
    if ENV_PATH.exists():
        for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
            if line.startswith("GOOGLE_API_KEY="):
                return line.split("=", 1)[1].strip()
    fail(f"GOOGLE_API_KEY not found. Set the environment variable or add GOOGLE_API_KEY=... to {ENV_PATH}.")


def find_tool(name):
    found = shutil.which(name)
    if found:
        return found
    pattern = os.path.expandvars(rf"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg*\**\bin\{name}.exe")
    hits = glob.glob(pattern, recursive=True)
    if hits:
        return hits[0]
    fail(f"{name} not found on PATH or under WinGet Gyan.FFmpeg. Install it with: winget install Gyan.FFmpeg")


FFMPEG = find_tool("ffmpeg")
FFPROBE = find_tool("ffprobe")


def run(args):
    r = subprocess.run(args, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        fail(f"{Path(args[0]).name} failed (exit {r.returncode}): {r.stderr[-600:]}")


def duration(path):
    r = subprocess.run([FFPROBE, "-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True)
    return float(r.stdout)


def trim_filter(tempo):
    edge = f"silenceremove=start_periods=1:start_threshold={EDGE_DB}:start_silence={{}},afade=t=in:d={FADE_S}"
    return (f"{edge.format(0.05)},areverse,{edge.format(0.12)},areverse,atempo={tempo},"
            f"aresample={OUT_RATE},aformat=sample_fmts=s16:channel_layouts=mono")


# ---------- TTS ----------
def extract_pcm(blob):
    if blob[:4] != b"RIFF":
        return blob
    i = 12
    while i + 8 <= len(blob):
        cid, size = blob[i:i + 4], struct.unpack("<I", blob[i + 4:i + 8])[0]
        if cid == b"data":
            return blob[i + 8:i + 8 + size]
        i += 8 + size + (size & 1)
    fail("TTS returned a WAV without a data chunk. Retry; if it repeats, the model response format changed.")


def write_wav(pcm, path):
    with open(path, "wb") as f:
        f.write(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE")
        f.write(b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, SAMPLE_RATE, SAMPLE_RATE * 2, 2, 16))
        f.write(b"data" + struct.pack("<I", len(pcm)) + pcm)


def tts_request(api_key, voice, text):
    body = {"contents": [{"parts": [{"text": STYLE + text}]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {
                "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{TTS_MODEL}:generateContent"
    headers = {"Content-Type": "application/json", "x-goog-api-key": api_key}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers)
    with urllib.request.urlopen(req, timeout=TTS_TIMEOUT_S) as r:
        resp = json.load(r)
    return base64.b64decode(resp["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])


def synthesize(api_key, voice, text, out):
    for attempt in range(TTS_RETRIES):
        try:
            write_wav(extract_pcm(tts_request(api_key, voice, text)), out)
            return
        except urllib.error.HTTPError as e:
            print(f"  TTS HTTP {e.code}: {e.read().decode(errors='replace')[:200]}", flush=True)
            if e.code not in TTS_RETRY_CODES:
                fail(f"TTS request rejected (HTTP {e.code}). Check the API key, the voice name '{voice}' and the quota.")
        except (KeyError, IndexError, urllib.error.URLError, TimeoutError) as e:
            print(f"  TTS error {e!r}", flush=True)
        time.sleep(20 * (attempt + 1))
    fail("TTS failed: retries exhausted. Wait a few minutes and rerun; cached lines are kept.")


# ---------- alignment ----------
def fill_gaps(t, end):
    """Interpolate times for script words Whisper missed, between aligned neighbours."""
    i = 0
    while i < len(t):
        if t[i] is not None:
            i += 1
            continue
        j = i
        while j < len(t) and t[j] is None:
            j += 1
        s = t[i - 1][1] if i else 0.0
        e = t[j][0] if j < len(t) else min(end, s + UNKNOWN_WORD_S * (j - i))
        step = max(0.0, e - s) / (j - i)
        for k in range(i, j):
            t[k] = (s + (k - i) * step, s + (k - i + 1) * step)
        i = j


def align(script_keys, heard, end):
    sm = difflib.SequenceMatcher(None, script_keys, [key(h["w"]) for h in heard], autojunk=False)
    t = [None] * len(script_keys)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal" or (tag == "replace" and i2 - i1 == j2 - j1):
            for d in range(i2 - i1):
                t[i1 + d] = (heard[j1 + d]["s"], heard[j1 + d]["e"])
        elif tag == "replace" and j2 > j1:
            s, e = heard[j1]["s"], heard[j2 - 1]["e"]
            step = (e - s) / (i2 - i1)
            for d in range(i2 - i1):
                t[i1 + d] = (s + d * step, s + (d + 1) * step)
    fill_gaps(t, end)
    return t


def display_times(us, spoken_times):
    """Spread each unit's spoken time range over its display words."""
    out, k = [], 0
    for disp, spk in us:
        s, e = spoken_times[k][0], spoken_times[k + len(spk) - 1][1]
        k += len(spk)
        step = (e - s) / len(disp)
        out += [(w, s + n * step, s + (n + 1) * step) for n, w in enumerate(disp)]
    return out


# ---------- per line ----------
def line_hash(voice, tempo, text):
    return hashlib.sha1(f"{voice}|{TTS_MODEL}|{tempo}|{spoken_text(text)}".encode()).hexdigest()[:16]


class Narrator:
    def __init__(self, voice, tempo):
        self.voice, self.tempo = voice, tempo
        self.api_key = load_key()
        self._model = None

    def hear(self, wav):
        if self._model is None:
            try:
                from faster_whisper import WhisperModel
            except ImportError:
                fail("faster-whisper is not installed. Run: pip install faster-whisper")
            self._model = WhisperModel(WHISPER, device="cpu", compute_type="int8", cpu_threads=12)
        segs, _ = self._model.transcribe(str(wav), language="he", word_timestamps=True,
                                         condition_on_previous_text=False, beam_size=5)
        return [{"w": w.word.strip(), "s": w.start, "e": w.end} for s in segs for w in s.words if w.word.strip()]

    def take(self, raw, fin, text):
        run([FFMPEG, "-y", "-v", "error", "-i", str(raw), "-af", trim_filter(self.tempo), "-c:a", "pcm_s16le", str(fin)])
        heard = self.hear(fin)
        spk = [w for _, s in units(text) for w in s]
        ratio, wc = score(spk, [h["w"] for h in heard])
        ok = ratio >= MIN_RATIO and WORD_RANGE[0] <= wc <= WORD_RANGE[1]
        return ratio, ok, heard, spk

    def best_take(self, lid, text, raw, fin):
        best = None
        for n in range(1, MAX_TAKES + 1):
            if n > 1 or not raw.exists():
                synthesize(self.api_key, self.voice, spoken_text(text), raw)
            ratio, ok, heard, spk = self.take(raw, fin, text)
            print(f"    {lid} take {n}: ratio={ratio:.2f} {'OK' if ok else 'RETAKE'}", flush=True)
            if best is None or ratio > best["ratio"]:
                best = {"ratio": ratio, "ok": ok, "heard": heard, "spk": spk, "takes": n, "wav": fin.read_bytes()}
            if ok:
                break
        fin.write_bytes(best["wav"])
        return best

    def generate(self, adir, line, h):
        lid, text = line["id"], line["text"]
        # The raw take is named after the text hash: an edited line can never reuse an old recording.
        raw, fin = adir / f"{lid}.{h}.raw.wav", adir / f"{lid}.wav"
        best = self.best_take(lid, text, raw, fin)
        dur = duration(fin)
        us = units(text)
        times = align([key(w) for w in best["spk"]], best["heard"], dur)
        words = [{"w": w, "t0": round(min(s, dur), 3), "t1": round(min(e, dur), 3)}
                 for w, s, e in display_times(us, times)]
        meta = {"hash": h, "id": lid, "duration": round(dur, 3), "takes": best["takes"],
                "ratio": round(best["ratio"], 3), "ok": best["ok"], "text": display_text(text), "words": words}
        (adir / f"{lid}.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
        return meta


def load_cached(adir, lid, h):
    meta_path, wav = adir / f"{lid}.json", adir / f"{lid}.wav"
    if not (meta_path.exists() and wav.exists()):
        return None
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    return meta if meta.get("hash") == h else None


def prefetch(nar, adir, todo):
    """Generate first takes of all stale lines in parallel; Whisper checks then run serially."""
    def one(item):
        line, h = item
        raw = adir / f"{line['id']}.{h}.raw.wav"
        if not raw.exists():
            synthesize(nar.api_key, nar.voice, spoken_text(line["text"]), raw)
    with ThreadPoolExecutor(TTS_WORKERS) as ex:
        list(ex.map(one, todo))


# ---------- main ----------
def load_deck(deck):
    src = deck / "video" / "narration.he.json"
    if not src.exists():
        fail(f"{src} not found. Create it with {{voice, tempo, lines:[{{id, scene, beat, text}}]}}.")
    data = json.loads(src.read_text(encoding="utf-8"))
    ids = [ln["id"] for ln in data["lines"]]
    if len(ids) != len(set(ids)):
        fail(f"duplicate line ids in {src}. Every line needs a unique id.")
    keep_stress = bool(data.get("stressToVoice"))
    for ln in data["lines"]:
        if ln.get("spoken"):
            ln["text"] = pair_spoken(ln["id"], ln["text"], ln["spoken"], keep_stress)
    return data


def pair_spoken(lid, text, spoken, keep_stress=False):
    """A line may carry `spoken`: the same words with full niqqud, for the voice only.
    Pair it word by word with `text`, which stays the caption."""
    shown, said = text.split(), (spoken if keep_stress else STRESS_MARKS.sub("", spoken)).split()
    if len(shown) != len(said):
        fail(f"line {lid}: `spoken` has {len(said)} words but `text` has {len(shown)}. "
             "Keep them word for word; only the niqqud may differ.")
    return " ".join(f"{{{a}|{b}}}" for a, b in zip(shown, said))


def plan(data, adir, only, force):
    voice, tempo = data.get("voice", DEFAULT_VOICE), data.get("tempo", 1.0)
    cached, todo = {}, []
    for line in data["lines"]:
        h = line_hash(voice, tempo, line["text"])
        hit = None if (force and (not only or line["id"] in only)) else load_cached(adir, line["id"], h)
        if hit:
            cached[line["id"]] = hit
        elif not only or line["id"] in only:
            todo.append((line, h))
        else:
            print(f"  skipped {line['id']}: not in --only and not cached")
    return voice, tempo, cached, todo


def write_words(deck, voice, ordered):
    lines = [{"id": m["id"], "file": f"build/audio/{m['id']}.wav", "duration": m["duration"], "takes": m["takes"],
              "ratio": m["ratio"], "text": m["text"], "words": m["words"]} for m in ordered]
    out = deck / "video" / "build" / "words.json"
    out.write_text(json.dumps({"voice": voice, "model": TTS_MODEL, "lines": lines}, ensure_ascii=False, indent=1),
                   encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("deck")
    ap.add_argument("--only", default="", help="comma-separated line ids to (re)generate")
    ap.add_argument("--force", action="store_true", help="regenerate even when cached")
    args = ap.parse_args()
    deck = Path(args.deck)
    data = load_deck(deck)
    adir = deck / "video" / "build" / "audio"
    adir.mkdir(parents=True, exist_ok=True)
    only = {x for x in args.only.split(",") if x}
    voice, tempo, results, todo = plan(data, adir, only, args.force)
    print(f"{len(data['lines'])} lines: {len(results)} cached, {len(todo)} to generate", flush=True)
    nar = Narrator(voice, tempo)
    if todo:
        prefetch(nar, adir, todo)
    for line, h in todo:
        results[line["id"]] = nar.generate(adir, line, h)
    ordered = [results[ln["id"]] for ln in data["lines"] if ln["id"] in results]
    write_words(deck, voice, ordered)
    print("\nid | duration | takes | ratio | status")
    for m in ordered:
        print(f"{m['id']} | {m['duration']:.2f}s | {m['takes']} | {m['ratio']:.2f} | {'OK' if m['ok'] else 'CHECK'}")
    sys.exit(1 if any(not m["ok"] for m in ordered) else 0)


if __name__ == "__main__":
    main()
