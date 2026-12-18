#!/usr/bin/env python3
"""Add a pack of ready-dressed people (FBX / glTF / GLB / OBJ, one or many people per file) to the engine's people
library, so humans.human({person: id}) can use them with every pose and the walk cycle (auto-rigged by lib/people.js).

The source needs no rig: people standing in an A- or T-pose, facing the camera, one mesh or object per person.
Packs on Sketchfab are best found with find_models.py (search "npc pack", "low poly people", "citizen", "crowd").

usage: import_people.py <pack.zip | model.fbx> --pack NAME --credit '"Title" by Author (Sketchfab), CC BY 4.0'
                        [--licence "CC BY 4.0"] [--source URL] [--max 1024] [--yaw 0]
  1. unpacks the zip into a scratch folder (untrusted data: nothing in it is executed)
  2. engine/convert.mjs splits it into engine/assets/people/NAME/NAME01.glb ... (metres, feet on y=0, facing +z)
  3. adds them to engine/assets/people/index.json (sex "?" and look "TODO") and the pack to packs.json
  4. renders out/people_NAME.jpg (everyone, numbered) and out/people_NAME_rig.jpg (auto-rig overlay)
Then LOOK at the sheet and fill in sex (m/f — picks the donor skeleton), height (m) and look for each person in
index.json, and check a few poses (walk, sit, point) before using them in a film. --yaw 180 if they face away.
"""
import argparse, glob, json, os, shutil, subprocess, sys, tempfile, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.join(HERE, "..", "engine")
LIB = os.path.join(ENGINE, "assets", "people")
EXTS = (".fbx", ".glb", ".gltf", ".obj")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("--pack", required=True)
    ap.add_argument("--credit", required=True)
    ap.add_argument("--licence", default="CC BY 4.0")
    ap.add_argument("--source", default="")
    ap.add_argument("--max", default="1024")
    ap.add_argument("--yaw", default="0")
    ap.add_argument("--out", default="out")
    a = ap.parse_args()

    tmp = tempfile.mkdtemp(prefix="people_")
    src, tex = os.path.abspath(a.src), ""
    if src.lower().endswith(".zip"):
        with zipfile.ZipFile(src) as z:
            for n in z.namelist():                      # refuse paths that climb out of the folder
                if n.startswith("/") or ".." in n.split("/"):
                    sys.exit(f"unsafe path in zip: {n}")
            z.extractall(tmp)
        models = [f for f in glob.glob(os.path.join(tmp, "**", "*"), recursive=True) if f.lower().endswith(EXTS)]
        if not models:
            sys.exit("no .fbx/.glb/.gltf/.obj in the zip")
        src = sorted(models, key=lambda f: (not f.lower().endswith(".fbx"), -os.path.getsize(f)))[0]
        texdirs = [d for d in glob.glob(os.path.join(tmp, "**", "textures"), recursive=True) if os.path.isdir(d)]
        tex = texdirs[0] if texdirs else os.path.dirname(src)
    print("model:", src)
    dest = os.path.join(LIB, a.pack)
    os.makedirs(dest, exist_ok=True)
    cmd = ["node", os.path.join(ENGINE, "convert.mjs"), src, "--out", dest, "--max", a.max, "--yaw", a.yaw, "--prefix", a.pack]
    if tex:
        cmd += ["--textures", tex]
    subprocess.run(cmd, check=True)
    conv = json.load(open(os.path.join(dest, "_convert.json")))
    os.remove(os.path.join(dest, "_convert.json"))

    idx_path, packs_path = os.path.join(LIB, "index.json"), os.path.join(LIB, "packs.json")
    idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
    packs = json.load(open(packs_path)) if os.path.exists(packs_path) else {}
    for p in conv:
        idx.setdefault(p["id"], {"file": f"{a.pack}/{p['id']}.glb", "sex": "?", "height": 1.75 if p["height"] > 1.7 else 1.65,
                                 "look": "TODO", "era": "TODO", "pack": a.pack, "source_name": p["source_name"]})
    packs[a.pack] = {"title": a.pack, "source": a.source or a.src, "licence": a.licence, "credit": a.credit}
    json.dump(idx, open(idx_path, "w"), indent=1)
    json.dump(packs, open(packs_path, "w"), indent=1)
    shutil.rmtree(tmp, ignore_errors=True)

    os.makedirs(a.out, exist_ok=True)
    for tag, extra in (("", {}), ("_rig", {"debug": True})):
        out = os.path.join(a.out, f"people_{a.pack}{tag}.jpg")
        subprocess.run(["node", os.path.join(ENGINE, "render.mjs"), os.path.join(ENGINE, "scenes", "people_sheet.js"), "--still", "0.3",
                        "-o", out, "--params", json.dumps({"pack": a.pack, **extra})], check=True)
    print(f"added {len(conv)} people as {a.pack}01..; now fill sex/height/look in {idx_path} from the sheets in {a.out}/")


if __name__ == "__main__":
    main()
