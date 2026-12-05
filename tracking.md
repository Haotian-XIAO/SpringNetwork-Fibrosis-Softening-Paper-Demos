# Explore regions

Select alveoli in seed 1001 and follow them through the run without softening and the run with 75% softening. The plots below the grids show how the selected region changes in both runs.

- **Select.** Click alveoli, drag a box, or turn on **Connected patch** to pick a whole patch of one size class.
- **Play.** Move the slider or press **Play**.
- **Colour.** Show size class, wall stress or wall strain, and optionally the initially fibrotic walls.
- **Compare.** **Show difference** plots the run with softening minus the run without.
- **Export.** **Download CSV** saves the selection and its histories.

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
            <option value="class">Alveolar size class</option>
            <option value="stress">Mean wall stress per alveolus</option>
            <option value="strain">Mean wall strain per alveolus</option>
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
        <label class="tracking-field">Class at phase 0
          <select data-start-class>
            <option value="0">Contracted</option>
            <option value="1">Preserved</option>
            <option value="2">Enlarged</option>
          </select>
        </label>
        <button type="button" data-add-class>Add class at phase 0</button>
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
      <ul class="tracking-legend" aria-label="Alveolar size class legend" data-class-legend>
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
    <p id="tracking-keys" class="tracking-sr">Use the arrow keys to move between neighbouring alveoli. Press Space to add or remove one. Press Enter to add the patch when Connected patch is on. When it is off, Enter adds or removes one alveolus.</p>
    <div class="tracking-panes">
      <section class="tracking-pane">
        <h2>Run without softening</h2>
        <div class="tracking-scroll">
          <canvas tabindex="0" aria-label="Run without softening" aria-describedby="tracking-keys">This browser cannot display the interactive grid.</canvas>
        </div>
      </section>
      <section class="tracking-pane">
        <h2>Run with softening</h2>
        <div class="tracking-scroll">
          <canvas tabindex="0" aria-label="Run with softening" aria-describedby="tracking-keys">This browser cannot display the interactive grid.</canvas>
        </div>
      </section>
    </div>
    <section class="tracking-plots" aria-labelledby="tracking-plots-title">
      <div class="tracking-plots-heading">
        <h2 id="tracking-plots-title">How selected regions change</h2>
        <div class="tracking-row">
          <button type="button" aria-pressed="false" data-difference>Show difference</button>
          <button type="button" data-download>Download CSV</button>
        </div>
      </div>
      <div class="tracking-plot-legend">
        <ul class="tracking-legend" data-branch-legend aria-label="Line styles">
          <li><span class="tracking-line" aria-hidden="true"></span>Run with softening</li>
          <li><span class="tracking-line tracking-dashed" aria-hidden="true"></span>Run without softening</li>
        </ul>
        <p data-difference-label hidden>Run with softening minus run without softening</p>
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

Area ratio is each alveolus's area over the reference used for the [size classes](remodelling.md#size-classes). Contracted fraction is the share of selected alveoli below 0.75. Wall stress is in model units and wall strain has no units.

## Technical notes

The viewer shows every third phase and every multiple of 25. Frames between published snapshots come from a rerun of seed 1001 with the same model version. We checked the rerun against the published snapshots at every 25th phase. The alveolar size classes matched. In the run with softening, individual alveolar areas differed by up to about 1.6%.

For wall stress and wall strain, the viewer averages the six saved values for each alveolus. It then gives each selected alveolus equal weight. Strain keeps its sign. Both colour scales use the 0.5th and 99.5th percentiles as their limits. The limits come from values pooled across phases and both runs.
