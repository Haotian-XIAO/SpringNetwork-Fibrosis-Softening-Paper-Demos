(() => {
  "use strict";

  const viewer = document.querySelector("[data-viewer]");
  const histology = document.querySelector("[data-histology]");
  const cover = document.querySelector("[data-cover]");
  if (!viewer && !histology) return;

  const assetUrl = new URL("../media/viewer/", document.currentScript.src);
  const boundaryLabels = { fixed_boundary: "Fixed boundaries", constant_force: "Constant force" };
  const branchLabels = { control: "Without softening", softening: "With softening" };
  const fieldLabels = { classes: "Size class", stress: "Wall stress", strain: "Wall strain" };
  const number = new Intl.NumberFormat("en", { maximumSignificantDigits: 4 });
  const canvasFont = "11px system-ui, sans-serif";
  // Alveoli above this multiple of the normal area are drawn as distended on the histology page.
  const DISTENDED = 2.5;

  async function fetchAsset(name) {
    const response = await fetch(new URL(name, assetUrl));
    if (!response.ok) throw new Error(`Viewer asset ${name} returned HTTP ${response.status}.`);
    return response;
  }

  function fitCanvas(canvas, clear = true) {
    const { width, height } = canvas.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * scale);
    const pixelHeight = Math.round(height * scale);
    if (!pixelWidth || !pixelHeight) return null;
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (clear) ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  function decodeBoundary(manifest, header, buffer) {
    if (buffer.byteLength !== header.byteLength) throw new Error("Incomplete viewer data.");
    const { nodes, edges, cells } = manifest.geometry.counts;
    const samples = manifest.phases.length;
    const histories = header.historyCount;
    const fields = { points: nodes * 2, areas: cells, stress: edges, strain: edges, classes: cells };
    const frames = {};
    let offset = 0;
    for (const [field, size] of Object.entries(fields)) {
      const planeLength = histories * samples * size;
      const low = new Uint8Array(buffer, offset, planeLength);
      const high = field === "classes" ? null : new Uint8Array(buffer, offset + planeLength, planeLength);
      offset += planeLength * (high ? 2 : 1);
      const quant = header.quantisation[field];
      frames[field] = (history, phaseIndex) => {
        const start = history * size * samples + phaseIndex;
        const values = high ? new Float64Array(size) : new Uint8Array(size);
        for (let i = 0; i < size; i += 1) {
          const index = start + i * samples;
          if (field === "points") {
            const axis = i % 2;
            values[i] = quant.offset[axis] + (low[index] + 256 * high[index]) * quant.step[axis];
          } else if (high) {
            values[i] = quant.offset + (low[index] + 256 * high[index]) * quant.step;
          } else {
            values[i] = low[index];
          }
        }
        return values;
      };
    }
    if (offset !== buffer.byteLength) throw new Error("Unexpected viewer data layout.");
    return (level, branch, phaseIndex, field) => {
      const history = header.runs[level].history[branch];
      return {
        points: frames.points(history, phaseIndex),
        values: frames[field === "distended" ? "areas" : field](history, phaseIndex),
      };
    };
  }

  function makeLoader(manifest) {
    const cache = new Map();
    return boundary => {
      if (!cache.has(boundary)) {
        const header = manifest.boundaries[boundary];
        const request = fetchAsset(header.binary).then(async response => {
          const compressed = await response.blob();
          if (compressed.size !== header.compressedByteLength) throw new Error("Incomplete compressed viewer data.");
          const stream = compressed.stream().pipeThrough(new DecompressionStream("gzip"));
          const buffer = await new Response(stream).arrayBuffer();
          return decodeBoundary(manifest, header, buffer);
        }).catch(error => {
          cache.delete(boundary);
          throw error;
        });
        cache.set(boundary, request);
      }
      return cache.get(boundary);
    };
  }

  function coordinateBounds(manifest) {
    const bounds = Object.values(manifest.boundaries).map(boundary => boundary.quantisation.points);
    return {
      low: [0, 1].map(axis => Math.min(...bounds.map(bound => bound.offset[axis]))),
      high: [0, 1].map(axis => Math.max(...bounds.map(bound => bound.offset[axis] + bound.step[axis] * 65535))),
    };
  }

  function palette(scale) {
    const stops = scale.colours.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
    return Array.from({ length: 256 }, (_, i) => {
      const index = i / 255 * (stops.length - 1);
      const left = Math.min(Math.floor(index), stops.length - 2);
      const channels = stops[left].map((value, j) => Math.round(value + (stops[left + 1][j] - value) * (index - left)));
      return `rgb(${channels.join(",")})`;
    });
  }

  function makeRenderer(manifest) {
    const bounds = coordinateBounds(manifest);
    const { edges, cells } = manifest.geometry;
    const classes = Object.values(manifest.classes);
    const palettes = Object.fromEntries(Object.entries(manifest.colourScales).map(([field, scale]) => [field, palette(scale)]));
    return (canvas, frame, field, outline = "#ffffff", alpha = 1) => {
      const size = fitCanvas(canvas, alpha === 1);
      if (!size) return;
      const { ctx, width, height } = size;
      ctx.globalAlpha = alpha;
      const spanX = bounds.high[0] - bounds.low[0];
      const spanY = bounds.high[1] - bounds.low[1];
      const scale = Math.min((width - 20) / spanX, (height - 20) / spanY);
      const left = (width - spanX * scale) / 2;
      const bottom = (height + spanY * scale) / 2;
      const x = node => left + (frame.points[2 * node] - bounds.low[0]) * scale;
      const y = node => bottom - (frame.points[2 * node + 1] - bounds.low[1]) * scale;

      if (field === "classes" || field === "distended") {
        ctx.lineWidth = 0.42;
        ctx.strokeStyle = outline;
        const colour = field === "classes"
          ? i => classes[frame.values[i]]
          : i => (frame.values[i] > DISTENDED ? classes[2] : "#e9e7e2");
        for (let i = 0; i < frame.values.length; i += 1) {
          ctx.beginPath();
          const start = 6 * i;
          ctx.moveTo(x(cells[start]), y(cells[start]));
          for (let j = 1; j < 6; j += 1) ctx.lineTo(x(cells[start + j]), y(cells[start + j]));
          ctx.closePath();
          ctx.fillStyle = colour(i);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        const { limits: [low, high], gamma } = manifest.colourScales[field];
        ctx.lineWidth = field === "stress" ? 1.35 : 1;
        ctx.lineCap = "round";
        for (let i = 0; i < frame.values.length; i += 1) {
          const a = edges[2 * i];
          const b = edges[2 * i + 1];
          const scaled = Math.max(0, Math.min(1, (frame.values[i] - low) / (high - low)));
          ctx.strokeStyle = palettes[field][Math.floor(scaled ** gamma * 255)];
          ctx.beginPath();
          ctx.moveTo(x(a), y(a));
          ctx.lineTo(x(b), y(b));
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };
  }

  // Blend from the frame on screen to the next saved frame. Only saved states are drawn.
  function makeCrossfade(render) {
    let token = 0;
    return {
      cancel() { token += 1; },
      run(items, duration, outline) {
        const id = ++token;
        const start = performance.now();
        const step = now => {
          if (id !== token) return;
          const t = Math.min(1, (now - start) / duration);
          const eased = t * t * (3 - 2 * t);
          for (const { canvas, from, to, field } of items) {
            render(canvas, from, field, outline);
            if (eased > 0) render(canvas, to, field, outline, eased);
          }
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
    };
  }

  function classLegend(target, classes) {
    target.replaceChildren(...Object.entries(classes).map(([name, colour]) => {
      const item = document.createElement("span");
      item.className = "legend-item";
      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.backgroundColor = colour;
      item.append(swatch, name[0].toUpperCase() + name.slice(1));
      return item;
    }));
  }

  function mechanicsLegend(target, scale, field) {
    const item = document.createElement("span");
    item.className = "legend-item";
    const gradient = document.createElement("span");
    gradient.className = "gradient";
    gradient.style.backgroundImage = `linear-gradient(to right, ${scale.colours.join(",")})`;
    const [low, high] = scale.limits;
    item.append(fieldLabels[field], number.format(low), gradient, number.format(high));
    target.replaceChildren(item);
  }

  function makeNetworkRows(target, boundaries, branches) {
    const panes = [];
    target.replaceChildren(...boundaries.map(boundary => {
      const row = document.createElement("section");
      row.className = "network-row";
      const heading = document.createElement("h3");
      heading.textContent = boundaryLabels[boundary];
      const pair = document.createElement("div");
      pair.className = "network-pair";
      for (const branch of branches) {
        const pane = document.createElement("figure");
        pane.className = "network-pane";
        const title = document.createElement("figcaption");
        title.textContent = branchLabels[branch];
        const canvas = document.createElement("canvas");
        canvas.setAttribute("role", "img");
        pane.append(title, canvas);
        pair.append(pane);
        panes.push({ boundary, branch, canvas });
      }
      row.append(heading, pair);
      return row;
    }));
    return panes;
  }

  function drawModulus(canvas, manifest, level) {
    const size = fitCanvas(canvas);
    if (!size) return;
    const { ctx, width, height } = size;
    const { initial, start, duration, recoveryRate } = manifest.modulus;
    const first = manifest.phases[0];
    const last = manifest.phases.at(-1);
    const end = start + duration - 1;
    const dropped = initial * (1 - level / 100);
    const left = 36;
    const top = 23;
    const right = width - 12;
    const bottom = height - 33;
    const x = phase => left + (right - left) * (phase - first) / (last - first);
    const y = value => bottom - (bottom - top) * value / initial;

    ctx.fillStyle = "#edf3ef";
    ctx.fillRect(x(start), top, x(end) - x(start), bottom - top);
    ctx.strokeStyle = "#a5b8bc";
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.stroke();

    ctx.fillStyle = "#283f49";
    ctx.font = canvasFont;
    ctx.textAlign = "left";
    ctx.fillText("Relative Young’s modulus", left, 14);
    ctx.textAlign = "right";
    ctx.fillText(number.format(initial), left - 5, y(initial) + 4);
    ctx.fillText(number.format(dropped), left - 5, y(dropped) + 4);
    ctx.textAlign = "center";
    for (const phase of [first, end, last]) ctx.fillText(number.format(phase), x(phase), bottom + 14);
    ctx.fillText("Phase", (left + right) / 2, height - 3);

    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#1e6b62";
    ctx.beginPath();
    ctx.moveTo(x(first), y(initial));
    ctx.lineTo(x(start), y(initial));
    ctx.lineTo(x(start), y(dropped));
    ctx.lineTo(x(end), y(dropped));
    let modulus = dropped;
    for (let phase = end + 1; phase <= last; phase += 1) {
      modulus += recoveryRate * (initial - modulus);
      ctx.lineTo(x(phase), y(modulus));
    }
    ctx.stroke();
    canvas.setAttribute("aria-label", `Relative Young’s modulus over the phases at ${level}% softening`);
  }

  function startViewer(manifest, loadBoundary, render) {
    const get = selector => viewer.querySelector(selector);
    const level = get("[data-level]");
    const boundary = get("[data-boundary]");
    const field = get("[data-field]");
    const slider = get("#phase");
    const output = get("#current-phase");
    const play = get("[data-play]");
    const status = get("[data-viewer-status]");
    const legend = get("[data-network-legend]");
    const grid = get("[data-networks]");
    const forceNote = get("[data-force-note]");
    const modulus = document.querySelector("[data-modulus]");
    const { phases } = manifest;
    const first = phases[0];
    const last = phases.at(-1);
    const step = phases[1] - phases[0];
    let selectedBoundaries = [];
    let panes = [];
    let ready = new Map();
    let timer = null;
    let request = 0;
    let pendingPaint = 0;
    let charts = null;
    let shown = new Map();
    const fader = makeCrossfade(render);

    for (const value of manifest.levels) level.add(new Option(`${value}%`, value));
    level.value = String(Math.max(...manifest.levels));
    boundary.value = "fixed_boundary";
    field.value = "classes";
    slider.min = first;
    slider.max = last;
    slider.step = step;
    slider.value = first;
    for (const control of [level, boundary, field, slider]) control.disabled = false;

    function paint() {
      pendingPaint = 0;
      const phase = Number(slider.value);
      const phaseIndex = phases.indexOf(phase);
      output.value = number.format(phase);
      drawModulus(modulus, manifest, Number(level.value));
      const fades = [];
      const next = new Map();
      fader.cancel();
      for (const { canvas, boundary: id, branch } of panes) {
        canvas.setAttribute("aria-label", `${boundaryLabels[id]} ${branchLabels[branch].toLowerCase()} ${fieldLabels[field.value].toLowerCase()} at phase ${phase}`);
        if (!ready.has(id)) continue;
        const frame = ready.get(id)(level.value, branch, phaseIndex, field.value);
        const previous = shown.get(canvas);
        next.set(canvas, { frame, field: field.value });
        if (timer !== null && previous && previous.field === field.value) {
          fades.push({ canvas, from: previous.frame, to: frame, field: field.value });
        } else {
          render(canvas, frame, field.value);
        }
      }
      shown = next;
      if (fades.length) fader.run(fades, 320);
      if (charts) charts(level.value, selectedBoundaries, phaseIndex);
    }

    function queuePaint() {
      if (!pendingPaint) pendingPaint = requestAnimationFrame(paint);
    }

    function updateLegend() {
      if (field.value === "classes") classLegend(legend, manifest.classes);
      else mechanicsLegend(legend, manifest.colourScales[field.value], field.value);
    }

    function stopPlayback() {
      clearInterval(timer);
      timer = null;
      play.textContent = "Play";
    }

    function togglePlayback() {
      if (play.disabled) return;
      if (timer !== null) {
        stopPlayback();
        return;
      }
      if (Number(slider.value) === last) slider.value = first;
      play.textContent = "Pause";
      queuePaint();
      timer = setInterval(() => {
        const next = Math.min(last, Number(slider.value) + step);
        slider.value = next;
        queuePaint();
        if (next === last) stopPlayback();
      }, 420);
    }

    async function updateBoundaries() {
      const latest = ++request;
      selectedBoundaries = boundary.value === "both" ? Object.keys(boundaryLabels) : [boundary.value];
      panes = makeNetworkRows(grid, selectedBoundaries, manifest.branches);
      forceNote.hidden = !selectedBoundaries.includes("constant_force");
      stopPlayback();
      play.disabled = true;
      status.textContent = "Loading the saved snapshots.";
      queuePaint();
      try {
        const readers = await Promise.all(selectedBoundaries.map(async id => [id, await loadBoundary(id)]));
        if (latest !== request) return;
        ready = new Map(readers);
        play.disabled = false;
        status.textContent = "";
      } catch (error) {
        if (latest !== request) return;
        status.textContent = "The saved snapshots could not load.";
        console.error(error);
      }
      queuePaint();
    }

    boundary.addEventListener("change", updateBoundaries);
    level.addEventListener("change", queuePaint);
    field.addEventListener("change", () => { updateLegend(); queuePaint(); });
    slider.addEventListener("input", queuePaint);
    play.addEventListener("click", togglePlayback);
    viewer.addEventListener("keydown", event => {
      if (event.code !== "Space" || event.target.closest("button, select, a")) return;
      event.preventDefault();
      if (!event.repeat) togglePlayback();
    });
    const resize = new ResizeObserver(queuePaint);
    resize.observe(grid);
    resize.observe(modulus);

    updateLegend();
    updateBoundaries();
    const chartRoot = document.querySelector("[data-curves]");
    fetchAsset("curves.json").then(response => response.json()).then(data => {
      charts = window.PaperCurves(chartRoot, data, boundaryLabels, fitCanvas, index => {
        stopPlayback();
        slider.value = phases[index];
        queuePaint();
      });
      resize.observe(chartRoot);
      queuePaint();
    }).catch(error => {
      chartRoot.querySelector("[data-curve-status]").textContent = "The paired differences could not load.";
      console.error(error);
    });
  }

  async function startHistology(manifest, loadBoundary, render) {
    const status = histology.querySelector("[data-histology-status]");
    const level = String(Math.max(...manifest.levels));
    const frame = await loadBoundary("fixed_boundary");
    const canvases = [...histology.querySelectorAll("[data-snapshot]")];
    const states = canvases.map(canvas => {
      const { branch, phase, field } = canvas.dataset;
      return frame(level, branch, manifest.phases.indexOf(Number(phase)), field);
    });
    const repaint = () => canvases.forEach((canvas, i) => render(canvas, states[i], canvases[i].dataset.field));
    const resize = new ResizeObserver(repaint);
    for (const canvas of canvases) resize.observe(canvas);
    classLegend(histology.querySelector("[data-histology-legend]"), manifest.classes);
    status.textContent = "";
    repaint();
  }

  async function startCover(manifest, loadBoundary, render) {
    const canvas = cover.querySelector("[data-cover-canvas]");
    const label = cover.querySelector("[data-cover-phase]");
    const level = String(Math.max(...manifest.levels));
    const frame = await loadBoundary("fixed_boundary");
    const { phases } = manifest;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index = still ? phases.length - 1 : 0;
    let visible = true;
    let hold = 0;
    let current = null;
    const fader = makeCrossfade(render);
    const paint = (fade = false) => {
      const next = frame(level, "softening", index, "classes");
      fader.cancel();
      if (fade && current) fader.run([{ canvas, from: current, to: next, field: "classes" }], 380, "#0d1214");
      else render(canvas, next, "classes", "#0d1214");
      current = next;
      label.textContent = number.format(phases[index]);
    };
    new ResizeObserver(() => paint()).observe(canvas);
    paint();
    if (still) return;
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }).observe(canvas);
    setInterval(() => {
      if (!visible || document.hidden) return;
      if (index === phases.length - 1) {
        hold += 1;
        if (hold < 6) return;
        hold = 0;
        index = 0;
      } else {
        index += 1;
      }
      paint(true);
    }, 460);
  }

  fetchAsset("manifest.json").then(response => response.json()).then(manifest => {
    if (manifest.version !== 1) throw new Error("Unsupported viewer data format.");
    const loadBoundary = makeLoader(manifest);
    const render = makeRenderer(manifest);
    if (cover) startCover(manifest, loadBoundary, render).catch(error => console.error(error));
    if (viewer) startViewer(manifest, loadBoundary, render);
    if (histology) return startHistology(manifest, loadBoundary, render);
  }).catch(error => {
    const status = document.querySelector("[data-viewer-status], [data-histology-status]");
    status.textContent = "The saved snapshots could not load.";
    if (viewer) document.querySelector("[data-curve-status]").textContent = "The paired differences could not load.";
    console.error(error);
  });
})();
