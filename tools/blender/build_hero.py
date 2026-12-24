"""產生主角刀客模型 assets/models/hero.glb（含骨架與動作）。

用法（專案根目錄）：
  npm run model:hero
  （即 Blender -b --factory-startup -P tools/blender/build_hero.py）

組成：
  hero_palette.py 配色、材質層對照、纏布與破邊工具
  hero_head.py    頭臉、短髮、斗笠與帽繩
  hero_body.py    軀幹、交領、破袖、手臂與手、燈籠褲、綁腿、草鞋、下擺
  hero_props.py   腰帶、腰包、背繩、背刀、手中刀
  hero_rig.py     具名骨架；建模工具共用 creature_kit.py（頂點上色、依骨頭權重蒙皮）
  hero_actions.py、hero_gait.py、hero_slashes.py 動作片段
造型依 references/主角刀客.jpg，約 3.7 頭身。
Blender 座標：Z 朝上、角色面向 -Y；匯出 glTF 後為 Y 朝上、面向 +Z。
"""
import os
import sys

import bpy

sys.dont_write_bytecode = True  # 不在 tools/ 底下留下 __pycache__
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature_kit import Kit, export  # noqa: E402
from hero_actions import build_actions  # noqa: E402
from hero_body import build_body  # noqa: E402
from hero_head import build_head, face_decal  # noqa: E402
from hero_palette import surface_index  # noqa: E402
from hero_props import build_props  # noqa: E402
from hero_rig import BONES, HERO_ROLL, build_armature  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'hero.glb')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    arm = build_armature(BONES, HERO_ROLL)
    kit = Kit({'Paint': '#ffffff', 'Sword': '#ffffff', 'BackHilt': '#ffffff'}, surface_index)
    build_body(kit)
    build_head(kit)
    build_props(kit)
    kit.build(arm, sharp=0.9)
    face_decal(arm)
    build_actions(arm)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    export(OUT, texcoords=True)
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes', '骨頭', len(BONES))


main()
