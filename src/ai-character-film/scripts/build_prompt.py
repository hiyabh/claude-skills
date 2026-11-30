# -*- coding: utf-8 -*-
"""Build the single whole-film Seedance prompt (Elchanan's method) from film.json.

  python build_prompt.py film.json            # writes prompt.txt, upload_order.txt, dialogue.json
  python build_prompt.py film.json --check    # validate only

film.json (see templates/film.example.json):
  assets : ordered list -> @Image1..N   {id, role, file}
  intro  : optional prefix for shot 1 (e.g. "התרחשות:")
  shots  : [{text, speaker?, line_en?, line_he?}]  text uses {asset_id} and {LINE}
  locks  : rules that must never break (positions, wardrobe)
  global : film-wide instructions (cinematic angles, no music ...)
"""
import argparse
import json
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

CUT = "קאט"
PLACEHOLDER = re.compile(r"\{([a-zA-Z0-9_]+)\}")
LINE_TOKEN = "LINE"
MAX_REFS = 10  # ElevenLabs Seedance 2.5 reference budget (Higgsfield allows 30)
NEGATIVE_HE = ("בלי צלבים, בלי כנסיות ומגדלי פעמונים, בלי מסגדים ומינרטים, בלי סהר, "
               "בלי הילות, בלי סמלים דתיים של דת שאינה יהודית")


class FilmError(ValueError):
    pass


def ref_map(assets):
    return {a["id"]: f"@Image{i}" for i, a in enumerate(assets, 1)}


def declarations(assets):
    lines = []
    for i, a in enumerate(assets, 1):
        lines.append(f"‎@Image{i} {a['role']}")
    return lines


def render_shot(shot, refs, index):
    text = shot["text"]
    if "{" + LINE_TOKEN + "}" in text:
        if not shot.get("line_en"):
            raise FilmError(f"shot {index}: uses {{LINE}} but has no line_en")
        text = text.replace("{" + LINE_TOKEN + "}", f"\"{shot['line_en']}\"")
    for name in PLACEHOLDER.findall(text):
        if name not in refs:
            raise FilmError(f"shot {index}: unknown asset id {{{name}}}")
    return PLACEHOLDER.sub(lambda m: refs[m.group(1)], text)


def validate(film):
    assets = film.get("assets") or []
    if not assets:
        raise FilmError("no assets: the method needs reference images before the prompt")
    if len(assets) > MAX_REFS:
        raise FilmError(f"{len(assets)} assets > {MAX_REFS} reference slots")
    ids = [a["id"] for a in assets]
    if len(set(ids)) != len(ids):
        raise FilmError("duplicate asset id")
    if len(film.get("shots") or []) < 2:
        raise FilmError("need at least 2 shots")
    for s in film["shots"]:
        if s.get("line_en") and not s.get("line_he"):
            raise FilmError(f"line {s['line_en']!r} has no Hebrew dub (line_he)")


def unused_assets(film, rendered):
    body = "\n".join(rendered)
    refs = ref_map(film["assets"])
    return [a["id"] for a in film["assets"] if not re.search(re.escape(refs[a["id"]]) + r"(?!\d)", body)]


def build(film):
    """Return (prompt_text, warnings). Raises FilmError on a broken film."""
    validate(film)
    refs = ref_map(film["assets"])
    shots = [render_shot(s, refs, i) for i, s in enumerate(film["shots"], 1)]
    if film.get("intro"):
        shots[0] = f"{film['intro']} {shots[0]}"
    blocks = ["\n".join(declarations(film["assets"]))]
    blocks.append(f"\n{CUT}\n".join(shots))
    tail = [PLACEHOLDER.sub(lambda m: refs[m.group(1)], x) for x in
            film.get("locks", []) + film.get("global", [])]
    tail.append(NEGATIVE_HE)
    blocks.append("\n".join(tail))
    warnings = [f"asset never used in a shot: {x}" for x in unused_assets(film, shots)]
    return "\n\n".join(blocks), warnings


def dialogue(film):
    return [{"shot": i, "speaker": s.get("speaker"), "line_en": s["line_en"], "line_he": s["line_he"]}
            for i, s in enumerate(film["shots"], 1) if s.get("line_en")]


def upload_order(film):
    return [f"@Image{i}\t{a['role']}\t{a.get('file', '')}" for i, a in enumerate(film["assets"], 1)]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("film")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    path = Path(a.film)
    film = json.loads(path.read_text(encoding="utf-8"))
    try:
        prompt, warnings = build(film)
    except FilmError as e:
        sys.exit(f"film.json invalid: {e}")
    for w in warnings:
        print("WARN", w)
    n = len(film["shots"])
    print(f"OK: {len(film['assets'])} refs, {n} shots, {n - 1} cuts, {len(prompt)} chars")
    if a.check:
        return
    out = path.parent
    (out / "prompt.txt").write_text(prompt, encoding="utf-8")
    (out / "upload_order.txt").write_text("\n".join(upload_order(film)), encoding="utf-8")
    (out / "dialogue.json").write_text(json.dumps(dialogue(film), ensure_ascii=False, indent=2),
                                       encoding="utf-8")
    print(f"wrote prompt.txt, upload_order.txt, dialogue.json in {out}")


if __name__ == "__main__":
    main()
