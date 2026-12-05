# 使い捨てのモックアップ生成（製品には入れない）
import pathlib
OUT = pathlib.Path(__file__).parent
C = 80
W, H = 9, 7
path1 = [(x, 2) for x in range(9)]
path2 = [(0,4),(1,4),(2,4),(3,4),(3,5),(4,5),(5,5),(6,5),(6,4),(7,4),(8,4)]
paths = set(path1) | set(path2)
FORT = (8, 3)
HIGH = {(2, 3), (6, 3)}

SYMBOLS = '''
<symbol id="ballista" viewBox="0 0 100 100">
  <rect x="18" y="62" width="64" height="14" rx="3" fill="#7a5230" stroke="#3b2614" stroke-width="3"/>
  <circle cx="28" cy="80" r="8" fill="#5a3a1f" stroke="#2a1a0c" stroke-width="3"/><circle cx="72" cy="80" r="8" fill="#5a3a1f" stroke="#2a1a0c" stroke-width="3"/>
  <path d="M20 48 Q50 18 80 48" fill="none" stroke="#c9a26b" stroke-width="7" stroke-linecap="round"/>
  <line x1="20" y1="48" x2="80" y2="48" stroke="#eee" stroke-width="2"/>
  <line x1="50" y1="70" x2="50" y2="22" stroke="#8b5a2b" stroke-width="6"/><polygon points="50,10 42,26 58,26" fill="#d8d8d8" stroke="#555" stroke-width="2"/>
</symbol>
<symbol id="archer" viewBox="0 0 100 100">
  <rect x="30" y="40" width="40" height="46" fill="#8b6a43" stroke="#3b2614" stroke-width="3"/>
  <line x1="30" y1="56" x2="70" y2="56" stroke="#3b2614" stroke-width="2"/><line x1="30" y1="72" x2="70" y2="72" stroke="#3b2614" stroke-width="2"/>
  <polygon points="24,42 50,16 76,42" fill="#a83c32" stroke="#4a1a14" stroke-width="3"/>
  <line x1="50" y1="16" x2="50" y2="4" stroke="#333" stroke-width="2"/><polygon points="50,4 64,8 50,12" fill="#e8c34a"/>
</symbol>
<symbol id="cannon" viewBox="0 0 100 100">
  <rect x="22" y="40" width="56" height="20" rx="10" transform="rotate(-20 50 50)" fill="#4a4f57" stroke="#1d2024" stroke-width="3"/>
  <circle cx="38" cy="70" r="14" fill="#6b4a2a" stroke="#2a1a0c" stroke-width="3"/><circle cx="38" cy="70" r="4" fill="#2a1a0c"/>
</symbol>
<symbol id="wall" viewBox="0 0 100 100">
  <rect x="10" y="34" width="80" height="50" fill="#8d8d86" stroke="#3c3c38" stroke-width="3"/>
  <path d="M10 51 H90 M10 67 H90 M36 34 V51 M64 34 V51 M23 51 V67 M50 51 V67 M77 51 V67 M36 67 V84 M64 67 V84" stroke="#3c3c38" stroke-width="2.5"/>
  <path d="M10 34 V24 H24 V34 M38 34 V24 H52 V34 M66 34 V24 H80 V34" fill="#8d8d86" stroke="#3c3c38" stroke-width="3"/>
</symbol>
<symbol id="reactor" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="38" fill="#4fc3f7" opacity="0.25"/>
  <polygon points="50,12 72,46 50,88 28,46" fill="#5ec8f2" stroke="#0d4a6b" stroke-width="3"/>
  <polygon points="50,12 58,46 50,88 42,46" fill="#b8ecff" opacity="0.8"/>
</symbol>
<symbol id="spike" viewBox="0 0 100 100">
  <rect x="14" y="66" width="72" height="12" fill="#5b4a3a" stroke="#2a1f15" stroke-width="3"/>
  <polygon points="18,66 26,34 34,66" fill="#c9ccd1" stroke="#444" stroke-width="2"/><polygon points="34,66 42,30 50,66" fill="#c9ccd1" stroke="#444" stroke-width="2"/>
  <polygon points="50,66 58,34 66,66" fill="#c9ccd1" stroke="#444" stroke-width="2"/><polygon points="66,66 74,30 82,66" fill="#c9ccd1" stroke="#444" stroke-width="2"/>
</symbol>
<symbol id="beacon" viewBox="0 0 100 100">
  <path d="M30 60 L70 60 L62 86 L38 86 Z" fill="#5a4636" stroke="#2a1f15" stroke-width="3"/>
  <path d="M50 14 C66 30 70 44 60 58 L40 58 C30 44 36 30 50 14 Z" fill="#f39c3c" stroke="#a3471a" stroke-width="3"/>
  <path d="M50 32 C58 42 58 50 54 58 L46 58 C42 50 44 42 50 32 Z" fill="#ffe08a"/>
</symbol>
<symbol id="fort" viewBox="0 0 100 100">
  <rect x="16" y="36" width="68" height="54" fill="#a9a59a" stroke="#3a372f" stroke-width="3"/>
  <path d="M16 36 V24 H28 V36 M40 36 V24 H60 V36 M72 36 V24 H84 V36" fill="#a9a59a" stroke="#3a372f" stroke-width="3"/>
  <path d="M42 90 V66 A8 8 0 0 1 58 66 V90 Z" fill="#3a2a1a"/>
  <line x1="50" y1="24" x2="50" y2="4" stroke="#333" stroke-width="3"/><polygon points="50,4 70,10 50,16" fill="#c0392b"/>
</symbol>
<symbol id="grunt" viewBox="0 0 100 100">
  <ellipse cx="50" cy="66" rx="20" ry="22" fill="#6d7480" stroke="#1d2024" stroke-width="3"/>
  <circle cx="50" cy="36" r="16" fill="#9aa3ad" stroke="#1d2024" stroke-width="3"/>
  <path d="M34 34 A16 16 0 0 1 66 34 Z" fill="#555c66"/>
  <line x1="70" y1="50" x2="84" y2="24" stroke="#6b4a2a" stroke-width="7" stroke-linecap="round"/>
</symbol>
<symbol id="swarm" viewBox="0 0 100 100">
  <g fill="#5d6d4a" stroke="#1d2410" stroke-width="3"><ellipse cx="30" cy="40" rx="12" ry="9"/><ellipse cx="68" cy="38" rx="12" ry="9"/><ellipse cx="48" cy="68" rx="12" ry="9"/></g>
  <g fill="#e74c3c"><circle cx="38" cy="38" r="2.5"/><circle cx="76" cy="36" r="2.5"/><circle cx="56" cy="66" r="2.5"/></g>
</symbol>
<symbol id="raven" viewBox="0 0 100 100">
  <path d="M10 46 Q30 30 50 52 Q70 30 90 46 Q70 44 56 62 L50 72 L44 62 Q30 44 10 46 Z" fill="#2c3e50" stroke="#0b1218" stroke-width="3"/>
  <polygon points="50,52 58,58 50,60" fill="#f1c40f"/>
</symbol>
<symbol id="warden" viewBox="0 0 100 100">
  <path d="M50 12 L82 24 V50 C82 70 66 84 50 90 C34 84 18 70 18 50 V24 Z" fill="#4f7f8f" stroke="#16323b" stroke-width="3"/>
  <path d="M50 24 V78 M32 46 H68" stroke="#c8d6dc" stroke-width="6"/>
</symbol>
<symbol id="mender" viewBox="0 0 100 100">
  <path d="M30 88 L40 40 L60 40 L70 88 Z" fill="#f5f0e1" stroke="#5a5444" stroke-width="3"/>
  <circle cx="50" cy="30" r="12" fill="#f5f0e1" stroke="#5a5444" stroke-width="3"/>
  <line x1="76" y1="20" x2="76" y2="88" stroke="#6b4a2a" stroke-width="5"/><circle cx="76" cy="18" r="8" fill="#58d68d" stroke="#1e6b3e" stroke-width="3"/>
</symbol>
'''

