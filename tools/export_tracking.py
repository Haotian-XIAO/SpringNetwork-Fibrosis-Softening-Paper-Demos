#!/usr/bin/env python3
"""Export the fixed-boundary, 75% softening pair from an existing seed folder.

The intermediate frames come from a rerun of seed 1001 with the same model
version (463a996), checked against the published snapshots at every 25th phase.
All cell classes were identical, with single-cell area differences of up to
about 1.6% in the run with softening.

The original rerun used this command from the repository root.

    /opt/anaconda3/bin/python3 -B _build_inputs/site_tracking_v2_impl/rerun_seed_1001.py

Export the saved rerun with the following command.

    /opt/anaconda3/bin/python3 -B tools/export_tracking.py --source _build_inputs/site_tracking_v2_impl/rerun
"""

import argparse
import gzip
import json
from pathlib import Path
import sys

import numpy as np

BOOK = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BOOK / "demos"))
from snapshot_statistics import BRANCHES, cell_edge_index, classify


DESTINATION = BOOK / "media/tracking"
PHASES = sorted(set(range(0, 601, 3)) | set(range(0, 601, 25)))
VERSION = 2
UINT16_MAX = np.iinfo(np.uint16).max


def frame_block(values, dtype):
    """Store a [branch, frame, value] array in [byte, branch, value, frame] order."""
    ordered = np.ascontiguousarray(values.swapaxes(1, 2), dtype=dtype)
    return ordered.view("u1").reshape(-1, ordered.itemsize).T.tobytes()


def export(source):
    seed_folder = source / "pilot_m075_n100/seed_1001"
    if seed_folder.is_dir():
        source = seed_folder
    with np.load(source / "control/spatial_phase_0000.npz") as baseline:
        edges = baseline["edges"]
        cells = baseline["hex_cells"]
        fibrotic = baseline["initial_fibrotic"]
        reference_area = float(np.median(baseline["cell_area"]))
        node_count = len(baseline["points"])
    if not np.isfinite(reference_area) or reference_area <= 0:
        raise ValueError("Phase-0 reference area must be finite and positive.")
    if not 0 < node_count <= UINT16_MAX + 1:
        raise ValueError("Node indices cannot be stored as uint16.")
    if fibrotic.shape != (len(edges),) or fibrotic.dtype != np.bool_:
        raise ValueError("Expected one initial fibrosis flag per edge.")
    for indices in (edges, cells):
        if indices.min() < 0 or indices.max() >= node_count:
            raise ValueError("Topology references a node outside the point array.")

    wall_indices = cell_edge_index(edges, cells)
    points, ratios, wall_stresses, wall_strains = [], [], [], []
    for branch in BRANCHES:
        for phase in PHASES:
            path = source / branch / f"spatial_phase_{phase:04d}.npz"
            with np.load(path) as snapshot:
                if snapshot["phase"].item() != phase:
                    raise ValueError(f"Unexpected phase in {path}.")
                if not (np.array_equal(snapshot["edges"], edges)
                        and np.array_equal(snapshot["hex_cells"], cells)
                        and np.array_equal(snapshot["initial_fibrotic"], fibrotic)):
                    raise ValueError(f"Topology or initial fibrosis mask differs in {path}.")
                coords = snapshot["points"]
                ratio = snapshot["cell_area"] / reference_area
                # Figure 3 averages the six saved values, retaining the strain sign.
                wall_stress = snapshot["stress"][wall_indices].mean(axis=1, dtype=np.float64)
                wall_strain = snapshot["strain"][wall_indices].mean(axis=1, dtype=np.float64)
                if (coords.shape != (node_count, 2) or ratio.shape != (len(cells),)
                        or not all(np.isfinite(a).all() for a in (coords, ratio, wall_stress, wall_strain))):
                    raise ValueError(f"Invalid frame arrays in {path}.")
                points.append(coords)
                ratios.append(ratio)
                wall_stresses.append(wall_stress)
                wall_strains.append(wall_strain)

    points = np.stack(points)
    low = points.min(axis=(0, 1))
    high = points.max(axis=(0, 1))
    step = (high - low) / UINT16_MAX
    if (step <= 0).any():
        raise ValueError("Both coordinate axes must have nonzero span.")

    # Version 2 uses little-endian values and one bit per edge for the mask.
    # Grouping byte planes and each value's history improves gzip compression.
    # The per-cell values retain double precision for branch differences and CSV.
    shape = (len(BRANCHES), len(PHASES), -1)
    ratio = np.stack(ratios).reshape(shape)
    stress = np.stack(wall_stresses).reshape(shape)
    strain = np.stack(wall_strains).reshape(shape)
    quantised = np.rint((points - low) / step).reshape(shape)
    binary = b"".join((
        edges.astype("<u2").tobytes(),
        cells.astype("<u2").tobytes(),
        np.packbits(fibrotic, bitorder="little").tobytes(),
        frame_block(quantised, "<u2"),
        frame_block(ratio, "<f8"),
        frame_block(stress, "<f8"),
        frame_block(strain, "<f8"),
        frame_block(classify(ratio), "u1"),
    ))
    compressed = gzip.compress(binary, compresslevel=6, mtime=0)

    stress_limits = np.percentile(stress, [0.5, 99.5])
    strain_limits = np.percentile(strain, [0.5, 99.5])
    if stress_limits[0] >= stress_limits[1] or strain_limits[0] >= strain_limits[1]:
        raise ValueError("Mechanics colour limits must have nonzero span.")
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
        "classThresholds": [0.75, 1.25],
        "stressLimits": stress_limits.tolist(),
        "strainLimits": strain_limits.tolist(),
        "binary": f"seed-1001-v{VERSION}.bin.gz",
        "byteLength": len(binary),
        "compressedByteLength": len(compressed),
    }

    DESTINATION.mkdir(parents=True, exist_ok=True)
    (DESTINATION / header["binary"]).write_bytes(compressed)
    (DESTINATION / f"seed-1001-v{VERSION}.json").write_text(
        json.dumps(header, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True,
                        help="rerun root or seed directory containing the control and softening branches")
    export(parser.parse_args().source)
