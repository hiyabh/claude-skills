import copy
import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import build_prompt as bp  # noqa: E402

EXAMPLE = json.loads((ROOT / "templates" / "film.example.json").read_text(encoding="utf-8"))


def test_herzl_example_structure():
    prompt, warnings = bp.build(EXAMPLE)
    assert warnings == []
    assert prompt.count(f"\n{bp.CUT}\n") == 7
    assert len(EXAMPLE["shots"]) == 8
    assert "{" not in prompt and "}" not in prompt


def test_every_reference_is_declared():
    prompt, _ = bp.build(EXAMPLE)
    used = {int(n) for n in re.findall(r"@Image(\d+)", prompt)}
    assert used == set(range(1, len(EXAMPLE["assets"]) + 1))
    for i in range(1, len(EXAMPLE["assets"]) + 1):
        assert f"‎@Image{i} " in prompt.split("\n\n")[0]


def test_dialogue_is_english_with_hebrew_dub():
    prompt, _ = bp.build(EXAMPLE)
    lines = bp.dialogue(EXAMPLE)
    assert len(lines) == 4
    for d in lines:
        assert f"\"{d['line_en']}\"" in prompt
        assert d["line_he"]


def test_negative_line_always_appended():
    prompt, _ = bp.build(EXAMPLE)
    assert prompt.rstrip().endswith(bp.NEGATIVE_HE)


def test_unknown_asset_rejected():
    film = copy.deepcopy(EXAMPLE)
    film["shots"][0]["text"] += " {ghost}"
    with pytest.raises(bp.FilmError, match="ghost"):
        bp.build(film)


def test_missing_hebrew_dub_rejected():
    film = copy.deepcopy(EXAMPLE)
    del film["shots"][3]["line_he"]
    with pytest.raises(bp.FilmError, match="line_he"):
        bp.build(film)


def test_unused_asset_warns():
    film = copy.deepcopy(EXAMPLE)
    film["assets"].append({"id": "extra", "role": "זה עוד נכס", "file": ""})
    _, warnings = bp.build(film)
    assert warnings == ["asset never used in a shot: extra"]


def test_too_many_refs_rejected():
    film = copy.deepcopy(EXAMPLE)
    film["assets"] = [{"id": f"a{i}", "role": "x"} for i in range(bp.MAX_REFS + 1)]
    with pytest.raises(bp.FilmError, match="reference slots"):
        bp.build(film)
