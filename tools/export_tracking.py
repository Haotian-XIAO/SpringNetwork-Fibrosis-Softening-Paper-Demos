#!/usr/bin/env python3
"""Export the fixed-boundary, 75% softening pair for the region viewer."""

import argparse
import json
from pathlib import Path
import sys

import numpy as np

BOOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BOOK / "demos"))
from snapshot_statistics import BRANCHES, cell_edge_index, classify


SOURCE = BOOK.parent / "Spring-results/experiment_results/pilot_m075_n100/seed_1001"
DESTINATION = BOOK / "media/tracking"
PHASES = list(range(0, 601, 25))
VERSION = 1
UINT16_MAX = np.iinfo(np.uint16).max


def export(source):
    with np.load(source / "control/spatial_phase_0000.npz") as baseline:
        edges = baseline["edges"]
        cells = baseline["hex_cells"]
        reference_area = float(np.median(baseline["cell_area"]))
        node_count = len(baseline["points"])
    if not np.isfinite(reference_area) or reference_area <= 0:
        raise ValueError("Phase-0 reference area must be finite and positive.")
    if not 0 < node_count <= UINT16_MAX + 1:
        raise ValueError("Node indices cannot be stored as uint16.")
    for indices in (edges, cells):
        if indices.min() < 0 or indices.max() >= node_count:
            raise ValueError("Topology references a node outside the point array.")

    wall_indices = cell_edge_index(edges, cells)
    points, ratios, wall_stresses = [], [], []
    filenames = [f"spatial_phase_{phase:04d}.npz" for phase in PHASES]
    for branch in BRANCHES:
        if sorted(p.name for p in (source / branch).glob("spatial_phase_*.npz")) != filenames:
            raise ValueError(f"{branch} must have exactly the 25 expected saved phases.")
        for phase, filename in zip(PHASES, filenames):
            path = source / branch / filename
            with np.load(path) as snapshot:
                if snapshot["phase"].item() != phase:
                    raise ValueError(f"Unexpected phase in {path}.")
                if not (np.array_equal(snapshot["edges"], edges)
                        and np.array_equal(snapshot["hex_cells"], cells)):
                    raise ValueError(f"Topology differs in {path}.")
                coords = snapshot["points"]
                ratio = snapshot["cell_area"] / reference_area
                # Figure 3 weights each cell equally after averaging its six walls.
                wall_stress = snapshot["stress"][wall_indices].mean(axis=1)
                if (coords.shape != (node_count, 2) or ratio.shape != (len(cells),)
                        or not all(np.isfinite(a).all() for a in (coords, ratio, wall_stress))):
                    raise ValueError(f"Invalid frame arrays in {path}.")
                points.append(coords)
                ratios.append(ratio)
                wall_stresses.append(wall_stress)

    points = np.stack(points)
    low = points.min(axis=(0, 1))
    high = points.max(axis=(0, 1))
    step = (high - low) / UINT16_MAX
    if (step <= 0).any():
        raise ValueError("Both coordinate axes must have nonzero span.")

    # Version 1 is little-endian. After the two topology arrays, frames are
    # grouped by branch, then phase. Within a frame: XY, ratio, stress, class.
    binary = bytearray(edges.astype("<u2").tobytes() + cells.astype("<u2").tobytes())
    for coords, ratio, wall_stress in zip(points, ratios, wall_stresses):
        quantised = np.rint((coords - low) / step).astype("<u2")
        binary.extend(quantised.tobytes())
        binary.extend(ratio.astype("<f4").tobytes())
        binary.extend(wall_stress.astype("<f4").tobytes())
        binary.extend(classify(ratio).astype("u1").tobytes())

    stress_limits = np.percentile(np.concatenate(wall_stresses), [0.5, 99.5])
    if stress_limits[0] >= stress_limits[1]:
        raise ValueError("Stress colour limits must have nonzero span.")
    header = {
        "version": VERSION,
        "seed": 1001,
        "boundary": "fixed",
        "softening": 0.75,
        "branches": list(BRANCHES),
        "phases": PHASES,
        "counts": {"nodes": node_count, "edges": len(edges), "cells": len(cells)},
        "coordinates": {"offset": low.tolist(), "step": step.tolist()},
        "referenceArea": reference_area,
        "stressLimits": stress_limits.tolist(),
        "binary": f"seed-1001-v{VERSION}.bin",
        "byteLength": len(binary),
    }

    DESTINATION.mkdir(parents=True, exist_ok=True)
    (DESTINATION / header["binary"]).write_bytes(binary)
    (DESTINATION / f"seed-1001-v{VERSION}.json").write_text(
        json.dumps(header, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE, help="directory containing the two seed 1001 branches")
    export(parser.parse_args().source)
