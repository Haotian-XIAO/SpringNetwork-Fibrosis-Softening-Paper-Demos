#!/usr/bin/env python3
"""Render the canonical paired 6-panel seed figures and videos from saved NPZ snapshots.

This is deliberately a post-processing-only script.  It never imports or
executes the scientific model, and it only reads from ``experiment_results``.
Output goes to ``collaborator_delivery/`` (02_seed_results/<pct>/seed_<id>/ for
PNGs, 03_videos/<pct>/ for MP4s).

CANONICAL 6-PANEL STANDARD  (do not change without re-approval)
================================================================
Layout
  * strict 3 rows x 2 columns (GridSpec); all six panels have identical size,
    identical spatial limits and aspect ratio; a separate narrow colourbar
    column keeps the panels aligned; one shared morphology legend above row 1.
  * rows: 1 morphology, 2 spring stress, 3 spring strain.
    columns: left = No softening, right = With softening.
  * titles: "Seed XXXX | Phase N" (N = actual remodeling phase, e.g. 50, 325);
    panel titles "No softening \u2014 <field>" / "With softening \u2014 <field>".
Morphology
  * standard-reference definition: A_ref(seed) = median phase-0 control cell_area;
    ratio r = cell_area / A_ref; Contracted r < 0.75, Preserved 0.75 <= r <= 1.25,
    Enlarged r > 1.25.  Colours: CLASS_COLORS (Okabe-Ito blue / green / vermilion).
Stress
  * blue-teal sequential palette (STRESS_COLORS), light = low, dark = high,
    no near-white low end; PowerNorm(gamma=0.5); line width 1.7.
Strain
  * sand-orange-brown sequential palette (STRAIN_COLORS), light = low, dark = high;
    linear norm; line width 1.3.
Colour scales
  * one stress range and one strain range per seed, pooled over all saved phases
    and both branches (control + softening), p0.5-p99.5 of the pooled spring
    values; values beyond are clipped and flagged by colourbar extend arrows.
  * control and softening panels share exactly the same normalisation.
Video
  * H.264, yuv420p, 4 fps, no audio; one MP4 per seed built from its 6-panel PNGs.
"""

from __future__ import annotations

import argparse
import json
import multiprocessing as mp
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.colors
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection, PolyCollection
from matplotlib.lines import Line2D
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
FPS = 4
PHASE_PREFIX = "spatial_phase_"
CLASS_COLORS = ("#0072B2", "#009E73", "#D55E00")  # legacy Okabe-Ito palette
CLASS_LABELS = ("Contracted", "Preserved", "Enlarged")


DELIVERY = ROOT / "collaborator_delivery"


@dataclass(frozen=True)
class Dataset:
    magnitude: str
    tag: str
    experiment: Path


DATASETS = {
    "5": Dataset("5%", "05pct", ROOT / "experiment_results/pilot_m005_n100"),
    "25": Dataset("25%", "25pct", ROOT / "experiment_results/pilot_m025_n100"),
    "50": Dataset("50%", "50pct", ROOT / "experiment_results/pilot_m050_n100"),
    "75": Dataset("75%", "75pct", ROOT / "experiment_results/pilot_m075_n100"),
}


def phase_id(path: Path) -> str:
    return path.stem.removeprefix(PHASE_PREFIX)


def phase_paths(condition_dir: Path) -> dict[str, Path]:
    return {phase_id(p): p for p in condition_dir.glob(f"{PHASE_PREFIX}*.npz")}


def cell_polygons(snapshot: np.lib.npyio.NpzFile) -> list[np.ndarray]:
    points = snapshot["points"]
    return [points[cell] for cell in snapshot["hex_cells"]]


def shared_limits(control: np.lib.npyio.NpzFile, softening: np.lib.npyio.NpzFile) -> tuple[tuple[float, float], tuple[float, float]]:
    points = np.vstack((control["points"], softening["points"]))
    lo = points.min(axis=0)
    hi = points.max(axis=0)
    centre = (lo + hi) / 2.0
    span = max(float(hi[0] - lo[0]), float(hi[1] - lo[1])) * 1.06
    return ((centre[0] - span / 2.0, centre[0] + span / 2.0), (centre[1] - span / 2.0, centre[1] + span / 2.0))


