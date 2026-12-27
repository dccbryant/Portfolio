#!/usr/bin/env python3
"""Build index.html (the site) and print.html (the PDF source) from content/projects.json.
   python3 build.py          -> index.html, print.html
   python3 build.py --pdf    -> also pdf/David-Bryant-Portfolio.pdf (needs Chrome or Chromium)
Copy edits made on the site live in content/overrides.json and are applied here too."""
import json, html, os, sys, subprocess, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parent
C = json.loads((ROOT/'content/projects.json').read_text(encoding='utf8'))
OV = json.loads((ROOT/'content/overrides.json').read_text(encoding='utf8')) if (ROOT/'content/overrides.json').exists() else {}
SITE, PROJECTS = C['site'], C['projects']
# the order set in edit mode ('site.order' in the overrides) applies to the PDF as well
_want = [s for s in str(OV.get('site.order', '')).split(',') if s]
PDF_PROJECTS = [p for s in _want for p in C['projects'] if p['slug'] == s] + [p for p in C['projects'] if p['slug'] not in _want]

def dims():
    from PIL import Image
    d = {}
    for f in sorted((ROOT/'assets/img').glob('*.jpg')):
        with Image.open(f) as im: d[f.stem] = {'w': im.size[0], 'h': im.size[1]}
    return d
try: DIMS = dims()
except Exception: DIMS = json.loads((ROOT/'content/dims.json').read_text())
(ROOT/'content/dims.json').write_text(json.dumps(DIMS, indent=0))

esc = lambda s: html.escape(str(s), quote=True)
def val(key, fallback): return OV.get(key, fallback)
def bind(s):
    t = esc(s); i = t.rfind(' ')
    if i < 0: return t
    last = t[i+1:]; prev = t[t.rfind(' ', 0, i)+1:i]
    return t if len(last)+len(prev) > 22 else t[:i] + '&nbsp;' + last


# The redrawn FIG. 17 of the parcel patent: a 16 qubit lattice over four epochs. Used live on the site and still in the PDF.
PARCEL_PATTERNS = [
    [[(0,0),(1,0),(0,1),(1,1)], [(3,1),(3,2),(3,3)], [(1,3),(2,3)]],
    [[(2,0),(3,0),(3,1)], [(0,2),(1,2),(1,3),(0,3)]],
    [[(1,1),(2,1),(2,2),(1,2)], [(0,3),(0,2)], [(3,0),(3,1)]],
    [[(0,0),(0,1),(0,2)], [(2,2),(3,2),(3,3),(2,3)], [(2,0),(3,0)]],
    [[(1,0),(2,0),(2,1)], [(0,2),(0,3),(1,3)], [(3,2),(3,3)]],
    [[(0,1),(1,1),(1,2),(0,2)], [(2,3),(3,3)], [(3,0),(3,1),(2,1)]],
]
def parcels_svg():
    N = 4; a = 60; b = 21; LH = 186; ox = 350; top = 40
    W = 660; H = top + 3*LH + 2*(N-1)*b + 40
    def pos(l, i, j): return (ox + (i-j)*a, top + (3-l)*LH + (i+j)*b)
    def on(p):
        nodes = set(); links = set()
        for parcel in PARCEL_PATTERNS[p]:
            s = set(map(tuple, parcel)); nodes |= s
            for (i, j) in s:
                for (di, dj) in ((1, 0), (0, 1)):
                    if (i+di, j+dj) in s: links.add((i, j, i+di, j+dj))
        return nodes, links
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" class="parcels-svg" data-patterns="{esc(json.dumps(PARCEL_PATTERNS, separators=(",", ":")))}" role="img" aria-label="Four layers of a 16 qubit processor, with parcels of qubits allocated differently in each epoch">']
    for (i, j) in ((0, 0), (N-1, 0), (0, N-1), (N-1, N-1)):
        x0, y0 = pos(3, i, j); x1, y1 = pos(0, i, j); o.append(f'<line class="pv" x1="{x0}" y1="{y0}" x2="{x1}" y2="{y1}"/>')
    for l in range(4):
        nodes, links = on(l)
        for i in range(N):
            for j in range(N):
                for (di, dj) in ((1, 0), (0, 1)):
                    if i+di < N and j+dj < N:
                        x0, y0 = pos(l, i, j); x1, y1 = pos(l, i+di, j+dj)
                        o.append(f'<line class="pl{" on" if (i, j, i+di, j+dj) in links else ""}" data-l="{l}" data-k="{i}-{j}-{i+di}-{j+dj}" x1="{x0}" y1="{y0}" x2="{x1}" y2="{y1}"/>')
        for i in range(N):
            for j in range(N):
                x, y = pos(l, i, j); o.append(f'<circle class="pn{" on" if (i, j) in nodes else ""}" data-l="{l}" data-k="{i}-{j}" cx="{x}" cy="{y}" r="9"/>')
        x, y = pos(l, 0, N-1); o.append(f'<text class="pt" x="{x-34}" y="{y+5}" text-anchor="end">T = {l}</text>')
    o.append('</svg>')
    return ''.join(o), W, H
