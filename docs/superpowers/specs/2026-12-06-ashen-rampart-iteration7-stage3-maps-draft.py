# 段階3 の6マップの案（使い捨て。製品の BoardTerrain と同じ色・同じ描き方を手で写したもの）
import json, pathlib
OUT = pathlib.Path('/tmp/claude-1000/s/551367729267/scratchpad/maps')
C = 80; W, H = 9, 7
def row(y, x0, x1): step = 1 if x1 >= x0 else -1; return [(x, y) for x in range(x0, x1 + step, step)]
def col(x, y0, y1): step = 1 if y1 >= y0 else -1; return [(x, y) for y in range(y0, y1 + step, step)]
def join(*parts):
    out = []
    for p in parts:
        for c in p:
            if not out or out[-1] != c: out.append(c)
    return out
F = (8, 3)
MAPS = {
 'narrows': dict(name='隘路', tier=1, lanes=[row(3, 0, 8)], high=[(2, 2), (4, 4), (6, 2)], slow=[]),
 'dry-creek': dict(name='涸れ沢', tier=1,
   # 2026-12-06 作り手チェックで直した: (7,3) を両レーンで共有すると壁1つで両方を止められるので、北は (8,2)・南は (8,4) から砦へ入る
   lanes=[join(col(3, 0, 2), row(2, 3, 8), [F]), join(col(3, 6, 4), row(4, 3, 8), [F])],
   high=[(5, 3)], slow=[]),
 'quarry': dict(name='石切場', tier=2,
   lanes=[join(row(1, 0, 8), col(8, 1, 3)), join(row(5, 0, 8), col(8, 5, 3))],
   high=[(1, 3), (3, 3), (5, 3), (3, 0), (5, 6), (2, 2), (6, 4)], slow=[]),
 'raven-valley': dict(name='鴉の谷', tier=2,
   lanes=[join(row(1, 0, 4), col(4, 1, 3), row(3, 4, 8)), join(row(5, 0, 4), col(4, 5, 3), row(3, 4, 8))],
   high=[(2, 3)], slow=[(5, 3), (6, 3)]),
 'castle-town': dict(name='城下', tier=3,
   lanes=[join(row(0, 0, 8), col(8, 0, 3)), join(row(3, 0, 8)), join(row(6, 0, 8), col(8, 6, 3))],
   high=[(3, 2), (5, 4)], slow=[(4, 3)]),
 'ash-hill': dict(name='灰の丘', tier=3,
   lanes=[join(row(0, 0, 2), col(2, 0, 2), row(2, 2, 4), col(4, 2, 0), row(0, 4, 6), col(6, 0, 2), row(2, 6, 8), col(8, 2, 3)),
          join(row(6, 0, 2), col(2, 6, 4), row(4, 2, 4), col(4, 4, 6), row(6, 4, 6), col(6, 6, 4), row(4, 6, 8), col(8, 4, 3))],
   high=[(3, 3), (5, 3), (1, 3)], slow=[(3, 2), (5, 6)]),
}
# 検査: 各レーンは隣り合うセルでつながり、最後が砦。城下の砦の手前2セルは縦に隣り合わない
for mid, m in MAPS.items():
    for lane in m['lanes']:
        assert lane[-1] == F, (mid, lane[-1])
        for a, b in zip(lane, lane[1:]): assert abs(a[0]-b[0]) + abs(a[1]-b[1]) == 1, (mid, a, b)
        assert len(set(lane)) == len(lane), mid
    paths = {c for l in m['lanes'] for c in l}
    assert not (set(m['high']) & paths), (mid, 'high on path')
    assert set(m['slow']) <= paths, (mid, 'slow off path')