def paired_limits(a: np.ndarray, b: np.ndarray) -> tuple[float, float]:
    values = np.concatenate((np.asarray(a, dtype=float), np.asarray(b, dtype=float)))
    values = values[np.isfinite(values)]
    if not values.size:
        return (0.0, 1.0)
    lo, hi = float(values.min()), float(values.max())
    if np.isclose(lo, hi):
        delta = max(abs(lo) * 0.05, 1e-12)
        return lo - delta, hi + delta
    return lo, hi


def configure_axes(ax: plt.Axes, limits: tuple[tuple[float, float], tuple[float, float]]) -> None:
    ax.set_xlim(*limits[0])
    ax.set_ylim(*limits[1])
    ax.set_aspect("equal", adjustable="box")
    ax.set_xticks(())
    ax.set_yticks(())
    for spine in ax.spines.values():
        spine.set_linewidth(0.75)
        spine.set_color("#333333")


def morphology(ax: plt.Axes, data: np.lib.npyio.NpzFile, a_ref: float, limits: tuple[tuple[float, float], tuple[float, float]]) -> None:
    ratios = np.asarray(data["cell_area"], dtype=float) / a_ref
    classes = np.where(ratios < 0.75, 0, np.where(ratios <= 1.25, 1, 2))
    colors = np.asarray(CLASS_COLORS, dtype=object)[classes]
    collection = PolyCollection(cell_polygons(data), facecolors=colors, edgecolors="#F7F7F7", linewidths=0.18)
    ax.add_collection(collection)
    configure_axes(ax, limits)


def spring_field(
    ax: plt.Axes,
    data: np.lib.npyio.NpzFile,
    field: str,
    limits: tuple[tuple[float, float], tuple[float, float]],
    value_limits: tuple[float, float],
    cmap: str,
    norm: matplotlib.colors.Normalize | None = None,
    linewidth: float = 1.3,
) -> LineCollection:
    points = data["points"]
    edges = data["edges"]
    segments = points[edges]
    collection = LineCollection(segments, cmap=cmap, linewidths=linewidth)
    collection.set_array(np.asarray(data[field], dtype=float))
    if norm is not None:
        collection.set_norm(norm)
    else:
        collection.set_clim(*value_limits)
    ax.add_collection(collection)
    configure_axes(ax, limits)
    return collection


# Fixed per-seed colour scales: one stress range and one strain range per seed,
# pooled over all saved phases and both branches.  Limits are the
# [SCALE_PERCENTILES] percentiles of the pooled spring values; values outside
# are clipped to the end colours and flagged by the colourbar extend arrows.
SCALE_PERCENTILES = (0.5, 99.5)
# Sequential palettes, light (low) -> dark (high), colour-blind friendly: a cool
# blue-teal family for stress and a warm sand-orange-brown family for strain.
STRESS_COLORS = ("#c6e6ef", "#7fc0d8", "#3f8fbf", "#1f5a9c", "#0b2a63")
STRAIN_COLORS = ("#f8dfb4", "#f0b576", "#d9822b", "#a8500f", "#5e2a07")
# Stress colour mapping uses PowerNorm(gamma=0.5) between the fixed per-seed
# percentile limits (a monotonic display transform that expands contrast among
# low-to-intermediate stresses; stress values themselves are unchanged).  Strain
# remains linear.  Control and softening panels share the same norm object.
STRESS_GAMMA = 0.5


class UnderAwarePowerNorm(matplotlib.colors.PowerNorm):
    """PowerNorm that sends values below vmin to the cmap's "under" colour.

    Plain PowerNorm clamps them to 0 (the first colour), which makes the lower
    colourbar extend arrow render with the wrong colour.
    """

    def __call__(self, value, clip=None):
        result = np.ma.asarray(super().__call__(value, clip))
        below = np.ma.asarray(value) < self.vmin
        return np.ma.where(below, -1e-6, result)

    def inverse(self, value):
        # Plain PowerNorm.inverse is undefined for negative (extend) positions.
        y = np.ma.asarray(value, dtype=float)
        inside = self.vmin + (self.vmax - self.vmin) * np.ma.power(np.ma.clip(y, 0.0, None), 1.0 / self.gamma)
        return np.ma.where(y < 0, self.vmin + (self.vmax - self.vmin) * y, inside)

