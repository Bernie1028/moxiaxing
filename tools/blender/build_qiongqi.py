"""產生魔王窮奇模型 assets/models/qiongqi.glb。用法（專案根目錄）：npm run model:qiongqi

依參考圖：虎身白鬃、怒張的大口、往上彎的黑角、鱗甲前肢、帶餘燼的羽翼、後腿熔光裂痕、燃燒的長尾（火由遊戲端即時算出）。
頭在 qiongqi_head.py、羽翼與尾在 qiongqi_wings.py，這裡負責身體、四肢與組裝。
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature_kit import Kit, build_rig, export, mirrored, reset_pose, smooth  # noqa: E402
from qiongqi_actions import build_qiongqi_actions  # noqa: E402
from qiongqi_head import build_head  # noqa: E402
from qiongqi_palette import CLAW, FLAME_FUR, FUR, MANE, SCALE, SPIKE  # noqa: E402
from qiongqi_rig import BONES, LEGS, PAWS  # noqa: E402
from qiongqi_wings import build_wings  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'qiongqi.glb')
SIDES = ((1, 'L'), (-1, 'R'))


def spine(p):
    front, back = 1 - smooth(-0.35, 0.15, p.y), smooth(0.35, 0.85, p.y)
    return {'chest': front, 'rump': back, 'root': max(0, 1 - front - back)}


def torso(kit):
    """肩高腰細：前重後輕，像隨時要撲過來"""
    kit.loft(spine, [(0, -1.02, 1.82, 0.2, 0.22), (0, -0.8, 1.68, 0.36, 0.4), (0, -0.45, 1.56, 0.46, 0.52), (0, -0.05, 1.5, 0.4, 0.43), (0, 0.35, 1.5, 0.31, 0.32),
                     (0, 0.75, 1.48, 0.35, 0.37), (0, 1.08, 1.44, 0.32, 0.35), (0, 1.3, 1.46, 0.13, 0.15)], FUR, 30, 2.2, 5, axis='y')
    for s, _ in SIDES:
        kit.blob(spine, (0.3 * s, -0.5, 1.72), (0.26, 0.36, 0.34), FUR, 18, 12)  # 隆起的肩
        kit.blob(spine, (0.2 * s, -0.86, 1.45), (0.2, 0.18, 0.26), FUR, 14, 10)
        for k in range(5):  # 肋骨的陰影
            y = -0.1 + k * 0.12
            kit.tube(spine, [(0.33 * s, y, 1.72), (0.4 * s - 0.012 * k * s, y + 0.04, 1.52), (0.27 * s, y + 0.02, 1.27)], [0.012, 0.028, 0.008], '#1a0c07', 6, 3)
    for k in range(15):  # 背脊一排焰狀硬棘
        y = -0.72 + k * 0.13
        z = 2.06 - 0.2 * smooth(-0.6, 0.3, y)
        h = 0.3 - 0.011 * k + 0.05 * (k % 2)
        kit.tube(spine, [(0, y, z - 0.08), (0, y + 0.09, z + h * 0.55), (0.02 * (-1) ** k, y + 0.26, z + h)], [0.07, 0.05, 0], FLAME_FUR if k % 2 else SPIKE, 7, 3, (0.55, 1))
    for k in range(20):  # 胸前與腹下的長毛
        s = -1 if k % 2 else 1
        y = -0.92 + k * 0.085
        z = 1.36 - 0.24 * smooth(-0.95, -0.5, y) + 0.16 * smooth(-0.2, 0.4, y)
        kit.tube(spine, [(0.11 * s, y, z + 0.06), (0.13 * s, y + 0.04, z - 0.1), (0.08 * s, y + 0.15, z - 0.25)], [0.075, 0.055, 0], MANE[1] if k < 7 else MANE[2], 7, 3, (1, 0.6))


def plates(kit, bone, a, b, radius, rows, around, size):
    """覆瓦狀的鱗：一排排往下疊"""
    d = (b - a).normalized()
    x = d.cross(Vector((0, 1, 0))).normalized()
    y = x.cross(d)
    for j in range(rows):
        c = a.lerp(b, j / rows)
        for k in range(around):
            t = math.tau * (k + 0.5 * (j % 2)) / around
            n = x * math.cos(t) + y * math.sin(t)
            p = c + n * radius
            kit.tube(bone, [p, p + d * size * 0.6 + n * 0.035, p + d * size + n * 0.05], [size * 0.42, size * 0.4, 0], SCALE, 6, 2, (1, 0.3), n)


def paw(kit, bone, center, s, big):
    c = Vector(center)
    kit.blob(bone, c + Vector((0, 0.05, 0.05)), (0.17 * big, 0.21 * big, 0.12), '#1c100b', 16, 10)
    for k in range(4):
        x = (k - 1.5) * 0.088 * big
        a = c + Vector((x, -0.08, 0.05))
        b = a + Vector((x * 0.35, -0.15 * big + abs(k - 1.5) * 0.02, -0.02))
        kit.tube(bone, [a, a.lerp(b, 0.5) + Vector((0, 0, 0.045)), b], [0.055 * big, 0.062 * big, 0.05 * big], ('#241410', '#3a2015'), 9, 3)
        kit.tube(bone, [b, b + Vector((x * 0.12, -0.09, 0.035)), b + Vector((x * 0.16, -0.21 * big, -0.075))], [0.04 * big, 0.034 * big, 0], CLAW, 8, 4)


def front_leg(kit, s, side):
    A, B, C = (Vector((p[0] * s, *p[1:])) for p in LEGS['F'])
    th, sh, ft = ('%sF.%s' % (n, side) for n in ('thigh', 'shin', 'foot'))
    kit.tube(th, [A + Vector((0, 0, 0.16)), A.lerp(B, 0.35), B], [0.23, 0.24, 0.15], FUR, 16, 4)
    kit.blob(sh, B, (0.15, 0.16, 0.14), FUR, 13, 9)
    kit.tube(sh, [B, B.lerp(C, 0.35), C], [0.15, 0.165, 0.115], '#20120c', 14, 4)
    plates(kit, sh, B.lerp(C, 0.05), C, 0.135, 7, 8, 0.17)
    for k in range(5):  # 肘後往上竄的焰毛
        p = B + Vector((0.03 * s * (k - 2), 0.1, 0.12 - k * 0.09))
        kit.tube(sh, [p, p + Vector((0, 0.15, 0.03)), p + Vector((0.02 * s, 0.24 + 0.03 * (k % 2), 0.18))], [0.06, 0.045, 0], FLAME_FUR, 7, 3, (0.6, 1))
    paw(kit, ft, (PAWS['F'][0] * s, *PAWS['F'][1:]), s, 1.2)


def hind_leg(kit, s, side):
    A, B, C = (Vector((p[0] * s, *p[1:])) for p in LEGS['H'])
    P = Vector((PAWS['H'][0] * s, *PAWS['H'][1:]))
    th, sh, ft = ('%sH.%s' % (n, side) for n in ('thigh', 'shin', 'foot'))
    kit.tube(th, [A + Vector((0, 0.02, 0.14)), A.lerp(B, 0.4) + Vector((0.03 * s, 0.05, 0)), B], [0.25, 0.27, 0.15], FUR, 16, 4)
    kit.blob(sh, B, (0.14, 0.15, 0.14), FUR, 12, 8)
    kit.tube(sh, [B, B.lerp(C, 0.4), C], [0.145, 0.14, 0.085], '#1c0f0a', 13, 4)
    kit.tube(ft, [C, C.lerp(P, 0.5), P + Vector((0, 0.06, 0.06))], [0.09, 0.085, 0.1], '#1c0f0a', 12, 3)
    plates(kit, ft, C, P, 0.085, 4, 7, 0.13)
    for k in range(4):
        p = B.lerp(C, 0.25 + k * 0.22) + Vector((0, 0.08, 0.02))
        kit.tube(sh, [p, p + Vector((0, 0.1, 0.07)), p + Vector((0, 0.13, 0.22))], [0.055, 0.035, 0], SPIKE, 7, 3)
    cracks(kit, s, th, sh, A, B, C)
    paw(kit, ft, tuple(P), s, 1.05)


def cracks(kit, s, th, sh, A, B, C):
    """皮肉裂開，底下是熔光"""
    skin = lambda p, out: Vector((p.x + out * s, p.y, p.z))
    main = [skin(A.lerp(B, 0.1), 0.255), skin(A.lerp(B, 0.3) + Vector((0, 0.09, 0)), 0.29), skin(A.lerp(B, 0.48) + Vector((0, -0.04, 0)), 0.27), skin(A.lerp(B, 0.72) + Vector((0, 0.06, 0)), 0.215), skin(B, 0.15)]
    kit.tube(th, main, [0.008, 0.03, 0.034, 0.028, 0.02], '#ff7a1a', 6, 1, mat='Ember')
    for i, (dy, dz) in ((1, (0.16, 0.1)), (2, (-0.17, -0.02)), (3, (0.15, -0.08))):
        kit.tube(th, [main[i], main[i] + Vector((-0.03 * s, dy * 0.6, dz * 0.4)), main[i] + Vector((-0.09 * s, dy, dz))], [0.022, 0.015, 0], '#ff7a1a', 5, 1, mat='Ember')
    kit.tube(sh, [skin(B, 0.14), skin(B.lerp(C, 0.3) + Vector((0, -0.05, 0)), 0.145), skin(B.lerp(C, 0.55) + Vector((0, 0.03, 0)), 0.125), skin(B.lerp(C, 0.85), 0.09)], [0.02, 0.026, 0.02, 0], '#ff7a1a', 6, 1, mat='Ember')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    kit = Kit({'Paint': '#ffffff', 'Eye': '#ffb020', 'Maw': '#ff3a08', 'Ember': '#ff6a14'})
    torso(kit)
    for s, side in SIDES:
        front_leg(kit, s, side)
        hind_leg(kit, s, side)
    build_wings(kit)
    build_head(kit)
    rig = build_rig(mirrored(BONES))
    kit.build(rig)
    build_qiongqi_actions(rig)
    reset_pose(rig)
    export(OUT)
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes')


main()
