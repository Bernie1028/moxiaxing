"""產生骷髏鴉模型 assets/models/crow.glb。用法（專案根目錄）：npm run model:crow

依設定圖：鳥頭骨面具與彎長喙、黃色鬼眼、豎起的亂羽、精壯的人形上身、外露的白骨翼架掛著層層黑羽、
繩索綑綁的手腕腳踝、飄動的朱紅符條、鳥爪。約 3 頭身。
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature_kit import Kit, TAU, build_rig, export, mirrored, mix, mottled, reset_pose, rgb, smooth  # noqa: E402
from crow_actions import build_crow_actions  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'crow.glb')
SIDES = ((1, 'L'), (-1, 'R'))
RND = random.Random(5)
HEAD = Vector((0, -0.07, 1.04))
SHOULDER, ELBOW, WRIST, TIP = Vector((0.12, 0.1, 0.84)), Vector((0.36, 0.15, 1.12)), Vector((0.66, 0.14, 0.93)), Vector((0.86, 0.13, 0.7))

BONES = mirrored({
    'root': ((0, 0, 0.55), (0, 0, 0.65), None),
    'spine': ((0, 0, 0.5), (0, 0, 0.82), 'root'),
    'head': ((0, -0.02, 0.88), (0, -0.05, 1.2), 'spine'),
    'jaw': ((0, -0.12, 0.99), (0, -0.3, 0.93), 'head'),
    'eye.L': ((0.085, -0.19, 1.07), (0.12, -0.24, 1.07), 'head'),
    'wing1.L': (SHOULDER, ELBOW, 'spine'),
    'wing2.L': (ELBOW, WRIST, 'wing1.L'),
    'wing3.L': (WRIST, TIP, 'wing2.L'),
    'tag.L': (ELBOW + Vector((0.03, -0.03, -0.04)), ELBOW + Vector((0.1, -0.03, -0.2)), 'wing2.L'),
    'upperarm.L': ((0.17, -0.02, 0.78), (0.24, -0.03, 0.6), 'spine'),
    'forearm.L': ((0.24, -0.03, 0.6), (0.25, -0.11, 0.44), 'upperarm.L'),
    'claw.L': ((0.25, -0.11, 0.44), (0.25, -0.15, 0.33), 'forearm.L'),
    'thigh.L': ((0.09, 0, 0.48), (0.12, -0.05, 0.29), 'root'),
    'shin.L': ((0.12, -0.05, 0.29), (0.12, 0.03, 0.1), 'thigh.L'),
    'foot.L': ((0.12, 0.03, 0.1), (0.12, -0.09, 0.02), 'shin.L'),
    'tail': ((0, 0.1, 0.5), (0, 0.3, 0.2), 'root'),
})

BONE = mottled('#cdbf9c', '#85704e', 11, 0.7)
SKIN = mottled('#6e5f4e', '#4a3c32', 14, 0.6)
ROPE = ('#8f6c46', '#6a4c30')
INK, LIGHT = rgb('#17161d'), rgb('#3d3c4c')


def plume(seed):
    """羽色：根部深、羽尖略亮，彼此有深淺差才看得出層次"""
    k = 0.25 + 0.6 * ((seed * 0.618) % 1)
    return lambda p, t: mix(INK, LIGHT, k * smooth(0.1, 0.9, t))


def feather(kit, bone, a, b, width, seed, up, bend=(0, 0, 0)):
    a, b = Vector(a), Vector(b)
    mid = a.lerp(b, 0.5) + Vector(bend)
    kit.tube(bone, [a, mid, b], [width * 0.55, width, 0], plume(seed), 5, 2, (1, 0.28), up)


def skull(kit):
    kit.blob('head', HEAD, (0.155, 0.17, 0.15), BONE, 32, 20, sculpt=[
        *[((s * 0.72, -1, 0.12), 0.5, -0.24, '#1a100c') for s, _ in SIDES],
        *[((s * 0.5, -1, 0.62), 0.32, 0.09, None) for s, _ in SIDES],
        *[((s * 1, -0.5, -0.45), 0.34, 0.08, None) for s, _ in SIDES],
        *[((s * 1, 0.1, 0.1), 0.3, -0.07, '#8a7452') for s, _ in SIDES],
    ])
    for s, side in SIDES:
        # 深眼窩：一圈墨黑托住鬼眼，遠看才像骷髏，不像凸眼的鳥
        kit.blob('head', (0.086 * s, HEAD.y - 0.104, HEAD.z + 0.016), (0.058, 0.045, 0.055), '#120b0a', 14, 9)
        kit.blob('eye.' + side, (0.091 * s, HEAD.y - 0.137, HEAD.z + 0.018), (0.029, 0.018, 0.029), '#ffd23a', 10, 7, mat='Glow')
        kit.tube('head', [(0.03 * s, HEAD.y - 0.16, HEAD.z + 0.05), (0.085 * s, HEAD.y - 0.158, HEAD.z + 0.085), (0.145 * s, HEAD.y - 0.075, HEAD.z + 0.08)], [0.016, 0.022, 0.008], BONE, 6, 3)
        # 鼻孔與喙側的裂溝
        kit.tube('head', [(0.037 * s, HEAD.y - 0.2, 0.985), (0.03 * s, HEAD.y - 0.25, 0.965)], [0.01, 0.005], '#1a1210', 6, 1)
    # 上喙：根部寬厚、往前下方彎成鉤
    kit.tube('head', [(0, HEAD.y - 0.08, 1.01), (0, HEAD.y - 0.18, 0.995), (0, HEAD.y - 0.29, 0.955), (0, HEAD.y - 0.37, 0.885), (0, HEAD.y - 0.385, 0.82)],
             [0.1, 0.075, 0.05, 0.026, 0], lambda p, t: mix(BONE(p, t), rgb('#6e5638'), smooth(0.45, 1, t)), 12, 4, (0.85, 1))
    kit.tube('jaw', [(0, HEAD.y - 0.06, 0.95), (0, HEAD.y - 0.18, 0.92), (0, HEAD.y - 0.29, 0.875)], [0.062, 0.042, 0], lambda p, t: mix(BONE(p, t), rgb('#6e5638'), t), 9, 4, (1, 0.6))
    # 從後腦豎起、往後掃的亂羽
    for k in range(40):
        a = (k % 10 - 4.5) / 4.5 * 1.5
        row = k // 10 * 0.75
        d = Vector((math.sin(a), 0.35 + 0.55 * row, 1.05 - 0.55 * row)).normalized()
        base = HEAD + Vector((d.x * 0.13, 0.05 + d.y * 0.1, d.z * 0.125))
        length = RND.uniform(0.12, 0.21) * (1.15 - 0.25 * abs(a) / 1.5)
        feather(kit, 'head', base, base + d * length + Vector((0, 0.07, -0.02)), 0.032, k, (0, 1, 0.4), d * 0.02)


def body(kit):
    dark = lambda p, t: mix(INK, rgb('#2c2b38'), 0.5 + 0.5 * math.sin(p.z * 60 + p.x * 40))
    kit.loft('spine', [(0, 0, 0.44, 0.1, 0.085), (0, 0, 0.54, 0.105, 0.085), (0, 0, 0.7, 0.17, 0.12), (0, 0, 0.8, 0.185, 0.115), (0, -0.01, 0.88, 0.11, 0.095), (0, -0.03, 0.96, 0.095, 0.095)], dark, 18, 2.3, 2)
    for s, _ in SIDES:
        kit.blob('spine', (0.075 * s, -0.085, 0.75), (0.085, 0.055, 0.065), ('#2e2d3a', '#1c1b24'), 10, 7)
    # 覆羽：由上往下層層相疊，領圈最長最亂
    def cover(z, rx, ry, n, length, width, out):
        for k in range(n):
            a = (k + 0.5 * RND.random()) / n * TAU
            d = Vector((math.sin(a), -math.cos(a), 0))
            base = Vector((d.x * rx, d.y * ry, z))
            tip = base + d * out + Vector((0, 0, -length * RND.uniform(0.8, 1.2)))
            feather(kit, 'spine', base - d * 0.02, tip, width, k + int(z * 100), tuple(d), d * 0.02)
    cover(0.95, 0.1, 0.1, 13, 0.14, 0.036, 0.09)
    cover(0.88, 0.15, 0.12, 15, 0.14, 0.036, 0.055)
    cover(0.77, 0.18, 0.12, 14, 0.12, 0.034, 0.02)
    cover(0.64, 0.14, 0.105, 13, 0.12, 0.032, 0.02)
    cover(0.53, 0.105, 0.09, 13, 0.15, 0.034, 0.035)
    # 尾羽：七根長羽展成扇形
    for k in range(7):
        a = (k - 3) * 0.2
        feather(kit, 'tail', (math.sin(a) * 0.05, 0.07, 0.5 - abs(k - 3) * 0.004), (math.sin(a) * 0.34, 0.36, 0.13 + 0.03 * abs(k - 3)), 0.042, k, (0, 1, 0.6), (0, 0.03, -0.03))


def tag(kit, bone, top, side, length, phase=0.0):
    """朱紅符條：紙條帶墨字，末端剪成燕尾"""
    x0, y0, z0 = top

    def surf(u, v):
        tail = 0.18 * abs(u - 0.5) * 2 * smooth(0.8, 1, v)
        return (x0 + side * (v * length * 0.45 + 0.03 * math.sin(v * 5 + phase)) + (u - 0.5) * 0.05 * 0.8, y0 + (u - 0.5) * 0.03 + 0.02 * math.sin(v * 6), z0 - (v + tail * 0.6) * length)

    kit.shell(bone, surf, 4, 6, ('#c2402f', '#d8604a'), 0.006)
    for k in range(4):
        v = 0.2 + k * 0.17
        for face in (1, -1):
            kit.relief(bone, surf, [(0.25, v), (0.6, v + 0.03), (0.75, v + 0.09)], 0.0035, '#3a1010', 0.003 * face - (0.004 if face < 0 else 0), 4, 1)


def wing(kit, s, side):
    m = lambda v: Vector((v.x * s, v.y, v.z))
    S, E, W, T = m(SHOULDER), m(ELBOW), m(WRIST), m(TIP)
    w1, w2, w3 = ('wing%d.%s' % (i, side) for i in (1, 2, 3))
    # 白骨翼架：兩端膨大的長骨、肘部彎鉤
    for bone, a, b, r in ((w1, S, E, 0.026), (w2, E, W, 0.022), (w3, W, T, 0.016)):
        kit.tube(bone, [a, a.lerp(b, 0.12), a.lerp(b, 0.5), a.lerp(b, 0.88), b], [r * 1.35, r * 1.1, r * 0.75, r * 1.05, r * (1.35 if bone != w3 else 0.1)], BONE, 8, 3)
    for bone, c, r in ((w1, S, 0.036), (w2, E, 0.042), (w3, W, 0.031)):
        kit.blob(bone, c, (r, r * 0.9, r), BONE, 10, 7)
    kit.tube(w2, [E, E + Vector((-0.005 * s, -0.01, 0.08)), E + Vector((0.05 * s, -0.02, 0.135)), E + Vector((0.11 * s, -0.02, 0.125))], [0.032, 0.026, 0.017, 0], BONE, 7, 4)
    kit.tube(w3, [W, W + Vector((0.03 * s, -0.01, 0.05)), W + Vector((0.085 * s, -0.01, 0.06))], [0.022, 0.014, 0], BONE, 6, 3)
    for k in range(3):  # 肘下綑繩
        c = E.lerp(W, 0.14 + k * 0.05)
        d = (W - E).normalized()
        kit.tube(w2, [c - d * 0.009, c + d * 0.009], [0.031, 0.031], ROPE, 8, 1)

    # 飛羽：沿骨架垂掛；外側最長、往外張，三層由長到短
    def row(n, t0, t1, l0, l1, width, y, fan0, fan1, seed):
        for k in range(n):
            t = t0 + (t1 - t0) * k / (n - 1)
            if t < 1:
                base, bone = S.lerp(E, t), w1
            elif t < 2:
                base, bone = E.lerp(W, t - 1), w2
            else:
                base, bone = W.lerp(T, t - 2), w3
            q = k / (n - 1)
            a = fan0 + (fan1 - fan0) * q
            length = (l0 + (l1 - l0) * q) * RND.uniform(0.94, 1.06)
            d = Vector((math.sin(a) * s, 0.05, -math.cos(a)))
            feather(kit, bone, base + Vector((0, y, 0)), base + Vector((0, y + 0.03, 0)) + d * length, width, k * 3 + seed, (0, 1, 0), Vector((-0.02 * s, 0.01, 0)))
    row(15, 0.25, 2.95, 0.42, 0.56, 0.05, 0.055, -0.05, 0.75, 1)
    row(13, 0.3, 2.6, 0.27, 0.34, 0.044, 0.035, 0.0, 0.7, 2)
    row(12, 0.35, 2.3, 0.14, 0.17, 0.038, 0.018, 0.05, 0.6, 4)
    tag(kit, 'tag.' + side, E + Vector((0.03 * s, -0.045, -0.03)), s, 0.24)


def arm(kit, s, side):
    up, fore, claw = ('%s.%s' % (n, side) for n in ('upperarm', 'forearm', 'claw'))
    S, E, W = Vector((0.17 * s, -0.02, 0.79)), Vector((0.24 * s, -0.03, 0.6)), Vector((0.25 * s, -0.11, 0.44))
    dark = ('#23222c', '#34333f')
    kit.blob(up, S + Vector((0.015 * s, 0, 0)), (0.075, 0.075, 0.08), dark, 10, 7)
    kit.tube(up, [S, S.lerp(E, 0.5), E], [0.06, 0.058, 0.045], dark, 9, 3)
    kit.tube(fore, [E, E.lerp(W, 0.4), W], [0.046, 0.05, 0.033], ('#2e2c36', '#4a4240'), 9, 3)
    for k in range(6):
        a = k / 6 * TAU
        d = Vector((math.cos(a) * s, math.sin(a), 0))
        feather(kit, up, S + d * 0.055 + Vector((0, 0, 0.04)), S + d * 0.09 + Vector((0.02 * s, 0, -0.1)), 0.032, k, tuple(d), d * 0.02)
        feather(kit, fore, E + d * 0.035 + Vector((0, 0, 0.01)), E.lerp(W, 0.55) + d * 0.075, 0.026, k + 3, tuple(d), d * 0.015)
    d = (W - E).normalized()
    for k in range(4):
        c = E.lerp(W, 0.66 + k * 0.1)
        kit.tube(fore, [c - d * 0.01, c + d * 0.01], [0.043, 0.043], ROPE, 9, 1)
    tag(kit, fore, W + Vector((0.035 * s, 0.01, 0.03)), s, 0.13, 1.0)
    kit.blob(claw, W + Vector((0, -0.015, -0.03)), (0.036, 0.045, 0.045), SKIN, 10, 7)
    for k in range(4):
        x = (k - 1.5) * 0.024 * s if k < 3 else -0.045 * s
        a = W + Vector((x, -0.03, -0.055))
        b = a + Vector((x * 0.4, -0.035, -0.05))
        kit.tube(claw, [a, b], [0.015, 0.013], SKIN, 6, 1)
        kit.tube(claw, [b, b + Vector((0, -0.012, -0.035)), b + Vector((0, 0.015, -0.07))], [0.013, 0.009, 0], ('#c9bb98', '#5c4a36'), 6, 3)


def leg(kit, s, side):
    th, sh, ft = ('%s.%s' % (n, side) for n in ('thigh', 'shin', 'foot'))
    H, K, A = Vector((0.085 * s, 0, 0.48)), Vector((0.12 * s, -0.05, 0.29)), Vector((0.12 * s, 0.03, 0.1))
    kit.tube(th, [H, H.lerp(K, 0.45), K], [0.085, 0.08, 0.05], ('#1c1b24', '#2c2b36'), 10, 3)
    for r in range(2):
        for k in range(8):
            a = k / 8 * TAU + r * 0.4
            d = Vector((math.cos(a), math.sin(a), 0))
            c = H.lerp(K, 0.15 + r * 0.4)
            feather(kit, th, c + d * (0.07 - 0.012 * r), c + d * 0.085 + Vector((0, 0, -0.15)), 0.034, k + r, tuple(d), d * 0.02)
    kit.tube(sh, [K, K.lerp(A, 0.3), A], [0.042, 0.034, 0.026], SKIN, 8, 3)
    d = (A - K).normalized()
    for k in range(4):
        c = K.lerp(A, 0.52 + k * 0.12)
        kit.tube(sh, [c - d * 0.011, c + d * 0.011], [0.036, 0.036], ROPE, 8, 1)
    tag(kit, sh, A + Vector((0.03 * s, 0.0, 0.05)), s, 0.1, 2.0)
    for k in range(4):
        yaw = (k - 1) * 0.55 if k < 3 else math.pi
        f = Vector((math.sin(yaw), -math.cos(yaw), 0))
        l = 0.1 if k < 3 else 0.06
        kit.tube(ft, [A, A + f * l * 0.5 + Vector((0, 0, -0.035)), A + f * l + Vector((0, 0, -0.07))], [0.026, 0.021, 0.018], SKIN, 7, 3)
        t = A + f * l + Vector((0, 0, -0.07))
        kit.tube(ft, [t, t + f * 0.035 + Vector((0, 0, 0.004)), t + f * 0.07 + Vector((0, 0, -0.03))], [0.018, 0.013, 0], ('#c9bb98', '#5c4a36'), 6, 3)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    kit = Kit({'Paint': '#ffffff', 'Glow': '#ff9400'})
    skull(kit)
    body(kit)
    for s, side in SIDES:
        wing(kit, s, side)
        arm(kit, s, side)
        leg(kit, s, side)
    rig = build_rig(BONES)
    kit.build(rig)
    build_crow_actions(rig)
    reset_pose(rig)
    export(OUT)
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes')


main()
