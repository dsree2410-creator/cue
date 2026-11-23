import json, sys, torch
from transformers import CLIPModel, CLIPTokenizer
name = "openai/clip-vit-base-patch32"
model = CLIPModel.from_pretrained(name).eval()
tok = CLIPTokenizer.from_pretrained(name)
prompts = json.load(open(sys.argv[1]))
out = {}
with torch.no_grad():
    for key, texts in prompts.items():
        t = tok(texts, padding=True, return_tensors="pt")
        f = model.get_text_features(**t)
        if not isinstance(f, torch.Tensor):
            f = f.pooler_output if hasattr(f, "pooler_output") else f[0]
        f = f / f.norm(dim=-1, keepdim=True)
        m = f.mean(dim=0); m = m / m.norm()
        out[key] = [round(float(x), 6) for x in m]
print(json.dumps({"logit_scale": round(float(model.logit_scale.exp()), 4), "classes": out}))
