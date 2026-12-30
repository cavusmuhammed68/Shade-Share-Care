"""How many older people can walk to a possible cool place?

Walking distances follow the street network, at an older adult's pace (3.28 km/h;
Mombelli et al. 2026) and at the usual planning pace (4.8 km/h).
"""
import sys, json, numpy as np, pandas as pd, geopandas as gpd
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree
RNG = np.random.default_rng(2026); OLD, STD = 3280 / 60, 4800 / 60      # metres per minute
KINDS = ["library", "community centre", "leisure centre", "place of worship"]
A65 = ["Aged 65 to 69 years", "Aged 70 to 74 years", "Aged 75 to 79 years", "Aged 80 to 84 years", "Aged 85 years and over"]

def load_city(key):
    net = np.load(f"net_{key}.npz"); x, y, e, L = net["x"], net["y"], net["e"], net["L"]; n = len(x)
    G = csr_matrix((np.r_[L, L], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n))
    _, lab = connected_components(G, directed=False); main = lab == np.bincount(lab).argmax()
    oa = gpd.read_file(f"oa_{key}.gpkg")[["OA21CD", "LSOA21CD", "LSOA21NM", "geometry"]]
    age = pd.read_csv("census/census2021-ts007a-oa.csv"); age.columns = [c.replace("Age: ", "") for c in age.columns]
    age["p65"] = age[A65].sum(axis=1); age["p75"] = age[A65[2:]].sum(axis=1); age["p85"] = age[A65[4]]
    hh = pd.read_csv("census/census2021-ts003-oa.csv"); c = [k for k in hh.columns if "One person household: Aged 66" in k][0]
    oa = oa.merge(age[["geography code", "Total", "p65", "p75", "p85"]], left_on="OA21CD", right_on="geography code").merge(
        hh[["geography code", c]].rename(columns={c: "alone66"}), on="geography code").drop(columns="geography code")
    return x, y, G, main, net["residential"], oa

def demand_points(x, y, main, res, oa, k=8):
    """Up to k street points per output area stand for where its residents live."""
    use = np.flatnonzero(main & res); pts = gpd.GeoDataFrame({"node": use}, geometry=gpd.points_from_xy(x[use], y[use]), crs=27700)
    j = gpd.sjoin(pts, oa[["OA21CD", "geometry"]], predicate="within")
    d = j.groupby("OA21CD").node.apply(lambda s: RNG.choice(s.values, min(k, len(s)), replace=False)).explode().astype(int).reset_index()
    miss = oa[~oa.OA21CD.isin(d.OA21CD)]; m = np.flatnonzero(main); t = cKDTree(np.c_[x[m], y[m]])
    if len(miss):
        c = miss.geometry.representative_point(); _, i = t.query(np.c_[c.x, c.y]); d = pd.concat([d, pd.DataFrame({"OA21CD": miss.OA21CD.values, "node": m[i]})])
    d["share"] = 1 / d.groupby("OA21CD").node.transform("size")
    return d.merge(oa.drop(columns="geometry"), on="OA21CD")

def snap(places, x, y, main):
    m = np.flatnonzero(main); dist, i = cKDTree(np.c_[x[m], y[m]]).query(np.c_[places.geometry.x, places.geometry.y]); return m[i], dist

def nearest(G, src, off):
    """Shortest network distance from every node to the closest source."""
    if len(src) == 0: return np.full(G.shape[0], np.inf)
    n = G.shape[0]; H = csr_matrix((np.r_[G.tocoo().data, np.maximum(off, .1)], (np.r_[G.tocoo().row, np.full(len(src), n)], np.r_[G.tocoo().col, src])), shape=(n + 1, n + 1))
    return dijkstra(H, directed=True, indices=n, limit=4000)[:n]

if __name__ == "__main__":
    out = {}
    for key in sys.argv[1:]:
        x, y, G, main, res, oa = load_city(key); dp = demand_points(x, y, main, res, oa)
        pl = gpd.read_file(f"places_{key}.gpkg"); node, off = snap(pl, x, y, main); pl["node"], pl["off"] = node, off; pl = pl[pl.off < 250]
        w65 = dp.share * dp.p65; wal = dp.share * dp.alone66; rows = []
        sets = {k: pl.kind == k for k in KINDS}; sets["library or community centre"] = pl.kind.isin(KINDS[:2]); sets["any of the four"] = pl.kind.isin(KINDS)
        for nm, s in sets.items():
            d = nearest(G, pl.node[s].values, pl.off[s].values)[dp.node.values]
            r = dict(kind=nm, places=int(s.sum()), median_m=float(np.median(np.repeat(d, 1))))
            for t in (5, 10, 15, 20): r[f"old{t}"] = float((w65 * (d <= OLD * t)).sum() / w65.sum()); r[f"std{t}"] = float((w65 * (d <= STD * t)).sum() / w65.sum())
            r["alone10"] = float((wal * (d <= OLD * 10)).sum() / wal.sum()); rows.append(r); dp["d_" + nm.replace(" ", "_")] = d
        T = pd.DataFrame(rows); print(key, "65+", int(oa.p65.sum()), "alone66+", int(oa.alone66.sum()), "OAs", len(oa), "points", len(dp)); print(T.round(3).to_string())
        out[key] = dict(p65=int(oa.p65.sum()), alone66=int(oa.alone66.sum()), table=rows); dp.to_parquet(f"demand_{key}.parquet"); pl.to_file(f"placesn_{key}.gpkg", driver="GPKG")
    json.dump(out, open("reach_summary.json", "w"), indent=1)
