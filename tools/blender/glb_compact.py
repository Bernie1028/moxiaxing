"""把匯出的 glb 縮小：法線、權重、顏色、旋轉關鍵格改用較短的整數格式（畫面看不出差別，檔案約剩一半）。
法線用 8 位元需要 KHR_mesh_quantization，three.js 的 GLTFLoader 內建支援。
"""
import array
import json
import struct

FLOAT, BYTE, UBYTE, SHORT, USHORT = 5126, 5120, 5121, 5122, 5123
CODES = {FLOAT: 'f', BYTE: 'b', UBYTE: 'B', SHORT: 'h', USHORT: 'H', 5125: 'I'}
PEAK = {BYTE: 127, UBYTE: 255, SHORT: 32767, USHORT: 65535}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read(gltf, blob, index):
    acc = gltf['accessors'][index]
    view = gltf['bufferViews'][acc['bufferView']]
    if view.get('byteStride'):
        raise ValueError('不支援交錯排列的頂點資料')
    start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    out = array.array(CODES[acc['componentType']])
    out.frombytes(blob[start:start + acc['count'] * WIDTH[acc['type']] * out.itemsize])
    if acc.get('normalized'):
        peak = PEAK[acc['componentType']]
        return [v / peak for v in out]
    return out


def plan(gltf):
    """accessor 編號 → (新格式, 輸出的分量數, 每筆對齊到的分量數)"""
    out = {}
    for mesh in gltf['meshes']:
        for prim in mesh['primitives']:
            at = prim['attributes']
            out[at['NORMAL']] = (BYTE, 3, 4)
            out[at['WEIGHTS_0']] = (UBYTE, 4, 4)
            if 'COLOR_0' in at:  # 臉皮用貼圖，沒有頂點色
                out[at['COLOR_0']] = (USHORT, 3, 4)
    for anim in gltf.get('animations', []):
        for ch in anim['channels']:
            if ch['target']['path'] == 'rotation':
                out[anim['samplers'][ch['sampler']]['output']] = (SHORT, 4, 4)
    return out


def pack(values, width, kind, keep, stride, weights):
    peak = PEAK[kind]
    out = array.array(CODES[kind])
    for i in range(0, len(values), width):
        row = [round(max(-1.0, min(1.0, v)) * peak) for v in values[i:i + keep]]
        if weights:  # 權重總和必須剛好是 1，誤差補在最大的一項
            row[row.index(max(row))] += peak - sum(row)
        out.extend(row + [0] * (stride - keep))
    return out.tobytes()


def drop_still_tracks(gltf, blob):
    """拿掉整段都停在原始位置的縮放與位移軌（多數骨頭只有旋轉），並清掉沒人用的 accessor"""
    rest = {'translation': [0, 0, 0], 'scale': [1, 1, 1]}
    for anim in gltf.get('animations', []):
        channels, samplers = [], []
        for ch in anim['channels']:
            path, sampler = ch['target']['path'], anim['samplers'][ch['sampler']]
            if path in rest:
                base = gltf['nodes'][ch['target']['node']].get(path, rest[path])
                if all(abs(v - base[i % 3]) < 1e-4 for i, v in enumerate(read(gltf, blob, sampler['output']))):
                    continue
            channels.append({**ch, 'sampler': len(samplers)})
            samplers.append(sampler)
        anim['channels'], anim['samplers'] = channels, samplers
    owners = [(p['attributes'], k) for m in gltf['meshes'] for p in m['primitives'] for k in p['attributes']]
    owners += [(p, 'indices') for m in gltf['meshes'] for p in m['primitives']]
    owners += [(s, k) for a in gltf.get('animations', []) for s in a['samplers'] for k in ('input', 'output')]
    owners += [(s, 'inverseBindMatrices') for s in gltf.get('skins', [])]
    order = sorted({o[k] for o, k in owners})
    index = {old: new for new, old in enumerate(order)}
    for o, k in owners:
        o[k] = index[o[k]]
    gltf['accessors'] = [gltf['accessors'][i] for i in order]


def compact(path):
    raw = open(path, 'rb').read()
    size = struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:20 + size])
    blob = raw[28 + size:]
    drop_still_tracks(gltf, blob)
    jobs = plan(gltf)
    weights = {p['attributes']['WEIGHTS_0'] for m in gltf['meshes'] for p in m['primitives']}
    body, views = bytearray(), []
    for i, acc in enumerate(gltf['accessors']):
        old = gltf['bufferViews'][acc['bufferView']]
        view = {'buffer': 0, 'byteOffset': len(body)}
        if 'target' in old:
            view['target'] = old['target']
        values = read(gltf, blob, i)
        if i in jobs:
            kind, keep, stride = jobs[i]
            data = pack(values, WIDTH[acc['type']], kind, keep, stride, i in weights)
            acc.update(componentType=kind, normalized=True, type='VEC%d' % keep)
            acc.pop('min', None)
            acc.pop('max', None)
            if stride != keep:
                view['byteStride'] = stride * array.array(CODES[kind]).itemsize
        else:
            data = values.tobytes()
        acc['bufferView'] = len(views)
        acc.pop('byteOffset', None)
        view['byteLength'] = len(data)
        views.append(view)
        body += data + b'\0' * (-len(data) % 4)
    gltf['bufferViews'] = views
    gltf['buffers'] = [{'byteLength': len(body)}]
    gltf['extensionsUsed'] = sorted({*gltf.get('extensionsUsed', []), 'KHR_mesh_quantization'})
    gltf['extensionsRequired'] = sorted({*gltf.get('extensionsRequired', []), 'KHR_mesh_quantization'})
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(body)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text)
        f.write(struct.pack('<I4s', len(body), b'BIN\0') + body)
