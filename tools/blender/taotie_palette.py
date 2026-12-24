"""饕餮配色：暗銅綠帶銅鏽、暗金鑲邊、深褐獸皮。遊戲裡的夕陽光很強，底色要壓暗才不會洗成薄荷綠。"""
from creature_kit import mix, mottled, rgb

BRONZE = mottled('#234a3d', '#4a7a66', 7, 0.7)
BRONZE_DARK = mottled('#17332b', '#2f5446', 9, 0.6)
_GOLD = mottled('#8c7a34', '#565022', 12, 0.7)
FANG = ('#b89c62', '#f2e6c4')


def GOLD(p, t):
    return mix(_GOLD(p, t), rgb('#b3a24c'), 0.25)
