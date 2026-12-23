"""把某個動作按時間取樣、以正側面渲染成連續圖（檢查跑步、斬擊等動作用）。

用法：
  Blender -b --factory-startup -P tools/blender/render_action.py -- <模型.glb> <動作名> <輸出.png> [張數] [front]
  加上 front 改從斜前方看（檢查橫斬等左右方向的動作）
"""
import math
import os
import sys

import bpy

args = sys.argv[sys.argv.index('--') + 1:]
src, action_name, out_png = args[0], args[1], args[2]
count = int(args[3]) if len(args) > 3 else 8

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
act = bpy.data.actions[action_name]
arm.animation_data_create()
arm.animation_data.action = act
if hasattr(arm.animation_data, 'action_slot') and act.slots:
    arm.animation_data.action_slot = act.slots[0]
start, end = act.frame_range
# 手中的刀只在出招時顯示，其餘動作隱藏
show_sword = action_name.startswith('Attack')
for name in ('Blade', 'Guard', 'Hilt'):
    obj = bpy.data.objects.get(name)
    if obj:
        obj.hide_render = not show_sword

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'MATERIAL'
scene.display.shading.show_object_outline = True
scene.render.resolution_x = 360
scene.render.resolution_y = 480
scene.world = bpy.data.worlds.new('W')
scene.world.color = (0.85, 0.85, 0.85)
cam_data = bpy.data.cameras.new('Cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 2.0
cam = bpy.data.objects.new('Cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
# 從角色右側看（角色面向 -Y，畫面上朝左跑）
cam.location = (-5, 0, 0.8)
cam.rotation_euler = (math.radians(90), 0, math.radians(-90))
if len(args) > 4 and args[4] == 'front':
    cam.location = (-3.5, -3.5, 0.8)
    cam.rotation_euler = (math.radians(90), 0, math.radians(-45))

tmp_dir = os.path.dirname(out_png)
paths = []
for i in range(count):
    f = start + (end - start) * i / count
    scene.frame_set(int(f), subframe=f - int(f))
    p = os.path.join(tmp_dir, '_f%02d.png' % i)
    scene.render.filepath = p
    bpy.ops.render.render(write_still=True)
    paths.append(p)

# 拼成一列
images = [bpy.data.images.load(p) for p in paths]
w, h = images[0].size
sheet = bpy.data.images.new('sheet', w * count, h)
pixels = [0.0] * (w * count * h * 4)
for k, img in enumerate(images):
    px = list(img.pixels)
    for y in range(h):
        row = px[y * w * 4:(y + 1) * w * 4]
        o = (y * w * count + k * w) * 4
        pixels[o:o + w * 4] = row
sheet.pixels = pixels
sheet.filepath_raw = out_png
sheet.file_format = 'PNG'
sheet.save()
for p in paths:
    os.remove(p)
print('完成：', out_png)
