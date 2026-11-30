# -*- coding: utf-8 -*-
"""Find and cut the speaking segments of the Seedance film, for Hebrew lip-sync.

  python cut_segments.py film.mp4 --find            # Whisper -> segments.json (edit it, then:)
  python cut_segments.py film.mp4 segments.json     # cut segments/<id>.mp4

segments.json: [{"id": "s4", "start": 9.4, "end": 11.2, "line_he": "..."}]
Times are snapped outward to whole frames (FPS) so cuts never lose frames
(half-frames accumulate). A PAD is added on each side so the
lip-sync model sees the mouth start and stop.
"""
import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

FPS = 30
PAD_S = 0.2
WHISPER_MODEL = "medium"


def snap_down(t):
    return math.floor(t * FPS) / FPS


def snap_up(t):
    return math.ceil(t * FPS) / FPS


def padded(seg, duration):
    start = max(0.0, snap_down(seg["start"] - PAD_S))
    end = min(duration, snap_up(seg["end"] + PAD_S))
    return start, end


def probe_duration(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", str(video)], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def find_speech(video):
    """English speech segments from Seedance's own audio (faster-whisper)."""
    from faster_whisper import WhisperModel
    model = WhisperModel(WHISPER_MODEL, compute_type="int8")
    segs, _ = model.transcribe(str(video), language="en", vad_filter=True)
    return [{"id": f"s{i}", "start": round(s.start, 2), "end": round(s.end, 2),
             "text_en": s.text.strip(), "line_he": ""} for i, s in enumerate(segs, 1)]


def cut(video, seg, duration, out_dir):
    start, end = padded(seg, duration)
    out = out_dir / f"{seg['id']}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.4f}", "-to", f"{end:.4f}",
                    "-i", str(video), "-c:v", "libx264", "-crf", "16", "-r", str(FPS),
                    "-c:a", "aac", str(out)], check=True)
    seg["cut_start"], seg["cut_end"] = start, end
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("video")
    ap.add_argument("segments", nargs="?")
    ap.add_argument("--find", action="store_true")
    a = ap.parse_args()
    video = Path(a.video)
    if a.find:
        segs = find_speech(video)
        out = video.with_name("segments.json")
        out.write_text(json.dumps(segs, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"{len(segs)} speech segments -> {out}. Match each to dialogue.json and fill line_he.")
        return
    if not a.segments:
        sys.exit("give segments.json, or run with --find first")
    seg_path = Path(a.segments)
    segs = json.loads(seg_path.read_text(encoding="utf-8"))
    duration = probe_duration(video)
    out_dir = video.parent / "segments"
    out_dir.mkdir(exist_ok=True)
    for seg in segs:
        print("cut", cut(video, seg, duration, out_dir))
    seg_path.write_text(json.dumps(segs, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
