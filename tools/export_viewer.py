#!/usr/bin/env python3
"""Export the saved snapshots of one seed for the paper companion."""

import argparse
import gzip
import json
from pathlib import Path

import numpy as np

from export_tracking import BOOK as ROOT, frame_block, UINT16_MAX

from snapshot_statistics import BOUNDARIES, BRANCHES, CLASSES, MAGNITUDES, classify


DESTINATION = ROOT / "site/media/viewer"
# Seed 1001 is the one shown in the paper figures. Its colour scales are used for every exported seed.
SEED = 1001
# The typical seed is the one whose paired-difference curves sit closest to the median.
TYPICAL_SEED = 1026


def seed_destination(seed):
    return DESTINATION if seed == SEED else DESTINATION / f"seed-{seed}"
FIELDS = ("points", "areas", "stress", "strain", "classes")


def seed_directory(raw_root, prefix, magnitude, seed_number):
    experiment = raw_root / f"{prefix}_m{magnitude:03d}_n100"
    matches = sorted(experiment.glob(f"**/seed_{seed_number}/common_initial_state.npz"))
    if len(matches) != 1:
        raise ValueError(f"Expected one seed {seed_number} under {experiment}, found {len(matches)}.")
    return matches[0].parent


def read_config(seed, magnitude, seed_number):
    metadata = json.loads((seed / "pair_metadata.json").read_text())
    config = metadata["configuration"]
    softening = config["softening"]
    if metadata["seed"] != seed_number or round(100 * softening["magnitude"]) != magnitude:
        raise ValueError(f"Unexpected run metadata in {seed}.")
    phases = list(range(0, config["agent_total_iterations"] + 1, config["spatial_output_interval"]))
    modulus = {
        "initial": config["E_initial"],
        "start": phases[0] + 1,
        "duration": softening["duration"],
        "recoveryRate": softening["recovery_rate"],
    }
    return phases, modulus


def read_pair(seed, phases, geometry):
    with np.load(seed / "control/spatial_phase_0000.npz") as initial:
        # seed_rows uses the median of this same control snapshot for both branches.
        reference = float(np.median(initial["cell_area"]))
    if not np.isfinite(reference) or reference <= 0:
        raise ValueError(f"Invalid phase-0 reference area in {seed}.")

    counts = geometry["counts"]
    shapes = ((counts["nodes"], 2), (counts["cells"],), (counts["edges"],), (counts["edges"],))
    pair = {}
    for branch in BRANCHES:
        frames = []
        for phase in phases:
            path = seed / branch / f"spatial_phase_{phase:04d}.npz"
            with np.load(path) as frame:
                if (frame["phase"].item() != phase
                        or not np.array_equal(frame["edges"], geometry["edges"])
                        or not np.array_equal(frame["hex_cells"], geometry["cells"])):
                    raise ValueError(f"Unexpected phase or topology in {path}.")
                ratios = frame["cell_area"] / reference
                values = (frame["points"], ratios, frame["stress"], frame["strain"])
                if any(a.shape != s or not np.isfinite(a).all() for a, s in zip(values, shapes)):
                    raise ValueError(f"Invalid frame values in {path}.")
                frames.append((*values, classify(ratios)))
        pair[branch] = [np.stack(column) for column in zip(*frames)]
    return reference, pair


def quantise(values, axis):
    """Use the tracking coordinate quantisation over the full data range."""
    low = values.min(axis=axis)
    high = values.max(axis=axis)
    step = (high - low) / UINT16_MAX
    if np.any(step <= 0):
        raise ValueError("Quantised values must have nonzero span.")
    codes = np.rint((values - low) / step)
    return codes, {"offset": low.tolist(), "step": step.tolist()}


