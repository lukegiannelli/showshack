# Style lab (test only)
Two full art sets for the Show Shack: `polish/` (glossy 3D) and `clay/` (70s modelling clay). Nothing in the live app loads this folder.
- `models/`: the Blender (Python, `pip install bpy`) scenes every picture is rendered from. `kit.py` holds the two palettes and materials.
- `src/`: the test skin (`lab.css`, `lab.js`) and `build.py`, which makes a separate test copy of the app with a style switcher. Paths in these scripts point at the session's work folder.
