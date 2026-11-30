"""End-to-end: synthetic film -> cut a segment -> fake 'synced' clip -> splice back."""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))
import cut_segments as cs  # noqa: E402
import splice as sp  # noqa: E402

pytestmark = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg not on PATH")
FILM_S = 6


def make_clip(path, seconds, color, freq):
    subprocess.run(["ffmpeg", "-v", "error", "-y",
                    "-f", "lavfi", "-i", f"color=c={color}:s=320x180:r=30:d={seconds}",
                    "-f", "lavfi", "-i", f"sine=frequency={freq}:duration={seconds}",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(path)],
                   check=True)


def test_snap_is_outward_and_frame_aligned():
    start, end = cs.padded({"start": 1.01, "end": 2.02}, 10.0)
    assert start <= 1.01 - cs.PAD_S + 1e-9 and end >= 2.02 + cs.PAD_S - 1e-9
    assert abs(start * cs.FPS - round(start * cs.FPS)) < 1e-6
    assert abs(end * cs.FPS - round(end * cs.FPS)) < 1e-6


def test_pieces_cover_whole_film():
    segs = [{"cut_start": 1.0, "cut_end": 2.0}, {"cut_start": 4.0, "cut_end": 5.0}]
    parts = sp.pieces(segs, 6.0)
    assert [p[0] for p in parts] == ["orig", "sync", "orig", "sync", "orig"]
    assert parts[0][1] == 0.0 and parts[-1][2] == 6.0


def test_splice_keeps_length(tmp_path):
    film = tmp_path / "film.mp4"
    make_clip(film, FILM_S, "blue", 440)
    segs = [{"id": "s1", "start": 2.0, "end": 3.0}]
    seg_file = tmp_path / "segments.json"
    seg_file.write_text(json.dumps(segs), encoding="utf-8")
    subprocess.run([sys.executable, str(SCRIPTS / "cut_segments.py"), str(film), str(seg_file)], check=True)
    synced = tmp_path / "synced"
    synced.mkdir()
    make_clip(synced / "s1.mp4", 1.0, "red", 880)  # shorter than its 1.4s slot: last frame held
    out = tmp_path / "out.mp4"
    subprocess.run([sys.executable, str(SCRIPTS / "splice.py"), str(film), str(seg_file),
                    str(synced), str(out)], check=True)
    assert abs(sp.duration_of(out) - FILM_S) < 0.1