STRESS_LINEWIDTH = 1.7
# Explicit under/over colours so values clipped below vmin / above vmax (and the
# colourbar extend arrows) show the matching end colour under PowerNorm.
STRESS_CMAP = matplotlib.colors.LinearSegmentedColormap.from_list("stress_blue_teal", STRESS_COLORS, N=256).with_extremes(
    under=STRESS_COLORS[0], over=STRESS_COLORS[-1]
)
STRAIN_CMAP = matplotlib.colors.LinearSegmentedColormap.from_list("strain_sand_brown", STRAIN_COLORS, N=256)


def seed_scales(control: dict[str, Path], softening: dict[str, Path]) -> dict[str, tuple[float, float]]:
    pooled: dict[str, list[np.ndarray]] = {"stress": [], "strain": []}
    for paths in (control, softening):
        for path in paths.values():
            with np.load(path) as snapshot:
                for field in pooled:
                    pooled[field].append(np.asarray(snapshot[field], dtype=float).ravel())
    scales: dict[str, tuple[float, float]] = {}
    for field, chunks in pooled.items():
        values = np.concatenate(chunks)
        values = values[np.isfinite(values)]
        lo, hi = (float(v) for v in np.percentile(values, SCALE_PERCENTILES))
        if not hi > lo:
            hi = lo + max(abs(lo) * 0.05, 1e-12)
        scales[field] = (lo, hi)
    return scales


def render_frame(
    control_path: Path,
    softening_path: Path,
    output_path: Path,
    seed: str,
    phase: str,
    scales: dict[str, tuple[float, float]],
) -> None:
    with np.load(control_path) as control, np.load(softening_path) as softening:
        # The mandated fixed reference: median phase-0 *control* polygon area.
        phase0 = control_path.parent / f"{PHASE_PREFIX}0000.npz"
        with np.load(phase0) as initial_control:
            a_ref = float(np.median(np.asarray(initial_control["cell_area"], dtype=float)))

        geometry_limits = shared_limits(control, softening)

        # Strict grid: [left panel] [right panel] [colourbar]; a legend row on top.
        fig = plt.figure(figsize=(11.2, 15.2), dpi=150, facecolor="white")
        grid = fig.add_gridspec(
            4, 3,
            height_ratios=[0.07, 1, 1, 1], width_ratios=[1, 1, 0.045],
            left=0.04, right=0.93, top=0.93, bottom=0.03, wspace=0.06, hspace=0.12,
        )
        axes = [[fig.add_subplot(grid[row + 1, col]) for col in range(2)] for row in range(3)]
        legend_ax = fig.add_subplot(grid[0, 0:2])
        legend_ax.axis("off")
        fig.suptitle(f"Seed {seed} | Phase {int(phase)}", fontsize=16, fontweight="semibold", y=0.975)

        morphology(axes[0][0], control, a_ref, geometry_limits)
        morphology(axes[0][1], softening, a_ref, geometry_limits)
        stress_norm = UnderAwarePowerNorm(gamma=STRESS_GAMMA, vmin=scales["stress"][0], vmax=scales["stress"][1])
        control_stress = spring_field(axes[1][0], control, "stress", geometry_limits, scales["stress"], STRESS_CMAP, stress_norm, STRESS_LINEWIDTH)
        spring_field(axes[1][1], softening, "stress", geometry_limits, scales["stress"], STRESS_CMAP, stress_norm, STRESS_LINEWIDTH)
        control_strain = spring_field(axes[2][0], control, "strain", geometry_limits, scales["strain"], STRAIN_CMAP)
        spring_field(axes[2][1], softening, "strain", geometry_limits, scales["strain"], STRAIN_CMAP)

        for row, name in enumerate(("morphology", "stress", "strain")):
            axes[row][0].set_title(f"No softening \u2014 {name}", fontsize=12)
            axes[row][1].set_title(f"With softening \u2014 {name}", fontsize=12)
        for ax in (axes[0][0], axes[0][1], axes[1][0], axes[1][1], axes[2][0], axes[2][1]):
            ax.set_box_aspect(1)

        handles = [Line2D([], [], marker="s", linestyle="", color=c, markersize=10, label=l) for c, l in zip(CLASS_COLORS, CLASS_LABELS)]
        legend_ax.legend(handles=handles, loc="center", ncol=3, frameon=False, fontsize=11, handletextpad=0.3, columnspacing=2.0)

        for row, mappable, label in ((1, control_stress, "Spring stress"), (2, control_strain, "Spring strain")):
            cax = fig.add_subplot(grid[row + 1, 2])
            bar = fig.colorbar(mappable, cax=cax, extend="both", format="%.3g")
            bar.set_label(label, fontsize=10)
            bar.ax.tick_params(labelsize=9)
        fig.text(
            0.5, 0.008,
            f"Colour scales fixed per seed over all phases and both branches: p{SCALE_PERCENTILES[0]:g}\u2013p{SCALE_PERCENTILES[1]:g}; values beyond are clipped (arrows). Stress colours: PowerNorm(gamma={STRESS_GAMMA:g}); strain: linear.",
            ha="center", fontsize=8, color="#555555",
        )

        output_path.parent.mkdir(parents=True, exist_ok=True)
        fig.savefig(
            output_path,
            dpi=150,
            metadata={"Description": (
                f"Colour scales fixed per seed over all phases and both branches, p{SCALE_PERCENTILES[0]:g}-p{SCALE_PERCENTILES[1]:g} "
                f"(clipped beyond). Stress: PowerNorm(gamma={STRESS_GAMMA:g}); strain: linear."
            )},
        )
        plt.close(fig)


