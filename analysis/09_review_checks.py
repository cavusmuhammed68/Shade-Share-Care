"""Checks a sceptical reviewer would ask for: power by design, robustness of reach, parks, and electricity per protected hour."""
import json, importlib.util, numpy as np, pandas as pd, geopandas as gpd
from pathlib import Path
from scipy import stats
HERE = Path(__file__).resolve().parent
def mod(n, f): s = importlib.util.spec_from_file_location(n, HERE / f); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
out = {}
# 1. Detectable difference by design. Area-by-summer means, baseline summer included, generalised least squares.
def detect(k_place, k_usual, m, icc=.05, cac=.8, iac=.5, summers=2, delayed=False):
    K = k_place + k_usual; T = 1 + summers; ce = icc; ie = (1 - icc) / m
    V = ce * (cac + (1 - cac) * np.eye(T)) + ie * (iac + (1 - iac) * np.eye(T)); Vi = np.linalg.inv(V); F = np.zeros((T + 1, T + 1))
    for a, k in ((1, k_place), (0, k_usual)):
        X = np.zeros((T, T + 1)); X[:, :T] = np.eye(T); X[1:, T] = a
        if delayed and a == 0: X[2:, T] = 1
        F += k * X.T @ Vi @ X
    se = np.sqrt(np.linalg.inv(F)[T, T]); df = K - 3; return (stats.t.ppf(.975, df) + stats.t.ppf(.8, df)) * se
D = {"previous plan, one place type against usual support (8 v 8), 12 finish": detect(8, 8, 12), "same, UK areas only (4 v 4)": detect(4, 4, 12), "any shared place against usual support (16 v 8), 12 finish": detect(16, 8, 12), "same, UK only (8 v 4)": detect(8, 4, 12), "any shared place (16 v 8), 16 finish": detect(16, 8, 16), "same, UK only (8 v 4), 16 finish": detect(8, 4, 16), "usual areas get theirs in summer 2 (16 v 8), 16 finish": detect(16, 8, 16, delayed=True), "same, UK only, 16 finish": detect(8, 4, 16, delayed=True)}
for k, v in D.items(): print(f"{v:.2f} SD  {k}")
out["power"] = {k: round(v, 3) for k, v in D.items()}; out["power_icc10"] = {"pooled": round(detect(16, 8, 16, icc=.10), 3), "uk": round(detect(8, 4, 16, icc=.10), 3)}; print("if neighbours are twice as alike (0.10):", out["power_icc10"])
# 2. Robustness of the reach figure, and parks
R = mod("reach", "02_reach.py"); res = {}
for key in ("bham", "ncl"):
    x, y, G, main, resid, oa = R.load_city(key); dp = R.demand_points(x, y, main, resid, oa); pl = gpd.read_file(f"placesn_{key}.gpkg"); w = (dp.share * dp.p65).values; nd = dp.node.values; P = pl[pl.kind.isin(["library", "community centre"])]; f = lambda d, lim: float((w * (d <= lim)).sum() / w.sum()); d0 = R.nearest(G, P.node.values, P.off.values)[nd]
    r = dict(base=f(d0, R.OLD * 10), pace={v: f(d0, v * 1000 / 6) for v in (2.5, 3.0, 3.28, 3.6, 4.0)}); cc = int((P.kind == "community centre").sum()); rng = np.random.default_rng(4)
    for g in (.25, .5, 1.0): r[f"more_{int(g*100)}"] = float(np.mean([f(np.minimum(d0, R.nearest(G, (q := rng.choice(nd, int(cc * g), replace=False)), np.full(len(q), 10.0))[nd]), R.OLD * 10) for _ in range(12)]))
    A = gpd.read_file(f"areas_{key}.gpkg"); parks = A[(A.kind == "park") & (A.area >= 20000)]; pts = gpd.GeoDataFrame({"i": np.flatnonzero(main)}, geometry=gpd.points_from_xy(x[main], y[main]), crs=27700); pn = gpd.sjoin(pts, gpd.GeoDataFrame(geometry=parks.buffer(15), crs=27700), predicate="within").i.unique(); dg = R.nearest(G, pn, np.full(len(pn), 1.0))[nd]
    al = R.nearest(G, pl.node.values, pl.off.values)[nd]; L = R.OLD * 10; r.update(park=f(dg, L), park_and_building=f(np.maximum(dg, d0), L), neither=1 - f(np.minimum(dg, d0), L), neither_all=1 - f(np.minimum(dg, al), L), parks=len(parks)); res[key] = r; print(key, {k: (round(v, 3) if not isinstance(v, dict) else {a: round(b, 3) for a, b in v.items()}) for k, v in r.items()})
out["reach"] = res
# 3. Protected hours for each unit of electricity
T = mod("th", "05_thermal.py"); d = T.weather(); To = d.temperature_2m.values; hr = d.index.hour.values; I = T.solar_vertical(d, 270); dm = pd.Series(To, d.index).resample("D").max(); hot = set(dm[dm >= 27].index); on = np.array([(t.normalize() in hot) and 10 <= t.hour < 22 for t in d.index]); occ = np.ones(len(d), bool); T.RNG = np.random.default_rng(12); H = int(on.sum()); E = {k: [] for k in ("own", "own_shade", "shared", "shared_shade")}
for _ in range(110):
    cop = T.RNG.uniform(2.8, 4.2); a, b = T.draw("flat"), T.draw("lounge")
    for n, p, m, o in (("own", a, "open", occ), ("own_shade", a, "shade", occ), ("shared", b, "open", on), ("shared_shade", b, "shade", on)): E[n].append(T.simulate(To, I, o, p, m, on, hr=hr)[1].sum() / 1000 / cop / (20 if "shared" in n else 1))
E = {k: np.array(v) for k, v in E.items()}; q = lambda v: [round(float(z), 1) for z in np.percentile(v, [10, 50, 90])]; out["energy"] = dict(hours=H, kwh={k: q(v) for k, v in E.items()}, hours_per_kwh={k: q(H / v) for k, v in E.items()}, saving={k: q(100 * (1 - E[k] / E["own"])) for k in ("own_shade", "shared", "shared_shade")}); print(json.dumps(out["energy"]))
json.dump(out, open("review_checks.json", "w"), indent=1)
