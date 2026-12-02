"""Recompute the region and connected-patch CSVs from paired raw snapshots.

The calculations follow region_stats.py, cf_region_stats.py and patch_stats.py.
"""

from pathlib import Path

import numpy as np
import pandas as pd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from simulation import BOUNDARIES

CLASSES = ("contracted", "preserved", "enlarged")
BRANCHES = ("control", "softening")
MAGNITUDES = (5, 25, 50, 75)
KEYS = ["magnitude", "seed", "branch", "phase"]


def classify(r):
    return np.where(r < 0.75, 0, np.where(r <= 1.25, 1, 2))


def cell_edge_index(edges, hex_cells):
    lookup = {(int(a), int(b)): i for i, (a, b) in enumerate(edges)}
    idx = np.empty(hex_cells.shape, dtype=np.int64)
    for c, cell in enumerate(hex_cells):
        for k in range(6):
            a, b = int(cell[k]), int(cell[(k + 1) % 6])
            idx[c, k] = lookup[(min(a, b), max(a, b))]
    return idx


def neighbour_pairs(cell_edges):
    owner = {}
    pairs = []
    for c, row in enumerate(cell_edges):
        for edge in row:
            if edge in owner:
                pairs.append((owner[edge], c))
            else:
                owner[edge] = c
    return np.array(pairs, dtype=int).reshape(-1, 2)


def patch_sizes(in_class, pairs, n):
    keep = in_class[pairs[:, 0]] & in_class[pairs[:, 1]]
    p = pairs[keep]
    graph = coo_matrix((np.ones(len(p)), (p[:, 0], p[:, 1])), shape=(n, n))
    _, labels = connected_components(graph, directed=False)
    sizes = np.bincount(labels[in_class]) if in_class.any() else np.array([0])
    return sizes[sizes > 0]


def region_rows(snapshot, key, cell_edges, t0, area_ratio):
    strain = snapshot["strain"][cell_edges].mean(axis=1)
    stress = snapshot["stress"][cell_edges].mean(axis=1)
    modulus = snapshot["E"][cell_edges].mean(axis=1)
    for k, name in enumerate(CLASSES):
        mask = t0 == k
        if not mask.any():
            continue
        st = stress[mask]
        yield dict(key, t0_region=name, n_cells=int(mask.sum()), mean_strain=strain[mask].mean(),
                   mean_stress=st.mean(), stress_cv=st.std() / st.mean() if st.mean() else np.nan,
                   strain_cv=strain[mask].std() / strain[mask].mean(), mean_E=modulus[mask].mean(),
                   mean_area_ratio=area_ratio[mask].mean())


def patch_row(key, current_class, pairs):
    row = dict(key)
    n = len(current_class)
    for k, prefix in enumerate(("con", "pre", "enl")):
        mask = current_class == k
        sizes = patch_sizes(mask, pairs, n)
        largest = sizes.max() if len(sizes) else 0
        row.update({f"{prefix}_frac": mask.mean(), f"{prefix}_n_patches": len(sizes),
                    f"{prefix}_n_patches_ge5": int((sizes >= 5).sum()),
                    f"{prefix}_largest_patch_frac": largest / n,
                    f"{prefix}_largest_patch_share": largest / max(mask.sum(), 1)})
    return row


def seed_rows(magnitude, seed_dir):
    seed = int(seed_dir.name.split("_")[1])
    paths = {branch: sorted((seed_dir / branch).glob("spatial_phase_*.npz")) for branch in BRANCHES}
    if not paths["control"] or [p.name for p in paths["control"]] != [p.name for p in paths["softening"]]:
        raise ValueError(f"{seed_dir} must have matched control and softening snapshots.")
    with np.load(seed_dir / "control" / "spatial_phase_0000.npz") as base:
        hex_cells = base["hex_cells"]
        cell_edges = cell_edge_index(base["edges"], hex_cells)
        base_area = base["cell_area"]
    pairs = neighbour_pairs(cell_edges)
    a_ref = float(np.median(base_area))
    t0 = classify(base_area / a_ref)
    regions, fractions, patches = [], [], []
    for branch, snapshots in paths.items():
        for path in snapshots:
            key = dict(magnitude=magnitude, seed=seed, branch=branch, phase=int(path.stem.split("_")[-1]))
            with np.load(path) as snapshot:
                if not np.array_equal(snapshot["hex_cells"], hex_cells):
                    raise ValueError(f"Cell topology differs in {path}.")
                r = snapshot["cell_area"] / a_ref
                current = classify(r)
                regions.extend(region_rows(snapshot, key, cell_edges, t0, r))
                fractions.append(dict(key, frac_contracted=(current == 0).mean(),
                                      frac_preserved=(current == 1).mean(),
                                      frac_enlarged=(current == 2).mean(), r_q05=np.quantile(r, 0.05),
                                      r_q95=np.quantile(r, 0.95), area_cv=r.std() / r.mean()))
                patches.append(patch_row(key, current, pairs))
    return regions, fractions, patches


def compute_statistics(raw_root, out_dir, boundary):
    """Read an experiment_results directory and write its per-seed tables."""
    raw_root, out_dir = Path(raw_root), Path(out_dir)
    _, prefix, _ = BOUNDARIES[boundary]
    regions, fractions, patches = [], [], []
    for magnitude in MAGNITUDES:
        folder = raw_root / f"{prefix}_m{magnitude:03d}_n100"
        for initial in sorted(folder.glob("**/seed_*/common_initial_state.npz")):
            r, f, p = seed_rows(f"{magnitude}%", initial.parent)
            regions.extend(r)
            fractions.extend(f)
            patches.extend(p)
    if not fractions:
        raise FileNotFoundError(f"No {prefix}_m*_n100/seed_*/common_initial_state.npz under {raw_root}.")
    out_dir.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(regions).sort_values(KEYS + ["t0_region"]).to_csv(
        out_dir / "region_wall_stats_by_t0_region.csv", index=False
    )
    pd.DataFrame(fractions).sort_values(KEYS).to_csv(out_dir / "class_fractions_timecourse.csv", index=False)
    patch_table = pd.DataFrame(patches).sort_values(KEYS)
    patch_table.to_csv(out_dir / "class_patches_timecourse.csv", index=False)
    # The standalone enlarged-patch export for constant force covers these two magnitudes.
    enlarged = patch_table if boundary == "fixed_boundary" else patch_table[patch_table.magnitude.isin(["50%", "75%"])]
    enlarged_columns = {"enl_frac": "frac_enlarged", "enl_n_patches": "n_patches",
                        "enl_n_patches_ge5": "n_patches_ge5", "enl_largest_patch_frac": "largest_patch_frac",
                        "enl_largest_patch_share": "largest_patch_share"}
    enlarged[KEYS + list(enlarged_columns)].rename(columns=enlarged_columns).to_csv(
        out_dir / "enlarged_patches_timecourse.csv", index=False
    )
    return out_dir
