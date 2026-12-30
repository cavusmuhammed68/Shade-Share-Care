"""Pack everything the website and the Streamlit app need into small JSON files."""
import json, base64, numpy as np, pandas as pd, geopandas as gpd, importlib.util
from scipy.sparse.csgraph import dijkstra
def mod(n, f): s = importlib.util.spec_from_file_location(n, __file__.replace("08_export_web.py", f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
R = mod("reach", "02_reach.py"); OUT = __file__.replace("analysis/08_export_web.py", "assets/data/"); U = 10; LIM = 1200
KIND = ["library", "community centre", "leisure centre", "place of worship"]; b64 = lambda a: base64.b64encode(a.tobytes()).decode()
import os; os.makedirs(OUT, exist_ok=True)
def rings(g, x0, y1, minpts=4):
    out = []
    for p in getattr(g, "geoms", [g]):
        if p.is_empty or p.geom_type not in ("Polygon", "LineString"): continue
        c = np.array(p.exterior.coords if p.geom_type == "Polygon" else p.coords); q = np.c_[np.round((c[:, 0] - x0) / U), np.round((y1 - c[:, 1]) / U)].astype(int); k = np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]; q = q[k]
        if len(q) >= (minpts if p.geom_type == "Polygon" else 2): out.append(np.r_[q[:1], np.diff(q, axis=0)].ravel().tolist())          # delta-coded
    return out
ward = pd.read_csv("lsoa_ward.csv").drop_duplicates("LSOA21CD").set_index("LSOA21CD"); opt = json.load(open("optimise.json")); picks = json.load(open("picks.json")); summ = json.load(open("reach_summary.json"))
hd = pd.read_csv("hw/output/lsoa_age_study_period.csv.gz"); hd = hd[hd.agegr.str.contains("all", case=False)].set_index("LSOA11CD"); ls = gpd.read_file("lsoashp/lsoashp.shp"); ls = ls.rename(columns={[k for k in ls.columns if "11CD" in k.upper()][0]: "LSOA11CD"}).to_crs(27700)
for key, name, lad in (("bham", "Birmingham", "Birmingham"), ("ncl", "Newcastle upon Tyne", "Newcastle upon Tyne")):
    city = gpd.read_file(f"city_{key}.gpkg").geometry.iloc[0]; b = city.bounds; x0, y1 = b[0] - 300, b[3] + 300; w, h = int((b[2] - b[0] + 600) / U), int((b[3] - b[1] + 600) / U)
    pl = gpd.read_file(f"sites_{key}.gpkg"); dp = pd.read_parquet(f"dp4_{key}.parquet"); net = np.load(f"net_{key}.npz"); X, Y = net["x"][dp.node.values], net["y"][dp.node.values]
    x, y, G, main, res, oa = R.load_city(key); src, idx, dst = [], [], []
    for a in range(0, len(pl), 100):
        D = dijkstra(G, directed=False, indices=pl.node.values[a:a + 100], limit=LIM)[:, dp.node.values] + pl.off.values[a:a + 100, None]
        for i, row in enumerate(D): k = np.flatnonzero(row <= LIM); src.append(len(k)); idx.append(k); dst.append(np.ceil(row[k] / 5))
    idx, dst = np.concatenate(idx).astype(np.uint16), np.concatenate(dst).astype(np.uint8); wn = sorted(ward.loc[dp.LSOA21CD.unique()].WD24NM.unique()); wi = {q: i for i, q in enumerate(wn)}
    L = gpd.read_file(f"lines_{key}.gpkg"); A = gpd.read_file(f"areas_{key}.gpkg"); H = ls[ls.LSOA11CD.isin(hd[hd.LAD11NM == lad].index)]
    W = gpd.read_file(f"lsoa21_{key}.gpkg"); W["w"] = W.LSOA21CD.map(ward.WD24NM); W = W.dissolve("w")
    from pyproj import Transformer
    tr = Transformer.from_crs(27700, 4326, always_xy=True); gx, gy = np.meshgrid(np.linspace(0, w, 9), np.linspace(0, h, 9)); lo, la = tr.transform(x0 + gx.ravel() * U, y1 - gy.ravel() * U); a_, b_ = gx.ravel(), gy.ravel(); M = np.c_[a_, b_, np.ones(81), a_ * a_, a_ * b_, b_ * b_]; co = np.linalg.lstsq(M, np.c_[lo, la], rcond=None)[0].T; er = (M @ co.T - np.c_[lo, la]) * [68000, 111000]; print(name, 'map error m', round(float(np.abs(er).max()), 1))
    d = dict(lonlat=[[float(f'{v:.15g}') for v in r] for r in co], name=name, unit=U, w=w, h=h, x0=x0, y1=y1, people65=int(oa.p65.sum()), alone66=int(oa.alone66.sum()), heat65=round(float((dp.share * dp.hd65).sum()), 1), kinds=KIND, wards=wn,
        outline=rings(city.simplify(18), x0, y1), parks=sum([rings(g.simplify(22), x0, y1) for g in A[(A.kind == "park") & (A.area > 25000)].geometry], []), lakes=sum([rings(g.simplify(15), x0, y1) for g in A[A.kind == "lake"].geometry], []),
        roads=sum([rings(g.simplify(14), x0, y1) for g in L[(L.kind == "road") & (L["rank"] <= 2)].dissolve("rank").line_merge().geometry], []), water=sum([rings(g.simplify(14), x0, y1) for g in L[L.kind == "water"].dissolve("kind").line_merge().geometry], []),
        wardLines=sum([rings(g.simplify(18), x0, y1) for g in W.geometry], []), lsoa=[dict(r=int(round(hd.excess_deaths_per_million[c])), g=rings(g.simplify(16), x0, y1)) for c, g in zip(H.LSOA11CD, H.geometry)],
        points=dict(n=len(dp), x=b64(np.round((X - x0) / U).astype(np.uint16)), y=b64(np.round((y1 - Y) / U).astype(np.uint16)), p65=b64((dp.share * dp.p65).values.astype(np.float32)), alone=b64((dp.share * dp.alone66).values.astype(np.float32)), heat=b64((dp.share * dp.hd65).values.astype(np.float32)), ward=b64(dp.LSOA21CD.map(ward.WD24NM).map(wi).values.astype(np.uint8))),
        sites=dict(n=len(pl), x=np.round((pl.geometry.x - x0) / U).astype(int).tolist(), y=np.round((y1 - pl.geometry.y) / U).astype(int).tolist(), kind=[KIND.index(k) for k in pl.kind], name=pl["name"].fillna("").tolist()),
        pairs=dict(step=5, count=src, idx=b64(idx), dist=b64(dst)), curve=opt[key]["curve"], fair=opt[key]["fair"], picks=picks[key], reach=summ[key]["table"])
    json.dump(d, open(OUT + ("birmingham" if key == "bham" else "newcastle") + ".json", "w"), separators=(",", ":")); print(name, "pairs", len(idx), "bytes", os.path.getsize(OUT + ("birmingham" if key == "bham" else "newcastle") + ".json"))
T = json.load(open("thermal.json")); H = pd.read_csv("hours26.csv"); S = json.load(open("sharing.json")); P = json.load(open("power.json")); r1 = lambda v: [round(q, 1) for q in v]
ev = dict(deaths=[[2022, 2985], [2023, 2295], [2024, 1311], [2025, 1504], [2026, 5258]], hours26={c: [[int(a), int(b)] for a, b in zip(g.y, g.h26)] for c, g in H.groupby("city")}, flat=dict(time=T["time"], outdoor=T["outdoor"], open={k: r1(v) for k, v in T["open"].items()}, nightshut={k: r1(v) for k, v in T["nightshut"].items()}, shade={k: r1(v) for k, v in T["shade"].items()}, summary=T["summary"]), sharing=S, power=P, energy=T["energy"])
json.dump(ev, open(OUT + "evidence.json", "w"), separators=(",", ":")); print("evidence", os.path.getsize(OUT + "evidence.json"))
# ---- additions for the live atlas: protection per kWh, parks, and land outlines without any borders
RC = json.load(open("review_checks.json")); ev = json.load(open(OUT + "evidence.json")); ev["ladder"] = [RC["energy"]["hours_per_kwh"][k] for k in ("own", "own_shade", "shared", "shared_shade")]; ev["park"] = {"birmingham": round(RC["reach"]["bham"]["park"], 3), "newcastle": round(RC["reach"]["ncl"]["park"], 3)}; json.dump(ev, open(OUT + "evidence.json", "w"), separators=(",", ":"))
from shapely.geometry import box
if not os.path.exists("land.geojson"): import requests; open("land.geojson", "wb").write(requests.get("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson", timeout=120).content)
g = gpd.read_file("land.geojson").clip(box(-25, -12, 160, 76)).geometry.union_all().simplify(.22); land = [[int(round(v * 10)) for q in p.exterior.coords for v in q] for p in g.geoms if p.area > 1.2]; json.dump(land, open(OUT + "land.json", "w"), separators=(",", ":")); print("land", len(land), os.path.getsize(OUT + "land.json"))
