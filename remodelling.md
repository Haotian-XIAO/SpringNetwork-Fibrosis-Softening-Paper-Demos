# Remodelling

Videos of seed 1001, the example in Figure 1, at four softening strengths. The outer edge is fixed. In each video the left column is the run without softening and the right column the run with softening. The rows show alveolar size class, wall stress and wall strain from top to bottom.

## Videos

Open a softening strength to see phase 600, then play or download the video.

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
      <div>
        <img src="_static/remodelling/seed_1001_05pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001. The right column shows 5% softening. The left column shows the run without softening.">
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
      <div>
        <img src="_static/remodelling/seed_1001_25pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001. The right column shows 25% softening. The left column shows the run without softening.">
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
      <div>
        <img src="_static/remodelling/seed_1001_50pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001. The right column shows 50% softening. The left column shows the run without softening.">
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
      <div>
        <img src="_static/remodelling/seed_1001_75pct_phase_0600.jpg" width="672" height="912" loading="lazy"
             alt="Phase 600 for seed 1001. The right column shows 75% softening. The left column shows the run without softening.">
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

## Size classes

The reference is the median alveolar area at phase 0 in the run without softening. The same reference is used for both runs at every phase.

- **Contracted (blue).** Below 75% of the reference.
- **Preserved (green).** From 75% to 125% of the reference.
- **Enlarged (orange).** Above 125% of the reference.

To follow individual alveoli, [explore regions](tracking.md) at 75% softening.
