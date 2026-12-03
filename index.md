# A spring model of pulmonary fibrosis

````{container} model-intro
```{container} model-intro-copy
Alveoli are tiny air sacs in the lung. In this two-dimensional model, each hexagon represents one alveolus. Springs represent the walls between air spaces. The model uses stiffer springs to represent local stiffening in pulmonary fibrosis.

The demos compare runs with and without temporary softening in some springs. Explore how the air spaces change size and how the loads on their walls change.

- [Watch remodelling](remodelling.md#videos) across four softening strengths.
- [Explore regions](tracking.md) in the paired runs at 75% softening.
- [Browse the figures](figure-1.md), starting with the paired runs in Figure 1.
- [Run the notebooks](#run-the-notebooks) to regenerate the figures and table.
```

```{raw} html
<figure class="model-schematic">
  <img src="_static/model-schematic.png" width="704" height="640"
       alt="Crop of the initial hexagonal lattice. Arrows label the space inside a hexagon, a grey wall spring and a darker, stiffer spring.">
  <figcaption>Model schematic</figcaption>
</figure>
```
````

## Run the notebooks

Open a notebook in the book for its code and outputs. Use the launch menu to run it on Binder or follow the local setup instructions. [Repository README](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#run-locally)

| Notebook | Paper item | Running time |
|---|---|---:|
| [Fig1](demos/Fig1.ipynb) | Fig. 1 · Fixed-boundary lattice and paired snapshots | 2.79 s |
| [Fig2](demos/Fig2.ipynb) | Fig. 2 · Alveolar fractions and connected areas | 2.45 s |
| [Fig3](demos/Fig3.ipynb) | Fig. 3 · Regional wall mechanics | 2.17 s |
| [Fig5](demos/Fig5.ipynb) | Fig. 5 (supplement) · Constant-force lattice and paired snapshots | 2.51 s |
| [Fig6](demos/Fig6.ipynb) | Fig. 6 (supplement) · Constant-force ensemble results | 3.25 s |
| [Table2](demos/Table2.ipynb) | Table 2 · Boundary-condition comparison at 75% softening | 1.04 s |

Running times are measured wall times for the default settings on macOS arm64 with Python 3.12.2, including IPython startup. The Parameters cell enables simulation or recalculation from the raw archive. The default settings regenerate the results from the bundled table or snapshot data.

New simulations use the verified Spring-model source at commit `463a996e27cd4b33eb37bac8034f1665d721863a`. The full raw archive is planned for Zenodo under `[ZENODO DOI]`. The README gives the model checkout and full batch commands. [Model source and simulation](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#model-source-and-simulation)

## Citation

[AUTHORS] ([YEAR]). [TITLE]. In preparation.
