"""產生主角刀客模型 assets/models/hero.glb（含骨架與動作）。

用法（專案根目錄）：
  npm run model:hero
  （即 Blender -b --factory-startup -P tools/blender/build_hero.py）

組成：
  hero_body.py   可變形部位（衣袍、手臂、燈籠褲、綁腿、草鞋、長下擺），Skin 修改器長出圓順形體
  hero_props.py  掛在骨頭上的硬物（頭臉、髮、斗笠、領口與背繩、腰帶與腰包、護腕、背刀、手中刀）
  hero_rig.py    具名骨架；身體以自動權重綁定
  hero_actions.py 動作片段（待機、走、跑、跳、落、斬、受傷、倒地）
造型依 references/主角刀客.jpg：半 Q 版約 4.5 頭身的成年刀客。
Blender 座標：Z 朝上、角色面向 -Y；匯出 glTF 後為 Y 朝上、面向 +Z。材質只帶名稱與底色，遊戲裡換成卡通材質。
"""
import os
import sys

import bpy

sys.dont_write_bytecode = True  # 不在 tools/ 底下留下 __pycache__
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_actions import build_actions  # noqa: E402
from hero_body import build_body  # noqa: E402
from hero_props import build_rigid_parts  # noqa: E402
from hero_rig import BONES, build_armature  # noqa: E402
import hero_proportions  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'hero.glb')


def parent_to_bone(obj, arm, bone):
    mw = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone
    obj.matrix_world = mw


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    body, legs = build_body()
    rigid = build_rigid_parts() + legs
    # 換算成 Q 版約 3 頭身（形體與骨架同步）
    hero_proportions.apply(body, rigid)
    arm = build_armature(hero_proportions.remap_bones(BONES))
    # 身體自動權重綁定（熱擴散）
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    bpy.context.view_layer.update()
    for obj, bone in rigid:
        parent_to_bone(obj, arm, bone)
    build_actions(arm)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', export_yup=True, export_apply=False,
        export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
        export_force_sampling=True, export_materials='EXPORT', export_normals=True,
        export_texcoords=True, export_cameras=False, export_lights=False,
    )
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes', '骨頭', len(BONES))


main()
