"""Prints the two tables at the top of lib/data.js.
Usage: python3 build-tables.py igrf14coeffs.txt cloud.json
igrf14coeffs.txt: https://www.ngdc.noaa.gov/IAGA/vmod/coeffs/igrf14coeffs.txt
cloud.json: Open-Meteo archive, daily cloud_cover_mean 2016-2025, for the 12 places in order."""
import sys, json, math
YEAR = 2027.0; A = 6371.2; H = 110.0
g, h = {}, {}
for l in open(sys.argv[1]):
    f = l.split()
    if f and f[0] in 'gh' and len(f) > 10:
        (g if f[0] == 'g' else h)[int(f[1]), int(f[2])] = float(f[-2]) + (YEAR - 2025) * float(f[-1])
NM = 13
def field(x, y, z):
    r = math.sqrt(x*x + y*y + z*z); ct = z/r; st = max(1e-9, math.hypot(x, y)/r); ph = math.atan2(y, x)
    P = {(0,0): 1.0}; D = {(0,0): 0.0}; br = bt = bp = 0.0
    nm = NM if r < 2*A else 6 if r < 4*A else 3
    for n in range(1, nm+1):
        for m in range(0, n+1):
            if n == m:
                k = 1.0 if n == 1 else math.sqrt((2*n-1)/(2*n))
                P[n,m] = k*st*P[n-1,m-1]; D[n,m] = k*(st*D[n-1,m-1] + ct*P[n-1,m-1])
            else:
                a = (2*n-1)/math.sqrt(n*n-m*m); b = math.sqrt(((n-1)**2-m*m)/(n*n-m*m)) if n > 1 else 0
                P[n,m] = a*ct*P[n-1,m] - b*P.get((n-2,m),0); D[n,m] = a*(ct*D[n-1,m] - st*P[n-1,m]) - b*D.get((n-2,m),0)
            c, s = math.cos(m*ph), math.sin(m*ph); G, HH = g[n,m], h.get((n,m),0); q = (A/r)**(n+2)
            br += (n+1)*q*(G*c+HH*s)*P[n,m]; bt -= q*(G*c+HH*s)*D[n,m]; bp -= q*m*(-G*s+HH*c)*P[n,m]/st
    sp, cp = math.sin(ph), math.cos(ph); u = br*st + bt*ct
    return u*cp - bp*sp, u*sp + bp*cp, br*ct - bt*st
def apex_lat(lat, lon):
    la, lo = math.radians(lat), math.radians(lon); r = A + H
    p = [r*math.cos(la)*math.cos(lo), r*math.cos(la)*math.sin(lo), r*math.sin(la)]
    def unit(q):
        b = field(*q); n = math.sqrt(sum(v*v for v in b)); return [v/n for v in b]
    b = unit(p); sg = 1 if sum(b[i]*p[i] for i in range(3)) > 0 else -1   # follow the line outwards
    top = r
    for _ in range(4000):
        r = math.sqrt(sum(v*v for v in p))
        if r < top - 1e-6: break
        top = r
        if r > 120*A: break
        s = sg * max(15, 0.03*r) * (0.3 if r < 1.2*A else 1)
        k1 = unit(p); k2 = unit([p[i]+s*k1[i]/2 for i in range(3)]); k3 = unit([p[i]+s*k2[i]/2 for i in range(3)]); k4 = unit([p[i]+s*k3[i] for i in range(3)])
        p = [p[i] + s*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6 for i in range(3)]
    v = math.degrees(math.acos(math.sqrt(min(1, (A+H)/top))))
    return -v if sg > 0 else v   # field points out of the ground in the magnetic south
if len(sys.argv) > 2:
    rows = [[round(apex_lat(max(-89.9, min(89.9, la)), lo)*10) for lo in range(-180, 180, 10)] for la in range(-90, 91, 5)]
    print('export const MAGLAT=[\n' + ',\n'.join(json.dumps(r, separators=(',', ':')) for r in rows) + '];')
    out = []
    for p in json.load(open(sys.argv[2])):
        s = [[0, 0] for _ in range(12)]
        for t, v in zip(p['daily']['time'], p['daily']['cloud_cover_mean']):
            if v is not None: m = int(t[5:7])-1; s[m][0] += v; s[m][1] += 1
        out.append([round(a/b) for a, b in s])
    print('export const CLOUD=' + json.dumps(out, separators=(',', ':')) + ';')
    n01, n11, k11 = g[1,0], g[1,1], h[1,1]
    print('export const DIPOLE=[%.2f,%.2f];' % (math.degrees(math.asin(-n01/math.sqrt(n01**2+n11**2+k11**2))), math.degrees(math.atan2(-k11, -n11))))
