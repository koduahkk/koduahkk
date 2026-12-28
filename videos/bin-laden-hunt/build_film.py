"""The shot list for the real film: every shot of plan.json with its scene, cut on whole frames. Run again after a change of plan or voice.
  build_film.py    -> shots.json (for assemble.py); shots without a scene yet are left out and named
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
SCENES = {
    "house_p1": [1, 7, 33], "writer_p1": [2, 3, 4, 5], "fly_p1": [6], "sit_p1": [8, 9], "table_p1": [11, 20, 21, 22, 24, 27],
    "snow_p1": [12, 14, 15, 16, 17, 18], "city_p1": [13], "map_p1": [19, 32], "cells_p1": [23, 25, 26], "street_p1": [28, 29, 30, 31],
}
