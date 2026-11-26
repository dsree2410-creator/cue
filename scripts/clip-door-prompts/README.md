# CLIP text vectors for Cue's door check

`apps/mobile/src/services/perception/doorPrompts.json` holds one 512-number
CLIP text vector per class ("door", "wall", "cupboard", …), the average of
the descriptions in `prompts.json`, from the public `openai/clip-vit-base-patch32`
weights. They are computed here once so the phone only downloads CLIP's
image model (~350 MB), not its text model (~254 MB) as well.

Regenerate after changing `prompts.json`:

```bash
python3 -m venv venv
./venv/bin/pip install --index-url https://download.pytorch.org/whl/cpu torch
./venv/bin/pip install transformers
./venv/bin/python embed.py prompts.json > ../../apps/mobile/src/services/perception/doorPrompts.json
```

Checked on 2026-11-23 against the exact `.pte` the app downloads
(`clip_vit_base_patch32_image_xnnpack_fp32.pte`, run with ExecuTorch's Python
runtime): with CLIP's mean/std colour normalisation the phone model's output
matched the reference model exactly (cosine 1.0). The library's own default
setting for this model (pixels scaled to 0–1 only) gave cosine 0.81–0.96,
so Cue passes the normalisation itself (`DOOR_CLIP_MODEL` in doors.ts).