def encode_boundary(name, seeds, phases, geometry):
    runs = {}
    histories = []
    for magnitude, seed in seeds.items():
        reference, pair = read_pair(seed, phases, geometry)
        indices = {}
        for branch, history in pair.items():
            # The control history is shared by the softening levels in these batches.
            for index, known in enumerate(histories):
                if all(np.array_equal(a, b) for a, b in zip(history, known)):
                    break
            else:
                index = len(histories)
                histories.append(history)
            indices[branch] = index
        runs[str(magnitude)] = {"referenceArea": reference, "history": indices}

    blocks = []
    quantisation = {}
    for field, column in zip(FIELDS, zip(*histories)):
        values = np.stack(column)
        dtype = "u1"
        if field != "classes":
            axis = (0, 1, 2) if field == "points" else None
            values, quantisation[field] = quantise(values, axis)
            dtype = "<u2"
        blocks.append(frame_block(values.reshape(len(histories), len(phases), -1), dtype))

    binary = b"".join(blocks)
    compressed = gzip.compress(binary, compresslevel=6, mtime=0)
    header = {
        "binary": f"{name}.bin.gz",
        "runs": runs,
        "historyCount": len(histories),
        "quantisation": quantisation,
        "byteLength": len(binary),
        "compressedByteLength": len(compressed),
    }
    return header, compressed


def export(raw_root, seed_number=SEED):
    from regenerate_6panel_seed_outputs import (
        CLASS_COLORS, STRESS_COLORS, STRESS_GAMMA, STRAIN_COLORS,
    )

    all_seeds = {
        boundary: {m: seed_directory(raw_root, prefix, m, seed_number) for m in MAGNITUDES}
        for boundary, (_, prefix, _) in BOUNDARIES.items()
    }
    initial_seed = all_seeds["fixed_boundary"][MAGNITUDES[0]]
    phases, modulus = read_config(initial_seed, MAGNITUDES[0], seed_number)
    for seeds in all_seeds.values():
        for magnitude, seed in seeds.items():
            if read_config(seed, magnitude, seed_number) != (phases, modulus):
                raise ValueError(f"Frame sampling or softening schedule differs in {seed}.")

    with np.load(initial_seed / "control/spatial_phase_0000.npz") as initial:
        edges, cells = initial["edges"], initial["hex_cells"]
        counts = {"nodes": len(initial["points"]), "edges": len(edges), "cells": len(cells)}
    geometry = {"counts": counts, "edges": edges, "cells": cells}
    paper_limits = json.loads(
        (ROOT / f"data/snapshots/fixed_boundary/seed_{SEED}/colour_scales.json").read_text()
    )
    manifest = {
        "version": 1,
        "seed": seed_number,
        "phases": phases,
        "levels": MAGNITUDES,
        "branches": BRANCHES,
        "geometry": {"counts": counts, "edges": edges.ravel().tolist(), "cells": cells.ravel().tolist()},
        "classes": dict(zip(CLASSES, CLASS_COLORS)),
        "colourScales": {
            "stress": {"limits": paper_limits["stress"], "colours": STRESS_COLORS, "gamma": STRESS_GAMMA},
            "strain": {"limits": paper_limits["strain"], "colours": STRAIN_COLORS, "gamma": 1},
        },
        "modulus": modulus,
        "boundaries": {},
    }
    outputs = {}
    for boundary, seeds in all_seeds.items():
        header, compressed = encode_boundary(boundary, seeds, phases, geometry)
        manifest["boundaries"][boundary] = header
        outputs[header["binary"]] = compressed

    outputs["manifest.json"] = (json.dumps(manifest, separators=(",", ":"), allow_nan=False) + "\n").encode()
    destination = seed_destination(seed_number)
    curves = DESTINATION / "curves.json"
    total = sum(len(content) for content in outputs.values()) + (curves.stat().st_size if curves.exists() else 0)
    if total >= 8_000_000:
        raise ValueError(f"Viewer export exceeds the size limit at {total:,} bytes.")
    destination.mkdir(parents=True, exist_ok=True)
    for name, content in outputs.items():
        (destination / name).write_bytes(content)
        print(f"{destination.relative_to(ROOT)}/{name}  {len(content):,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-root", type=Path, required=True, help="Read-only experiment_results directory")
    parser.add_argument("--seed", type=int, default=SEED, help="Seed to export (default: the paper seed)")
    arguments = parser.parse_args()
    export(arguments.raw_root, arguments.seed)
