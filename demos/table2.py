"""Summarize the 75% softening results by seed pair and boundary condition."""

from pathlib import Path

import numpy as np
import pandas as pd

MODES = ("fixed_boundary", "constant_force")
FRACTIONS = ("frac_contracted", "frac_preserved", "frac_enlarged", "r_q95", "area_cv")
PATCHES = ("con_largest_patch_frac", "enl_largest_patch_frac", "enl_largest_patch_share")
PERCENT_METRICS = {"frac_contracted", "frac_preserved", "frac_enlarged", *PATCHES}
PHASE_OF_ENLARGEMENT = 75


def aggregate_boundary(stats):
    """Use cf_compare.py's per-branch medians and median of paired differences."""
    fractions = pd.read_csv(stats / "class_fractions_timecourse.csv")
    patches = pd.read_csv(stats / "class_patches_timecourse.csv")
    keys = ["seed", "branch", "phase"]
    fractions = fractions.loc[fractions.magnitude == "75%", keys + list(FRACTIONS)]
    patches = patches.loc[patches.magnitude == "75%", keys + list(PATCHES)]
    data = fractions.merge(patches, on=keys, validate="one_to_one")
    if data.empty or len(data) != len(fractions) or len(data) != len(patches):
        raise ValueError(f"{stats} must contain matching 75% class fractions and patch statistics.")
    metrics = list(FRACTIONS + PATCHES)
    data = data.set_index(keys)[metrics]
    if set(data.index.get_level_values("branch")) != {"control", "softening"}:
        raise ValueError(f"{stats} must contain the control and softening branches.")
    control = data.xs("control", level="branch")
    softening = data.xs("softening", level="branch")
    if not control.index.sort_values().equals(softening.index.sort_values()):
        raise ValueError(f"{stats} must contain matched control and softening runs at 75%.")

    paired = softening - control
    ctl_med, soft_med = [d.groupby("phase").median() for d in (control, softening)]
    effect = paired.groupby("phase").median()
    n_positive = (paired > 0).groupby("phase").sum()
    n_pairs = paired.groupby("phase").size()
    for metric in PERCENT_METRICS:
        ctl_med[metric] *= 100
        soft_med[metric] *= 100
        effect[metric] *= 100
    return pd.concat(
        {"control_median": ctl_med, "softening_median": soft_med, "paired_difference_median": effect,
         "n_positive": n_positive}, axis=1
    ).stack(level=1, future_stack=True).rename_axis(index=["phase", "metric"]).assign(
        n_pairs=lambda table: table.index.get_level_values("phase").map(n_pairs)
    )


def quoted_numbers(timecourse):
    rows = []
    for boundary in MODES:
        values = timecourse.loc[boundary]
        contraction = values.xs("frac_contracted", level="metric")["paired_difference_median"]
        strongest = contraction.min()
        trough = contraction.index[np.isclose(contraction, strongest, rtol=0, atol=1e-12)]
        collapse = values.xs("con_largest_patch_frac", level="metric")["softening_median"]
        phase = PHASE_OF_ENLARGEMENT

        rows.extend([
            (boundary, "Largest reduction in contracted fraction", ", ".join(map(str, trough)),
             strongest, "percentage points"),
            (boundary, "Peak median largest collapsed area with softening", str(collapse.idxmax()),
             collapse.max(), "% of tissue"),
            (boundary, "Effect on largest enlarged area", str(phase),
             values.loc[(phase, "enl_largest_patch_frac"), "paired_difference_median"],
             "percentage points of tissue"),
            (boundary, "Effect on enlarged fraction", str(phase),
             values.loc[(phase, "frac_enlarged"), "paired_difference_median"],
             "percentage points"),
        ])
    return pd.DataFrame(rows, columns=["boundary", "quantity", "phase", "value", "unit"])


def write_table2(stats, out_dir):
    """Export the phase-by-phase comparisons and the quantities cited in the text."""
    out_dir = Path(out_dir)
    timecourse = pd.concat(
        {boundary: aggregate_boundary(Path(stats[boundary])) for boundary in MODES}, names=["boundary"]
    ).sort_index()
    numbers = quoted_numbers(timecourse)
    out_dir.mkdir(parents=True, exist_ok=True)
    timecourse.to_csv(out_dir / "boundary_comparison.csv")
    numbers.to_csv(out_dir / "quoted_numbers.csv", index=False)
    return numbers
