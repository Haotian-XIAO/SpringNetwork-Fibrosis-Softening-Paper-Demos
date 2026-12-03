# A spring model of pulmonary fibrosis

Alveoli are tiny air sacs in the lung. In this two-dimensional model, each hexagon represents one alveolus. Springs represent the walls between air spaces. The model uses stiffer springs to represent local stiffening in pulmonary fibrosis.

The demos compare runs with and without temporary softening in some springs. Explore how the air spaces change size and how the loads on their walls change.

- [Watch remodelling](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/remodelling.html#videos) across four softening strengths.
- [Explore regions](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/tracking.html) in the paired runs at 75% softening.
- [Browse the figures](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/figure-1.html), starting with the paired runs in Figure 1.
- [Run the notebooks](#notebooks) to regenerate the figures and table.

## Notebooks

Read the notebooks in [Jupyter Book](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/), [run them on Binder](https://mybinder.org/v2/gh/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos/main?urlpath=lab/tree/demos) or follow the [local setup](#run-locally).

Each notebook is independent and writes to `demos/<notebook name>/`. The table gives measured wall times for the default settings on macOS arm64 with Python 3.12.2, including IPython startup.

| Notebook | Paper item | Running time |
|---|---|---:|
| [Fig1.ipynb](demos/Fig1.ipynb) | Fig. 1 · Fixed-boundary lattice and paired snapshots | 2.79 s |
| [Fig2.ipynb](demos/Fig2.ipynb) | Fig. 2 · Alveolar fractions and connected areas | 2.45 s |
| [Fig3.ipynb](demos/Fig3.ipynb) | Fig. 3 · Regional wall mechanics | 2.17 s |
| [Fig5.ipynb](demos/Fig5.ipynb) | Fig. 5 (supplement) · Constant-force lattice and paired snapshots | 2.51 s |
| [Fig6.ipynb](demos/Fig6.ipynb) | Fig. 6 (supplement) · Constant-force ensemble results | 3.25 s |
| [Table2.ipynb](demos/Table2.ipynb) | Table 2 · Boundary-condition comparison at 75% softening | 1.04 s |

The Parameters cell controls simulation, recomputation of statistics from raw snapshots, and figure or table generation. The defaults use the data bundled here. Turn on `do_statistics` and set `raw_root` to an extracted `experiment_results/` directory to recompute the statistics.

## Run locally

From the repository root, create a Python environment using conda, then install the pinned notebook dependencies and launch JupyterLab.

```bash
conda env create -f .binder/environment.yml -n spring-paper-demos
conda activate spring-paper-demos
python -m pip install -r requirements.txt
jupyter lab
```

With Python 3.12.2 already available, you can instead install the same requirements into a virtual environment using pip.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
jupyter lab
```

## Model source and simulation

The notebooks use Spring-model at commit `463a996e27cd4b33eb37bac8034f1665d721863a` for new simulations. The constant-force production metadata records this clean revision. The fixed-boundary production metadata records `c48a3b37b086501874bfaf469ec13c4cce30bb1e` with local changes. [Pinned Spring-model source](https://github.com/Haotian-XIAO/Spring-model/tree/463a996e27cd4b33eb37bac8034f1665d721863a)

### Reproducibility of new simulations

The figures and tables in this repository are drawn from the production data. Replays of seed 1001 at the pinned commit reproduce the fixed-boundary production runs to round-off over the first 25 phases. With a constant force on the boundary, the branch without softening is also reproduced to round-off. The branch with softening departs slightly from the production run from phase 2 on, with a maximum node displacement difference of about 2 × 10⁻³ at phase 25. The production runs used a different NumPy build, and the cause of this departure has not been confirmed.

To enable `do_simulate`, fetch the model from the repository root using the helper. It checks out the pinned revision in `external/Spring-model/`. An existing source snapshot can be selected using `SPRING_MODEL_PATH` or `model_path` in the Parameters cell. The helper verifies the canonical Python source hash before adding it to the import path.

```bash
python demos/get_model.py --fetch
```

The simulation switch runs the control and softening branches for seed 1001. Choose `simulation_boundary`, `softening_magnitude` and an optional `phase_limit`. The model requires a fresh output directory for each pair. For Figures 1 and 5, set `phases` to saved phases of any shortened run.

### Run all seed pairs

The following commands run the pinned model for seeds 1001 through 1100, at all four softening magnitudes and both boundary conditions. `WORKERS` controls the number of concurrent seed pairs. The preconvergence limits come from the production metadata.

```bash
for boundary in fixed constant_force; do
  if [ "$boundary" = fixed ]; then
    prefix=pilot
    preconvergence=2000
  else
    prefix=cf
    preconvergence=60000
  fi
  for code in 005 025 050 075; do
    python external/Spring-model/scripts/run_pairs.py $(seq 1001 1100) \
      --config baseline --workers "${WORKERS:-1}" \
      --boundary-mode "$boundary" --preconvergence-iterations "$preconvergence" \
      --softening-magnitude "0.${code#0}" \
      --output-root "experiment_results/${prefix}_m${code}_n100"
  done
done
```

## Data

- `data/statistics/` contains the production CSVs for both boundary conditions. The CSVs total 27,793,653 bytes.
- `data/snapshots/` contains the selected spatial snapshots for seed 1001 at 75% softening, the common fibrosis mask, the undeformed coordinates and the production colour limits. These files total 3,684,098 bytes.
- The full raw snapshot archive (about 8.5 GB) is planned for Zenodo. DOI to be added as `[ZENODO DOI]`. Keep the `pilot_m*_n100` and `cf_m*_n100` folders under `experiment_results/` when extracting the archive.

## Citation

[AUTHORS] ([YEAR]). [TITLE]. In preparation.
