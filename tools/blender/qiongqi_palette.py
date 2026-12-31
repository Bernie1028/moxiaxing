"""窮奇配色：焦褐虎毛、近黑的虎紋、髒白的鬃、尖端帶餘燼。底色壓暗，破曉的藍光下才不會像玩具。"""
import math

from mathutils import Vector, noise

from creature_kit import mix, mottled, rgb, smooth

HORN = ('#0b0a0c', '#4a4440')
FANG = ('#a88a52', '#f4e8c8')
CLAW = ('#0c0a0a', '#5a5048')
SCALE = ('#140b08', '#54301a')
FLAME_FUR = ('#2a140c', '#d06a20')
SPIKE = ('#150c0a', '#6a3018')
GUM = '#5a0f10'
MANE = [('#5e574c', '#d8d0be'), ('#3a322a', '#a89c86'), ('#1c110c', '#5c3218')]
_FUR = mottled('#6e3411', '#3c1a0a', 5, 0.8)


def _stripe(v):
    return smooth(0.35, 0.62, math.sin(v))


def FUR(p, t):
    """身體：直條虎紋，腹部與四肢往下轉黑"""
    p = Vector(p)
    n = noise.noise(p * 2.6)
    c = mix(_FUR(p, t), rgb('#0e0807'), 0.95 * _stripe(p.y * 13 + n * 5 + abs(p.x) * 3))
    return mix(c, rgb('#1a0d08'), 1 - smooth(0.7, 1.35, p.z))


def FACE(p, t):
    """臉：額上往外放射的虎紋，臉頰與吻部髒白，眼周一圈黑"""
    p = Vector(p)
    n = noise.noise(p * 7)
    c = mix(rgb('#8a4416'), rgb('#4a200c'), 0.5 + n)
    c = mix(c, rgb('#0b0605'), _stripe((p.z - 0.9 * abs(p.x)) * 44 + n * 2.5) * smooth(2.08, 2.18, p.z + abs(p.x) * 0.5))
    pale = (1 - smooth(1.94, 2.06, p.z)) * smooth(0.08, 0.2, abs(p.x))
    return mix(c, rgb('#b0a48e'), pale * 0.85)


def PLUME(p, t):
    """羽毛：根部近黑、中段暗褐、尖端燒成餘燼"""
    c = mix(rgb('#0f0908'), rgb('#4c2516'), smooth(0.05, 0.6, t) * (0.7 + 0.6 * noise.noise(Vector(p) * 6)))
    return mix(c, rgb('#b8480f'), smooth(0.72, 1, t))
