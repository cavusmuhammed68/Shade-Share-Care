"""Where should a limited number of refuges open?  Maximal covering location problem.

max  sum_i w_i z_i   s.t.  z_i <= sum_{j reaches i} x_j,  sum_j x_j = p
fair version adds, for each ward k:  sum_{i in k} w_i z_i >= rho * sum_{i in k} w_i
"""
import sys, json, numpy as np, pandas as pd, geopandas as gpd, importlib.util
from scipy.sparse import csr_matrix, coo_matrix, vstack, hstack, eye
from scipy.sparse.csgraph import dijkstra
from scipy.optimize import milp, LinearConstraint, Bounds
spec = importlib.util.spec_from_file_location("reach", __file__.replace("03_optimise", "02_reach")); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
LAD = {"bham": "E08000025", "ncl": "E08000021"}

def heat_weights(oa):
    """Modelled heat deaths in summer 2026 (Chen et al. 2026), moved to 2021 output areas by age."""
    d = pd.read_csv("hw/output/lsoa_age_study_period.csv.gz"); d = d[d.LAD11CD.isin(LAD.values())]
    r = d.pivot_table(index="LSOA11CD", columns="agegr", values="excess_deaths_per_million") / 1e6
    all_ = d[d.agegr.str.contains("all", case=False)].set_index("LSOA11CD")
    s = gpd.read_file("lsoashp/lsoashp.shp"); c = [k for k in s.columns if "11CD" in k.upper()][0]; s = s.rename(columns={c: "LSOA11CD"}).to_crs(27700)
    pt = oa.copy(); pt["geometry"] = pt.geometry.representative_point(); j = gpd.sjoin(pt, s[["LSOA11CD", "geometry"]], how="left", predicate="within").drop_duplicates("OA21CD").set_index("OA21CD")
    age = pd.read_csv("census/census2021-ts007a-oa.csv").set_index("geography code"); g = lambda ks: age.loc[j.index, ["Age: " + k for k in ks]].sum(axis=1).values
    m = j.LSOA11CD.map
    hd = np.nan_to_num(g(R.A65[:2]) * m(r["age6574"]).values) + np.nan_to_num(g(R.A65[2:4]) * m(r["age7584"]).values) + np.nan_to_num(g(R.A65[4:]) * m(r[[k for k in r.columns if "85" in k][0]]).values)
    return pd.DataFrame({"OA21CD": j.index, "LSOA11CD": j.LSOA11CD.values, "hd65": np.maximum(hd, 0)})

def cover(key, k=4, minutes=10):
    x, y, G, main, res, oa = R.load_city(key); oa = oa.merge(heat_weights(oa), on="OA21CD"); R.RNG = np.random.default_rng(1); dp = R.demand_points(x, y, main, res, oa, k)
    pl = gpd.read_file(f"placesn_{key}.gpkg"); inside = pl.within(oa.geometry.union_all().buffer(300)); pl = pl[inside].reset_index(drop=True)
    lim = R.OLD * minutes; rows = []
    for a in range(0, len(pl), 100):
        D = dijkstra(G, directed=False, indices=pl.node.values[a:a + 100], limit=lim)[:, dp.node.values] + pl.off.values[a:a + 100, None]; r, c = np.nonzero(D <= lim); rows.append(np.c_[r + a, c, D[r, c]])
    P = np.vstack(rows); return pl, dp, P, oa

