# -*- coding: utf-8 -*-
"""Put the lip-synced Hebrew segments back into the film, and optionally add music.

  python splice.py film.mp4 segments.json synced/ out.mp4 [--music track.mp3 --music-db -20]

segments.json must carry cut_start/cut_end (written by cut_segments.py).
synced/<id>.mp4 is the Sync 3 output for that segment (video + Hebrew audio).
Each synced clip is fitted to its slot exactly (trimmed, or its last frame held),
so the timeline never shifts. Music is ducked under the dialogue.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

FPS = 30
DUCK = "sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400"
MUSIC_DB_DEFAULT = -20
SLOT_TOLERANCE_S = 0.05


def probe(path, entry, stream="v:0"):
    cmd = ["ffprobe", "-v", "error", "-show_entries", entry, "-of", "csv=p=0", str(path)]
    if stream:
        cmd[3:3] = ["-select_streams", stream]
    out = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return out.stdout.strip().split(",")


def duration_of(path):
    return float(probe(path, "format=duration", stream=None)[0])


def pieces(segs, duration):
    """Ordered (kind, start, end, seg) tuples covering the whole film."""
    out, t = [], 0.0
    for s in sorted(segs, key=lambda x: x["cut_start"]):
        if s["cut_start"] > t:
            out.append(("orig", t, s["cut_start"], None))
        out.append(("sync", s["cut_start"], s["cut_end"], s))
        t = s["cut_end"]
    if t < duration:
        out.append(("orig", t, duration, None))
    return out


def piece_filter(i, kind, start, end, sync_idx, size):
    norm = f"scale={size},setsar=1,fps={FPS},format=yuv420p"
    slot = end - start
    if kind == "orig":
        return (f"[0:v]trim={start}:{end},setpts=PTS-STARTPTS,{norm}[v{i}];"
                f"[0:a]atrim={start}:{end},asetpts=PTS-STARTPTS[a{i}];")
    src = sync_idx
    return (f"[{src}:v]{norm},tpad=stop_mode=clone:stop_duration={slot},trim=0:{slot},"
            f"setpts=PTS-STARTPTS[v{i}];"
            f"[{src}:a]apad,atrim=0:{slot},asetpts=PTS-STARTPTS[a{i}];")


def warn_long_dubs(segs, synced_dir):
    for s in segs:
        dur = duration_of(synced_dir / f"{s['id']}.mp4")
        if dur > s["cut_end"] - s["cut_start"] + SLOT_TOLERANCE_S:
            print(f"WARN {s['id']}: synced clip {dur:.2f}s is longer than its slot; the end is cut. "
                  "Shorten the Hebrew line or speed up the TTS.")


def build_graph(parts, size, music_input):
    graph, labels = "", ""
    for i, (kind, start, end, _) in enumerate(parts):
        graph += piece_filter(i, kind, start, end, parts[i][3]["_input"] if kind == "sync" else 0, size)
        labels += f"[v{i}][a{i}]"
    graph += f"{labels}concat=n={len(parts)}:v=1:a=1[v][dlg]"
    if music_input is None:
        return graph, "[dlg]"
    graph += (f";[dlg]asplit=2[dlg1][key];[{music_input}:a]volume={{db}}dB[mus];"
              f"[mus][key]{DUCK}[ducked];[dlg1][ducked]amix=inputs=2:duration=first:normalize=0[mix]")
    return graph, "[mix]"


def load_segments(seg_file, synced):
    segs = json.loads(Path(seg_file).read_text(encoding="utf-8"))
    if any("cut_start" not in s for s in segs):
        sys.exit("segments.json has no cut_start/cut_end: run cut_segments.py first")
    missing = [s["id"] for s in segs if not (synced / f"{s['id']}.mp4").exists()]
    if missing:
        sys.exit(f"missing synced clips in {synced}: {missing}")
    return segs


def ffmpeg_cmd(a, segs, synced):
    w, h = probe(a.video, "stream=width,height")
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", a.video]
    for n, s in enumerate(segs, 1):
        s["_input"] = n
        cmd += ["-i", str(synced / f"{s['id']}.mp4")]
    music_input = None
    if a.music:
        music_input = len(segs) + 1
        cmd += ["-stream_loop", "-1", "-i", a.music]
    graph, alabel = build_graph(pieces(segs, duration_of(a.video)), f"{w}:{h}", music_input)
    graph = graph.replace("{db}", str(a.music_db))
    return cmd + ["-filter_complex", graph, "-map", "[v]", "-map", alabel, "-c:v", "libx264",
                  "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", a.out]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("video")
    ap.add_argument("segments")
    ap.add_argument("synced_dir")
    ap.add_argument("out")
    ap.add_argument("--music")
    ap.add_argument("--music-db", type=float, default=MUSIC_DB_DEFAULT)
    a = ap.parse_args()
    synced = Path(a.synced_dir)
    segs = load_segments(a.segments, synced)
    warn_long_dubs(segs, synced)
    subprocess.run(ffmpeg_cmd(a, segs, synced), check=True)
    print("wrote", a.out)


if __name__ == "__main__":
    main()
