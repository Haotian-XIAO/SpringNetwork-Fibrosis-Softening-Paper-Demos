/* The version 1 layout is written by tools/export_tracking.py. */
const trackingData = (() => {
  "use strict";

  function decode(header, buffer) {
    const { nodes, edges, cells } = header.counts;
    const topologyBytes = 2 * (2 * edges + 6 * cells);
    const frameBytes = 4 * nodes + 9 * cells;
    if (header.version !== 1 || header.branches.join(",") !== "control,softening" ||
        header.phases.length !== 25 || !header.phases.every((phase, i) => phase === 25 * i) ||
        buffer.byteLength !== header.byteLength ||
        buffer.byteLength !== topologyBytes + 2 * header.phases.length * frameBytes) {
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
    function readFloat32(count) {
      const values = new Float32Array(count);
      for (let i = 0; i < count; i++, offset += 4) {
        values[i] = view.getFloat32(offset, true);
      }
      return values;
    }

    const edgeNodes = readUint16(2 * edges);
    const cellNodes = readUint16(6 * cells);
    const frames = header.branches.map(() => header.phases.map(() => {
      const coordinates = readUint16(2 * nodes);
      const ratios = readFloat32(cells);
      const stresses = readFloat32(cells);
      const classes = new Uint8Array(buffer, offset, cells);
      offset += cells;
      return { coordinates, ratios, stresses, classes };
    }));
    return { header, edgeNodes, cellNodes, frames };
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
    return data.frames.map(branch => branch.map(frame => {
      let area = 0;
      let contracted = 0;
      let stress = 0;
      for (const id of cellIds) {
        area += frame.ratios[id];
        contracted += Number(frame.classes[id] === 0);
        stress += frame.stresses[id];
      }
      return {
        area: area / cellIds.size,
        contracted: contracted / cellIds.size,
        stress: stress / cellIds.size,
      };
    }));
  }

  function phaseZeroCells(data, cellClass) {
    const ids = [];
    data.frames[0][0].classes.forEach((value, id) => {
      if (value === cellClass) ids.push(id);
    });
    return ids;
  }

  return { decode, decodePoints, summarizeRegion, phaseZeroCells };
})();

if (typeof module !== "undefined" && module.exports) module.exports = trackingData;
