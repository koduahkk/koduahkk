#!/bin/bash
# Blender's renderer (Cycles) as a Python package, outside the repository. About a minute, 1.3 GB.
set -e; B=${BPY:-/opt/bpy}; [ -x $B/bin/python ] && $B/bin/python -c "import bpy" 2>/dev/null && { echo "ready: $B/bin/python"; exit 0; }
P=$(command -v python3.11 || echo 3.11); uv venv -q --python "$P" $B; uv pip install -q --python $B/bin/python bpy==4.5.18 pillow numpy; echo "ready: $B/bin/python"
