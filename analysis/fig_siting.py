import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
import json, numpy as np, pandas as pd, geopandas as gpd, matplotlib.pyplot as plt, importlib.util
from matplotlib.colors import LinearSegmentedColormap, Normalize; from matplotlib.lines import Line2D; from shapely import linestrings, union_all
from fig_style import *
def mod(n, f): s = importlib.util.spec_from_file_location(n, HERE / f); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
R = mod("reach", "02_reach.py"); O = mod("opt", "03_optimise.py")
ward = pd.read_csv("lsoa_ward.csv").drop_duplicates("LSOA21CD").set_index("LSOA21CD"); picks = {}
def two(key, p, rho):
    pl = gpd.read_file(f"sites_{key}.gpkg"); dp = pd.read_parquet(f"dp4_{key}.parquet"); P = np.load(f"cover_{key}.npz")["P"]; w = (dp.share * dp.p65).values; g = dp.LSOA21CD.map(ward.WD24NM).values
    A, za = O.solve(P, w, len(pl), p, gap=.002); B, zb = O.solve(P, w, len(pl), p, g, rho, gap=.004); tot = pd.Series(w).groupby(g).sum(); sh = lambda z: (pd.Series(w * z).groupby(g).sum() / tot * 100)
    picks[key] = dict(p=p, rho=rho, best=A.tolist(), fair=B.tolist(), reach_best=float(w[za].sum() / w.sum()), reach_fair=float(w[zb].sum() / w.sum())); print(key, picks[key]["reach_best"], picks[key]["reach_fair"], "shared sites", len(set(A) & set(B)), "wards under 5%:", int((sh(za) < 5).sum()), int((sh(zb) < 5).sum())); return pl, A, B, sh(za), sh(zb)
pl, A, B, sa, sb = two("bham", 60, .10); two("ncl", 25, .16); json.dump(picks, open("picks.json", "w"))
OPT = json.load(open("optimise.json"))                                  # keep the better of the two solver runs in every figure
for k, v in picks.items():
    for q in OPT[k]["fair"]:
        if abs(q["rho"] - v["rho"]) < 1e-9: q["reach"] = max(q["reach"], v["reach_fair"])
json.dump(OPT, open("optimise.json", "w"), indent=1)
x, y, G, main, res, oa = R.load_city("bham"); city = gpd.read_file("city_bham.gpkg"); u = city.geometry.iloc[0]; E = np.load("net_bham.npz")["e"]
def area(ix):
    d = R.nearest(G, pl.node.values[ix], pl.off.values[ix]); k = (d[E[:, 0]] <= R.OLD * 10) & (d[E[:, 1]] <= R.OLD * 10); L = linestrings(np.stack([np.c_[x[E[k, 0]], y[E[k, 0]]], np.c_[x[E[k, 1]], y[E[k, 1]]]], axis=1)); return gpd.GeoSeries([union_all(gpd.GeoSeries(L).buffer(38, quad_segs=2).values).buffer(18).buffer(-14)], crs=27700).clip(u.buffer(50))
oa["dens"] = oa.p65 / (oa.area / 1e4); den = LinearSegmentedColormap.from_list("d", ["#F6F7FA", "#DADFEA", "#A9B3C9", "#6F7C9C"]); W = gpd.read_file("lsoa21_bham.gpkg"); W["w"] = W.LSOA21CD.map(ward.WD24NM); W = W.dissolve("w")
f = plt.figure(figsize=(17 * CM, 8.1 * CM)); T0 = .935
def head(X, t, s, q=""): f.text(X, T0, t, fontsize=9.2, fontweight="bold", color=PURPLE); f.text(X + .018, T0, s, fontsize=8.2, fontweight="bold"); f.text(X + .018, T0 - .045, q, fontsize=6.9, color=GREY)
def draw(ax, ix, col, other):
    oa.plot(ax=ax, column="dens", cmap=den, norm=Normalize(0, 16), linewidth=0); W.boundary.plot(ax=ax, color="white", linewidth=.5); a = area(ix); a.plot(ax=ax, facecolor=col, alpha=.55, linewidth=0)
    same = [i for i in ix if i in other]; new = [i for i in ix if i not in other]; q = pl.geometry; ax.scatter(q.x.values[same], q.y.values[same], s=9, color=INK, lw=0, zorder=5); ax.scatter(q.x.values[new], q.y.values[new], s=15, color=col, edgecolor=INK, lw=.7, zorder=6)
    city.boundary.plot(ax=ax, color=INK, linewidth=.6); ax.set_axis_off(); b = u.bounds; ax.set_xlim(b[0] - 200, b[2] + 200); ax.set_ylim(b[1] - 200, b[3] + 200); ax.set_aspect("equal")
a = f.add_axes([.0, .0, .315, .88]); draw(a, A, SHADE, set(B)); head(.004, "a", "Reach the most people", f"60 places, {100*picks['bham']['reach_best']:.1f}% of people aged 65+")
b = f.add_axes([.318, .0, .315, .88]); draw(b, B, NOON, set(A)); head(.322, "b", "Leave no ward behind", f"60 places, {100*picks['bham']['reach_fair']:.1f}% of people aged 65+")
c = f.add_axes([.71, .13, .28, .69]); head(.655, "c", "Birmingham’s 69 wards", "% of people aged 65+ reached, lowest to highest")
i = np.arange(1, len(sa) + 1); va, vb = np.sort(sa.values), np.sort(sb.values); c.fill_between(i, va, vb, where=vb > va, color=NOON, alpha=.18, lw=0); c.plot(i, va, color=SHADE, lw=1.7); c.plot(i, vb, color=NOON, lw=1.7); c.set_xlim(1, 69); c.set_ylim(0, max(va.max(), vb.max()) * 1.04); c.set_xticks([1, 23, 46, 69]); c.set_xlabel("wards, in order", fontsize=7, labelpad=1); c.grid(axis="y", color=MIST, lw=.6); c.set_axisbelow(True)
n0 = int((sa < 5).sum()); c.annotate(f"{n0} wards below 5%", (n0 * .6, 2.2), (15, 36), fontsize=7, color=SHADE, fontweight="bold", arrowprops=dict(arrowstyle="-", color=SHADE, lw=.7)); c.text(24, 47, "reach the most people", fontsize=7, color=SHADE, fontweight="bold") if False else None
c.legend(handles=[Line2D([], [], color=SHADE, lw=1.7, label="reach the most people"), Line2D([], [], color=NOON, lw=1.7, label="leave no ward behind")], loc="upper left", fontsize=7, handlelength=1.4, bbox_to_anchor=(0, 1.02))
f.legend(handles=[Line2D([], [], marker="o", color="none", markerfacecolor=INK, markeredgewidth=0, markersize=3.4, label="chosen in both"), Line2D([], [], marker="o", color="none", markerfacecolor="white", markeredgecolor=INK, markersize=4, label="only in this plan")], loc="lower left", bbox_to_anchor=(.195, -.005), fontsize=6.7, handletextpad=.1, labelspacing=.25)
save(f, "fig6_siting")