def defs_A():
    return '''<defs>
<pattern id="grass" width="80" height="80" patternUnits="userSpaceOnUse">
  <rect width="80" height="80" fill="#4f7d3a"/>
  <g stroke="#6fa34c" stroke-width="2" stroke-linecap="round">
    <path d="M10 20 l2 -6 M14 22 l-1 -7 M50 14 l2 -6 M54 16 l-2 -6 M30 52 l2 -7 M34 54 l-1 -6 M66 60 l2 -6 M70 62 l-1 -7 M18 70 l2 -6"/>
  </g>
  <g fill="#3f6a2e"><circle cx="40" cy="34" r="3"/><circle cx="62" cy="30" r="2"/><circle cx="20" cy="46" r="2.5"/></g>
</pattern>
<pattern id="dirt" width="80" height="80" patternUnits="userSpaceOnUse">
  <rect width="80" height="80" fill="#b08c5a"/>
  <g fill="#9a7748"><circle cx="16" cy="18" r="3"/><circle cx="58" cy="26" r="2.5"/><circle cx="34" cy="60" r="3.5"/><circle cx="66" cy="64" r="2"/></g>
  <g fill="#c9a774"><circle cx="40" cy="20" r="2"/><circle cx="20" cy="56" r="2"/></g>
</pattern>
<pattern id="rock" width="80" height="80" patternUnits="userSpaceOnUse">
  <rect width="80" height="80" fill="#6f7a5a"/>
  <path d="M8 60 L24 40 L40 56 L56 34 L74 58" fill="none" stroke="#8f9a76" stroke-width="4"/>
</pattern>
<filter id="shadow"><feDropShadow dx="0" dy="3" stdDeviation="2" flood-opacity="0.45"/></filter>
</defs>''' + SYMBOLS

