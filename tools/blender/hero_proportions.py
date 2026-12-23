"""Q 版比例換算：形體與骨架都先以約 4.5 頭身的尺寸建模，最後在這裡換算成約 3 頭身。

  - 頸部以下：高度乘上 BODY_K（軀幹與腿變短，身形更敦實）
  - 頭部（臉、髮、斗笠等掛在頭骨上的部件）：以下巴附近的 PIVOT_Z 為支點，整體放大 HEAD_K
換算後：頭高約 0.43、全身約 1.33（不含斗笠），約 3.1 頭身。
"""
from mathutils import Vector

BODY_K = 0.85
HEAD_K = 1.35
PIVOT_Z = 1.04  # 下巴下緣附近；頭部放大的支點


def body_point(co):
    return Vector((co[0], co[1], co[2] * BODY_K))


def head_point(co):
    base = Vector((0, 0, PIVOT_Z * BODY_K))
    return base + (Vector(co) - Vector((0, 0, PIVOT_Z))) * HEAD_K


def remap_mesh(obj, fn):
    """把物件的每個頂點（世界座標）套用換算函式，物件本身的變換重設為單位矩陣"""
    mw = obj.matrix_world.copy()
    for v in obj.data.vertices:
        v.co = fn(mw @ v.co)
    obj.matrix_world.identity()


def apply(body, rigid):
    """body：自動權重綁定的身體（頸部以上的頂點用頭部換算，讓頸與頭相接）；rigid：[(物件, 骨頭)]"""
    mw = body.matrix_world.copy()
    for v in body.data.vertices:
        w = mw @ v.co
        v.co = head_point(w) if w.z > PIVOT_Z else body_point(w)
    body.matrix_world.identity()
    for obj, bone in rigid:
        remap_mesh(obj, head_point if bone == 'head' else body_point)


def remap_bones(bones):
    """骨架關節點同步換算：頭骨用頭部換算，其餘用身體換算"""
    out = {}
    for name, (head, tail, parent) in bones.items():
        fn = head_point if name == 'head' else body_point
        tail_fn = head_point if name in ('head', 'neck') else body_point
        out[name] = (tuple(fn(head)), tuple(tail_fn(tail)), parent)
    return out
