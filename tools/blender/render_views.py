"""把 glb 模型渲染成正面／側面／背面三視圖（和設定圖對照用）。

用法：
  Blender -b --factory-startup -P tools/blender/render_views.py -- <模型.glb> <輸出資料夾>
輸出 front.png、side.png、back.png（Workbench 平塗＋輪廓線，快速、不需要 GPU）。
"""
import math
import os
import sys

import bpy

args = sys.argv[sys.argv.index('--') + 1:]
src, out_dir = args[0], args[1]
os.makedirs(out_dir, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
# 用骨架的原始姿勢（T／A 字站姿），不要套到匯入時的第一個動作
for obj in bpy.data.objects:
    if obj.type == 'ARMATURE':
        obj.data.pose_position = 'REST'
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
shading = scene.display.shading
shading.light = 'STUDIO'
shading.color_type = 'MATERIAL'
shading.show_object_outline = True
shading.show_cavity = True
scene.render.resolution_x = 640
scene.render.resolution_y = 800
scene.render.film_transparent = False
scene.world = bpy.data.worlds.new('W')
scene.world.color = (0.85, 0.85, 0.85)

cam_data = bpy.data.cameras.new('Cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 1.9
cam = bpy.data.objects.new('Cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

# 模型面向 -Y（Blender 座標）；三個角度：正面、右側、背面
VIEWS = {'front': 0, 'side': 90, 'back': 180}
CENTER_Z = 0.78
DIST = 5
for name, deg in VIEWS.items():
    a = math.radians(deg)
    cam.location = (DIST * math.sin(a), -DIST * math.cos(a), CENTER_Z)
    cam.rotation_euler = (math.radians(90), 0, a)
    scene.render.filepath = os.path.join(out_dir, name + '.png')
    bpy.ops.render.render(write_still=True)
print('完成：', out_dir)
