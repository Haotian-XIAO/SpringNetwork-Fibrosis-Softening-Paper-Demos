# Fibroblastic foci soft matter in a spring model

Interactive companion to an article in preparation on the transient soft matter of fibroblastic foci in progressive pulmonary fibrosis.

## The question

````{container} model-intro
```{container} model-intro-copy
Fibroblastic foci are first rich in soft matrix. Their glycosaminoglycans take up the Alcian blue stain. Later the foci become rich in collagen and stiffen. The article asks how this transient soft phase changes the architecture of the surrounding alveoli.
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

## The model

````{container} model-intro
```{container} model-intro-copy
Each hexagon represents one alveolus and each alveolar wall is a spring. Stiffer springs represent fibrotic walls. To mimic the soft phase, a stiff wall's Young's modulus drops by a fixed fraction, stays low for 150 phases and then recovers slowly. Every result compares a run with softening against the same run without softening.

Each phase is one remodelling step and has no set length in real time. Each seed is one random starting pattern of fibrosis. The examples use seed 1001.
```

```{raw} html
<figure class="model-schematic">
  <img src="_static/model-schematic.png" width="704" height="640"
       alt="Arrows point to an alveolus, a grey spring and a darker spring that is stiffer.">
  <figcaption>Model schematic</figcaption>
</figure>
```

````

## Explore the model

- [Watch the remodelling](remodelling.md) at four softening strengths.
- [Follow alveoli over time](tracking.md) in both runs at 75% softening.

## Reproduce the paper

Each page shows one figure or table of the article with the code that makes it. Run it on Binder from its launch menu or follow the [local setup](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#run-locally).

| Page | Paper item | Running time |
|---|---|---:|
| [Paired snapshots](demos/Fig1.ipynb) | Fig. 1 | 2.79 s |
| [Alveolar classes and patches](demos/Fig2.ipynb) | Fig. 2 | 2.45 s |
| [Wall mechanics](demos/Fig3.ipynb) | Fig. 3 | 2.17 s |
| [Boundary conditions compared](demos/Table2.ipynb) | Table 2 | 1.04 s |
| [Constant force snapshots](demos/Fig5.ipynb) | Supplement, Fig. 5 | 2.51 s |
| [Constant force results](demos/Fig6.ipynb) | Supplement, Fig. 6 | 3.25 s |

Times are for the default settings on macOS arm64 with Python 3.12.2. The notebooks use the bundled data by default. New simulations use Spring-model at commit `463a996e27cd4b33eb37bac8034f1665d721863a`, and the full raw archive is planned for Zenodo under `[ZENODO DOI]`. The [README](https://github.com/Haotian-XIAO/SpringNetwork-Fibrosis-Softening-Paper-Demos#model-source-and-simulation) gives the commands.

## Citation

[AUTHORS] ([YEAR]). [TITLE]. In preparation.
