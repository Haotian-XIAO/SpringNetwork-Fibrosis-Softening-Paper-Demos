#!/usr/bin/env python3
"""Compute ensemble summaries from the paired repository statistics."""

import json

import pandas as pd

from export_viewer import BOUNDARIES, DESTINATION, ROOT, SEED, TYPICAL_SEED
from snapshot_statistics import MAGNITUDES


METRICS = ("frac_preserved", "frac_contracted", "con_largest_patch_frac", "r_q95")
KEY = ["magnitude", "seed", "phase", "branch"]
HOLD = {"start": 1, "end": 150}
# Single-seed lines drawn over the ensemble, the typical seed first.
EXAMPLES = (TYPICAL_SEED, SEED)
# Below this early gain in preserved alveoli the curves are flat and no crossover is shown.
MIN_EARLY_GAIN = 0.01


def crossover(median):
    if median[median.index <= HOLD["end"]].max() < MIN_EARLY_GAIN:
        return None
    index = median.index.to_list()
    for a, b in zip(index, index[1:]):
        if b > HOLD["end"] and median[a] >= 0 > median[b]:
            return float(a + (b - a) * median[a] / (median[a] - median[b]))
    return None


def paired_differences(boundary):
    directory = ROOT / "data/statistics" / boundary
    fractions = pd.read_csv(directory / "class_fractions_timecourse.csv", usecols=[*KEY, *METRICS[:2], METRICS[3]])
    patches = pd.read_csv(directory / "class_patches_timecourse.csv", usecols=[*KEY, METRICS[2]])
    joined = fractions.merge(patches, on=KEY, how="outer", validate="one_to_one")
    paired = joined.pivot(index=KEY[:-1], columns="branch", values=list(METRICS))
    differences = paired.xs("softening", axis=1, level="branch") - paired.xs("control", axis=1, level="branch")
    if differences.isna().any().any():
        raise ValueError(f"Incomplete paired metrics for {boundary}.")
    return differences


def export():
    result = {"seeds": list(EXAMPLES), "hold": HOLD, "metrics": METRICS, "boundaries": {}}
    for boundary in BOUNDARIES:
        diffs = paired_differences(boundary)
        phases = sorted(diffs.index.get_level_values("phase").unique().tolist())
        if result.setdefault("phases", phases) != phases:
            raise ValueError(f"Phase sampling differs for {boundary}.")
        levels = {}
        for magnitude in MAGNITUDES:
            data = diffs.xs(f"{magnitude}%", level="magnitude")
            groups = data.groupby(level="phase")
            if groups.size().index.tolist() != phases or not groups.size().eq(100).all():
                raise ValueError(f"Expected 100 pairs at each phase for {boundary} at {magnitude}%.")
            if any(set(group.index.get_level_values("seed")) != set(range(SEED, SEED + 100))
                   for _, group in groups):
                raise ValueError(f"Unexpected seeds for {boundary} at {magnitude}%.")

            median = groups.median()
            quartiles = groups.quantile([0.25, 0.75])
            examples = {seed: data.xs(seed, level="seed").reindex(phases) for seed in EXAMPLES}
            levels[str(magnitude)] = {
                "crossover": crossover(median["frac_preserved"]),
                "metrics": {
                    metric: {
                        "median": median[metric].tolist(),
                        "q1": quartiles[metric].xs(0.25, level=1).tolist(),
                        "q3": quartiles[metric].xs(0.75, level=1).tolist(),
                        "seeds": {str(seed): example[metric].tolist() for seed, example in examples.items()},
                    }
                    for metric in METRICS
                },
            }
        result["boundaries"][boundary] = levels

    DESTINATION.mkdir(parents=True, exist_ok=True)
    target = DESTINATION / "curves.json"
    target.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
    print(f"site/media/viewer/{target.name}  {target.stat().st_size:,} bytes")


if __name__ == "__main__":
    export()
