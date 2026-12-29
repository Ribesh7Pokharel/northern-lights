"""Builds public/places/ from GeoNames (CC BY 4.0).
Usage: python3 build-places.py FOLDER_WITH_GEONAMES_FILES
Needs cities500.txt and admin1CodesASCII.txt from https://download.geonames.org/export/dump/"""
import sys, json, re, unicodedata, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).resolve().parent.parent / 'public/places'
SPECIAL = str.maketrans({'ø':'o','ł':'l','đ':'d','ð':'d','þ':'th','ß':'ss','æ':'ae','œ':'oe','ı':'i'})
def norm(s):  # must match norm() in lib/page.js
    s = unicodedata.normalize('NFD', s.lower().translate(SPECIAL))
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in s if not unicodedata.combining(c))).strip()
admin = {l.split('\t')[0]: l.split('\t')[1] for l in open(src/'admin1CodesASCII.txt', encoding='utf8')}
rows, cities, seen = [], [], set()
for l in open(src/'cities500.txt', encoding='utf8'):
    f = l.rstrip('\n').split('\t')
    name, asc, alts, lat, lon, code, cc, pop, tz = f[1], f[2], f[3], float(f[4]), float(f[5]), f[7], f[8], int(f[14] or 0), f[17]
    if code in ('PPLH', 'PPLQ', 'PPLW'): continue   # historical, abandoned, destroyed
    a = admin.get(cc + '.' + f[10], '')
    base = [a, cc, round(lat, 3), round(lon, 3), tz, pop]
    keys = {norm(name), norm(asc)} - {''}
    aliases = set()
    if pop >= 300000 and code != 'PPLX':
        for x in alts.split(','):
            k = norm(x)
            if 4 <= len(k) <= 22 and x[0].isupper() and re.fullmatch(r"[^\W\d_][\w' -]+", x) and not x.isupper() and k == norm(x) and all(ord(c) < 0x250 for c in x) and not any(k.startswith(q[:5]) for q in keys):
                if k not in {norm(z) for z in aliases}: aliases.add(x)
    for k in keys: rows.append((k, name, '', base))
    for x in sorted(aliases): rows.append((norm(x), name, x, base))
    if pop >= 60000 and code not in ('PPLX',): cities.append([name, round(lat, 2), round(lon, 2), round(pop / 1000)])
rows.sort(key=lambda r: (r[0], -r[3][5]))
# Cut the sorted list into chunks; a chunk only ends where the first three letters change.
TARGET = len(rows) // 80
chunks, cur = [], []
for r in rows:
    if len(cur) >= TARGET and r[0][:3] != cur[-1][0][:3]: chunks.append(cur); cur = []
    cur.append(r)
chunks.append(cur)
for p in out.glob('*.json'): p.unlink()
index = []
for i, c in enumerate(chunks):
    A, Z, body = {}, {}, []
    for k, name, alias, (a, cc, lat, lon, tz, pop) in c:
        r = [name, A.setdefault(a, len(A)), cc, lat, lon, Z.setdefault(tz, len(Z)), pop]
        if alias: r.append(alias)
        body.append(json.dumps(r, ensure_ascii=False, separators=(',', ':')))
    fn = f'{i:02d}.json'; index.append(c[0][0][:3])
    (out/fn).write_text('{"admin":%s,"tz":%s,"rows":[\n%s\n]}' % (json.dumps(list(A), ensure_ascii=False), json.dumps(list(Z)), ',\n'.join(body)), encoding='utf8')
(out/'index.json').write_text(json.dumps(index))
cities.sort(key=lambda c: -c[3])
(out/'cities.json').write_text('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',', ':')) for c in cities) + '\n]', encoding='utf8')
print(len(rows), 'rows', len(chunks), 'chunks', max(map(len, chunks)), 'largest', len(cities), 'cities')
