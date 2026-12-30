import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
import json, numpy as np, pandas as pd, matplotlib.pyplot as plt, matplotlib.dates as md
from fig_style import *
H = pd.read_csv("hours26.csv"); O = json.load(open("optimise.json")); T = json.load(open("thermal.json")); P = json.load(open("power.json")); Q = json.load(open("sharing.json"))
f = plt.figure(figsize=(17 * CM, 11.6 * CM)); W, HH = .25, .335; X = [.06, .391, .722]; Y = [.585, .085]
def panel(i, t, s):
    a = f.add_axes([X[i % 3], Y[i // 3], W, HH]); f.text(X[i % 3] - .045, Y[i // 3] + HH + .043, "abcdef"[i], fontsize=9.4, fontweight="bold", color=PURPLE); f.text(X[i % 3] - .024, Y[i // 3] + HH + .043, t, fontsize=8.1, fontweight="bold"); f.text(X[i % 3] - .024, Y[i // 3] + HH + .012, s, fontsize=6.7, color=GREY); return a
# a climate
a = panel(0, "Three climates", "hours above 26°C, May to September"); C = [("Nantong", ALERT), ("Birmingham", NOON), ("Newcastle upon Tyne", SHADE)]
for c, k in C: h = H[H.city == c]; a.plot(h.y, h.h26 + 1, color=k, lw=1.1, marker="o", ms=1.7)
a.set_yscale("log"); a.set_yticks([1, 11, 101, 1001], ["0", "10", "100", "1,000"]); a.minorticks_off(); a.set_ylim(.8, 5200); a.set_xlim(1990, 2027); a.set_xticks([1991, 2000, 2010, 2020, 2026], ["1991", "2000", "2010", "2020", "2026"])
a.text(1991, 2650, "Nantong", color=ALERT, fontsize=7, fontweight="bold"); a.text(1991, 440, "Birmingham", color=NOON, fontsize=7, fontweight="bold"); a.text(1991, 225, "Newcastle", color=SHADE, fontsize=7, fontweight="bold")
for c, k, dy in (("Birmingham", NOON, 1.5), ("Newcastle upon Tyne", SHADE, 1.45)): v = int(H[(H.city == c) & (H.y == 2026)].h26.iloc[0]); a.text(2026.2, (v + 1) * dy, str(v), ha="right", fontsize=7, fontweight="bold", color=k)
# b flat
b = panel(1, "A flat in the June heatwave", "modelled, west-facing, °C"); t = pd.to_datetime(T["time"]); 
for d in pd.date_range("2026-06-22", "2026-06-27"):
    if d.dayofweek < 5: b.axvspan(d + pd.Timedelta(hours=9), d + pd.Timedelta(hours=17), color="#E9DDF3", lw=0)
b.fill_between(t, T["open"]["lo"], T["open"]["hi"], color=NOON, alpha=.22, lw=0); b.plot(t, T["outdoor"], color="#9AA3B2", lw=.8); b.plot(t, T["open"]["mid"], color=NOON, lw=1.5); b.plot(t, T["shade"]["mid"], color=SHADE, lw=1.4); b.axhline(26, color=INK, lw=.7, ls=(0, (3, 2)))
b.set_xlim(pd.Timestamp("2026-06-22"), pd.Timestamp("2026-06-28")); b.xaxis.set_major_locator(md.HourLocator(byhour=12)); b.xaxis.set_major_formatter(md.DateFormatter("%d")); b.tick_params(axis="x", length=0); b.set_ylim(15, 46); b.set_yticks([20, 26, 32]); b.set_xlabel("June 2026", labelpad=1, fontsize=7)
b.text(.02, .945, "flat", color=NOON, fontweight="bold", fontsize=7, transform=b.transAxes); b.text(.17, .945, "with outside shade", color=SHADE, fontweight="bold", fontsize=7, transform=b.transAxes); b.text(.02, .865, "outdoors", color="#7D8797", fontweight="bold", fontsize=7, transform=b.transAxes); b.text(.33, .865, "weekday library hours", color=PURPLE, fontweight="bold", fontsize=7, transform=b.transAxes)
# c siting
c = panel(2, "Choosing places well", "% of people aged 65+ within ten minutes")
for k, n, col in (("bham", "Birmingham", NOON), ("ncl", "Newcastle", SHADE)):
    v = O[k]["curve"]; px = [0] + [q["p"] for q in v]; py = [0] + [100 * q["reach"] for q in v]; c.plot(px, py, color=col, lw=1.6); z = O[k]["base"]["libraries and community centres"]; e = 100 * z["reach"]; g = np.interp(z["p"], px, py)
    c.annotate("", (z["p"], g - 1), (z["p"], e + 1), arrowprops=dict(arrowstyle="-|>,head_width=.18,head_length=.32", color=INK, lw=.8, shrinkA=0, shrinkB=0)); c.scatter([z["p"]], [e], s=20, facecolor="white", edgecolor=col, lw=1.2, zorder=4); c.scatter([z["p"]], [g], s=20, color=col, zorder=4)
    c.text(z["p"] + (12 if k == "bham" else -12), e - .3, f"{e:.0f}", fontsize=7, color=col, va="center", ha="left" if k == "bham" else "right", fontweight="bold"); c.text(z["p"] + (12 if k == "bham" else -10), g + (-1.8 if k == "bham" else 1.8), f"{g:.0f}", fontsize=7, color=col, va="center", ha="left" if k == "bham" else "right", fontweight="bold")
c.text(262, 44, "Birmingham", color=NOON, fontsize=7, fontweight="bold"); c.text(168, 63.5, "Newcastle", color=SHADE, fontsize=7, fontweight="bold"); c.scatter([158], [12], s=16, facecolor="white", edgecolor=GREY, lw=1.1); c.text(169, 12, "today's libraries and centres", fontsize=6.4, va="center"); c.scatter([158], [4.4], s=16, color=GREY); c.text(169, 4.4, "same number, best sites", fontsize=6.4, va="center")
c.set_xlim(0, 400); c.set_ylim(0, 70); c.set_xticks([0, 100, 200, 300, 400]); c.set_yticks([0, 20, 40, 60]); c.set_xlabel("places open", labelpad=1, fontsize=7); c.grid(axis="y", color=MIST, lw=.6); c.set_axisbelow(True)
# d fairness
d = panel(3, "The price of fairness", "% of people aged 65+ reached")
for k, n, col, p in (("bham", "Birmingham, 60 places", NOON, 60), ("ncl", "Newcastle, 25 places", SHADE, 25)):
    v = O[k]["fair"]; d.plot([100 * q["worst"] for q in v], [100 * q["reach"] for q in v], color=col, lw=1.6, marker="o", ms=3); d.text(100 * v[0]["worst"] + .1, 100 * v[0]["reach"] + 1.35, n, color=col, fontsize=7, fontweight="bold"); q0, q1 = v[0], v[-1] if k == "bham" else v[-2]; d.text(100 * q0["worst"] - .5, 100 * q0["reach"] - 2.9, f"{100*q0['reach']:.1f}", color=col, fontsize=7, ha="left"); d.text(100 * q1["worst"] + .1, 100 * q1["reach"] - 2.9, f"{100*q1['reach']:.1f}", color=col, fontsize=7, ha="center")
d.set_xlim(-1, 20); d.set_ylim(0, 34); d.set_yticks([0, 10, 20, 30]); d.set_xticks([0, 5, 10, 15, 20], ["0", "5", "10", "15", "20%"]); d.set_xlabel("share reached in the least-served ward", labelpad=1, fontsize=7); d.grid(axis="y", color=MIST, lw=.6); d.set_axisbelow(True)
# e protection for each unit of electricity
RC = json.load(open("review_checks.json")); e = panel(4, "More protection per kWh", "hours below 26°C for one person, summer 2026"); L = [("own", "own room", NOON), ("own_shade", "own room, shaded", "#D9A441"), ("shared", "shared by 20", "#7A9BE0"), ("shared_shade", "shared and shaded", SHADE)]
for i, (k, n, col) in enumerate(L): lo, mi, hi = RC["energy"]["hours_per_kwh"][k]; e.barh(i, mi, color=col, height=.62); e.plot([lo, hi], [i, i], color=INK, lw=1, solid_capstyle="butt"); e.text(hi + 1.3, i, f"{mi:.0f}", va="center", fontsize=8.2, fontweight="bold"); e.text(.7, i - .47, n, fontsize=6.8, va="bottom")
e.set_ylim(3.55, -.95); e.set_xlim(0, 50); e.set_yticks([]); e.set_xticks([0, 20, 40]); e.set_xlabel("hours for each kWh", labelpad=1, fontsize=7); e.spines["left"].set_visible(False)
# f power
g = panel(5, "What the trial can detect", "statistical power"); from scipy import stats; x = np.linspace(.02, .9, 90)
for lab, dd, df, col, y0 in (("all 24 areas", RC["power"]["any shared place (16 v 8), 16 finish"], 21, PURPLE, .62), ("12 UK areas", RC["power"]["same, UK only (8 v 4), 16 finish"], 9, "#B58AD6", .42)):
    se = dd / (stats.t.ppf(.975, df) + stats.t.ppf(.8, df)); g.plot(x, stats.t.cdf(x / se - stats.t.ppf(.975, df), df), color=col, lw=1.8); g.plot([dd, dd], [0, .8], color=col, lw=.7, ls=(0, (2, 2))); g.scatter([dd], [.8], s=16, color=col, zorder=4); g.text(.55, y0, lab, color=col, fontsize=7.4, fontweight="bold"); g.text(.55, y0 - .085, f"{dd:.2f}", color=col, fontsize=7.4)
g.axhline(.8, color=INK, lw=.7, ls=(0, (3, 2))); g.text(.03, .83, "80%", fontsize=7); g.set_xlim(0, .9); g.set_ylim(0, 1.02); g.set_yticks([0, .5, 1], ["0", "50", "100%"]); g.set_xticks([0, .3, .6, .9]); g.set_xlabel("difference, standard deviations", labelpad=1, fontsize=7)
save(f, "fig4_preliminary")