def encode_video(figures: Path, output_path: Path) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise RuntimeError("ffmpeg is not on PATH; activate the analysis environment first")
    # Image filenames contain the seed and phase.  concat is used because the
    # phase identifiers are not video frame numbers.
    frames = sorted(figures.glob("seed_*_phase_*_6panel.png"))
    if not frames:
        raise RuntimeError(f"no frames to encode in {figures}")
    concat = output_path.with_suffix(".frames.txt")
    partial = output_path.with_name(output_path.stem + ".partial.mp4")  # renamed only when complete
    # Explicit durations preserve the legacy 4 fps timing with the concat
    # demuxer (whose otherwise-default timing is 25 fps).
    lines: list[str] = []
    for frame in frames:
        lines.extend((f"file '{frame.resolve()}'\n", f"duration {1 / FPS:.8f}\n"))
    concat.write_text("".join(lines), encoding="utf-8")
    try:
        subprocess.run(
            [
                ffmpeg, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(concat), "-r", str(FPS),
                "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", str(partial),
            ],
            check=True,
        )
        partial.replace(output_path)
    finally:
        concat.unlink(missing_ok=True)
        partial.unlink(missing_ok=True)


def seed_dir(experiment_root: Path, seed: str) -> Path:
    """Seed directory directly under the root, or under a batch_*/ subdirectory."""
    direct = experiment_root / f"seed_{seed}"
    if direct.is_dir():
        return direct
    nested = sorted(experiment_root.glob(f"batch_*/seed_{seed}"))
    return nested[0] if nested else direct


def render_seed(job: tuple[str, str, str, str, str]) -> dict[str, object]:
    dataset_name, seed, experiment, tag, overwrite = job
    experiment_root = Path(experiment)
    output_seed = DELIVERY / "02_seed_results" / tag / f"seed_{seed}"
    source_seed = seed_dir(experiment_root, seed)
    control = phase_paths(source_seed / "control")
    softening = phase_paths(source_seed / "softening")
    phases = sorted(set(control).intersection(softening), key=int)
    if not phases:
        return {"seed": seed, "status": "missing_spatial_data", "pngs": 0, "video": False}
    scales = seed_scales(control, softening)
    count = 0
    for phase in phases:
        frame = output_seed / f"seed_{seed}_phase_{phase}_6panel.png"
        if overwrite == "true" or not frame.exists():
            render_frame(control[phase], softening[phase], frame, seed, phase, scales)
        count += 1
    video = DELIVERY / "03_videos" / tag / f"seed_{seed}_evolution.mp4"
    video.parent.mkdir(parents=True, exist_ok=True)
    if overwrite == "true" or not video.exists():
        encode_video(output_seed, video)
    return {"seed": seed, "status": "ok", "pngs": count, "video": True, "phases": phases, "dataset": dataset_name}


