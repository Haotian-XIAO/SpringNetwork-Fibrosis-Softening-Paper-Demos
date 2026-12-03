# Remodelling

These videos show model outputs for one seed under fixed boundaries, at 5%, 25%, 50% and 75% softening. Seed 1001 was selected because it is the seed shown in Figure 1.

The columns show the paired runs without softening (left) and with softening (right). The top row groups air spaces by size. The middle row shows wall stress and the bottom row shows how much the walls stretch. Both runs in each video use the same stress and strain colour scales. The phase counter runs from 0 to 600 in steps of 25.

[Explore regions](tracking.md) to track individual air spaces through both runs at 75% softening.

## Videos

Open a softening strength to see its phase-600 still and play or download the video.

```{raw} html
<style>
  .remodelling-players details {
    border-block-start: 1px solid var(--pst-color-border, #ccc);
  }
  .remodelling-players summary {
    cursor: pointer;
    font-weight: 600;
    padding-block: 0.75rem;
  }
  .remodelling-players img,
  .remodelling-players video {
    max-width: min(100%, 560px);
    height: auto;
  }
  .remodelling-players button {
    margin-inline-end: 0.75rem;
  }
</style>

<div class="remodelling-players">
  <details name="remodelling-strength">
    <summary>5% softening</summary>
    <p>
      <button type="button" class="btn btn-outline-primary" hidden>Play video</button>
      <a href="_static/remodelling/seed_1001_05pct_evolution.mp4" download>Download 5% softening video (MP4)</a>
    </p>
    <div class="remodelling-example">
      <p><strong>What to look for.</strong> In the top row, compare the large orange group at the right edge of each grid. It looks much the same in both runs at phase 600.</p>
      <div>
        <img src="_static/remodelling/seed_1001_05pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001, with 5% softening on the right and no softening on the left.">
        <video controls playsinline preload="none" width="672" height="912" tabindex="0" hidden
               aria-label="Seed 1001 at 5% softening"></video>
      </div>
    </div>
  </details>

  <details name="remodelling-strength">
    <summary>25% softening</summary>
    <p>
      <button type="button" class="btn btn-outline-primary" hidden>Play video</button>
      <a href="_static/remodelling/seed_1001_25pct_evolution.mp4" download>Download 25% softening video (MP4)</a>
    </p>
    <div class="remodelling-example">
      <p><strong>What to look for.</strong> At phase 600, look in the upper half of each top panel, just left of centre. The round orange group of enlarged air spaces is bigger in the run on the right.</p>
      <div>
        <img src="_static/remodelling/seed_1001_25pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001, with 25% softening on the right and no softening on the left.">
        <video controls playsinline preload="none" width="672" height="912" tabindex="0" hidden
               aria-label="Seed 1001 at 25% softening"></video>
      </div>
    </div>
  </details>

  <details name="remodelling-strength">
    <summary>50% softening</summary>
    <p>
      <button type="button" class="btn btn-outline-primary" hidden>Play video</button>
      <a href="_static/remodelling/seed_1001_50pct_evolution.mp4" download>Download 50% softening video (MP4)</a>
    </p>
    <div class="remodelling-example">
      <p><strong>What to look for.</strong> Play the video and watch the space between the large orange groups in the upper half of the top-right panel. By phase 600, blue patches of contracted air spaces stand out there.</p>
      <div>
        <img src="_static/remodelling/seed_1001_50pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001, with 50% softening on the right and no softening on the left.">
        <video controls playsinline preload="none" width="672" height="912" tabindex="0" hidden
               aria-label="Seed 1001 at 50% softening"></video>
      </div>
    </div>
  </details>

  <details name="remodelling-strength">
    <summary>75% softening</summary>
    <p>
      <button type="button" class="btn btn-outline-primary" hidden>Play video</button>
      <a href="_static/remodelling/seed_1001_75pct_evolution.mp4" download>Download 75% softening video (MP4)</a>
    </p>
    <div class="remodelling-example">
      <p><strong>What to look for.</strong> Follow the blue band of contracted air spaces near the centre of the top-right panel. At phase 600, compare that same area in the top-left panel.</p>
      <div>
        <img src="_static/remodelling/seed_1001_75pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001, with 75% softening on the right and no softening on the left.">
        <video controls playsinline preload="none" width="672" height="912" tabindex="0" hidden
               aria-label="Seed 1001 at 75% softening"></video>
      </div>
    </div>
  </details>
</div>

<script>
  (() => {
    const players = document.querySelectorAll(".remodelling-players details");

    for (const player of players) {
      const poster = player.querySelector("img");
      const video = player.querySelector("video");
      const play = player.querySelector("button");
      const download = player.querySelector("a[download]");

      play.hidden = false;
      play.addEventListener("click", () => {
        video.poster = poster.src;
        video.src = download.href;
        poster.hidden = true;
        play.hidden = true;
        video.hidden = false;
        video.focus({ preventScroll: true });
        video.play().catch(() => {
          // The native controls remain available if playback cannot start.
        });
      });

      player.addEventListener("toggle", () => {
        if (player.open) {
          // Provide exclusive opening on browsers without named details groups.
          for (const other of players) {
            if (other !== player) other.open = false;
          }
        } else {
          video.pause();
        }
      });
    }
  })();
</script>
```

## How sizes are grouped

The reference size is the median air-space area at phase 0 in the run without softening. Both runs use that reference at every phase.

- **Contracted (blue).** Smaller than 75% of the reference area.
- **Preserved (green).** From 75% to 125% of the reference area, including both endpoints.
- **Enlarged (orange).** Larger than 125% of the reference area.

See the [paired snapshots in Figure 1](figure-1.md), [air-space results across runs in Figure 2](demos/Fig2.ipynb) and [wall mechanics results in Figure 3](demos/Fig3.ipynb).
