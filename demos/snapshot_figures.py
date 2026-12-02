"""Render the initial lattice and paired phase snapshots for Figures 1 and 5."""

import json
from pathlib import Path

from matplotlib.collections import LineCollection, PolyCollection
from matplotlib.lines import Line2D
import numpy as np

from regenerate_6panel_seed_outputs import phase_paths, plt, render_frame, seed_scales


def draw_initial(initial_path, geometry_path, out_dir, seed):
    """Draw the undeformed topology and saved fibrosis mask as in plot_initial.py."""
    with np.load(geometry_path) as geometry, np.load(initial_path) as saved:
        points, edges, hex_cells = (geometry[key] for key in ("points", "edges", "hex_cells"))
        if not (np.array_equal(edges, saved["edges"]) and np.array_equal(hex_cells, saved["hex_cells"])):
            raise ValueError(f"The undeformed lattice topology differs from {initial_path}.")
        fib = saved["initial_fibrotic"].astype(bool)

    healthy_col = "#c4c4c4"
    fib_col = "#0b2a63"

    fig, ax = plt.subplots(figsize=(6.0, 8.2))
    ax.add_collection(PolyCollection(points[hex_cells], facecolor="#f4f4f4", edgecolor="none"))
    segs = points[edges]
    ax.add_collection(LineCollection(segs[~fib], colors=healthy_col, linewidths=0.6))
    ax.add_collection(LineCollection(segs[fib], colors=fib_col, linewidths=1.3))
    ax.set_aspect("equal")
    ax.autoscale_view()
    ax.set_xticks([])
    ax.set_yticks([])
    for side in ax.spines.values():
        side.set_color("#444444")
    ax.set_title(f"Seed {seed} | Initial (before relaxation)", fontsize=13, fontweight="bold", pad=34)
    ax.legend(
        handles=[
            Line2D([], [], color=healthy_col, lw=2, label="Normal spring (k = 1)"),
            Line2D([], [], color=fib_col, lw=2, label="Fibrotic spring (k = 50)"),
        ],
        loc="lower center", bbox_to_anchor=(0.5, 1.0), ncol=2, frameon=False, fontsize=10,
    )
    fig.text(
        0.5, 0.075,
        f"Regular hexagonal lattice, 25 x 40 alveoli. {fib.mean():.0%} of springs made fibrotic by random walks.",
        ha="center", fontsize=8, color="#555555",
    )
    for ext in ("png", "pdf"):
        fig.savefig(out_dir / f"seed_{seed}_initial.{ext}", dpi=250, bbox_inches="tight")
    plt.close(fig)
    return out_dir / f"seed_{seed}_initial.png"


def plot_snapshots(snapshot_root, boundary, out_dir, phases, seed_dir=None):
    """Use the bundled pair, or the pair returned by the simulation switch."""
    snapshot_root, out_dir = Path(snapshot_root), Path(out_dir)
    bundled = seed_dir is None
    seed_dir = snapshot_root / boundary / "seed_1001" if bundled else Path(seed_dir)
    seed = seed_dir.name.removeprefix("seed_")
    control = phase_paths(seed_dir / "control")
    softening = phase_paths(seed_dir / "softening")
    requested = [f"{phase:04d}" for phase in phases]
    missing = set(["0000", *requested]) - (control.keys() & softening.keys())
    if missing:
        raise ValueError(f"Paired snapshots missing at {', '.join(sorted(missing))} in {seed_dir}. "
                         "Choose saved phases in the Parameters cell.")

    if bundled:
        scales = json.loads((seed_dir / "colour_scales.json").read_text())
        initial = snapshot_root / "common_initial_state.npz"
    else:
        scales = seed_scales(control, softening)
        initial = seed_dir / "common_initial_state.npz"

    out_dir.mkdir(parents=True, exist_ok=True)
    figures = [draw_initial(initial, snapshot_root / "undeformed_points.npz", out_dir, seed)]
    for phase in requested:
        target = out_dir / f"seed_{seed}_phase_{phase}_6panel.png"
        render_frame(control[phase], softening[phase], target, seed, phase, scales)
        figures.append(target)
    return figures
