import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
import numpy as np, matplotlib.pyplot as plt; from matplotlib.patches import FancyBboxPatch; from matplotlib.lines import Line2D
from fig_style import *
WP = [("WP1  Reach and heat", NOON, [("T1.1 Reach maps", 1, 9, [("D1.1", 3)]), ("T1.2 Recruit 24 areas, 480 people", 1, 9, [("D1.2", 9)]), ("T1.3 Baseline summer", 6, 11, [("D1.3", 11)]), ("T1.4 Final maps", 31, 34, [("D1.4", 34)])]),
      ("WP2  Places and routes", LEAF, [("T2.1 Co-design groups", 3, 12, [("D2.1", 12)]), ("T2.2 Shade, cooling, fresh air", 9, 16, [("D2.2", 16)]), ("T2.3 Green walks and refuges", 6, 16, [])]),
      ("WP3  The trial", PURPLE, [("T3.1 Ethics, protocol, registration", 1, 10, [("D3.1", 10)]), ("T3.2 Trial summers", (17, 21), (29, 33), []), ("T3.3 Care at home", 9, 33, []), ("T3.4 Interviews, safety review", (21, 23), (33, 34), [("D3.2", 23), ("D3.3", 34)])]),
      ("WP4  City choices", SHADE, [("T4.1 Cost, energy and carbon", 6, 26, [("D4.1", 26)]), ("T4.2 FairReach siting model", 13, 34, [("D4.2", 34)])]),
      ("WP5  Exchange and uptake", INK, [("T5.1 Governance, UK–China visits", 1, 36, []), ("T5.2 Guide, standard, training", 20, 36, [("D5.1", 26), ("D5.2", 36)])])]
n = sum(len(w[2]) for w in WP) + len(WP) * .55; f = plt.figure(figsize=(17 * CM, 8.6 * CM)); a = f.add_axes([.285, .075, .672, .85]); y = 0; Y = []
for s, e, t in ((6, 9, "baseline"), (17, 21, "trial summer 1"), (29, 33, "trial summer 2")): a.axvspan(s - 1, e, color="#FFF1C7", lw=0, zorder=0); a.text((s - 1 + e) / 2, -1.18, t, ha="center", fontsize=6.6, color="#9A6B00", fontweight="bold")
def bar(s, e, y, c): a.add_patch(FancyBboxPatch((s - 1 + .12, y - .27), e - s + 1 - .24, .54, boxstyle="round,pad=0,rounding_size=.22", facecolor=c, alpha=.88, lw=0, zorder=3, mutation_aspect=.9))
for w, c, ts in WP:
    top = y; f.text(0, 0, ""); a.text(-14.3, y - .02, w, fontsize=7.7, fontweight="bold", color=c, va="center"); y += .82
    for t, s, e, D in ts:
        a.text(-13.6, y, t, fontsize=6.9, va="center")
        if isinstance(s, tuple): bar(*s, y, c); bar(*e, y, c)
        else: bar(s, e, y, c)
        for d, m in D: a.scatter([m], [y], marker="v", s=26, color="white", edgecolor=INK, lw=.8, zorder=5, clip_on=False); a.text(m + .55, y - .02, d, fontsize=6.3, va="center", fontweight="bold", zorder=6, color="white" if d in ("D1.1", "D5.1") else INK, clip_on=False)
        y += .82
    y += .22; a.axhline(y - .52, color=MIST, lw=.6, xmin=-.405, clip_on=False)
for g, m in (("Gate 1", 6), ("Gate 2", 16), ("Gate 3", 23)): a.plot([m, m], [-.75, y - .35], color=ALERT, lw=.9, ls=(0, (3, 2)), zorder=2); a.scatter([m], [y - .35], marker="D", s=26, color=ALERT, zorder=6, clip_on=False); a.text(m + .6, y - .32, g, fontsize=6.8, color=ALERT, fontweight="bold", va="center")
a.set_xlim(0, 36.6); a.set_ylim(y - .1, -1.55); a.set_yticks([]); a.spines["left"].set_visible(False); a.spines["bottom"].set_visible(False); a.xaxis.tick_top(); a.set_xticks([0, 6, 12, 18, 24, 30, 36], ["Jan 2028", "Jul", "Jan 2029", "Jul", "Jan 2030", "Jul", "Jan 2031"], fontsize=6.9); a.tick_params(axis="x", length=0, pad=1)
for k in range(0, 37, 6): a.axvline(k, color="#C9CFD9", lw=.5, zorder=1)
f.legend(handles=[Line2D([], [], marker="v", color="none", markerfacecolor="white", markeredgecolor=INK, markersize=5, label="deliverable"), Line2D([], [], marker="D", color="none", markerfacecolor=ALERT, markeredgecolor=ALERT, markersize=4.5, label="decision gate")], loc="lower left", bbox_to_anchor=(.0, .0), ncol=2, fontsize=6.8, handletextpad=.1, columnspacing=1)
save(f, "fig5_plan")
