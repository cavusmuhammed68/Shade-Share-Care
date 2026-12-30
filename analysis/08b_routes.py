"""Real walking routes, drawn as moving people on the website's live map."""
import json, sys, numpy as np, pandas as pd, geopandas as gpd, importlib.util
from pathlib import Path
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from shapely.geometry import LineString
from pyproj import Transformer
HERE = Path(__file__).resolve().parent; s = importlib.util.spec_from_file_location("reach", HERE / "02_reach.py"); R = importlib.util.module_from_spec(s); s.loader.exec_module(R)
TR = Transformer.from_crs(27700, 4326, always_xy=True)
def routes(key, sel, limit, cap):
    x, y, G, main, res, oa = R.load_city(key); pl = gpd.read_file(f"sites_{key}.gpkg"); dp = pd.read_parquet(f"dp4_{key}.parquet"); n = G.shape[0]; ix = np.flatnonzero(sel(pl)); C = G.tocoo()
    H = csr_matrix((np.r_[C.data, np.maximum(pl.off.values[ix], .1)], (np.r_[C.row, np.full(len(ix), n)], np.r_[C.col, pl.node.values[ix]])), shape=(n + 1, n + 1)); d, pre = dijkstra(H, directed=True, indices=n, limit=limit, return_predecessors=True)
    node = dp.node.values; ok = np.flatnonzero((d[node] <= limit) & (dp.share * dp.p65 > 1)); rng = np.random.default_rng(3)
    if len(ok) > cap: ok = rng.choice(ok, cap, replace=False)
    out = []
    for i in ok:
        p, k = [], node[i]
        while k != n and k >= 0: p.append((x[k], y[k])); k = pre[k]
        if len(p) < 2: continue
        c = np.array(LineString(p).simplify(3).coords); lo, la = TR.transform(c[:, 0], c[:, 1]); q = np.c_[np.round(lo * 1e5), np.round(la * 1e5)].astype(int); out.append([int(round(d[node[i]])), *np.r_[q[:1], np.diff(q, axis=0)].ravel().tolist()])
    return out
out = dict(birmingham=dict(libs=routes("bham", lambda p: p.kind.isin(["library", "community centre"]).values, 547, 1500))); print({k: len(v["libs"]) for k, v in out.items()})
f = HERE.parent / "assets/data/routes.json"; json.dump(out, open(f, "w"), separators=(",", ":")); print("bytes", f.stat().st_size)