SVG_PARCELS, SVG_W, SVG_H = parcels_svg()

# ---------------------------------------------------------------- site
def build_site():
    payload = json.dumps({'site': SITE, 'projects': PROJECTS, 'dims': DIMS, 'svg': {'parcels': SVG_PARCELS}}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(SITE['name'])}</title>
<meta name="claude:search" content="Portfolio site of David Bryant: a minimal black on white index of case studies with large images, copy blocks and films for Roblox, Google, Visa, SoftBank Robotics, Hasbro and IBM. Open a project to read it; the copy can be edited in place and saved.">
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="{esc(SITE['intro'])}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23111'/%3E%3C/svg%3E">
<link rel="preload" href="assets/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<main id="app"></main>
<noscript><p style="padding:40px;font-family:sans-serif">This site needs JavaScript to display the work.</p></noscript>
<script type="application/json" id="content">{payload}</script>
<script src="assets/js/app.js"></script>
</body>
</html>
'''
    (ROOT/'index.html').write_text(page, encoding='utf8')

# ---------------------------------------------------------------- pdf
def im(name, cls=''):
    return f'<img class="{cls}" src="assets/img/{name}.jpg" alt="">'

def film_url(b): return ('https://vimeo.com/' + b['vid']) if b['provider'] == 'vimeo' else ('https://www.youtube.com/watch?v=' + b['vid'])

def pages_for(p, num):
    slug = p['slug']; out = []
    title = val(slug+'.title', p['title']); meta = val(slug+'.meta', p['meta'])
    run = f'<div class="run"><span>{esc(SITE["name"])}</span><span>{esc(title)}</span></div>'
    # group blocks: each text block owns the visuals that follow it
    groups = []; cur = None; stats = None; awards = None
    for b in p['blocks']:
        if b['type'] == 'text':
            cur = {'text': val(slug+'.'+b['id'], b['text']), 'vis': []}; groups.append(cur)
        elif b['type'] in ('image', 'video', 'row'):
            if cur is None: cur = {'text': None, 'vis': []}; groups.append(cur)
            if b['type'] == 'row': cur['vis'] += [{'type': 'image', 'src': x, 'plate': b.get('plate'), 'cap': (b.get('caption') if k == 0 else None)} for k, x in enumerate(b['images'])]
            else: cur['vis'].append(b)
        elif b['type'] in ('cycle', 'parcels'):
            if cur is None: cur = {'text': None, 'vis': []}; groups.append(cur)
            if b['type'] == 'cycle': cur['vis'] += [{'type': 'image', 'src': b['frames'][0], 'cap': b['figs'][0] + ' / ' + b['labels'][0]}, {'type': 'plates', 'b': b}]
            else: cur['vis'].append({'type': 'svg', 'cap': b.get('caption', '')})
        elif b['type'] == 'stats': stats = b
        elif b['type'] == 'awards': awards = b
    # opener
    hero = p.get('hero_pdf') or p.get('hero')
    opener = f'<section class="page opener"><div class="op-text"><div class="num">{num:02d}</div><p class="label">{bind(meta)}</p><h1>{bind(title)}</h1></div>'
    opener += (f'<div class="op-img{" fit" if p.get("hero_fit") == "contain" else ""}">{im(hero)}</div>' if hero else '<div class="op-img empty"><span class="label">' + esc(p.get("tile_note", "")) + '</span></div>')
    opener += '</section>'
    out.append(opener)
    def vis_html(b):
        if b['type'] == 'video':
            u = film_url(b)
            return f'<a class="cell film" href="{u}">{im(b["poster"])}<span class="play"></span><span class="cap">Film / {esc(b["title"])} / {esc(u.replace("https://",""))}</span></a>'
        cap = f'<span class="cap">{esc(b["cap"])}</span>' if b.get('cap') else ''
        if b['type'] == 'svg': return f'<div class="cell svgcell capd">{SVG_PARCELS}{cap}</div>'
        return f'<div class="cell{" plate" if b.get("plate") else ""}{" capd" if cap else ""}">{im(b["src"])}{cap}</div>'
    def name(b): return b['poster'] if b['type'] == 'video' else b.get('src')
    def ar(v): return SVG_W/SVG_H if v['type'] == 'svg' else 99 if v['type'] == 'plates' else (DIMS[name(v)]['w']/DIMS[name(v)]['h'])
    def slices(b):
        if b['type'] != 'image': return None
        fs = sorted((ROOT/'assets/img/pdf').glob(b['src'] + '-s*.jpg'))
        return [f.stem for f in fs] or None
    st = ''
    if stats:
        st = '<div class="stats">' + ''.join(f'<div class="stat"><div class="stat-v">{esc(val(f"{slug}.{stats["id"]}.{j}.value", s["value"]))}</div><div class="stat-l">{esc(val(f"{slug}.{stats["id"]}.{j}.label", s["label"]))}</div></div>' for j, s in enumerate(stats['items'])) + '</div>'
    aw = ''
    if awards:
        aw = '<ul class="awards">' + ''.join(f'<li><span>{esc(val(f"{slug}.{awards["id"]}.{j}.name", x["name"]))}</span><span class="d">{esc(val(f"{slug}.{awards["id"]}.{j}.detail", x["detail"]))}</span></li>' for j, x in enumerate(awards['items'])) + '</ul>'
    pending = []; stats_done = False
    def flush(final=False):
        nonlocal stats_done
        while pending:
            chunk = pending[:3]; del pending[:3]
            tail = ''
            if final and not pending and st: tail = '<div class="res"><p class="label">Results</p>' + st + '</div>'; stats_done = True
            paras = ''.join(f'<p class="copy">{bind(t)}</p>' for t in chunk)
            out.append(f'<section class="page textonly">{run}<div class="t-col">{paras}</div>{tail}</section>')
    for gi, g in enumerate(groups):
        vis = [v for v in g['vis'] if not (gi == 0 and hero and v['type'] == 'image' and v['src'] == hero and len(g['vis']) > 1)]
        text = g['text']
        if not vis:
            pending.append(text); continue
        flush()
        first = [vis[0]]; rest = vis[1:]
        if slices(vis[0]):
            cells = ''.join(f'<div class="cell">{im("pdf/" + n)}</div>' for n in slices(vis[0])); ncls = 'strip'
        else:
            talls = 0
            for v in ([] if vis[0]['type'] == 'svg' else vis):
                if not slices(v) and ar(v) < 0.9: talls += 1
                else: break
            take = 3 if talls == 3 else (2 if talls >= 2 else 1)
            while len(first) < take: first.append(rest.pop(0))
            cells = ''.join(vis_html(v) for v in first); ncls = f'n{len(first)}'
        out.append(f'<section class="page split">{run}<div class="t-col"><p class="copy">{bind(text) if text else ""}</p></div><div class="v-col {ncls}">{cells}</div></section>')
        while rest:
            a = rest.pop(0); row = [a]
            if a['type'] == 'plates':
                pb = a['b']
                cells = ''.join(f'<div class="pcell">{im(f)}<span class="cap">{esc(pb["figs"][k+1])} / {esc(pb["labels"][k+1])}</span></div>' for k, f in enumerate(pb['frames'][1:]))
                out.append(f'<section class="page plates">{run}<div class="pg">{cells}</div><p class="label pcap">{esc(pb.get("caption", ""))}</p></section>'); continue
            if slices(a):
                cells = ''.join(f'<div class="cell">{im("pdf/" + n)}</div>' for n in slices(a))
                out.append(f'<section class="page gallery tall strip">{run}<div class="g">{cells}</div></section>'); continue
            if ar(a) < 0.9:
                while rest and not slices(rest[0]) and ar(rest[0]) < 0.9 and len(row) < 3: row.append(rest.pop(0))
                kind = 'tall'
            elif ar(a) > 2.6:
                kind = 'one'
            else:
                if rest and not slices(rest[0]) and 0.9 <= ar(rest[0]) <= 2.6: row.append(rest.pop(0))
                kind = 'wide'
            cells = ''.join(vis_html(v) for v in row)
            out.append(f'<section class="page gallery {kind} n{len(row)}">{run}<div class="g">{cells}</div></section>')
    if awards:
        flush()
        out.append(f'<section class="page awardspage">{run}<p class="label">{esc(awards.get("label", "Awards"))}</p>{aw}{("<div class=res>" + st + "</div>") if st else ""}</section>'); stats_done = True
    flush(final=True)
    if stats and not stats_done:
        out.append(f'<section class="page results">{run}<p class="label">Results</p>{st}</section>')
    return out

def build_print():
    body = []
    body.append(f'''<section class="page cover"><div class="c-top"><span>{esc(SITE["name"])}</span><span>Portfolio</span></div>