def solve(P, w, ns, p, groups=None, rho=0, gap=0.004, tl=120):
    ni = len(w); A1 = hstack([csr_matrix((-np.ones(len(P)), (P[:, 1].astype(int), P[:, 0].astype(int))), shape=(ni, ns)), eye(ni)]).tocsr(); cons = [LinearConstraint(A1, -np.inf, 0), LinearConstraint(csr_matrix(np.r_[np.ones(ns), np.zeros(ni)]), p, p)]
    if groups is not None and rho > 0:
        u, gi = np.unique(groups, return_inverse=True); tot = np.bincount(gi, w); cons.append(LinearConstraint(hstack([csr_matrix((len(u), ns)), csr_matrix((w, (gi, np.arange(ni))), shape=(len(u), ni))]).tocsr(), rho * tot, np.inf))
    r = milp(np.r_[np.zeros(ns), -w], constraints=cons, integrality=np.r_[np.ones(ns), np.zeros(ni)], bounds=Bounds(0, 1), options=dict(mip_rel_gap=gap, time_limit=tl))
    if r.x is None: return None
    xs = np.flatnonzero(r.x[:ns] > .5); z = np.zeros(ni, bool); z[P[np.isin(P[:, 0], xs), 1].astype(int)] = True; return xs, z

if __name__ == "__main__":
    ward = pd.read_csv("lsoa_ward.csv").drop_duplicates("LSOA21CD").set_index("LSOA21CD"); res = {}
    for key, ps, pf in (("bham", [10, 20, 30, 40, 60, 80, 103, 125, 150, 200, 250, 300, 400], 60), ("ncl", [5, 10, 15, 20, 30, 40, 50, 60, 73, 90, 120, 160], 25)):
        pl, dp, P, oa = cover(key); ns = len(pl); w = (dp.share * dp.p65).values; h = (dp.share * dp.hd65).values; g = dp.LSOA21CD.map(ward.WD24NM).values
        print(key, "sites", ns, "points", len(dp), "pairs", len(P), "65+", round(w.sum()), "heat deaths 65+", round(h.sum(), 1), "wards", len(set(g)))
        # greedy order, used for the interactive map
        S = csr_matrix((np.ones(len(P)), (P[:, 0].astype(int), P[:, 1].astype(int))), shape=(ns, len(w))); left = w.copy(); order = []; cum = []
        for _ in range(min(ns, 400)):
            gain = S @ left; b = int(gain.argmax())
            if gain[b] < 1: break
            order.append(b); left[S[b].indices] = 0; cum.append(1 - left.sum() / w.sum())
        curve = [];
        for p in ps:
            xs, z = solve(P, w, ns, p); curve.append(dict(p=p, reach=float(w[z].sum() / w.sum()), heat=float(h[z].sum() / h.sum()), greedy=float(cum[min(p, len(cum)) - 1]))); print(p, {k: round(v, 3) for k, v in curve[-1].items()})
        base = {}
        for nm, ks in (("libraries", ["library"]), ("libraries and community centres", ["library", "community centre"]), ("all four kinds", R.KINDS)):
            s = np.flatnonzero(pl.kind.isin(ks)); z = np.zeros(len(w), bool); z[P[np.isin(P[:, 0], s), 1].astype(int)] = True; base[nm] = dict(p=len(s), reach=float(w[z].sum() / w.sum()), heat=float(h[z].sum() / h.sum()))
        print(base); fair = []
        tot = pd.Series(w).groupby(g).sum()
        for rho in (0, .02, .04, .06, .08, .1, .12, .14, .16, .18, .2, .22):
            r = solve(P, w, ns, pf, g, rho, gap=0.006, tl=90)
            if r is None: print("rho", rho, "infeasible"); break
            z = r[1]; sh = pd.Series(w * z).groupby(g).sum() / tot; fair.append(dict(rho=rho, reach=float(w[z].sum() / w.sum()), worst=float(sh.min()), p10=float(sh.quantile(.1)))); print(fair[-1])
        res[key] = dict(sites=ns, curve=curve, base=base, fair=fair, fair_p=pf, order=order, greedy=cum, kinds=pl.kind.value_counts().to_dict(), heat65=float(h.sum()))
        np.savez_compressed(f"cover_{key}.npz", P=P); dp.to_parquet(f"dp4_{key}.parquet"); pl.to_file(f"sites_{key}.gpkg", driver="GPKG"); oa.to_file(f"oaw_{key}.gpkg", driver="GPKG")
    json.dump(res, open("optimise.json", "w"), indent=1)
