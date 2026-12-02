"""Rerun a seed pair with the production parameters and the pinned model."""

from dataclasses import replace
from pathlib import Path
from unittest.mock import patch

from get_model import MODEL_COMMIT, model_source

BOUNDARIES = {
    "fixed_boundary": ("fixed", "pilot", 2000),
    "constant_force": ("constant_force", "cf", 60000),
}


def run_simulation(output_root, boundary, magnitude, phase_limit=None, model_path=None, seed=1001):
    """Return the directory containing the control and softening snapshots."""
    model_source(model_path)
    from pulmonary_fibrosis_model import baseline_config, run_pair

    boundary_mode, prefix, preconvergence = BOUNDARIES[boundary]
    config = baseline_config()
    phases = config.agent_total_iterations if phase_limit is None else phase_limit
    if not 1 <= phases <= config.agent_total_iterations:
        raise ValueError(f"phase_limit must be between 1 and {config.agent_total_iterations}.")
    if magnitude not in (0.05, 0.25, 0.50, 0.75):
        raise ValueError("Choose a production magnitude of 0.05, 0.25, 0.50, or 0.75.")
    config = replace(
        config,
        boundary_mode=boundary_mode,
        preconvergence_iterations=preconvergence,
        agent_total_iterations=phases,
        softening=replace(config.softening, magnitude=magnitude),
    )
    folder = Path(output_root) / f"{prefix}_m{round(100 * magnitude):03d}_n100"
    # The canonical package digest was verified above. Supply this provenance for
    # source archives as well as checkouts, without a Git call in the model driver.
    with patch(
        "pulmonary_fibrosis_model.experiment._git_value",
        side_effect=lambda args: MODEL_COMMIT if args[0] == "rev-parse" else "",
    ):
        run_pair(seed, config, folder)
    return folder / f"seed_{seed}"