def board_A():
    s = []
    s.append(f'<rect width="{W*C}" height="{H*C}" fill="url(#grass)"/>')
    for (x, y) in HIGH:
        s.append(f'<rect x="{x*C+4}" y="{y*C+4}" width="{C-8}" height="{C-8}" rx="10" fill="url(#rock)" stroke="#3f4a30" stroke-width="3"/>')
    # 道: 太い線で描いて自然な道にする
    def pts(p): return ' '.join(f'{x*C+C/2},{y*C+C/2}' for x, y in p)
    for p, end in ((path1 + [(8, 3)], None), (path2 + [(8, 3)], None)):
        s.append(f'<polyline points="{pts(p)}" fill="none" stroke="#7a5c36" stroke-width="{C*0.86}" stroke-linejoin="round" stroke-linecap="butt"/>')
        s.append(f'<polyline points="{pts(p)}" fill="none" stroke="url(#dirt)" stroke-width="{C*0.76}" stroke-linejoin="round" stroke-linecap="butt"/>')
    # 道の進む向き（薄い矢印）
    for x, y in [(2,2),(5,2),(1,4),(4,5),(7,4)]:
        s.append(f'<text x="{x*C+C/2}" y="{y*C+C/2+6}" text-anchor="middle" font-size="18" fill="#6b5030" opacity="0.7">›</text>')
    # 薄いマス目（置く場所の単位が分かる程度）
    for x in range(1, W): s.append(f'<line x1="{x*C}" y1="0" x2="{x*C}" y2="{H*C}" stroke="#000" stroke-opacity="0.12"/>')
    for y in range(1, H): s.append(f'<line x1="0" y1="{y*C}" x2="{W*C}" y2="{y*C}" stroke="#000" stroke-opacity="0.12"/>')
    return '\n'.join(s)

def use(sym, x, y, size=0.9, extra=''):
    o = (1 - size) / 2 * C
    return f'<use href="#{sym}" x="{x*C+o}" y="{y*C+o}" width="{C*size}" height="{C*size}" {extra}/>'

