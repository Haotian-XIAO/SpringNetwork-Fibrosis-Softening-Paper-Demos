(() => {
  "use strict";

  const styles = {
    fixed_boundary: { line: "#1e6b62", band: "rgba(30, 107, 98, .14)" },
    constant_force: { line: "#775096", band: "rgba(119, 80, 150, .17)" },
  };
  const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
  const axisFont = "11px system-ui, sans-serif";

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
    const left = 39;
    const right = width - 12;
    const top = 19;
    const bottom = height - 33;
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

  window.PaperCurves = (root, data, labels, fitCanvas) => {
    const status = root.querySelector("[data-curve-status]");
    const legend = root.querySelector("[data-curve-legend]");
    const figures = [...root.querySelectorAll("[data-metric]")];
    status.textContent = "";
    let legendKey = "";

    return (level, boundaries, phaseIndex) => {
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
          return { id, crossover: summary.crossover, ...summary.metrics[metric] };
        });
        drawChart(figure, data, series, phaseIndex, multiplier, fitCanvas);
      }
    };
  };
})();
