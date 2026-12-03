(() => {
  "use strict";

  const root = document.querySelector(".tracking");
  if (!root) return;

  const find = (selector) => root.querySelector(selector);
  const status = find("[data-viewer-status]");
  status.textContent = "Loading the paired snapshots…";
  const assetUrl = new URL("seed-1001-v2.json", document.currentScript.src);
  const classColours = ["#76b4d7", "#9acdb6", "#eda777"];
  const stressColours = ["#c6e6ef", "#7fc0d8", "#3f8fbf", "#1f5a9c", "#0b2a63"];
  const strainColours = ["#fff1c8", "#f7ba71", "#cb7545", "#863947", "#441c43"];
  const zoomLevels = [100, 150, 200];
  const svgNS = "http://www.w3.org/2000/svg";

  async function fetchAsset(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Tracking asset returned HTTP ${response.status}.`);
    return response;
  }

  async function load() {
    const header = await (await fetchAsset(assetUrl)).json();
    const compressed = await (await fetchAsset(new URL(header.binary, assetUrl))).blob();
    if (compressed.size !== header.compressedByteLength) throw new Error("Incomplete tracking export.");
    const stream = compressed.stream().pipeThrough(new DecompressionStream("gzip"));
    const buffer = await new Response(stream).arrayBuffer();
    start(trackingData.decode(header, buffer));
    status.hidden = true;
  }

  function start(data) {
    const { header, cellNodes, edgeNodes, fibroticMask, frames } = data;
    const regions = [new Set(), new Set(), new Set()];
    const near = trackingData.neighbours(cellNodes);
    const startClasses = frames[0][0].classes;
    const fibroticEdges = Array.from({ length: header.counts.edges }, (_, i) => i)
      .filter(i => trackingData.isInitiallyFibrotic(fibroticMask, i));
    const panes = [...root.querySelectorAll("canvas")].map((canvas, branch) => ({
      canvas,
      branch,
      scroll: canvas.parentElement,
      layer: document.createElement("canvas"),
      keyboardCell: null,
    }));
    const charts = [...root.querySelectorAll("[data-metric]")]
      .map(svg => ({ svg, metric: svg.dataset.metric }));
    const slider = find("#tracking-phase");
    const phaseOutput = find('output[for="tracking-phase"]');
    const play = find("[data-play]");
    const speed = find("[data-speed]");
    const colour = find("[data-colour]");
    const classChoice = find("[data-start-class]");
    const boxSelect = find("[data-box-select]");
    const patchSelect = find("[data-patch-select]");
    const growRing = find("[data-grow-ring]");
    const fibrotic = find("[data-fibrotic]");
    const difference = find("[data-difference]");
    const zoomOut = find("[data-zoom-out]");
    const zoomIn = find("[data-zoom-in]");
    const clearRegion = find("[data-clear-region]");
    const clearAll = find("[data-clear-all]");
    const regionInputs = [...root.querySelectorAll('input[name="tracking-region"]')];
    const counts = [...root.querySelectorAll("[data-cell-count]")];
    const selectionStatus = find("[data-selection-status]");
    let activeRegion = 0;
    let phaseIndex = 0;
    let zoomIndex = 0;
    let sceneVersion = 0;
    let playing = null;
    let differenceMode = false;
    let showFibrotic = false;
    let series;
    let plotSeries;

    const mechanics = {
      stress: {
        field: "stresses", label: "Mean wall stress per cell (model units)",
        colours: stressColours, palette: interpolateColours(stressColours),
        limits: header.stressLimits, transform: Math.sqrt,
      },
      strain: {
        field: "strains", label: "Mean wall strain per cell",
        colours: strainColours, palette: interpolateColours(strainColours),
        limits: header.strainLimits, transform: unit => unit,
      },
    };
    [...root.querySelectorAll("[data-class-legend] .tracking-swatch")].forEach((swatch, i) => {
      swatch.style.setProperty("--class-colour", classColours[i]);
    });
    slider.max = header.phases.length - 1;

    function invalidate() {
      sceneVersion++;
      panes.forEach(queuePaint);
    }

    function setPhase(index) {
      phaseIndex = index;
      const phase = header.phases[index];
      slider.value = index;
      slider.setAttribute("aria-valuetext", `Phase ${phase}`);
      phaseOutput.value = phase;
      charts.forEach(updateCursor);
      invalidate();
    }

    function stopPlayback() {
      if (playing === null) return;
      window.clearInterval(playing);
      playing = null;
      play.textContent = "Play";
    }

    function startPlayback() {
      const end = header.phases.length - 1;
      if (phaseIndex === end) setPhase(0);
      play.textContent = "Pause";
      playing = window.setInterval(() => {
        setPhase(phaseIndex + 1);
        if (phaseIndex === end) stopPlayback();
      }, 1000 * Number(speed.value) / end);
    }

    function updateRegionControls() {
      regions.forEach((region, i) => { counts[i].textContent = `(${region.size})`; });
      clearRegion.disabled = !regions[activeRegion].size;
      growRing.disabled = clearRegion.disabled;
      clearAll.disabled = !regions.some(region => region.size);
    }

    function updatePlots() {
      plotSeries = differenceMode ? series.map(region => region && [trackingData.differenceSeries(region)]) : series;
      charts.forEach(buildChart);
    }

    function updateSelection(message) {
      series = regions.map(region => trackingData.summarizeRegion(data, region));
      updateRegionControls();
      updatePlots();
      invalidate();
      if (message) {
        const count = regions[activeRegion].size;
        selectionStatus.textContent = `${message} Region ${activeRegion + 1} has ${count} ${count === 1 ? "cell" : "cells"}.`;
      }
    }

    function addCells(ids, source) {
      const selected = regions[activeRegion];
      const before = selected.size;
      for (const id of ids) selected.add(id);
      const added = selected.size - before;
      updateSelection(`Added ${added} ${added === 1 ? "cell" : "cells"} ${source}.`);
    }

    function selectCell(id) {
      if (patchSelect.getAttribute("aria-pressed") === "true") {
        addCells(trackingData.connectedPatch(near, startClasses, id), "from the connected patch");
      } else {
        toggleCell(id);
      }
    }

    function toggleCell(id) {
      const selected = regions[activeRegion];
      const removed = selected.delete(id);
      if (!removed) selected.add(id);
      updateSelection(`Cell ${id + 1} ${removed ? "removed." : "added."}`);
    }

    function setZoom(index) {
      const anchors = panes.map(({ canvas, scroll }) => [
        (scroll.scrollLeft + scroll.clientWidth / 2) / canvas.clientWidth,
        (scroll.scrollTop + scroll.clientHeight / 2) / canvas.clientHeight,
      ]);
      zoomIndex = index;
      const zoom = `${zoomLevels[index]}%`;
      root.style.setProperty("--tracking-zoom", zoom);
      root.classList.toggle("is-zoomed", index > 0);
      find("[data-zoom]").value = zoom;
      zoomOut.disabled = index === 0;
      zoomIn.disabled = index === zoomLevels.length - 1;
      panes.forEach(({ canvas, scroll }, branch) => {
        const [x, y] = anchors[branch];
        scroll.scrollLeft = x * canvas.clientWidth - scroll.clientWidth / 2;
        scroll.scrollTop = y * canvas.clientHeight - scroll.clientHeight / 2;
      });
      invalidate();
    }

    function project(pane) {
      const { canvas, branch } = pane;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const cached = pane.geometry;
      if (cached?.width === width && cached.height === height && cached.phase === phaseIndex) {
        return cached;
      }
      const coordinates = header.coordinates;
      const [x0, y0] = coordinates.offset;
      const [extentX, extentY] = coordinates.step.map(step => step * 65535);
      const padding = Math.min(width, height) * 0.035;
      const scale = Math.min((width - 2 * padding) / extentX, (height - 2 * padding) / extentY);
      const left = (width - extentX * scale) / 2;
      const bottom = (height + extentY * scale) / 2;
      const frame = frames[branch][phaseIndex];
      const points = trackingData.decodePoints(frame, coordinates);
      for (let i = 0; i < points.length; i += 2) {
        points[i] = left + (points[i] - x0) * scale;
        points[i + 1] = bottom - (points[i + 1] - y0) * scale;
      }
      const centres = new Float64Array(2 * header.counts.cells);
      for (let id = 0; id < header.counts.cells; id++) {
        for (let j = 0; j < 6; j++) {
          const node = 2 * cellNodes[6 * id + j];
          centres[2 * id] += points[node] / 6;
          centres[2 * id + 1] += points[node + 1] / 6;
        }
      }
      pane.geometry = { width, height, phase: phaseIndex, points, centres };
      return pane.geometry;
    }

    function traceCell(ctx, geometry, id, inset = 0) {
      for (let j = 0; j < 6; j++) {
        const node = 2 * cellNodes[6 * id + j];
        const x = geometry.points[node];
        const y = geometry.points[node + 1];
        const px = x + inset * (geometry.centres[2 * id] - x);
        const py = y + inset * (geometry.centres[2 * id + 1] - y);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    function drawScene(pane, geometry, dpr) {
      const { layer, branch, canvas } = pane;
      layer.width = canvas.width;
      layer.height = canvas.height;
      const ctx = layer.getContext("2d");
      const frame = frames[branch][phaseIndex];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#f3f6f9";
      ctx.fillRect(0, 0, geometry.width + 1, geometry.height + 1);
      ctx.lineJoin = "round";
      const mode = mechanics[colour.value];
      const values = mode && frame[mode.field];
      const [low, high] = mode?.limits ?? [];
      for (let id = 0; id < header.counts.cells; id++) {
        if (mode) {
          const unit = Math.min(1, Math.max(0, (values[id] - low) / (high - low)));
          ctx.fillStyle = mode.palette[Math.round(255 * mode.transform(unit))];
        } else {
          ctx.fillStyle = classColours[frame.classes[id]];
        }
        ctx.beginPath();
        traceCell(ctx, geometry, id);
        ctx.fill();
      }
      function traceEdge(edge) {
        const a = 2 * edgeNodes[2 * edge];
        const b = 2 * edgeNodes[2 * edge + 1];
        ctx.moveTo(geometry.points[a], geometry.points[a + 1]);
        ctx.lineTo(geometry.points[b], geometry.points[b + 1]);
      }
      ctx.beginPath();
      for (let i = 0; i < header.counts.edges; i++) traceEdge(i);
      ctx.strokeStyle = "rgba(25, 50, 67, 0.48)";
      ctx.lineWidth = 0.65;
      ctx.stroke();

      if (showFibrotic) {
        ctx.beginPath();
        fibroticEdges.forEach(traceEdge);
        ctx.setLineDash([2.5, 1.5]);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.strokeStyle = "#282232";
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const outlineColours = ["#963c86", "#986016", "#007b80"];
      const selectedIds = new Set(regions.flatMap(region => [...region]));
      for (const id of selectedIds) {
        const membership = regions.map((region, i) => region.has(id) ? i : -1).filter(i => i !== -1);
        ctx.beginPath();
        traceCell(ctx, geometry, id, 0.12);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.lineWidth = 1.6;
        membership.forEach((region, i) => {
          ctx.strokeStyle = outlineColours[region];
          ctx.setLineDash(membership.length > 1 ? [3, 3 * (membership.length - 1)] : []);
          ctx.lineDashOffset = -3 * i;
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }
      pane.paintedVersion = sceneVersion;
    }

    function queuePaint(pane) {
      if (pane.paintPending) return;
      pane.paintPending = true;
      window.requestAnimationFrame(() => {
        pane.paintPending = false;
        const { canvas, layer, gesture, keyboardCell } = pane;
        if (!canvas.clientWidth || !canvas.clientHeight) return;
        const geometry = project(pane);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pixelWidth = Math.round(geometry.width * dpr);
        const pixelHeight = Math.round(geometry.height * dpr);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
          canvas.width = pixelWidth;
          canvas.height = pixelHeight;
          pane.paintedVersion = null;
        }
        if (pane.paintedVersion !== sceneVersion) drawScene(pane, geometry, dpr);
        const ctx = canvas.getContext("2d");
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(layer, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (keyboardCell !== null && document.activeElement === canvas && pane.keyboardFocus) {
          ctx.beginPath();
          traceCell(ctx, geometry, keyboardCell);
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.strokeStyle = "#111827";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (gesture?.dragging) {
          const [left, top, right, bottom] = box(gesture);
          ctx.fillStyle = "rgba(31, 90, 156, 0.16)";
          ctx.strokeStyle = "#172a47";
          ctx.lineWidth = 1.25;
          ctx.fillRect(left, top, right - left, bottom - top);
          ctx.strokeRect(left, top, right - left, bottom - top);
        }
      });
    }

    function cellAt(geometry, x, y) {
      const { points } = geometry;
      for (let id = 0; id < header.counts.cells; id++) {
        let inside = false;
        for (let j = 0, previous = 5; j < 6; previous = j++) {
          const a = 2 * cellNodes[6 * id + previous];
          const b = 2 * cellNodes[6 * id + j];
          const ay = points[a + 1];
          const by = points[b + 1];
          if ((ay > y) !== (by > y) &&
              x < points[a] + (points[b] - points[a]) * (y - ay) / (by - ay)) {
            inside = !inside;
          }
        }
        if (inside) return id;
      }
      return null;
    }

    function box({ start, end }) {
      return [Math.min(start.x, end.x), Math.min(start.y, end.y),
        Math.max(start.x, end.x), Math.max(start.y, end.y)];
    }

    function addBox(pane, gesture) {
      const [left, top, right, bottom] = box(gesture);
      const { centres } = project(pane);
      const ids = [];
      for (let id = 0; id < header.counts.cells; id++) {
        const x = centres[2 * id];
        const y = centres[2 * id + 1];
        if (left <= x && x <= right && top <= y && y <= bottom) ids.push(id);
      }
      addCells(ids, "inside the box");
    }

    function bindPane(pane) {
      const { canvas, scroll } = pane;
      const arrows = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      function position(event) {
        const rect = canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
      }

      canvas.addEventListener("pointerdown", event => {
        if (event.button !== 0 || !event.isPrimary) return;
        stopPlayback();
        pane.keyboardFocus = false;
        const start = position(event);
        pane.gesture = {
          id: event.pointerId, start, end: start, dragging: false, moved: false,
          canBox: event.pointerType !== "touch" || boxSelect.getAttribute("aria-pressed") === "true",
        };
        canvas.setPointerCapture(event.pointerId);
        queuePaint(pane);
      });

      function moveGesture(event) {
        const gesture = pane.gesture;
        if (gesture?.id !== event.pointerId) return null;
        gesture.end = position(event);
        gesture.moved ||= Math.hypot(gesture.end.x - gesture.start.x, gesture.end.y - gesture.start.y) >= 6;
        gesture.dragging = gesture.canBox && gesture.moved;
        return gesture;
      }

      canvas.addEventListener("pointermove", event => {
        if (moveGesture(event)?.dragging) queuePaint(pane);
      });
      canvas.addEventListener("pointerup", event => {
        const gesture = moveGesture(event);
        if (!gesture) return;
        pane.gesture = null;
        if (gesture.dragging) addBox(pane, gesture);
        if (!gesture.moved) {
          const id = cellAt(project(pane), gesture.end.x, gesture.end.y);
          if (id !== null) {
            pane.keyboardCell = id;
            selectCell(id);
          }
        }
        queuePaint(pane);
      });
      for (const type of ["pointercancel", "lostpointercapture"]) {
        canvas.addEventListener(type, event => {
          if (pane.gesture?.id !== event.pointerId) return;
          pane.gesture = null;
          queuePaint(pane);
        });
      }

      function focusCell() {
        const { centres, width, height } = project(pane);
        pane.keyboardCell ??= nearestCell(centres, width / 2, height / 2);
        pane.keyboardFocus = true;
        const x = centres[2 * pane.keyboardCell];
        const y = centres[2 * pane.keyboardCell + 1];
        const margin = 12;
        if (x < scroll.scrollLeft + margin || x > scroll.scrollLeft + scroll.clientWidth - margin) {
          scroll.scrollLeft = x - scroll.clientWidth / 2;
        }
        if (y < scroll.scrollTop + margin || y > scroll.scrollTop + scroll.clientHeight - margin) {
          scroll.scrollTop = y - scroll.clientHeight / 2;
        }
        queuePaint(pane);
      }

      canvas.addEventListener("focus", () => {
        if (!canvas.matches(":focus-visible")) return;
        focusCell();
        selectionStatus.textContent = `Cell ${pane.keyboardCell + 1} focused.`;
      });
      canvas.addEventListener("blur", () => queuePaint(pane));
      canvas.addEventListener("keydown", event => {
        const direction = arrows[event.key];
        if (!direction && event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        stopPlayback();
        if (pane.keyboardCell === null) focusCell();
        if (direction) {
          pane.keyboardCell = neighbourInDirection(project(pane).centres, near, pane.keyboardCell, direction);
          const selected = regions[activeRegion].has(pane.keyboardCell);
          selectionStatus.textContent = `Cell ${pane.keyboardCell + 1} ${selected ? "in" : "outside"} region ${activeRegion + 1}.`;
        } else if (!event.repeat) {
          if (event.key === "Enter") selectCell(pane.keyboardCell);
          else toggleCell(pane.keyboardCell);
        }
        focusCell();
      });
    }

    function buildChart(chart) {
      const { svg, metric } = chart;
      chart.width = svg.clientWidth;
      const width = Math.max(220, chart.width);
      const x0 = 55;
      const x1 = width - 17;
      const y0 = 13;
      const y1 = 124;
      const last = header.phases.at(-1);
      const x = phase => x0 + (x1 - x0) * phase / last;
      const values = plotSeries.filter(Boolean).flatMap(region => region.flat().map(row => row[metric]));
      const ticks = axisTicks(metric, values, differenceMode);
      const y = value => y1 - (y1 - y0) * (value - ticks[0]) / (ticks.at(-1) - ticks[0]);
      svg.setAttribute("viewBox", `0 0 ${width} 167`);
      const descriptionId = `tracking-${metric}-description`;
      chart.description = svgElement("desc", { id: descriptionId });
      svg.setAttribute("aria-describedby", descriptionId);
      svg.replaceChildren(chart.description);
      for (const value of ticks) {
        svg.append(svgElement("line", { x1: x0, x2: x1, y1: y(value), y2: y(value), class: "gridline" }));
        const label = chartValue(metric, value, differenceMode);
        svg.append(svgElement("text", { x: x0 - 6, y: y(value), dy: "0.33em", "text-anchor": "end" }, label));
      }
      if (differenceMode) {
        svg.append(svgElement("line", { x1: x0, x2: x1, y1: y(0), y2: y(0), class: "zero-line" }));
      }
      for (const phase of [0, 150, 300, 450, last]) {
        svg.append(svgElement("text", { x: x(phase), y: 142, "text-anchor": "middle" }, phase));
      }
      svg.append(svgElement("text", { x: (x0 + x1) / 2, y: 162, "text-anchor": "middle" }, "Phase"));
      chart.cursor = svgElement("line", { y1: y0, y2: y1, class: "cursor" });
      chart.x = x;
      svg.append(chart.cursor);
      if (!values.length) {
        svg.append(svgElement("text", { x: (x0 + x1) / 2, y: 62, "text-anchor": "middle" },
          "Select cells to plot a region."));
      }
      plotSeries.forEach((region, i) => {
        if (!region) return;
        region.forEach((branch, branchIndex) => {
          const points = branch.map((row, j) => `${x(header.phases[j])},${y(row[metric])}`);
          const line = svgElement("polyline", { points: points.join(" "), class: `curve region-${i + 1}` });
          if (!differenceMode && branchIndex === 0) line.setAttribute("stroke-dasharray", "5 4");
          svg.append(line);
        });
      });
      updateCursor(chart);
    }

    function updateCursor(chart) {
      const phase = header.phases[phaseIndex];
      for (const end of ["x1", "x2"]) chart.cursor.setAttribute(end, chart.x(phase));
      const text = plotSeries.flatMap((region, i) => {
        if (!region) return [];
        const [without, withSoftening] = region.map(branch =>
          chartValue(chart.metric, branch[phaseIndex][chart.metric], differenceMode));
        if (differenceMode) return [`Region ${i + 1}, ${without} with softening minus without softening.`];
        return [`Region ${i + 1}, ${withSoftening} with softening and ${without} without softening.`];
      });
      chart.description.textContent = `Phase ${phase}. ${text.join(" ") || "Select cells to plot a region."}`;
    }

    play.addEventListener("click", () => {
      if (playing === null) startPlayback();
      else stopPlayback();
    });
    speed.addEventListener("change", () => {
      if (playing === null) return;
      stopPlayback();
      startPlayback();
    });
    slider.addEventListener("input", () => {
      stopPlayback();
      setPhase(Number(slider.value));
    });
    function updateColour() {
      const mode = mechanics[colour.value];
      find("[data-class-legend]").hidden = Boolean(mode);
      find("[data-mechanics-legend]").hidden = !mode;
      if (mode) {
        find("[data-scale-label]").textContent = mode.label;
        find(".tracking-gradient").style.background = `linear-gradient(to right, ${mode.colours.join(", ")})`;
        find("[data-scale-low]").textContent = `≤ ${number(mode.limits[0])}`;
        find("[data-scale-high]").textContent = `≥ ${number(mode.limits[1])}`;
      }
      invalidate();
    }
    colour.addEventListener("change", updateColour);
    for (const input of regionInputs) {
      input.addEventListener("change", () => {
        activeRegion = Number(input.value);
        updateRegionControls();
      });
    }
    find("[data-add-class]").addEventListener("click", () => {
      addCells(trackingData.phaseZeroCells(data, Number(classChoice.value)), "from the phase-0 class");
    });
    patchSelect.addEventListener("click", () => {
      patchSelect.setAttribute("aria-pressed", patchSelect.getAttribute("aria-pressed") === "false");
    });
    growRing.addEventListener("click", () => {
      addCells(trackingData.growRing(near, regions[activeRegion]), "by growing one ring");
    });
    fibrotic.addEventListener("click", () => {
      showFibrotic = !showFibrotic;
      fibrotic.setAttribute("aria-pressed", showFibrotic);
      invalidate();
    });
    difference.addEventListener("click", () => {
      differenceMode = !differenceMode;
      difference.setAttribute("aria-pressed", differenceMode);
      find("[data-branch-legend]").hidden = differenceMode;
      find("[data-difference-label]").hidden = !differenceMode;
      find("#tracking-fraction").textContent = differenceMode ?
        "Contracted fraction (percentage points)" : "Contracted fraction (%)";
      updatePlots();
    });
    find("[data-download]").addEventListener("click", () => {
      const csv = trackingData.toCsv(header, regions, series);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `seed-${header.seed}-regions-v${header.version}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    clearRegion.addEventListener("click", () => {
      regions[activeRegion].clear();
      updateSelection("Active region cleared.");
    });
    clearAll.addEventListener("click", () => {
      regions.forEach(region => region.clear());
      updateSelection("All regions cleared.");
    });
    boxSelect.addEventListener("click", () => {
      const enabled = boxSelect.getAttribute("aria-pressed") === "false";
      boxSelect.setAttribute("aria-pressed", enabled);
      root.classList.toggle("is-box-selecting", enabled);
    });
    zoomOut.addEventListener("click", () => setZoom(zoomIndex - 1));
    zoomIn.addEventListener("click", () => setZoom(zoomIndex + 1));
    panes.forEach(bindPane);
    const resize = new ResizeObserver(entries => {
      for (const { target } of entries) {
        const chart = charts.find(item => item.svg === target);
        if (chart) {
          if (chart.width !== target.clientWidth) buildChart(chart);
        } else {
          queuePaint(panes.find(pane => pane.canvas === target));
        }
      }
    });
    panes.forEach(pane => resize.observe(pane.canvas));
    charts.forEach(chart => resize.observe(chart.svg));
    find("[data-viewer-controls]").hidden = false;
    setZoom(0);
    updateSelection();
    setPhase(0);
    updateColour();
  }

  function nearestCell(centres, x, y) {
    let best = Infinity;
    let id = 0;
    for (let i = 0; i < centres.length; i += 2) {
      const distance = (centres[i] - x) ** 2 + (centres[i + 1] - y) ** 2;
      if (distance < best) {
        best = distance;
        id = i / 2;
      }
    }
    return id;
  }

  function neighbourInDirection(centres, adjacent, id, [x, y]) {
    let best = 0.25;
    let next = id;
    for (const candidate of adjacent[id]) {
      const dx = centres[2 * candidate] - centres[2 * id];
      const dy = centres[2 * candidate + 1] - centres[2 * id + 1];
      const alignment = (dx * x + dy * y) / Math.hypot(dx, dy);
      if (alignment > best) {
        best = alignment;
        next = candidate;
      }
    }
    return next;
  }

  function interpolateColours(colours) {
    const rgb = colours.map(colour => colour.slice(1).match(/../g).map(channel => parseInt(channel, 16)));
    return Array.from({ length: 256 }, (_, i) => {
      const t = (rgb.length - 1) * i / 255;
      const left = Math.min(Math.floor(t), rgb.length - 2);
      const channels = rgb[left].map((value, j) => Math.round(value + (rgb[left + 1][j] - value) * (t - left)));
      return `rgb(${channels.join(",")})`;
    });
  }

  function axisTicks(metric, values, differenceMode) {
    if (metric === "contracted" && !differenceMode) return [0, 0.25, 0.5, 0.75, 1];
    if (differenceMode) values = [...values, 0];
    if (!values.length) return metric === "stress" ? [0, 25, 50, 75, 100] : [0, 0.25, 0.5, 0.75, 1];
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = (high - low) || Math.abs(low) / 5 || 1;
    const unit = 10 ** Math.floor(Math.log10(span / 4));
    const step = [1, 2, 2.5, 5, 10].find(factor => factor * unit >= span / 4) * unit;
    const first = Math.floor((high === low ? low - span / 2 : low) / step);
    const last = Math.ceil((high === low ? high + span / 2 : high) / step);
    return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
  }

  function chartValue(metric, value, differenceMode) {
    const unit = metric === "contracted" ? (differenceMode ? " pp" : "%") : "";
    const scaled = metric === "contracted" ? value * 100 : value;
    return `${differenceMode && value > 0 ? "+" : ""}${number(scaled)}${unit}`;
  }

  function number(value) {
    return Number(value.toPrecision(4)).toString();
  }

  function svgElement(tag, attributes = {}, text = "") {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.textContent = text;
    return element;
  }

  load().catch(error => {
    status.textContent = "The paired snapshots could not be loaded. Reload the page to try again.";
    console.error(error);
  });
})();
