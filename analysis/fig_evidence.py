import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
import json, numpy as np, pandas as pd, geopandas as gpd, matplotlib.pyplot as plt, importlib.util
from matplotlib.colors import LinearSegmentedColormap, Normalize; from matplotlib.lines import Line2D; from matplotlib.patches import Patch, Rectangle; from shapely.geometry import LineString
from shapely import linestrings, union_all, box
from fig_style import *
spec = importlib.util.spec_from_file_location("reach", HERE / "02_reach.py"); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
S = json.load(open("reach_summary.json")); key = "bham"; PK = json.load(open("review_checks.json"))["park_pace"]
for k in PK: S[k]["table"].append(dict(kind="park", old10=PK[k]["old"], std10=PK[k]["std"]))
x, y, G, main, res, oa = R.load_city(key); pl = gpd.read_file(f"placesn_{key}.gpkg"); city = gpd.read_file(f"city_{key}.gpkg"); u = city.geometry.iloc[0]
sel = pl[pl.kind.isin(["library", "community centre"]) & pl.within(u.buffer(200))]
def area(src, off, lim):
    d = R.nearest(G, src, off); e = np.load(f"net_{key}.npz")["e"]; k = (d[e[:, 0]] <= lim) & (d[e[:, 1]] <= lim); L = linestrings(np.stack([np.c_[x[e[k, 0]], y[e[k, 0]]], np.c_[x[e[k, 1]], y[e[k, 1]]]], axis=1)); return union_all(gpd.GeoSeries(L).buffer(38, quad_segs=2).values).buffer(18).buffer(-14)
