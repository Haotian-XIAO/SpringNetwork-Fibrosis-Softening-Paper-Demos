"""Single-panel exports adapted from export_single_panels.py."""
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

FS_TITLE, FS_YLABEL, FS_XLABEL, FS_TICK, FS_LEGEND, FS_END = 12, 14, 13, 11.5, 10, 10.5
SIZE = (5.6, 4.4)
STYLE = {
    "font.size": FS_TICK, "axes.spines.top": False, "axes.spines.right": False,
    "axes.edgecolor": "#555555", "xtick.color": "#444444", "ytick.color": "#444444",
    "xtick.labelsize": FS_TICK, "ytick.labelsize": FS_TICK, "pdf.fonttype": 42,
}

MAG_COLORS = {"5%": "#6baed6", "25%": "#3182bd", "50%": "#1c5a9e", "75%": "#08306b"}


def save(fig, out_dir, name):
    for ext in ("pdf", "png"):
        fig.savefig(out_dir / f"{name}.{ext}", dpi=300, bbox_inches="tight")
    plt.close(fig)


def finish(ax, title, ylabel, ncol):
    ax.set_xlim(0, 600)
    ax.set_xlabel("Phase", fontsize=FS_XLABEL)
    ax.set_ylabel(ylabel, fontsize=FS_YLABEL)
    ax.legend(loc="lower left", bbox_to_anchor=(0, 1.01), ncol=ncol, frameon=False,
              fontsize=FS_LEGEND, handlelength=1.6, columnspacing=1.0, borderaxespad=0)
    ax.set_title(title, loc="left", fontweight="bold", fontsize=FS_TITLE, pad=34 if ncol == 2 else 22)


# Difference panels (R1 and R2), softening minus no softening for the same seed.

def paired_diff(df, cols):
    wide = df.pivot_table(index=["magnitude", "seed", "phase"], columns="branch", values=cols)
    return {c: (wide[(c, "softening")] - wide[(c, "control")]) * 100 for c in cols}


def crossover(pre_diff, mag):
    """Phase after 150 at which the median preserved difference turns negative (as in fig_R1.py)."""
    med = pre_diff.loc[mag].groupby("phase").median()
    med = med[med.index >= 150]
    p, v = med.index.values.astype(float), med.values
    if not (v < 0).any():
        return None
    i = int(np.argmax(v < 0))
    return round(p[i - 1] + (p[i] - p[i - 1]) * v[i - 1] / (v[i - 1] - v[i]))


def diff_panel(series, pre_diff, title, ylabel, name, out_dir, curves):
    fig, ax = plt.subplots(figsize=SIZE)
    ax.axvspan(0, 150, color="#e8f2e8", lw=0, zorder=0)
    ax.axhline(0, color="#777777", lw=0.8, zorder=1)
    ends = {}
    for m, color in MAG_COLORS.items():
        g = series.loc[m].groupby("phase")
        med, q1, q3 = summarize(g, curves, name, f"{m} softening")
        ax.fill_between(med.index, q1, q3, color=color, alpha=0.2, lw=0, zorder=2)
        ax.plot(med.index, med, color=color, lw=2.0, zorder=3, label=f"{m} softening")
        ends[m] = med.iloc[-1]
    lo, hi = ax.get_ylim()
    gap = 0.07 * (hi - lo)
    order = sorted(ends, key=ends.get)
    pos = [ends[order[0]]]
    for m in order[1:]:
        pos.append(max(ends[m], pos[-1] + gap))
    excess = pos[-1] - (hi - 0.5 * gap)
    if excess > 0:
        pos = [y - excess for y in pos]
        for k in range(1, len(pos)):
            pos[k] = max(pos[k], pos[k - 1] + gap)
    for m, y in zip(order, pos):
        ax.text(610, y, m, fontsize=FS_END, va="center", color="#333333")
    ymin = ax.get_ylim()[0]
    for m, color in MAG_COLORS.items():
        c = crossover(pre_diff, m)
        if c is not None:
            ax.plot([c], [ymin], marker="^", ms=8, color=color, clip_on=False, zorder=5,
                    markeredgecolor="white", markeredgewidth=0.8)
    finish(ax, title, ylabel, ncol=2)
    save(fig, out_dir, name)


def summarize(group, curves, panel, series):
    med, q1, q3 = group.median(), group.quantile(0.25), group.quantile(0.75)
    curves.append(pd.DataFrame({"panel": panel, "series": series, "phase": med.index,
                                "median": med.values, "q1": q1.values, "q3": q3.values}))
    return med, q1, q3


def wall_panel(region, col, title, ylabel, name, series, out_dir, curves):
    fig, ax = plt.subplots(figsize=SIZE)
    ax.axvspan(0, 150, color="#e8f2e8", lw=0, zorder=0)
    for lab, (d, color) in series.items():
        g = d[d.t0_region == region].groupby("phase")[col]
        med, q1, q3 = summarize(g, curves, name, lab)
        ax.fill_between(med.index, q1, q3, color=color, alpha=0.2, lw=0)
        ax.plot(med.index, med, color=color, lw=2.0, marker="o", ms=3, label=lab)
    finish(ax, title, ylabel, ncol=3)
    save(fig, out_dir, name)


