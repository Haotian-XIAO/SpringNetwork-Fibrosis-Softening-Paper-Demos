# A computational model of soft fibroblastic foci in lung fibrosis

Interactive companion to an article in preparation on the transient soft phase of fibroblastic foci in progressive pulmonary fibrosis. Early fibroblastic foci are rich in proteoglycans and may be soft for a while. Later foci are rich in collagen and stiff. The article asks how this transient soft phase changes the architecture of the surrounding alveoli, using a two-dimensional spring model in which each hexagon is one alveolus and each wall is a spring.

- [Watch the remodelling](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/remodelling.html) at four softening strengths.
- [Follow alveoli over time](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/tracking.html) in both runs at 75% softening.
- [Reproduce the paper](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/#reproduce-the-paper) figure by figure, or [run the notebooks](#notebooks) locally.

Each phase is one remodelling step in the model. Phases have no set length in real time. Each seed gives one random starting pattern of fibrosis. The viewer opens on seed 1026, a typical run whose curves lie closest to the median. Seed 1001, the run shown in the paper figures, can be chosen as well.

## Notebooks

Read the notebooks in [Jupyter Book](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/) or [run them on Binder](https://mybinder.org/v2/gh/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos/main?urlpath=lab/tree/demos). To run them on your computer, use the [local setup instructions](#run-locally).

Run each notebook on its own. Its results go in `demos/<notebook name>/`. We timed the default settings on macOS arm64 with Python 3.12.2. The times include IPython startup.

| Notebook | Paper item | Running time |
|---|---|---:|
| [Fig1.ipynb](demos/Fig1.ipynb) | Fig. 1 · Paired snapshots with a fixed outer edge | 2.79 s |
| [Fig2.ipynb](demos/Fig2.ipynb) | Fig. 2 · Shares of alveoli by size class and areas of connected patches | 2.45 s |
| [Fig3.ipynb](demos/Fig3.ipynb) | Fig. 3 · Wall stress, strain and stiffness by region | 2.17 s |
| [Fig5.ipynb](demos/Fig5.ipynb) | Fig. 5 (supplement) · Paired snapshots with a constant force on the outer edge | 2.51 s |
| [Fig6.ipynb](demos/Fig6.ipynb) | Fig. 6 (supplement) · Results across runs with a constant force on the outer edge | 3.25 s |
| [Table2.ipynb](demos/Table2.ipynb) | Table 2 · Comparison of boundary conditions at 75% softening | 1.04 s |

Use the Parameters cell to choose whether to run a simulation, recalculate statistics from raw snapshots or generate a figure or table. The default settings use the bundled data. To recalculate the statistics, turn on `do_statistics` and point `raw_root` to the extracted `experiment_results/` directory.

## Run locally

Run these commands from the repository root. They create a Python environment with conda, install the pinned notebook dependencies and open JupyterLab.

```bash
conda env create -f .binder/environment.yml -n spring-paper-demos
conda activate spring-paper-demos
python -m pip install -r requirements.txt
jupyter lab
```

If you already have Python 3.12.2, use pip to install the same requirements in a virtual environment.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
jupyter lab
```

## Model source and simulation

New simulations use Spring-model at commit `463a996e27cd4b33eb37bac8034f1665d721863a`. The production records for runs with a constant force on the outer edge list this exact revision. For runs with a fixed outer edge, the records list commit `c48a3b37b086501874bfaf469ec13c4cce30bb1e` with local changes. [Pinned Spring-model source](https://github.com/Haotian-XIAO/Spring-model/tree/463a996e27cd4b33eb37bac8034f1665d721863a)

### Reproducibility of new simulations

The figures and tables use the production data. Reruns of seed 1001 at the pinned commit match the fixed-boundary production runs to rounding precision for the first 25 phases. The run without softening also matches to rounding precision when a constant force is applied to the outer edge. Under that same force, the run with softening starts to differ at phase 2. By phase 25 the largest difference in node position was about 0.002 model length units. The production runs used a different NumPy build. A full rerun of seed 1001 with fixed boundaries and 75% softening gave the same class for every alveolus at every 25th phase, and the area of any single alveolus differed by at most 1.6%.

Fetch the model from the repository root with this command before turning on `do_simulate`. The helper checks out the pinned revision in `external/Spring-model/`. Use `SPRING_MODEL_PATH` or set `model_path` in the Parameters cell to use an existing source snapshot. The helper checks the Python source against the expected hash before making the model available to import.

```bash
python demos/get_model.py --fetch
```

Turn on the simulation switch to run seed 1001 with and without softening. Set `simulation_boundary` and `softening_magnitude`. Set `phase_limit` if you want a shorter run. Use a fresh output directory for each pair. If you shorten a run for Figures 1 and 5, set `phases` to phases that run saved.

### Run all seed pairs

Run these commands to use the pinned model for seeds 1001 through 1100. They run all four softening strengths under both boundary conditions. Set `WORKERS` to choose how many seed pairs run at once. The commands use the preconvergence limits from the production records.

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

- `data/statistics/` holds the production CSVs for both boundary conditions. The CSVs total 27,793,653 bytes.
- `data/snapshots/` holds selected snapshots of the grid for seed 1001 at 75% softening. It also holds the shared fibrosis mask, the original grid coordinates and the production colour limits. These files total 3,684,098 bytes.
- The full raw snapshot archive is about 8.5 GB. It is planned for Zenodo under `[ZENODO DOI]`. Keep the `pilot_m*_n100` and `cf_m*_n100` folders under `experiment_results/` when extracting the archive.
- `media/histology/` holds a photograph used with permission of the credited authors. The repository licence does not cover it.

## Citation

[AUTHORS] ([YEAR]). [TITLE]. In preparation.