def package_manifest(dataset: Dataset, results: list[dict[str, object]], issue: str | None = None) -> None:
    readme = DELIVERY / "02_seed_results" / dataset.tag
    readme.mkdir(parents=True, exist_ok=True)
    manifest = {
        "magnitude": dataset.magnitude,
        "source_experiment_results": str(dataset.experiment.relative_to(ROOT)),
        "layout": "3 rows x 2 columns (strict GridSpec + separate colourbar column): morphology, spring stress, spring strain; no softening | with softening",
        "colormaps": {"stress": f"blue-teal sequential {STRESS_COLORS}", "strain": f"sand-orange-brown sequential {STRAIN_COLORS}"},
        "stress_normalization": f"PowerNorm(gamma={STRESS_GAMMA:g}) between the per-seed percentile limits; strain is linear",
        "colour_scale": f"fixed per seed over all phases and both branches; p{SCALE_PERCENTILES[0]:g}-p{SCALE_PERCENTILES[1]:g} of pooled spring values; values outside are clipped (colourbar extend arrows)",
        "morphometry": "A_ref(seed) = median phase-0 control cell_area; Contracted r < 0.75, Preserved 0.75 <= r <= 1.25, Enlarged r > 1.25",
        "video": {"codec": "H.264", "pix_fmt": "yuv420p", "fps": FPS, "audio": False},
        "issue": issue,
        "seeds": results,
    }
    (readme / "rendering_manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--magnitudes", default="5,25,50,75", help="comma-separated: 5,25,50,75")
    parser.add_argument("--workers", type=int, default=max(1, min(4, mp.cpu_count() - 1)))
    parser.add_argument("--overwrite", action="store_true", help="rerender existing 6-panel frames/videos")
    parser.add_argument("--test-frame", nargs=3, metavar=("MAGNITUDE", "SEED", "PHASE"), help="render a single frame, e.g. 50 1076 0050, and exit")
    parser.add_argument("--test-output", type=Path, help="output PNG for --test-frame")
    args = parser.parse_args()

    if args.test_frame:
        key, seed, phase = args.test_frame
        phase = f"{int(phase):04d}"
        dataset = DATASETS[key]
        source = seed_dir(dataset.experiment, seed)
        control, softening = phase_paths(source / "control"), phase_paths(source / "softening")
        render_frame(control[phase], softening[phase], args.test_output, seed, phase, seed_scales(control, softening))
        print(args.test_output)
        return 0

    requested = [item.strip() for item in args.magnitudes.split(",") if item.strip()]
    invalid = sorted(set(requested).difference(DATASETS))
    if invalid:
        parser.error(f"unknown magnitude(s): {', '.join(invalid)}")

    all_summaries: dict[str, object] = {}
    for key in requested:
        dataset = DATASETS[key]
        expected = [str(seed) for seed in range(1001, 1101)]
        if not dataset.experiment.is_dir():
            issue = f"required saved spatial data directory is absent: {dataset.experiment.relative_to(ROOT)}"
            package_manifest(dataset, [], issue)
            all_summaries[key] = {"status": "unavailable", "issue": issue}
            print(f"{dataset.magnitude}: {issue}", file=sys.stderr)
            continue

        jobs = [(dataset.magnitude, seed, str(dataset.experiment), dataset.tag, str(args.overwrite).lower()) for seed in expected]
        with mp.Pool(processes=args.workers) as pool:
            results = list(pool.imap_unordered(render_seed, jobs))
        results.sort(key=lambda item: item["seed"])
        missing = [item["seed"] for item in results if item["status"] != "ok"]
        package_manifest(dataset, results, None if not missing else f"missing paired spatial data for seed(s): {', '.join(missing)}")
        all_summaries[key] = {
            "status": "complete" if not missing else "partial",
            "pngs": sum(int(item["pngs"]) for item in results),
            "videos": sum(bool(item["video"]) for item in results),
            "missing_seeds": missing,
        }
        print(f"{dataset.magnitude}: {all_summaries[key]}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
