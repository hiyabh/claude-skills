# -*- coding: utf-8 -*-
"""Generate one still (character sheet, location, product, opening/end frame)
with Gemini 3 Pro Image ("Nano Banana Pro"), with any number of reference images.

Usage:
  python gen_image.py --prompt-file sheet_herzl.txt --ref herzl1.jpg --ref herzl2.jpg \
      --aspect 16:9 --out assets/sheet_herzl.png

A negative line against religious symbols is appended to every prompt
automatically. Costs Google API credit: get the user's approval first.
The key comes from the GOOGLE_API_KEY environment variable.
"""
import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

MODEL = "gemini-3-pro-image"
API = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={k}"
TIMEOUT_S = 180
RETRY_CODES = (429, 500, 503)
MAX_TRIES = 4
REF_MAX_PX = 1536
NEGATIVE = (
    "no crosses, no churches, no steeples, no mosques, no minarets, no crescent, "
    "no halos, no angels with wings, no Christmas or Easter decor, "
    "no Buddhist/Hindu symbols, no religious symbols of any non-Jewish religion"
)
REF_NOTE = (
    "Use the attached reference images for the person's face, build and likeness. "
    "Keep the identity exactly the same."
)


def load_key():
    if os.environ.get("GOOGLE_API_KEY"):
        return os.environ["GOOGLE_API_KEY"]
    raise RuntimeError(
        "GOOGLE_API_KEY missing: create a key at https://aistudio.google.com/apikey "
        "and set it as an environment variable, then run again."
    )


def ref_part(path):
    """Downscale a reference (EXIF-upright) and return it as an inlineData part."""
    from io import BytesIO
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    im.thumbnail((REF_MAX_PX, REF_MAX_PX))
    buf = BytesIO()
    im.save(buf, "JPEG", quality=92)
    return {"inlineData": {"mimeType": "image/jpeg",
                           "data": base64.b64encode(buf.getvalue()).decode("ascii")}}


def post(url, payload):
    data = json.dumps(payload).encode("utf-8")
    for attempt in range(MAX_TRIES):
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT_S) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "ignore")[:300]
            if e.code in RETRY_CODES and attempt < MAX_TRIES - 1:
                time.sleep(8 * (attempt + 1))
                continue
            raise RuntimeError(f"Gemini HTTP {e.code}: {body}") from e
    raise RuntimeError("Gemini: retries exhausted")


def extract_image(resp):
    for cand in resp.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                return base64.b64decode(inline["data"])
    return None


def build_payload(prompt, refs, aspect):
    parts = [{"text": f"{prompt}\n\n{NEGATIVE}"}]
    if refs:
        parts += [ref_part(p) for p in refs]
        parts.append({"text": REF_NOTE})
    return {"contents": [{"parts": parts}],
            "generationConfig": {"responseModalities": ["IMAGE"],
                                 "imageConfig": {"aspectRatio": aspect}}}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--prompt")
    src.add_argument("--prompt-file")
    ap.add_argument("--ref", action="append", default=[], help="reference image (repeatable)")
    ap.add_argument("--aspect", default="16:9")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    prompt = a.prompt or open(a.prompt_file, encoding="utf-8").read().strip()
    url = API.format(m=MODEL, k=load_key())
    img = extract_image(post(url, build_payload(prompt, a.ref, a.aspect)))
    if not img:
        sys.exit("Gemini returned no image (safety block or text-only answer). Rephrase and retry.")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "wb") as fh:
        fh.write(img)
    print(f"saved {a.out} ({len(img) // 1024} KB)")


if __name__ == "__main__":
    main()
