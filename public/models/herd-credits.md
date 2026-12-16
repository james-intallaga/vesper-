# River Pasture

The original GLBs and embedded textures are CC0 assets from Mint. Each link identifies the source for the matching filename.

- [Holstein cow](https://mint.gg/free-3d-models/holstein-cow)
- [Brown Jersey cow](https://mint.gg/free-3d-models/brown-jersey-cow)
- [Calf](https://mint.gg/free-3d-models/calf)
- [White sheep](https://mint.gg/free-3d-models/white-sheep)
- [Black-faced sheep](https://mint.gg/free-3d-models/black-faced-sheep)
- [Lamb](https://mint.gg/free-3d-models/lamb)

Run `models/herd.py` from the repository root with Blender Python 4.5.1 to regenerate `models/Herd.blend` and `public/models/Herd.glb`. Save a separate copy of hand edits before regenerating. The script scales each animal to metres, shapes the fleece and creates the Graze, Listen, Breathe, EarLeft, EarRight and Chew shape keys. The live scene drives those keys in `src/farm.ts`.

With the built game served at port 4173, `node farm-test.mjs` captures the camera checks and tests navigation, riding and dismounting.
