"""妖物模型檢查圖：四個角度的靜態圖，或把一個動作按時間取樣排成一列。

用法：
  Blender -b --factory-startup -P tools/blender/render_sheet.py -- <模型.glb> <輸出.png> [動作名] [張數] [角度]
  不給動作名：正面、斜前、側面、背面。角度為度數（0 正面、90 側面，預設 60，接近遊戲視角）。
"""
import math
import os
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, out_png = args[0], args[1]
action = args[2] if len(args) > 2 else None
count = int(args[3]) if len(args) > 3 else 6
angle = float(args[4]) if len(args) > 4 else 60
W, H = (300, 380) if action else (560, 680)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if not action:
    arm.data.pose_position = 'REST'
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups for c in o.bound_box]
low, high = min(p.z for p in pts), max(p.z for p in pts)
radius = max(max(abs(p.x), abs(p.y)) for p in pts)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
sh = scene.display.shading
sh.light, sh.color_type, sh.show_object_outline, sh.show_cavity = 'STUDIO', 'VERTEX', True, True
scene.view_settings.view_transform = 'Standard'
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.world = bpy.data.worlds.new('W')
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
cam.data.type = 'ORTHO'
cam.data.ortho_scale = max((high - low) * (1.35 if action else 1.08), radius * 2.1 * H / W)
if os.environ.get('SHEET_ZOOM'):  # 看局部：SHEET_ZOOM=範圍,中心高度
    cam.data.ortho_scale, zc = (float(v) for v in os.environ['SHEET_ZOOM'].split(','))
    low = high = zc
scene.collection.objects.link(cam)
scene.camera = cam

if action:
    act = bpy.data.actions[action]
    arm.animation_data_create()
    arm.animation_data.action = act
    arm.animation_data.action_slot = act.slots[0]
    a0, a1 = act.frame_range
    shots = [(angle, a0 + (a1 - a0) * i / max(1, count - 1)) for i in range(count)]
else:
    shots = [(d, 0) for d in (0, 50, 90, 180)]

paths = []
for i, (deg, f) in enumerate(shots):
    a = math.radians(deg)
    scene.frame_set(int(f), subframe=f - int(f))
    cam.location = (8 * math.sin(a), -8 * math.cos(a), (low + high) / 2)
    cam.rotation_euler = (math.radians(90), 0, a)
    scene.render.filepath = '%s_%02d.png' % (out_png[:-4], i)
    bpy.ops.render.render(write_still=True)
    paths.append(scene.render.filepath)

sheet = bpy.data.images.new('sheet', W * len(paths), H)
rows = [[] for _ in range(H)]
for p in paths:
    px = list(bpy.data.images.load(p).pixels)
    for y in range(H):
        rows[y].extend(px[y * W * 4:(y + 1) * W * 4])
    os.remove(p)
sheet.pixels = [v for r in rows for v in r]
sheet.filepath_raw = out_png
sheet.file_format = 'PNG'
sheet.save()
