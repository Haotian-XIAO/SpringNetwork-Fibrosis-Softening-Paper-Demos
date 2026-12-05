# A spring model of pulmonary fibrosis

````{container} model-intro
```{container} model-intro-copy
Alveoli are tiny air sacs in the lung. Each hexagon in this flat model represents one alveolus. The model treats each alveolar wall as a spring. Stiffer springs represent areas that stiffen in pulmonary fibrosis.

Compare a run without softening and a run with softening. In the run with softening, some springs soften for a time. Watch how alveoli change size and how the loads on their walls change.

- [Watch remodelling](remodelling.md#videos) across four softening strengths.
- [Explore regions](tracking.md) to compare the same alveoli with and without 75% softening.
- [Browse the figures](figure-1.md) and start with the two runs in Figure 1.
- [Run the notebooks](#run-the-notebooks) to regenerate the figures and table.
```

```{raw} html
<figure class="model-schematic">
  <img src="_static/model-schematic.png" width="704" height="640"
       alt="Arrows point to an alveolus, a grey spring and a darker spring that is stiffer.">
  <figcaption>Model schematic</figcaption>
</figure>
```
````

Each phase is one remodelling step in the model. Phases have no set length in real time. Each seed gives one random starting pattern of fibrosis. The examples on this site use seed 1001.

## Why temporary softening

````{container} model-intro
```{container} model-intro-copy
Early fibroblastic foci are rich in soft matrix with glycosaminoglycans that take up the Alcian blue stain. The foci later become rich in collagen and stiffen. To mimic the soft stage, the model lowers a stiff wall’s material stiffness (Young’s modulus) by a fixed fraction. It holds that lower stiffness for 150 phases before a slow recovery.
```

```{raw} html
<figure class="model-schematic histology-photo">
  <img src="_static/histology/ff_alcian_blue.jpg" width="1400" height="1262"
       alt="A blue-stained fibroblastic focus among thin alveolar walls, with a scale bar.">
  <figcaption>Fibroblastic foci after pH 1.5 Alcian blue staining disclosing their glycosaminoglycan content, which corresponds to the soft matter component. The bar indicates 100 µm.
    <span class="histology-credit">Courtesy of Drs V Thomas de Monpréville &amp; JF Bernaudin. Hôpital Marie Lannelongue France</span>
  </figcaption>
</figure>
```
````

## Run the notebooks

Open a notebook to see its code and results. Run it on Binder from the launch menu. To run it on your computer, use the [local setup instructions](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#run-locally).

| Notebook | Paper item | Running time |
|---|---|---:|
| [Fig1](demos/Fig1.ipynb) | Fig. 1 · Paired snapshots with a fixed outer edge | 2.79 s |
| [Fig2](demos/Fig2.ipynb) | Fig. 2 · Shares of alveoli by size class and areas of connected patches | 2.45 s |
| [Fig3](demos/Fig3.ipynb) | Fig. 3 · Wall stress, strain and stiffness by region | 2.17 s |
| [Fig5](demos/Fig5.ipynb) | Fig. 5 (supplement) · Paired snapshots with a constant force on the outer edge | 2.51 s |
| [Fig6](demos/Fig6.ipynb) | Fig. 6 (supplement) · Results across runs with a constant force on the outer edge | 3.25 s |
| [Table2](demos/Table2.ipynb) | Table 2 · Comparison of boundary conditions at 75% softening | 1.04 s |

We timed the default settings on macOS arm64 with Python 3.12.2. The times include IPython startup. By default, the notebooks use the bundled tables or snapshots to regenerate the results. Use the Parameters cell to run a new simulation or recalculate results from the raw archive.

New simulations use the verified Spring-model source at commit `463a996e27cd4b33eb37bac8034f1665d721863a`. The full raw archive is planned for Zenodo under `[ZENODO DOI]`. See [Model source and simulation](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#model-source-and-simulation) for the commands to fetch the model and run the full set of simulations.

## Citation

[AUTHORS] ([YEAR]). [TITLE]. In preparation.
