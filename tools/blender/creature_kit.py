"""妖物建模工具（墨魘、骷髏鴉、饕餮共用）。

和主角、墨俑的做法不同：所有部件的頂點直接計算，顏色寫在頂點上（漸層、銅鏽、血漬、暗部），
依骨頭權重蒙皮，最後同一材質併成一個網格——每隻妖物只需要兩三次繪製，布條、羽毛、尾巴也能彎。

座標：Z 朝上、角色面向 -Y、.L 在 +X。
bone 參數可以是骨頭名稱，或「點 → {骨頭: 權重}」的函式。
color 參數可以是 '#rrggbb'、(起點色, 終點色) 的漸層，或「(點, t) → 線性 RGB」的函式。
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from glb_compact import compact

TAU = math.pi * 2
UV_TILE = 0.25  # 材質貼圖一格涵蓋的長度


# ---------- 顏色 ----------
def rgb(h):
    h = h.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return Vector(out)


def mix(a, b, k):
    return a.lerp(b, max(0.0, min(1.0, k)))


def smooth(a, b, x):
    k = max(0.0, min(1.0, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def mottled(base, spot, scale=9.0, amount=0.5, bias=0.0):
    """斑駁色：底色上散布另一種顏色（銅鏽、血漬、骨頭髒污）"""
    a, b = rgb(base), rgb(spot)
    return lambda p, t: mix(a, b, amount * smooth(-0.15, 0.45, noise.noise(Vector(p) * scale) + bias))


def color_fn(color):
    if callable(color):
        return color
    if isinstance(color, str):
        c = rgb(color)
        return lambda p, t: c
    a, b = rgb(color[0]), rgb(color[1])
    return lambda p, t: mix(a, b, t)


# ---------- 曲線與方向 ----------
def catmull(points, sub):
    """通過所有控制點的平滑曲線；points 的每一項可以是任意長度的數值"""
    pts = [Vector(p) for p in points]
    if len(pts) < 3 or sub <= 1:
        return pts
    out = []
    for i in range(len(pts) - 1):
        p0 = pts[max(0, i - 1)]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[min(len(pts) - 1, i + 2)]
        for k in range(sub):
            t = k / sub
            out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1])
    return out


def frame(loc, normal, up=(0, 0, 1)):
    """放在表面上的座標系：本地 Z 朝外、本地 Y 朝 up"""
    n = Vector(normal).normalized()
    x = Vector(up).cross(n)
    if x.length < 1e-4:
        x = Vector((1, 0, 0))
    x.normalize()
    y = n.cross(x)
    m = Matrix((x, y, n)).transposed().to_4x4()
    m.translation = Vector(loc)
    return m


def flip(p, side):
    return (p[0] * side, *p[1:])


class Kit:
    def __init__(self, materials, surface_of=None):
        self.materials = materials  # 名稱 → 底色（只有發光材質用得到，Paint 的顏色在頂點上）
        self.data = {m: {'v': [], 'f': [], 'c': [], 'w': [], 'uv': []} for m in materials}
        # 需要材質貼圖時給 surface_of：顏色 → 材質層編號；不給就不產生貼圖座標（妖物）
        self.surface_of = surface_of

    def add(self, bone, verts, faces, colors, mat='Paint', uv=None, surface=None):
        """uv：每個面、每個角的 (橫, 縱)，單位是「貼圖重複次數」；沒給就由正面投影。
        材質層編號藏在縱座標裡：layer * 64 + 32 + 縱（遊戲端 heroTextures.js 解開）"""
        d = self.data[mat]
        if self.surface_of:
            layer = self.surface_of(surface)
            for i, f in enumerate(faces):
                corners = uv[i] if uv and i < len(uv) else [(verts[k][0] / UV_TILE, verts[k][2] / UV_TILE) for k in f]
                d['uv'].append([(a, layer * 64 + 32 + b) for a, b in corners])
        base = len(d['v'])
        d['v'].extend(Vector(v) for v in verts)
        d['f'].extend([base + i for i in f] for f in faces)
        d['c'].extend(colors)
        d['w'].extend((bone(v) if callable(bone) else {bone: 1.0}) for v in verts)

    # ---------- 基本形體 ----------
    def tube(self, bone, pts, radii, color, seg=7, sub=4, flat=(1, 1), up=(0, 0, 1), mat='Paint'):
        """沿曲線長出的管子：角、骨頭、髮束、布條、羽毛。flat=(寬, 厚) 壓扁；半徑 0 收成尖"""
        path = catmull(pts, sub)
        rad = [r[0] for r in catmull([(r, 0, 0) for r in radii], sub)] if len(radii) > 2 and sub > 1 else self._lerp(radii, len(path))
        cf = color_fn(color)
        verts, cols, faces = [], [], []
        n = len(path)
        ref = Vector(up)
        for i, p in enumerate(path):
            d = (path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized()
            if i == 0:
                x = d.cross(ref)
                if x.length < 0.05:
                    x = d.cross(Vector((1, 0.3, 0)))
            else:  # 沿用上一節的方向（平行移動），彎過垂直方向時才不會突然扭轉
                x = x - d * x.dot(d)
            x.normalize()
            y = x.cross(d)
            r = max(0.0004, rad[i])
            for k in range(seg):
                a = TAU * k / seg
                v = p + x * (math.cos(a) * r * flat[0]) + y * (math.sin(a) * r * flat[1])
                verts.append(v)
                cols.append(cf(v, i / (n - 1)))
        for i in range(n - 1):
            for k in range(seg):
                a, b = i * seg + k, i * seg + (k + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        faces.append(tuple(range(seg))[::-1])
        faces.append(tuple((n - 1) * seg + k for k in range(seg)))
        length = [0.0]
        for a, b in zip(path, path[1:]):
            length.append(length[-1] + (b - a).length)
        around = max(1, round(TAU * max(rad) * (flat[0] + flat[1]) / 2 / UV_TILE * 2) / 2)
        self.add(bone, verts, faces, cols, mat, ring_uv(length, seg, around), color)

    @staticmethod
    def _lerp(vals, n):
        out = []
        for i in range(n):
            t = i / (n - 1) * (len(vals) - 1)
            k = min(len(vals) - 2, int(t))
            out.append(vals[k] + (vals[k + 1] - vals[k]) * (t - k))
        return out

    def loft(self, bone, sections, color, seg=20, power=2.4, sub=3, axis='z', mat='Paint'):
        """疊截面的軀幹：sections 為 (x, y, z, 半寬, 半厚)；axis='y' 時截面立起來（獸軀）"""
        rows = catmull(sections, sub)
        cf = color_fn(color)
        e = 2 / power
        verts, cols, faces = [], [], []
        for i, s in enumerate(rows):
            for k in range(seg):
                a = TAU * k / seg
                c, d = math.cos(a), math.sin(a)
                u = math.copysign(abs(c) ** e, c) * s[3]
                w = math.copysign(abs(d) ** e, d) * s[4]
                v = Vector((s[0] + u, s[1] + w, s[2])) if axis == 'z' else Vector((s[0] + u, s[1], s[2] + w))
                verts.append(v)
                cols.append(cf(v, i / (len(rows) - 1)))
        for i in range(len(rows) - 1):
            for k in range(seg):
                a, b = i * seg + k, i * seg + (k + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        faces.append(tuple(range(seg))[::-1])
        faces.append(tuple((len(rows) - 1) * seg + k for k in range(seg)))
        across = [r[2] if axis == 'z' else r[1] for r in rows]
        around = max(1, round(TAU * max((r[3] + r[4]) / 2 for r in rows) / UV_TILE))
        self.add(bone, verts, faces, cols, mat, ring_uv(across, seg, around), color)

    def blob(self, bone, center, radii, color, seg=14, rings=9, rot=None, sculpt=(), mat='Paint'):
        """橢球；sculpt 是一串雕塑筆觸 (方向, 角半徑, 凹凸量, 顏色或 None)，用來挖眼窩、堆眉骨"""
        cf = color_fn(color)
        strokes = [(Vector(d).normalized(), a, h, rgb(c) if c else None) for d, a, h, c in sculpt]
        m = rot.to_matrix() if rot else Matrix.Identity(3)
        verts, cols, faces = [], [], []

        def point(th, ph):
            d = Vector((math.sin(th) * math.sin(ph), -math.sin(th) * math.cos(ph), math.cos(th)))
            r, col = 1.0, None
            tint = []
            for sd, ang, h, c in strokes:
                k = 1 - smooth(0.35, 1.0, d.angle(sd) / ang)
                r += h * k
                if c and k > 0:
                    tint.append((c, k))
            v = Vector(center) + m @ Vector((d.x * radii[0] * r, d.y * radii[1] * r, d.z * radii[2] * r))
            col = cf(v, th / math.pi)
            for c, k in tint:
                col = mix(col, c, k * 1.4)
            verts.append(v)
            cols.append(col)

        point(0, 0)
        for i in range(1, rings):
            for k in range(seg):
                point(math.pi * i / rings, TAU * k / seg)
        point(math.pi, 0)
        last = len(verts) - 1
        for k in range(seg):
            faces.append((0, 1 + k, 1 + (k + 1) % seg))
            faces.append((last, last - seg + (k + 1) % seg, last - seg + k))
        for i in range(rings - 2):
            for k in range(seg):
                a, b = 1 + i * seg + k, 1 + i * seg + (k + 1) % seg
                faces.append((a, a + seg, b + seg, b))
        self.add(bone, verts, faces, cols, mat, None, color)

    # ---------- 曲面 ----------
    def shell(self, bone, surf, nu, nv, color, thick=0.01, closed=False, mat='Paint'):
        """有厚度的曲面（衣袍、甲片）：surf(u, v) → 點，u、v 為 0～1；color 收到的 t 是 v。closed 表示 u 方向首尾相接"""
        cf = color_fn(color)
        cols_u = nu if closed else nu + 1
        outer, inner, cols = [], [], []
        for j in range(nv + 1):
            for i in range(cols_u):
                u, v = i / nu, j / nv
                p, n = surface_at(surf, u, v)
                outer.append(p + n * thick / 2)
                inner.append(p - n * thick / 2)
                cols.append(cf(p, v))
        size = len(outer)
        faces = []
        uv = []
        wide = max(sum((outer[j * cols_u + (i + 1) % cols_u] - outer[j * cols_u + i]).length for i in range(nu)) for j in range(nv + 1)) / UV_TILE
        tall = sum((outer[(j + 1) * cols_u] - outer[j * cols_u]).length for j in range(nv)) / UV_TILE
        wide = max(1, round(wide)) if closed else wide
        for j in range(nv):
            for i in range(nu):
                a = j * cols_u + i
                b = j * cols_u + (i + 1) % cols_u
                faces.append((a, b, b + cols_u, a + cols_u))
                faces.append((size + a, size + a + cols_u, size + b + cols_u, size + b))
                u0, u1, v0, v1 = i / nu * wide, (i + 1) / nu * wide, j / nv * tall, (j + 1) / nv * tall
                uv.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
                uv.append([(u0, v0), (u0, v1), (u1, v1), (u1, v0)])
        for i in range(nu):
            for j in (0, nv):
                a, b = j * cols_u + i, j * cols_u + (i + 1) % cols_u
                faces.append((a, size + a, size + b, b))
        if not closed:
            for j in range(nv):
                for i in (0, nu):
                    a = j * cols_u + i
                    faces.append((a, a + cols_u, size + a + cols_u, size + a))
        dark = [c * 0.55 for c in cols]
        self.add(bone, outer + inner, faces, cols + dark, mat, uv, color)

    def relief(self, bone, surf, uvs, radius, color, lift=0.0, seg=5, sub=3, mat='Paint'):
        """貼著曲面的浮雕線（鑲邊、雲雷紋）：uvs 是曲面上的路徑。
        一律浮在遠離曲面中心的那一側（曲面參數方向不同，法線可能朝內）"""
        path = catmull([(u, v, 0) for u, v in uvs], sub)
        center = sum((Vector(surf(k / 12, 0.5)) for k in range(12)), Vector()) / 12
        pts = []
        for q in path:
            p, n = surface_at(surf, q[0], q[1])
            out = n if n.dot(p - center) >= 0 else -n
            pts.append(p + out * (lift + radius * 0.35))
        self.tube(bone, pts, [radius, radius], color, seg=seg, sub=1, mat=mat)

    def slab(self, bone, outline, depth, m, face, rim, bevel=0.14, bulge=0.0, warp=None, mat='Paint'):
        """鑲邊甲片：平面輪廓擠出厚度，外圈是凸起的鑲邊、內面略低；bulge 讓中央鼓起"""
        pts = [Vector((x, y)) for x, y in outline]
        c = sum(pts, Vector((0, 0))) / len(pts)
        ff, rf = color_fn(face), color_fn(rim)
        rings = [(1.0, 0.0, rf), (1.0, depth * 0.75, rf), (1 - bevel * 0.35, depth, rf), (1 - bevel, depth, rf),
                 (1 - bevel * 1.2, depth * 0.62, ff), (0.45, depth * 0.62 + bulge * 0.7, ff)]
        verts, cols, faces = [], [], []
        n = len(pts)

        def push(x, y, z, cf, t):
            v = Vector((x, y, z))
            v = m @ (warp(v) if warp else v)
            verts.append(v)
            cols.append(cf(v, t))

        for k, z, cf in rings:
            for i, p in enumerate(pts):
                q = c + (p - c) * k
                push(q.x, q.y, z, cf, i / n)
        push(c.x, c.y, depth * 0.62 + bulge, ff, 0.5)
        for r in range(len(rings) - 1):
            for i in range(n):
                a, b = r * n + i, r * n + (i + 1) % n
                faces.append((a, b, b + n, a + n))
        top = (len(rings) - 1) * n
        for i in range(n):
            faces.append((top + i, top + (i + 1) % n, len(verts) - 1))
        faces.append(tuple(range(n))[::-1])
        self.add(bone, verts, faces, cols, mat)

    def line(self, bone, m, pts, z, radius, color, mat='Paint'):
        """平面甲片上的浮雕線：pts 是甲片本地的平面路徑"""
        self.tube(bone, [m @ Vector((x, y, z)) for x, y in pts], [radius, radius], color, seg=5, sub=1, mat=mat)

    def count(self):
        return {m: len(d['v']) for m, d in self.data.items()}

    def rescale(self, since, center, k):
        """把 since（先前的 count()）之後加入的部件，以 center 為中心放大 k 倍"""
        c = Vector(center)
        for m, d in self.data.items():
            d['v'][since[m]:] = [c + (v - c) * k for v in d['v'][since[m]:]]

    # ---------- 輸出 ----------
    def build(self, arm, sharp=1.3):
        out = []
        for name, d in self.data.items():
            if not d['v']:
                continue
            me = bpy.data.meshes.new(name)
            me.from_pydata(d['v'], [], d['f'])
            if self.surface_of:
                layer = me.uv_layers.new(name='UV')
                for poly, corners in zip(me.polygons, d['uv']):
                    for k, co in zip(poly.loop_indices, corners):
                        layer.data[k].uv = co
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            for f in bm.faces:
                f.smooth = True
            for e in bm.edges:  # 折角大的邊保持銳利（甲片邊緣、牙齒）
                e.smooth = len(e.link_faces) != 2 or e.calc_face_angle(0) < sharp
            bm.to_mesh(me)
            bm.free()
            attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            for i, c in enumerate(d['c']):
                attr.data[i].color = (*c, 1)
            me.color_attributes.active_color = attr
            me.materials.append(self._material(name))
            obj = bpy.data.objects.new(name, me)
            bpy.context.collection.objects.link(obj)
            groups = {}
            for i, w in enumerate(d['w']):
                for bone, k in w.items():
                    if k <= 0.001:
                        continue
                    if bone not in groups:
                        groups[bone] = obj.vertex_groups.new(name=bone)
                    groups[bone].add([i], k, 'REPLACE')
            obj.parent = arm
            mod = obj.modifiers.new('Armature', 'ARMATURE')
            mod.object = arm
            out.append(obj)
            print('  %s：%d 頂點' % (name, len(d['v'])))
        return out

    def _material(self, name):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        col = rgb(self.materials[name])
        mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*col, 1)
        mat.diffuse_color = (*col, 1)
        return mat


def ring_uv(along, seg, around):
    """一節節圓環（管子、軀幹）的貼圖座標：橫向繞一圈剛好整數倍，接縫才對得上"""
    out = []
    for v0, v1 in zip(along, along[1:]):
        v0, v1 = v0 / UV_TILE, v1 / UV_TILE
        for k in range(seg):
            u0, u1 = k / seg * around, (k + 1) / seg * around
            out.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    return out


def surface_at(surf, u, v, e=0.004):
    p = Vector(surf(u, v))
    du = Vector(surf(u + e, v)) - Vector(surf(u - e, v))
    dv = Vector(surf(u, v + e)) - Vector(surf(u, v - e))
    n = du.cross(dv)
    return p, (n.normalized() if n.length > 1e-9 else Vector((0, 0, 1)))


# ---------- 輪廓與紋樣 ----------
def round_poly(points, per_edge=3):
    """多邊形邊上加點，讓甲片能跟著曲面彎"""
    out = []
    for i, p in enumerate(points):
        q = points[(i + 1) % len(points)]
        for k in range(per_edge):
            t = k / per_edge
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def spiral_path(cx, cy, r, turns=1.6, direction=1, start=0.0, ry=None, n=14):
    """雲雷紋：由外往內捲的渦線"""
    ry = ry or r
    out = []
    for i in range(n + 1):
        t = i / n
        a = start + direction * t * turns * TAU
        k = 1 - 0.82 * t
        out.append((cx + math.cos(a) * r * k, cy + math.sin(a) * ry * k))
    return out


def key_path(x, y, w, h):
    """回紋：一個方形渦卷"""
    return [(x + a * w, y + b * h) for a, b in ((-0.5, -0.5), (-0.5, 0.5), (0.5, 0.5), (0.5, -0.25), (-0.12, -0.25), (-0.12, 0.15), (0.15, 0.15))]


def chain_weight(points, bones):
    """沿一串骨頭平滑過渡的權重（尾巴用）：points 為關節，比 bones 多一個"""
    pts = [Vector(p) for p in points]

    def weight(p):
        best = min(((p - (a + (b - a) * _along(p, a, b))).length, i, _along(p, a, b)) for i, (a, b) in enumerate(zip(pts, pts[1:])))
        i, t = best[1], best[2]
        j = i + 1 if t > 0.5 else i - 1
        k = abs(t - 0.5)
        if not 0 <= j < len(bones):
            return {bones[i]: 1.0}
        return {bones[i]: 1 - k, bones[j]: k}
    return weight


def _along(p, a, b):
    d = b - a
    return max(0.0, min(1.0, (p - a).dot(d) / d.length_squared))


# ---------- 骨架 ----------
def build_rig(bones, name='Rig'):
    data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key, (head, tail, _parent) in bones.items():
        eb = data.edit_bones.new(key)
        eb.head, eb.tail = head, tail
    for key, (_h, _t, parent) in bones.items():
        if parent:
            data.edit_bones[key].parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return arm


def mirrored(bones):
    """把 .L 的骨頭鏡射出 .R"""
    out = dict(bones)
    for key, (h, t, parent) in bones.items():
        if key.endswith('.L'):
            out[key[:-1] + 'R'] = (flip(h, -1), flip(t, -1), parent[:-1] + 'R' if parent and parent.endswith('.L') else parent)
    return out


# ---------- 動作 ----------
# 姿勢：{骨頭: (rx, ry, rz[, dx, dy, dz])}，角度與位移都以「角色座標軸」為準，不必管骨頭本身的滾轉：
#   rx 正＝往前倒（身體、頭前傾；垂著的手腳則往後擺，往前抬要用負值）
#   ry 正＝往角色左側（+X）倒；rz 正＝往左轉。位移 dy 負值＝往前
def add_pose(*poses):
    out = {}
    for p in poses:
        for k, v in p.items():
            a = (*out.get(k, ()), *([0] * 6))[:6]
            b = (*v, *([0] * 6))[:6]
            out[k] = tuple(x + y for x, y in zip(a, b))
    return out


def scale_pose(pose, k):
    return {b: tuple(x * k for x in v) for b, v in pose.items()}


def sym(pose):
    """左右對稱：.L 的姿勢鏡射到 .R"""
    out = dict(pose)
    for k, v in pose.items():
        if k.endswith('.L'):
            v = (*v, *([0] * 6))[:6]
            out[k[:-1] + 'R'] = (v[0], -v[1], -v[2], -v[3], v[4], v[5])
    return out


def track(keys, ease=smooth):
    """關鍵姿勢之間補間：keys 為 [(格, 姿勢)]"""
    def at(f):
        for (fa, a), (fb, b) in zip(keys, keys[1:]):
            if f <= fb:
                k = ease(fa, fb, f) if fb > fa else 1
                return add_pose(scale_pose(a, 1 - k), scale_pose(b, k))
        return keys[-1][1]
    return at


def bake(arm, name, frames, fn):
    """把姿勢函式逐格寫成一個動作（0～frames，30 fps）"""
    arm.animation_data_create()
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    basis = {pb.name: pb.bone.matrix_local.to_3x3() for pb in arm.pose.bones}
    prev = {}
    for f in range(frames + 1):
        pose = fn(f)
        unknown = set(pose) - set(basis)
        if unknown:
            raise KeyError('%s 動作用到不存在的骨頭：%s' % (name, sorted(unknown)))
        for pb in arm.pose.bones:
            v = (*pose.get(pb.name, ()), *([0] * 6))[:6]
            b = basis[pb.name]
            r = (Matrix.Rotation(math.radians(v[2]), 3, 'Z') @ Matrix.Rotation(math.radians(v[1]), 3, 'Y')
                 @ Matrix.Rotation(math.radians(v[0]), 3, 'X'))
            q = (b.inverted() @ r @ b).to_quaternion()
            if pb.name in prev:
                q.make_compatible(prev[pb.name])
            prev[pb.name] = q
            pb.rotation_quaternion = q
            pb.location = b.inverted() @ Vector(v[3:])
            pb.keyframe_insert('rotation_quaternion', frame=f, group=pb.name)
            pb.keyframe_insert('location', frame=f, group=pb.name)
    act.use_fake_user = True


def reset_pose(arm):
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)


def export(path, texcoords=False):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_optimize_animation_size=True, export_materials='EXPORT', export_normals=True,
        export_texcoords=texcoords, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_cameras=False, export_lights=False,
    )
    compact(path)
