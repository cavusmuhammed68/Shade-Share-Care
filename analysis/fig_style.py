from pathlib import Path
import matplotlib as mpl, matplotlib.pyplot as plt
INK, SUN, NOON, ALERT, SHADE, SKY, LEAF, PURPLE, GREY, MIST = "#14213D", "#FFC93C", "#F5872B", "#C8102E", "#2454C7", "#AFC6F5", "#3C9D5B", "#7030A0", "#5B6475", "#E4E8EF"
mpl.rcParams.update({"font.family": "Liberation Sans", "font.size": 7.6, "axes.edgecolor": GREY, "axes.linewidth": .6, "axes.labelcolor": INK, "text.color": INK, "xtick.color": GREY, "ytick.color": GREY, "xtick.labelcolor": INK, "ytick.labelcolor": INK,
    "axes.spines.top": False, "axes.spines.right": False, "xtick.major.width": .6, "ytick.major.width": .6, "xtick.major.size": 2.5, "ytick.major.size": 2.5, "axes.titlesize": 8.4, "axes.titleweight": "bold", "axes.titlelocation": "left", "axes.titlepad": 5, "legend.frameon": False, "legend.fontsize": 7, "pdf.fonttype": 42, "svg.fonttype": "none"})
CM = 1 / 2.54
def tag(ax, s, x=-.02, y=1.0, dy=5): ax.annotate(s, (x, y), xycoords="axes fraction", xytext=(0, dy), textcoords="offset points", ha="right", va="bottom", fontsize=9.2, fontweight="bold", color=PURPLE)
FIGS = Path("figures"); FIGS.mkdir(exist_ok=True)
def save(f, name): [f.savefig(FIGS / f"{name}.{e}", dpi=420 if e == "png" else None, facecolor="white") for e in ("png", "pdf", "svg")]
