"""主角配色與共用小工具。顏色依設定圖：炭灰偏藍的破袍、近黑燈籠褲、米白纏布、舊皮革、草編斗笠；
朱紅腰帶是遊戲裡的識別色。顏色寫在頂點上（漸層、汙漬、暗部）。"""
import math

from mathutils import Vector, noise

from creature_kit import mix, mottled, rgb, smooth

SKIN = '#9c6644'
SKIN_DARK = '#7a4a33'
HAIR = ('#1b1a1f', '#0f0e12')
ROBE = mottled('#3c4558', '#4a3d3a', 8, 0.55, -0.08)
ROBE_DARK = '#232935'
LAPEL = '#525c70'
INNER = '#b3a88f'
PANTS = mottled('#25272f', '#33302f', 9, 0.6)
CLOTH = ('#9c8d6d', '#74674d')
LEATHER = mottled('#5f3f2b', '#3a261b', 12, 0.6)
ROPE = '#8c6b43'
SASH = ('#c23f2b', '#8a261d')
STEEL = '#88909a'
STRAW = '#a57f42'
STRAW_DARK = '#6d5128'
# 材質層：順序必須和遊戲端 src/render3d/chars/heroTextures.js 的 LAYERS 相同
SURFACES = ['cloth', 'wrap', 'straw', 'leather', 'rope', 'metal', 'hair', 'skin']
SURFACE_OF = {}


def surface_index(color):
    """由顏色判斷是哪種材質；沒登記的（袍子、褲子、腰帶）都是粗麻布"""
    return SURFACES.index(color if color in SURFACES else SURFACE_OF.get(color, 'cloth'))


def register(surface, *colors):
    SURFACE_OF.update({c: surface for c in colors})


SIDES = ((1, 'L'), (-1, 'R'))


def robe_color(p, t):
    """袍子：汙漬底色，隨機的直向暗褶，越往下擺越髒"""
    fold = smooth(0.1, 0.5, noise.noise(Vector((p[0] * 16, p[1] * 16, p[2] * 2.5))))
    c = mix(ROBE(p, t), rgb(ROBE_DARK), fold * 0.75)
    return mix(c, rgb('#4d4038'), smooth(0.46, 0.28, p[2]) * 0.55)


def skin_color(p, t):
    return mix(rgb(SKIN), rgb(SKIN_DARK), 0.35 * smooth(0.0, 0.5, noise.noise(Vector(p) * 11)))


def tooth(u, seed, count=9):
    """布邊的撕裂起伏 0～1：大小不一的尖角"""
    x = u * count + 0.35 * math.sin(u * 23 + seed)
    k = x - math.floor(x)
    size = 0.45 + 0.55 * abs(math.sin(math.floor(x) * 2.7 + seed))
    return (1 - abs(2 * k - 1)) * size


def wraps(kit, bone, a, b, radii, color, count, flat=(1, 1), seed=0, mat='Paint', up=(0, 1, 0)):
    """一圈圈互相疊壓、角度略歪的纏布"""
    a, b = Vector(a), Vector(b)
    d = b - a
    for i in range(count):
        t0, t1 = i / count, min(1, (i + 1.55) / count)
        r = radii[0] + (radii[1] - radii[0]) * i / max(1, count - 1)
        lean = Vector((math.sin(seed + i * 1.9), math.cos(seed + i * 2.3), 0)) * r * 0.07
        kit.tube(bone, [a + d * t0 - lean, a + d * t1 + lean], [r * 1.06, r * 0.97], color, seg=10, sub=1, flat=flat, up=up, mat=mat)


register('wrap', CLOTH)
register('straw', STRAW, STRAW_DARK, '#5b4229')
register('leather', LEATHER, '#38251a', '#6e4a31')
register('rope', ROPE)
register('metal', STEEL)
register('hair', HAIR)
register('skin', SKIN, SKIN_DARK, skin_color, (SKIN_DARK, '#8f5d40'))