def difference_panels(stats, out_dir, curves):
    fr = paired_diff(pd.read_csv(stats / "class_fractions_timecourse.csv"), ["frac_preserved", "frac_contracted"])
    pre = fr["frac_preserved"]
    diff_panel(fr["frac_preserved"], pre, "Preserved alveoli", "Difference in fraction (%)", "01_R1A_preserved_fraction", out_dir, curves)
    diff_panel(fr["frac_contracted"], pre, "Contracted alveoli (collapse)", "Difference in fraction (%)", "02_R1B_contracted_fraction", out_dir, curves)

    pa = paired_diff(pd.read_csv(stats / "class_patches_timecourse.csv"),
                     ["pre_largest_patch_frac", "con_largest_patch_frac", "enl_largest_patch_frac", "pre_frac"])
    pre2 = pa["pre_frac"]
    diff_panel(pa["pre_largest_patch_frac"], pre2, "Largest preserved area", "Difference (% of tissue)", "03_R2A_largest_preserved_area", out_dir, curves)
    diff_panel(pa["con_largest_patch_frac"], pre2, "Largest collapsed area", "Difference (% of tissue)", "04_R2B_largest_collapsed_area", out_dir, curves)
    diff_panel(pa["enl_largest_patch_frac"], pre2, "Largest enlarged area", "Difference (% of tissue)", "05_R2C_largest_enlarged_area", out_dir, curves)


def wall_panels(stats, out_dir, curves):
    # Wall panels (R3), areas fixed by each alveolus's class at T0.
    r = pd.read_csv(stats / "region_wall_stats_by_t0_region.csv")
    series = {
        "No softening": (r[(r.magnitude == "75%") & (r.branch == "control")], "#8c8c8c"),
        "25% softening": (r[(r.magnitude == "25%") & (r.branch == "softening")], "#3182bd"),
        "75% softening": (r[(r.magnitude == "75%") & (r.branch == "softening")], "#08306b"),
    }

    wall_panel("preserved", "stress_cv", "Stress heterogeneity, preserved at T0",
               "Coefficient of variation of wall stress", "06_R3A_stress_heterogeneity_preserved", series, out_dir, curves)
    wall_panel("contracted", "stress_cv", "Stress heterogeneity, contracted at T0",
               "Coefficient of variation of wall stress", "07_R3A2_stress_heterogeneity_contracted", series, out_dir, curves)
    wall_panel("enlarged", "mean_strain", "Wall strain, enlarged at T0", "Mean wall strain", "08_R3B_wall_strain_enlarged", series, out_dir, curves)
    wall_panel("enlarged", "mean_stress", "Wall stress, enlarged at T0", "Mean wall stress (model units)", "09_R3B2_wall_stress_enlarged", series, out_dir, curves)

    fig, ax = plt.subplots(figsize=SIZE)
    ax.axvspan(0, 150, color="#e8f2e8", lw=0, zorder=0)
    name = "10_R3C_youngs_modulus_by_area"
    ax.axhline(1.0, color="#8c8c8c", lw=2.0, label="No softening, all areas")
    d75 = series["75% softening"][0]
    for region, ls in (("contracted", "-"), ("preserved", "--"), ("enlarged", ":")):
        g = d75[d75.t0_region == region].groupby("phase")["mean_E"]
        med, q1, q3 = summarize(g, curves, name, f"75% softening, {region} at T0")
        ax.fill_between(med.index, q1, q3, color="#08306b", alpha=0.15, lw=0)
        ax.plot(med.index, med, color="#08306b", lw=2.0, ls=ls, label=f"75% softening, {region} at T0")
    ax.set_ylim(0, 1.1)
    ax.set_xlim(0, 600)
    ax.set_xlabel("Phase", fontsize=FS_XLABEL)
    ax.set_ylabel("Mean wall Young's modulus\n(initial value 1)", fontsize=FS_YLABEL)
    ax.legend(frameon=False, fontsize=FS_LEGEND - 0.5, loc="lower right")
    ax.set_title("Young's modulus by area", loc="left", fontweight="bold", fontsize=FS_TITLE)
    save(fig, out_dir, name)


def plot_panels(stats, out_dir, *, differences=True, walls=True):
    """Write PNG/PDF panels and the median and quartile values used to draw them."""
    stats, out_dir = Path(stats), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    curves = []
    with plt.rc_context(STYLE):
        if differences:
            difference_panels(stats, out_dir, curves)
        if walls:
            wall_panels(stats, out_dir, curves)
    pd.concat(curves, ignore_index=True).to_csv(out_dir / "plotted_curves.csv", index=False)
    return [out_dir / f"{panel}.png" for panel in dict.fromkeys(curve.panel.iloc[0] for curve in curves)]