GRASS, BLADE, ROAD, EDGE, ROCK, MUD = '#5a6b46', '#6c7f55', '#d4bd92', '#8a6d45', '#6f7466', '#6b4f33'
def board(m):
    s = [f'<defs><pattern id="g" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="{GRASS}"/>'
         f'<g stroke="{BLADE}" stroke-width="2"><path d="M10 20l2-6M50 14l2-6M30 52l2-7M66 60l2-6M18 70l2-6"/></g></pattern></defs>',
         f'<rect width="{W*C}" height="{H*C}" fill="url(#g)"/>']
    for (x, y) in m['high']:
        s.append(f'<rect x="{x*C+6}" y="{y*C+6}" width="{C-12}" height="{C-12}" rx="10" fill="{ROCK}" stroke="#3f4a30" stroke-width="3"/>'
                 f'<path d="M{x*C+16} {y*C+54} l14-20 l10 12 l14-22 l14 30" fill="none" stroke="#9aa08a" stroke-width="4"/>')
    def pts(l): return ' '.join(f'{x*C+C/2},{y*C+C/2}' for x, y in l)
    def ext(l):  # 入口をマスの端まで伸ばす
        (x0, y0), (x1, y1) = l[0], l[1]
        return [(x0 - (x1-x0)*0.5, y0 - (y1-y0)*0.5)] + l
    for l in m['lanes']: s.append(f'<polyline points="{pts(ext(l))}" fill="none" stroke="{EDGE}" stroke-width="{C}" stroke-linejoin="miter" stroke-linecap="butt"/>')
    for l in m['lanes']: s.append(f'<polyline points="{pts(ext(l))}" fill="none" stroke="{ROAD}" stroke-width="{C*0.88}" stroke-linejoin="miter" stroke-linecap="butt"/>')
    for (x, y) in m['slow']: s.append(f'<ellipse cx="{x*C+C/2}" cy="{y*C+C/2}" rx="28" ry="18" fill="{MUD}"/>')
    marks = ['●', '■', '▲']
    for i, l in enumerate(m['lanes']):
        x, y = l[0]
        s.append(f'<text x="{x*C+C/2}" y="{y*C+C/2+8}" text-anchor="middle" font-size="22" fill="#1a1614">{marks[i]}</text>')
    x, y = F
    s.append(f'<g transform="translate({x*C+8},{y*C+6})"><rect x="8" y="26" width="48" height="40" fill="#a9a59a" stroke="#3a372f" stroke-width="3"/>'
             f'<path d="M8 26v-9h10v9M27 26v-9h10v9M46 26v-9h10v9" fill="#a9a59a" stroke="#3a372f" stroke-width="3"/><path d="M26 66v-16a6 6 0 0 1 12 0v16z" fill="#3a2a1a"/></g>')
    for i in range(1, W): s.append(f'<line x1="{i*C}" y1="0" x2="{i*C}" y2="{H*C}" stroke="#000" stroke-opacity="0.18"/>')
    for i in range(1, H): s.append(f'<line x1="0" y1="{i*C}" x2="{W*C}" y2="{i*C}" stroke="#000" stroke-opacity="0.18"/>')
    return f'<svg viewBox="0 0 {W*C} {H*C}" width="540" height="420">{"".join(s)}</svg>'
cells = ''.join(f'<figure><figcaption>層{m["tier"]} {m["name"]}（{len(m["lanes"])}レーン・道 {"/".join(str(len(l)) for l in m["lanes"])} マス）</figcaption>{board(m)}</figure>' for m in MAPS.values())
(OUT / 'maps.html').write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;background:#1a1614;color:#e8ded2;font-family:"Noto Sans JP",sans-serif;width:1700px}}
main{{display:grid;grid-template-columns:repeat(3,560px);gap:8px;padding:12px}}figure{{margin:0}}figcaption{{font-size:18px;margin:4px 0}}
p{{margin:12px;font-size:14px}}</style><p>段階3 の6マップの案（使い捨て。●■▲ は各レーンの入口、右の城が砦）</p><main>{cells}</main>''', encoding='utf-8')
json.dump({k: {**v, 'lanes': [[list(c) for c in l] for l in v['lanes']], 'high': [list(c) for c in v['high']], 'slow': [list(c) for c in v['slow']]} for k, v in MAPS.items()},
          open(OUT / 'maps.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('ok')