reach = gpd.GeoSeries([area(sel.node.values, sel.off.values, R.OLD * 10)], crs=27700).clip(u.buffer(60)); reach.to_file("reach_bham.gpkg", driver="GPKG")
ls = gpd.read_file("lsoashp/lsoashp.shp"); c = [k for k in ls.columns if "11CD" in k.upper()][0]; ls = ls.rename(columns={c: "LSOA11CD"}).to_crs(27700)
d = pd.read_csv("hw/output/lsoa_age_study_period.csv.gz"); d = d[(d.LAD11NM == "Birmingham") & d.agegr.str.contains("all", case=False)]; ls = ls.merge(d[["LSOA11CD", "excess_deaths_per_million", "estimate"]], on="LSOA11CD"); print(len(ls), ls.estimate.sum(), ls.excess_deaths_per_million.describe().round(0).to_dict())
heat = LinearSegmentedColormap.from_list("heat", ["#FFF6DC", "#FFDD7A", "#FBA94A", "#E8612C", "#A81327"])
f = plt.figure(figsize=(17 * CM, 8.3 * CM)); T0 = .925
def head(x, t, s): f.text(x, T0, t, fontsize=9.2, fontweight="bold", color=PURPLE, va="baseline"); f.text(x + .017, T0, s, fontsize=8.2, fontweight="bold", va="baseline")
a = f.add_axes([.012, .1, .2, .76]); yr, v = ["2022", "2023", "2024", "2025", "2026"], [2985, 2295, 1311, 1504, 5258]
b = a.bar(yr, v, color=["#C5CBD6"] * 4 + [ALERT], width=.72); [a.text(i, q + 90, f"{q:,}", ha="center", fontsize=6.9, fontweight="bold" if i == 4 else "normal") for i, q in enumerate(v)]
a.set_ylim(0, 5900); a.set_yticks([]); a.spines["left"].set_visible(False); a.tick_params(axis="x", length=0, labelsize=6.8); head(.012, "a", "Heat deaths, England")
m = f.add_axes([.232, .035, .345, .875]); n = Normalize(60, 330)
ls.plot(ax=m, column="excess_deaths_per_million", cmap=heat, norm=n, linewidth=.12, edgecolor="white")
gpd.read_file("areas_bham.gpkg").query("kind=='park'").plot(ax=m, color="#DDEBD8", alpha=.8, linewidth=0)
L = gpd.read_file("lines_bham.gpkg"); L[(L.kind == "road") & (L["rank"] <= 1)].plot(ax=m, color="white", linewidth=.7, alpha=.9); L[(L.kind == "road") & (L["rank"] == 2)].plot(ax=m, color="white", linewidth=.35, alpha=.8)
reach.plot(ax=m, facecolor=SHADE, alpha=.74, linewidth=0); reach.boundary.plot(ax=m, color="white", linewidth=.55)
city.boundary.plot(ax=m, color=INK, linewidth=.6); m.set_axis_off(); m.set_aspect("equal"); b0 = u.bounds; m.set_xlim(b0[0] - 200, b0[2] + 200); m.set_ylim(b0[1] - 200, b0[3] + 200)
x0, y0 = b0[2] - 6900, b0[1] + 250; m.plot([x0, x0 + 5000], [y0, y0], color=INK, lw=1.1, solid_capstyle="butt"); m.text(x0 + 2500, y0 + 220, "5 km", ha="center", fontsize=6.6, fontweight="bold")
head(.232, "b", "Birmingham, summer 2026")
cx = f.add_axes([.238, .655, .0125, .13]); cb = f.colorbar(plt.cm.ScalarMappable(norm=n, cmap=heat), cax=cx, ticks=[100, 200, 300]); cb.outline.set_linewidth(0); cb.ax.tick_params(labelsize=6.3, length=1.5, pad=1.5); cx.set_title("Heat deaths\nper million", fontsize=6.3, fontweight="normal", loc="left", pad=3, x=-.4)
m.add_patch(Rectangle((b0[2] - 6900, b0[1] + 2500), 800, 560, facecolor=SHADE, alpha=.72, lw=0)); m.text(b0[2] - 5850, b0[1] + 2780, "Ten-minute walk\nto a library or\ncommunity centre", fontsize=6.6, va="center", linespacing=1.15)
z = f.add_axes([.772, .125, .222, .745]); rows = [("Library", "library"), ("Community centre", "community centre"), ("Leisure centre", "leisure centre"), ("Place of worship", "place of worship"), ("Library or community centre", "library or community centre"), ("Any of the four", "any of the four"), ("Park, 2 hectares or more", "park")]
yy = 0; ticks, labs = [], []
for cn, k in (("Birmingham", "bham"), ("Newcastle upon Tyne", "ncl")):
    T = {r["kind"]: r for r in S[k]["table"]}; z.text(0, yy - .15, cn, fontsize=7.6, fontweight="bold", va="center"); yy += .95
    for lab, kk in rows[4:] if k == "ncl" else rows[:1] + rows[1:]:
        o, s = 100 * T[kk]["old10"], 100 * T[kk]["std10"]; hot = kk in ("library or community centre", "any of the four", "park"); C0 = LEAF if kk == "park" else SHADE
        z.plot([o, s], [yy, yy], color="#C5CBD6", lw=2.6 if hot else 1.6, solid_capstyle="round", zorder=1); z.scatter([s], [yy], s=22 if hot else 15, facecolor="white", edgecolor=GREY, linewidth=.9, zorder=2); z.scatter([o], [yy], s=30 if hot else 17, color=C0, zorder=3)
        z.text(o - (4.4 if hot else 3.4), yy, f"{o:.0f}", ha="right", va="center", fontsize=6.9, fontweight="bold" if hot else "normal", color=C0); z.text(s + (4.2 if hot else 3.4), yy, f"{s:.0f}", ha="left", va="center", fontsize=6.9, color=GREY); ticks.append(yy); labs.append(lab); yy += 1
    yy += .35
z.set_yticks(ticks, labs, fontsize=7); z.tick_params(axis="y", length=0, pad=2); z.set_ylim(yy + .15, -.75); z.set_xlim(-10, 108); z.set_xticks([0, 25, 50, 75], ["0", "25", "50", "75%"]); z.spines["left"].set_visible(False); z.grid(axis="x", color=MIST, lw=.6); z.set_axisbelow(True)
head(.602, "c", "People aged 65+ within a ten-minute walk")
z.legend(handles=[Line2D([], [], marker="o", color="none", markerfacecolor=SHADE, markeredgecolor=SHADE, markersize=4.6, label="older person's pace"), Line2D([], [], marker="o", color="none", markerfacecolor="white", markeredgecolor=GREY, markersize=4.2, label="planning pace")], loc="upper left", bbox_to_anchor=(-.78, -.055), ncol=2, handletextpad=.1, columnspacing=1.2, fontsize=6.7)
save(f, "fig2_evidence")