<div class="c-mid"><h1>{bind(val("site.intro", SITE["intro"]))}</h1>{"".join(f'<p class="intro-line">{esc(val(f"site.intro_line.{i}", l))}</p>' for i, l in enumerate(SITE.get("intro_lines", [])))}</div>
<div class="c-bot"><span>{esc(SITE["work_label"])}</span><span>{len(PDF_PROJECTS)} projects</span></div></section>''')
    toc = ''.join(f'<li><span class="n">{i+1:02d}</span><span class="t">{esc(val(p["slug"]+".tile", p["tile"]))}</span><span class="m">{esc(val(p["slug"]+".meta", p["meta"]))}</span></li>' for i, p in enumerate(PDF_PROJECTS))
    body.append(f'<section class="page toc"><div class="run"><span>{esc(SITE["name"])}</span><span>Contents</span></div><ol>{toc}</ol></section>')
    for i, p in enumerate(PDF_PROJECTS): body += pages_for(p, i+1)
    bio = SITE.get('bio')
    if bio:
        paras = ''.join(f'<p class="copy">{bind(val(f"site.bio.p.{i}", t))}</p>' for i, t in enumerate(bio['paragraphs']))
        facts = ''.join(f'<li><span>{esc(val(f"site.bio.f.{i}.name", f["name"]))}</span><span class="d">{esc(val(f"site.bio.f.{i}.detail", f["detail"]))}</span></li>' for i, f in enumerate(bio.get('facts', [])))
        _rec = bio.get('recognition') or {}
        rec_line = (f'<p class="label b-rec-l">{esc(_rec.get("label", "Recognition"))}</p><p class="b-rec">{bind(val("site.bio.rec_note", _rec["note"]))}</p>') if _rec.get('note') else ''
        body.append(f'<section class="page biopage"><div class="run"><span>{esc(SITE["name"])}</span><span>{esc(bio.get("label", "Bio"))}</span></div>'
                    f'<div class="b-left"><p class="label">{esc(bio.get("label", "Bio"))}</p><h1>{bind(val("site.bio.title", bio["title"]))}</h1>{('<div class="b-photo">' + im(bio["photo"]) + '</div>') if bio.get("photo") else ""}<ul class="b-facts">{facts}</ul>{rec_line}</div>'
                    f'<div class="b-right">{paras}</div></section>')
        rec = bio.get('recognition')
        if rec and rec.get('items'):
            rows = ''.join(f'<li><span>{esc(val(f"site.bio.r.{i}.name", f["name"]))}</span><span class="d">{esc(val(f"site.bio.r.{i}.detail", f["detail"]))}</span></li>' for i, f in enumerate(rec['items']))
            body.append(f'<section class="page biopage recpage"><div class="run"><span>{esc(SITE["name"])}</span><span>{esc(rec.get("label", "Recognition"))}</span></div>'
                        f'<div class="b-left"><p class="label">{esc(bio.get("label", "Bio"))}</p><h1>{esc(rec.get("label", "Recognition"))}</h1><p class="rec-note">{esc(val("site.bio.rec_note", rec.get("note", "")))}</p></div>'
                        f'<div class="b-right"><ul class="b-facts rec">{rows}</ul></div></section>')
    page = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{esc(SITE["name"])} / Portfolio</title>
<link rel="stylesheet" href="assets/css/print.css"></head><body>
{chr(10).join(body)}
</body></html>
'''
    (ROOT/'print.html').write_text(page, encoding='utf8')
    return len(body)

def build_pdf():
    chrome = next((c for c in ('google-chrome', 'chromium', 'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if shutil.which(c) or os.path.exists(c)), None)
    if not chrome: sys.exit('Chrome not found: open print.html in Chrome and print to PDF instead.')
    out = ROOT/'pdf/David-Bryant-Portfolio.pdf'; out.parent.mkdir(exist_ok=True)
    subprocess.run([chrome, '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=20000', f'--print-to-pdf={out}', (ROOT/'print.html').as_uri()], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('wrote', out, os.path.getsize(out)//1024, 'KB')

if __name__ == '__main__':
    build_site(); n = build_print(); print('index.html and print.html built;', n, 'PDF pages')
    if '--pdf' in sys.argv: build_pdf()