def pieces_A():
    s = [use('fort', 8, 3, 0.95, 'filter="url(#shadow)"')]
    s.append(use('archer', 4, 1, 0.85, 'filter="url(#shadow)"'))
    s.append(use('wall', 6, 2, 0.85, 'filter="url(#shadow)"'))
    s.append(use('reactor', 1, 6, 0.75, 'filter="url(#shadow)"'))
    s.append(use('spike', 4, 5, 0.7))
    # 敵
    s.append(use('grunt', 2, 2, 0.6, 'filter="url(#shadow)"'))
    s.append(use('swarm', 1, 4, 0.6, 'filter="url(#shadow)"'))
    s.append(use('raven', 5, 0, 0.55, 'filter="url(#shadow)"'))
    # 乗せたマスの影（選択中の弩砲を (2,6) に置こうとしている）
    gx, gy = 2, 6
    s.append(f'<rect x="{gx*C+3}" y="{gy*C+3}" width="{C-6}" height="{C-6}" rx="8" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff" stroke-width="3" stroke-dasharray="8 5"/>')
    s.append(use('ballista', gx, gy, 0.85, 'opacity="0.75"'))
    # 射程内のマスに乗せたときの知らせの例は別画像で
    return '\n'.join(s)

def defs_B():
    return '<defs><filter id="shadow"><feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-opacity="0.35"/></filter></defs>' + SYMBOLS

def board_B():
    s = []
    for y in range(H):
        for x in range(W):
            p = (x, y) in paths or (x, y) == FORT
            hi = (x, y) in HIGH
            fill = '#e6d3a8' if p else ('#b9c98f' if hi else ('#a9d18e' if (x + y) % 2 == 0 else '#9fca84'))
            s.append(f'<rect x="{x*C+2}" y="{y*C+2}" width="{C-4}" height="{C-4}" rx="10" fill="{fill}" stroke="{"#b89c66" if p else "#7fae66"}" stroke-width="2"/>')
            if hi: s.append(f'<path d="M{x*C+14} {y*C+60} l14 -20 l10 12 l14 -22 l14 30" fill="none" stroke="#6f7f4a" stroke-width="4"/>')
            if p and (x, y) != FORT:
                s.append(f'<circle cx="{x*C+C/2}" cy="{y*C+C/2}" r="4" fill="#c4a874"/>')
    return '\n'.join(s)

def token(sym, x, y, ring, size=0.78, opacity=1.0, dashed=False):
    cx, cy, r = x*C + C/2, y*C + C/2, C*size/2
    dash = 'stroke-dasharray="7 5"' if dashed else ''
    return (f'<g opacity="{opacity}" filter="url(#shadow)"><circle cx="{cx}" cy="{cy}" r="{r}" fill="#fbf7ee" stroke="{ring}" stroke-width="5" {dash}/>'
            f'<use href="#{sym}" x="{cx-r*0.78}" y="{cy-r*0.78}" width="{r*1.56}" height="{r*1.56}"/></g>')

def pieces_B():
    s = [token('fort', 8, 3, '#5d5a52', 0.9)]
    s.append(token('archer', 4, 1, '#c0392b'))
    s.append(token('wall', 6, 2, '#7f8c8d'))
    s.append(token('reactor', 1, 6, '#2e86c1'))
    s.append(token('spike', 4, 5, '#c0392b', 0.6))
    for sym, x, y in (('grunt', 2, 2), ('swarm', 1, 4), ('raven', 5, 0)):
        cx, cy, r = x*C + C/2, y*C + C/2, C*0.3
        s.append(f'<g filter="url(#shadow)"><circle cx="{cx}" cy="{cy}" r="{r}" fill="#2b2b2b" stroke="#e74c3c" stroke-width="4"/>'
                 f'<use href="#{sym}" x="{cx-r*0.8}" y="{cy-r*0.8}" width="{r*1.6}" height="{r*1.6}"/></g>')
    s.append(token('ballista', 2, 6, '#c0392b', 0.78, 0.7, True))
    return '\n'.join(s)

CARDS = [('ballista', '弩砲', 3, '攻撃'), ('reactor', '魔力炉', 0, '資源'), ('spike', '棘罠', 1, '罠'), ('wall', '石壁', 1, '壁'), ('archer', '弓兵', 2, '攻撃')]

