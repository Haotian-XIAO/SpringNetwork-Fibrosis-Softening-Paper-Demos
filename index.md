# [AUTHORS] ([YEAR]). [TITLE]. In preparation.

These notebooks regenerate the model figures for a study of pulmonary fibrosis with transient softening of fibroblastic foci.

Browse the notebooks in the book or launch JupyterLab on Binder to run them. [Jupyter Book](https://haotian-xiao.github.io/SpringNetwork-Fibrosis-Softening-Paper-Demos/) · [![Binder](https://mybinder.org/badge_logo.svg)](https://mybinder.org/v2/gh/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos/main?urlpath=lab/tree/demos)

| Notebook | Paper item | Running time |
|---|---|---:|
| [Fig1](demos/Fig1.ipynb) | Fig. 1 · Fixed-boundary lattice and paired snapshots | 2.79 s |
| [Fig2](demos/Fig2.ipynb) | Fig. 2 · Alveolar fractions and connected areas | 2.45 s |
| [Fig3](demos/Fig3.ipynb) | Fig. 3 · Regional wall mechanics | 2.17 s |
| [Fig5](demos/Fig5.ipynb) | Fig. 5 (supplement) · Constant-force lattice and paired snapshots | 2.51 s |
| [Fig6](demos/Fig6.ipynb) | Fig. 6 (supplement) · Constant-force ensemble results | 3.25 s |
| [Table2](demos/Table2.ipynb) | Table 2 · Boundary-condition comparison at 75% softening | 1.04 s |

Running times are measured wall times for the default settings on macOS arm64 with Python 3.12.2, including IPython startup. The Parameters cell enables simulation or recalculation from the raw archive. The default settings regenerate the results from the bundled table or snapshot data.

New simulations use the verified Spring-model source at commit `463a996e27cd4b33eb37bac8034f1665d721863a`. The full raw archive is planned for Zenodo under `[ZENODO DOI]`. The README gives local conda and pip setup, the model checkout command, and the full batch command. [Repository README](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#readme)
