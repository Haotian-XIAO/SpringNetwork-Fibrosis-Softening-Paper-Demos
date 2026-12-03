/* The version 2 layout is written by tools/export_tracking.py. */
const trackingData = (() => {
  "use strict";

  const metrics = ["area", "contracted", "stress", "strain"];
  const littleEndian = new Uint8Array(Uint16Array.of(1).buffer)[0] === 1;

  function decode(header, buffer) {
    const { nodes, edges, cells } = header.counts;
    const topologyBytes = 2 * (2 * edges + 6 * cells);
    const maskBytes = Math.ceil(edges / 8);
    const frameBytes = 4 * nodes + 25 * cells;
    const phases = Array.from({ length: 601 }, (_, phase) => phase)
      .filter(phase => phase % 3 === 0 || phase % 25 === 0);
    if (header.version !== 2 || header.branches.join(",") !== "control,softening" ||
        header.phases.length !== phases.length || !header.phases.every((phase, i) => phase === phases[i]) ||
        buffer.byteLength !== header.byteLength ||
        buffer.byteLength !== topologyBytes + maskBytes + 2 * phases.length * frameBytes) {
      throw new Error("Unsupported or incomplete tracking export.");
    }

    const view = new DataView(buffer);
    let offset = 0;
    function readUint16(count) {
      const values = new Uint16Array(count);
      for (let i = 0; i < count; i++, offset += 2) {
        values[i] = view.getUint16(offset, true);
      }
      return values;
    }
    const edgeNodes = readUint16(2 * edges);
    const cellNodes = readUint16(6 * cells);
    const fibroticMask = new Uint8Array(buffer, offset, maskBytes).slice();
    offset += maskBytes;

    const frames = header.branches.map(() => phases.map(() => ({})));
    function readBlock(name, count, Type) {
      const stride = phases.length;
      const perBranch = count * stride;
      const entries = frames.length * perBranch;
      const width = Type.BYTES_PER_ELEMENT;
      const plane = new Uint8Array(buffer, offset, width * entries);
      offset += plane.length;
      frames.forEach((branch, branchIndex) => branch.forEach((frame, frameIndex) => {
        const values = new Type(count);
        const bytes = new Uint8Array(values.buffer);
        let source = branchIndex * perBranch + frameIndex;
        for (let id = 0; id < count; id++, source += stride) {
          for (let byte = 0; byte < width; byte++) {
            const target = littleEndian ? byte : width - 1 - byte;
            bytes[id * width + target] = plane[byte * entries + source];
          }
        }
        frame[name] = values;
      }));
    }

    readBlock("coordinates", 2 * nodes, Uint16Array);
    readBlock("ratios", cells, Float64Array);
    readBlock("stresses", cells, Float64Array);
    readBlock("strains", cells, Float64Array);
    readBlock("classes", cells, Uint8Array);
    return { header, edgeNodes, cellNodes, fibroticMask, frames };
  }

  function isInitiallyFibrotic(mask, edge) {
    return Boolean(mask[edge >> 3] & (1 << (edge % 8)));
  }

  function decodePoints(frame, coordinates) {
    const { step, offset } = coordinates;
    return Float64Array.from(frame.coordinates, (value, i) => {
      const axis = i % 2;
      return offset[axis] + step[axis] * value;
    });
  }

  function summarizeRegion(data, cellIds) {
    if (!cellIds.size) return null;
    const ids = [...cellIds].sort((a, b) => a - b);
    return data.frames.map(branch => branch.map(frame => {
      let area = 0;
      let contracted = 0;
      let stress = 0;
      let strain = 0;
      for (const id of ids) {
        area += frame.ratios[id];
        contracted += Number(frame.classes[id] === 0);
        stress += frame.stresses[id];
        strain += frame.strains[id];
      }
      return {
        area: area / cellIds.size,
        contracted: contracted / cellIds.size,
        stress: stress / cellIds.size,
        strain: strain / cellIds.size,
      };
    }));
  }

  function differenceSeries(region) {
    const [without, withSoftening] = region;
    return withSoftening.map((row, i) =>
      Object.fromEntries(metrics.map(metric => [metric, row[metric] - without[i][metric]])));
  }

  function phaseZeroCells(data, cellClass) {
    const ids = [];
    data.frames[0][0].classes.forEach((value, id) => {
      if (value === cellClass) ids.push(id);
    });
    return ids;
  }

  function neighbours(cellNodes) {
    const owners = new Map();
    const adjacent = Array.from({ length: cellNodes.length / 6 }, () => []);
    for (let id = 0; id < adjacent.length; id++) {
      for (let j = 0; j < 6; j++) {
        const a = cellNodes[6 * id + j];
        const b = cellNodes[6 * id + (j + 1) % 6];
        const key = Math.min(a, b) * 65536 + Math.max(a, b);
        if (owners.has(key)) {
          const other = owners.get(key);
          adjacent[other].push(id);
          adjacent[id].push(other);
        } else {
          owners.set(key, id);
        }
      }
    }
    return adjacent;
  }

  function connectedPatch(adjacent, startClasses, id) {
    const cellClass = startClasses[id];
    const patch = new Set([id]);
    // Set iteration visits neighbours appended during the search.
    for (const cell of patch) {
      for (const neighbour of adjacent[cell]) {
        if (startClasses[neighbour] === cellClass) patch.add(neighbour);
      }
    }
    return patch;
  }

  function growRing(adjacent, region) {
    const grown = new Set(region);
    for (const id of region) {
      for (const neighbour of adjacent[id]) grown.add(neighbour);
    }
    return grown;
  }

  function toCsv(header, regions, series) {
    const [contracted, enlarged] = header.classThresholds;
    const rows = [
      ["seed", header.seed],
      ["boundary_condition", header.boundary],
      ["softening_fraction", header.softening],
      ["data_version", header.version],
      ["frame_phases", header.phases.join(" ")],
      ["reference_area", header.referenceArea],
      ["class_thresholds", `Contracted < ${contracted}; preserved ${contracted} through ${enlarged}; enlarged > ${enlarged}.`],
      ["cell_id", "One-based index in the saved cell order. Membership is fixed across phases and branches."],
      ["mean_area_ratio", "Mean cell area divided by the phase-0 control median cell area."],
      ["contracted_fraction", "Share of selected cells contracted at that phase, expressed from 0 to 1."],
      ["mean_wall_stress", "Mean of the six saved wall stresses per cell, averaged with equal cell weights (model units)."],
      ["mean_wall_strain", "Mean of the six saved signed wall strains per cell, averaged with equal cell weights (dimensionless)."],
      ["empty_region", "Empty regions have no cell IDs and blank series values."],
      [],
      ["region", "cell_id"],
    ];
    regions.forEach((ids, i) => {
      for (const id of [...ids].sort((a, b) => a - b)) rows.push([i + 1, id + 1]);
    });
    rows.push([], ["region", "branch", "phase", "mean_area_ratio", "contracted_fraction", "mean_wall_stress", "mean_wall_strain"]);
    series.forEach((region, i) => header.branches.forEach((branch, b) => {
      header.phases.forEach((phase, f) => {
        const row = region?.[b][f];
        rows.push([i + 1, branch, phase, ...metrics.map(metric => row?.[metric] ?? "")]);
      });
    }));
    const escape = value => {
      const field = String(value);
      return /[",\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field;
    };
    return rows.map(row => row.map(escape).join(",")).join("\r\n") + "\r\n";
  }

  return {
    decode, decodePoints, isInitiallyFibrotic, summarizeRegion, differenceSeries, phaseZeroCells,
    neighbours, connectedPatch, growRing, toCsv,
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = trackingData;