def hand(theme):
    out = []
    for i, (sym, name, cost, role) in enumerate(CARDS):
        sel = i == 0
        if theme == 'A':
            bg, fg, br = ('#3b2f24', '#f3e6cf', '#e0a040' if sel else '#6b5640')
        else:
            bg, fg, br = ('#fbf7ee', '#2b2b2b', '#e67e22' if sel else '#c9bba0')
        lift = -10 if sel else 0
        out.append(f'''<div class="card" style="background:{bg};color:{fg};border-color:{br};transform:translateY({lift}px);{'box-shadow:0 0 0 3px '+br+';' if sel else ''}">
<svg viewBox="0 0 100 100" width="64" height="64">{SYMBOLS}<use href="#{sym}" width="100" height="100"/></svg>
<div class="nm">{name}</div><div class="meta"><span class="cost">{cost}</span> {role}</div></div>''')
    return '\n'.join(out)

def page(theme, title, board, pieces, defs, extra_note):
    pagebg = '#1f1a16' if theme == 'A' else '#2a2f26'
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>
body{{margin:0;background:{pagebg};font-family:"Noto Sans JP","Hiragino Sans",sans-serif;color:#eee;width:1280px;height:760px;overflow:hidden}}
.wrap{{display:flex;gap:20px;padding:16px 20px 0}}
.board{{width:720px;height:560px;border-radius:10px;overflow:hidden;box-shadow:0 4px 16px #0008}}
.side{{flex:1;font-size:14px;line-height:1.6}}
.side h2{{margin:0 0 8px;font-size:18px}}
.legend{{display:grid;grid-template-columns:40px 1fr;gap:6px 8px;align-items:center;margin-top:10px}}
.hand{{display:flex;gap:12px;padding:14px 20px}}
.card{{width:120px;height:120px;border:2px solid;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center}}
.card .nm{{font-size:15px;font-weight:bold}} .card .meta{{font-size:12px;opacity:.85}}
.cost{{display:inline-block;width:18px;height:18px;border-radius:50%;background:#3d7ad6;color:#fff;text-align:center;line-height:18px;font-size:12px}}
.tag{{position:absolute;top:8px;right:16px;font-size:12px;background:#000a;padding:2px 8px;border-radius:4px}}
</style></head><body><div class="tag">使い捨てのモックアップ（製品ではない）</div>
<div class="wrap"><svg class="board" viewBox="0 0 {W*C} {H*C}">{defs}{board}{pieces}</svg>
<div class="side"><h2>{title}</h2>{extra_note}
<div class="legend">
<svg viewBox="0 0 100 100" width="36">{''}<use href="#grunt"/></svg><span>雑兵</span>
<svg viewBox="0 0 100 100" width="36"><use href="#swarm"/></svg><span>群れ</span>
<svg viewBox="0 0 100 100" width="36"><use href="#raven"/></svg><span>鴉（飛ぶ）</span>
<svg viewBox="0 0 100 100" width="36"><use href="#warden"/></svg><span>盾衛</span>
<svg viewBox="0 0 100 100" width="36"><use href="#mender"/></svg><span>癒し手</span>
</div></div></div>
<div class="hand">{hand(theme)}</div>
<svg width="0" height="0" style="position:absolute">{SYMBOLS}</svg>
</body></html>'''

(OUT / 'A.html').write_text(page('A', '案A 箱庭の俯瞰', board_A(), pieces_A(), defs_A(),
    '<p>草原・土の道・岩の高台を絵で描く。<br>札は小さな建物や兵器の絵で置かれる。<br>弩砲を選んで左下の草地に乗せると、白い点線の枠と弩砲の影が出る。</p>'), encoding='utf-8')
(OUT / 'B.html').write_text(page('B', '案B ボードゲームの駒', board_B(), pieces_B(), defs_B(),
    '<p>明るい色のタイルを並べた盤に、丸い駒を置く。<br>駒の縁の色が役割（赤＝攻撃・灰＝壁・青＝資源）、敵は黒い駒に赤い縁。<br>弩砲を選んで左下の草地に乗せると、点線の駒が出る。</p>'), encoding='utf-8')
print('ok')
