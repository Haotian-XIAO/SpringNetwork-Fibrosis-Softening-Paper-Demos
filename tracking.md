# Explore regions

Follow the same alveoli through paired fixed-boundary runs, with 75% softening in the second run. The viewer shows every third phase and every multiple of 25. Intermediate frames come from a rerun of seed 1001 with the same model version, checked against published snapshots at every 25th phase, with identical cell classes and single-cell area differences of up to about 1.6% in the run with softening.

Use the slider or select a speed and press **Play**. Click or tap a cell to toggle it, or use the arrow keys to focus a cell and press Space. With **Connected patch** enabled, click, tap or press Enter to add the wall-connected patch of its phase-0 class. **Grow one ring** adds immediate wall-sharing neighbours to the active region, and **Add phase-0 class** adds all cells of the chosen starting class. Drag a box to add cells by their centres. On a touchscreen, enable **Box select** before dragging and disable it to scroll a zoomed pane.

Use **Colour by** for class, stress or strain, and turn on **Initially fibrotic walls** to see those walls in both panes. **Show branch difference** switches all plots to with softening minus without softening. **Download CSV** saves the region cell IDs and both branches' histories.

```{raw} html
<link rel="stylesheet" href="_static/tracking/viewer.css">
<script defer src="_static/tracking/tracking-data.js"></script>
<script defer src="_static/tracking/viewer.js"></script>

<section class="tracking" aria-label="Region tracking viewer">
  <p data-viewer-status role="status"></p>
  <noscript><p>Enable JavaScript to use the viewer.</p></noscript>
  <div data-viewer-controls hidden>
    <div class="tracking-controls">
      <div class="tracking-row">
        <button type="button" data-play>Play</button>
        <label class="tracking-field">Speed
          <select data-speed>
            <option value="20">Normal</option>
            <option value="60">Slow</option>
          </select>
        </label>
        <div class="tracking-phase">
          <label for="tracking-phase">Phase <output for="tracking-phase" aria-live="off">0</output></label>
          <input id="tracking-phase" type="range" min="0" step="1" value="0">
        </div>
        <label class="tracking-field">Colour by
          <select data-colour>
            <option value="class">Alveolar class</option>
            <option value="stress">Mean wall stress per cell</option>
            <option value="strain">Mean wall strain per cell</option>
          </select>
        </label>
      </div>
      <fieldset class="tracking-regions">
        <legend>Active region</legend>
        <label class="tracking-region region-1"><input type="radio" name="tracking-region" value="0" checked>
          <span class="tracking-swatch" aria-hidden="true"></span>Region 1 <span data-cell-count>(0)</span></label>
        <label class="tracking-region region-2"><input type="radio" name="tracking-region" value="1">
          <span class="tracking-swatch" aria-hidden="true"></span>Region 2 <span data-cell-count>(0)</span></label>
        <label class="tracking-region region-3"><input type="radio" name="tracking-region" value="2">
          <span class="tracking-swatch" aria-hidden="true"></span>Region 3 <span data-cell-count>(0)</span></label>
      </fieldset>
      <div class="tracking-row">
        <label class="tracking-field">Phase-0 class
          <select data-start-class>
            <option value="0">Contracted</option>
            <option value="1">Preserved</option>
            <option value="2">Enlarged</option>
          </select>
        </label>
        <button type="button" data-add-class>Add phase-0 class</button>
        <button type="button" aria-pressed="false" data-patch-select>Connected patch</button>
        <button type="button" data-grow-ring>Grow one ring</button>
        <button type="button" data-clear-region>Clear region</button>
        <button type="button" data-clear-all>Clear all</button>
      </div>
      <p class="tracking-selection-status" data-selection-status role="status"></p>
    </div>
    <div class="tracking-map-tools">
      <div class="tracking-row" role="group" aria-label="Pane controls">
        <button type="button" aria-pressed="false" data-box-select>Box select</button>
        <button type="button" aria-pressed="false" data-fibrotic>Initially fibrotic walls</button>
        <button type="button" aria-label="Zoom out" data-zoom-out>−</button>
        <output data-zoom aria-live="off">100%</output>
        <button type="button" aria-label="Zoom in" data-zoom-in>+</button>
      </div>
      <ul class="tracking-legend" aria-label="Alveolar class legend" data-class-legend>
        <li><span class="tracking-swatch" aria-hidden="true"></span>Contracted</li>
        <li><span class="tracking-swatch" aria-hidden="true"></span>Preserved</li>
        <li><span class="tracking-swatch" aria-hidden="true"></span>Enlarged</li>
      </ul>
      <div class="tracking-scale" data-mechanics-legend hidden>
        <span data-scale-label></span>
        <span class="tracking-gradient" aria-hidden="true"></span>
        <span data-scale-low></span>
        <span data-scale-high></span>
      </div>
    </div>
    <p id="tracking-keys" class="tracking-sr">Arrow keys move between adjacent cells. Space toggles a cell. Enter adds its patch when Connected patch is on and toggles the cell otherwise.</p>
    <div class="tracking-panes">
      <section class="tracking-pane">
        <h2>Without softening</h2>
        <div class="tracking-scroll">
          <canvas tabindex="0" aria-label="Network without softening" aria-describedby="tracking-keys">The network is displayed on an interactive canvas.</canvas>
        </div>
      </section>
      <section class="tracking-pane">
        <h2>With softening</h2>
        <div class="tracking-scroll">
          <canvas tabindex="0" aria-label="Network with softening" aria-describedby="tracking-keys">The network is displayed on an interactive canvas.</canvas>
        </div>
      </section>
    </div>
    <section class="tracking-plots" aria-labelledby="tracking-plots-title">
      <div class="tracking-plots-heading">
        <h2 id="tracking-plots-title">Region histories</h2>
        <div class="tracking-row">
          <button type="button" aria-pressed="false" data-difference>Show branch difference</button>
          <button type="button" data-download>Download CSV</button>
        </div>
      </div>
      <div class="tracking-plot-legend">
        <ul class="tracking-legend" data-branch-legend aria-label="Line styles">
          <li><span class="tracking-line" aria-hidden="true"></span>With softening</li>
          <li><span class="tracking-line tracking-dashed" aria-hidden="true"></span>Without softening</li>
        </ul>
        <p data-difference-label hidden>With softening − without softening</p>
      </div>
      <div class="tracking-chart-grid">
        <section class="tracking-chart">
          <h3 id="tracking-area">Mean area ratio</h3>
          <svg role="img" aria-labelledby="tracking-area" data-metric="area"></svg>
        </section>
        <section class="tracking-chart">
          <h3 id="tracking-fraction">Contracted fraction (%)</h3>
          <svg role="img" aria-labelledby="tracking-fraction" data-metric="contracted"></svg>
        </section>
        <section class="tracking-chart">
          <h3 id="tracking-stress">Mean wall stress (model units)</h3>
          <svg role="img" aria-labelledby="tracking-stress" data-metric="stress"></svg>
        </section>
        <section class="tracking-chart">
          <h3 id="tracking-strain">Mean wall strain</h3>
          <svg role="img" aria-labelledby="tracking-strain" data-metric="strain"></svg>
        </section>
      </div>
    </section>
  </div>
</section>
```

## What the plots measure

- **Area ratio** is the cell area divided by the median cell area in the run without softening at phase 0. A ratio below 0.75 is contracted, a ratio from 0.75 through 1.25 is preserved, and a ratio above 1.25 is enlarged.
- **Contracted fraction** is the share of the selected cells classed as contracted at the displayed phase. The selected cell IDs are shared across phases and runs.
- **Mean wall stress** in model units and **mean wall strain** (dimensionless) average each cell’s six saved values, then give each selected cell equal weight. Strain retains its sign. Both colour scales clip at the pooled 0.5th and 99.5th percentiles across phases and branches.

[Figure 1](figure-1.md) shows the paired snapshots. [Figure 2](demos/Fig2.ipynb) covers alveolar classes and patches, and [Figure 3](demos/Fig3.ipynb) covers regional wall mechanics. See the [Remodelling videos](remodelling.md#videos) for the other softening strengths.
