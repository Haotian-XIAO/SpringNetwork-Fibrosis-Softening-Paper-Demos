(() => {
  "use strict";

  const styles = {
    fixed_boundary: { line: "#1e6b62", band: "rgba(30, 107, 98, .14)" },
    constant_force: { line: "#775096", band: "rgba(119, 80, 150, .17)" },
  };
  const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
  const axisFont = "11px system-ui, sans-serif";
  // Plot margins shared by drawChart and the pointer readout.
  const margin = { left: 39, right: 12, top: 19, bottom: 33 };

  function yAxis(series, multiplier) {
    const values = series.flatMap(({ q1, q3, seed }) => [...q1, ...q3, ...seed]).map(v => v * multiplier);
    const low = Math.min(0, ...values);
    const high = Math.max(0, ...values);
    const approximate = (high - low || 1) / 4;
    const power = 10 ** Math.floor(Math.log10(approximate));
    const step = [1, 2, 2.5, 5, 10].find(value => value >= approximate / power) * power;
    const start = Math.floor(low / step);
    const end = Math.max(start + 1, Math.ceil(high / step));
    return { start, end, step };
  }

  function legendItem(label, colour, markerClass = "swatch") {
    const item = document.createElement("span");
    item.className = "legend-item";
    const marker = document.createElement("span");
    marker.className = markerClass;
    if (colour) marker.style.backgroundColor = colour;
    item.append(marker, label);
    return item;
  }

  function drawChart(figure, data, series, phaseIndex, multiplier, fitCanvas) {
    const size = fitCanvas(figure.querySelector("canvas"));
    if (!size) return;
    const { ctx, width, height } = size;
    const phases = data.phases;
    const lowPhase = phases[0];
    const highPhase = phases.at(-1);
    const axis = yAxis(series, multiplier);
    const left = margin.left;
    const right = width - margin.right;
    const top = margin.top;
    const bottom = height - margin.bottom;
    const x = phase => left + (right - left) * (phase - lowPhase) / (highPhase - lowPhase);
    const y = value => bottom - (bottom - top) * (value * multiplier / axis.step - axis.start) / (axis.end - axis.start);

    ctx.fillStyle = "#edf3ef";
    ctx.fillRect(x(data.hold.start), top, x(data.hold.end) - x(data.hold.start), bottom - top);

    ctx.font = axisFont;
    ctx.textAlign = "left";
    ctx.fillStyle = "#425762";
    ctx.fillText(multiplier === 100 ? "Percentage points" : "Normalised area", left, 11);
    ctx.textAlign = "right";
    ctx.lineWidth = 1;
    const labelEvery = Math.max(1, Math.ceil((axis.end - axis.start) / 5));
    for (let tick = axis.start; tick <= axis.end; tick += 1) {
      if (tick !== 0 && (tick - axis.start) % labelEvery) continue;
      const yy = y(tick * axis.step / multiplier);
      ctx.strokeStyle = tick === 0 ? "#9aa3a6" : "#eeebe6";
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.fillText(decimal.format(tick * axis.step), left - 5, yy + 3);
    }
    ctx.textAlign = "center";
    for (let i = 0; i < phases.length; i += Math.ceil((phases.length - 1) / 4)) {
      ctx.fillText(decimal.format(phases[i]), x(phases[i]), bottom + 15);
    }
    ctx.fillText("Phase", (left + right) / 2, height - 3);

    for (const { id, q1, q3 } of series) {
      ctx.fillStyle = styles[id].band;
      ctx.beginPath();
      ctx.moveTo(x(lowPhase), y(q3[0]));
      for (let i = 1; i < phases.length; i += 1) ctx.lineTo(x(phases[i]), y(q3[i]));
      for (let i = phases.length - 1; i >= 0; i -= 1) ctx.lineTo(x(phases[i]), y(q1[i]));
      ctx.closePath();
      ctx.fill();
    }

    for (const { id, median, seed, crossover } of series) {
      ctx.strokeStyle = styles[id].line;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      if (crossover !== null) {
        ctx.beginPath();
        ctx.moveTo(x(crossover), top);
        ctx.lineTo(x(crossover), bottom);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      for (const [values, lineWidth, alpha] of [[seed, 1, .66], [median, 2.2, 1]]) {
        ctx.lineWidth = lineWidth;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(x(lowPhase), y(values[0]));
        for (let i = 1; i < phases.length; i += 1) ctx.lineTo(x(phases[i]), y(values[i]));
        ctx.stroke();
      }
      ctx.fillStyle = styles[id].line;
      ctx.beginPath();
      ctx.arc(x(phases[phaseIndex]), y(median[phaseIndex]), 3, 0, 2 * Math.PI);
      ctx.fill();
    }

    ctx.strokeStyle = "#1b2529";
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(x(phases[phaseIndex]), top);
    ctx.lineTo(x(phases[phaseIndex]), bottom);
    ctx.stroke();
  }

  window.PaperCurves = (root, data, labels, fitCanvas, onPick) => {
    const status = root.querySelector("[data-curve-status]");
    const legend = root.querySelector("[data-curve-legend]");
    const figures = [...root.querySelectorAll("[data-metric]")];
    const phases = data.phases;
    const one = new Intl.NumberFormat("en", { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: "exceptZero" });
    const two = new Intl.NumberFormat("en", { maximumFractionDigits: 2, minimumFractionDigits: 2, signDisplay: "exceptZero" });
    status.textContent = "";
    let legendKey = "";
    let state = null;

    const indexAt = (canvas, clientX) => {
      const box = canvas.getBoundingClientRect();
      const span = box.width - margin.left - margin.right;
      const fraction = Math.max(0, Math.min(1, (clientX - box.left - margin.left) / span));
      return { index: Math.round(fraction * (phases.length - 1)), box };
    };

    for (const figure of figures) {
      const canvas = figure.querySelector("canvas");
      const guide = document.createElement("div");
      guide.className = "curve-guide";
      guide.hidden = true;
      const tip = document.createElement("div");
      tip.className = "curve-tip";
      tip.hidden = true;
      figure.append(guide, tip);
      canvas.addEventListener("pointermove", event => {
        if (!state) return;
        const { index, box } = indexAt(canvas, event.clientX);
        const span = box.width - margin.left - margin.right;
        const x = canvas.offsetLeft + margin.left + span * index / (phases.length - 1);
        guide.style.left = `${x}px`;
        guide.style.top = `${canvas.offsetTop + margin.top}px`;
        guide.style.height = `${box.height - margin.top - margin.bottom}px`;
        const metric = figure.dataset.metric;
        const multiplier = metric === "r_q95" ? 1 : 100;
        const format = metric === "r_q95" ? two : one;
        const rows = state.boundaries.map(id => {
          const values = data.boundaries[id][state.level].metrics[metric];
          const prefix = state.boundaries.length > 1 ? `${labels[id]}  ` : "";
          return `${prefix}median ${format.format(values.median[index] * multiplier)}  seed ${state.seed} ${format.format(values.seeds[state.seed][index] * multiplier)}`;
        });
        tip.replaceChildren(...[`Phase ${phases[index]}`, ...rows].map((text, i) => {
          const line = document.createElement("span");
          line.textContent = text;
          if (i === 0) line.className = "curve-tip-head";
          return line;
        }));
        guide.hidden = false;
        tip.hidden = false;
        const flip = x > figure.clientWidth * 0.55;
        tip.style.left = flip ? "auto" : `${x + 8}px`;
        tip.style.right = flip ? `${figure.clientWidth - x + 8}px` : "auto";
        tip.style.top = `${canvas.offsetTop + margin.top}px`;
      });
      canvas.addEventListener("pointerleave", () => {
        guide.hidden = true;
        tip.hidden = true;
      });
      canvas.addEventListener("click", event => {
        if (onPick) onPick(indexAt(canvas, event.clientX).index);
      });
    }

    return (level, boundaries, phaseIndex, seed) => {
      // A readout left open from another seed would show stale values.
      if (state && state.seed !== seed) root.querySelectorAll(".curve-tip, .curve-guide").forEach(node => { node.hidden = true; });
      state = { level, boundaries, seed };
      const currentKey = [level, ...boundaries].join(" ");
      if (legendKey !== currentKey) {
        const items = [];
        for (const id of boundaries) {
          items.push(legendItem(labels[id], styles[id].line));
          const crossover = data.boundaries[id][level].crossover;
          if (crossover !== null) {
            items.push(legendItem(`Crossover at phase ${decimal.format(crossover)}`, null, "crossover-legend"));
          }
        }
        legend.replaceChildren(...items);
        legendKey = currentKey;
      }

      for (const figure of figures) {
        const metric = figure.dataset.metric;
        const multiplier = metric === "r_q95" ? 1 : 100;
        const series = boundaries.map(id => {
          const summary = data.boundaries[id][level];
          const { median, q1, q3, seeds } = summary.metrics[metric];
          return { id, crossover: summary.crossover, median, q1, q3, seed: seeds[seed] };
        });
        drawChart(figure, data, series, phaseIndex, multiplier, fitCanvas);
      }
    };
  };
})();
