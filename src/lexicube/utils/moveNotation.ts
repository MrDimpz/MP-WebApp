import { CubeSize, SliceMove } from '../types/cube';

/**
 * Formats a slice move into standard Rubik's notation and plain-English guidance.
 */
export function formatMoveNotation(
  move: SliceMove,
  size: CubeSize,
): {
  notation: string;
  description: string;
} {
  const { axis, layer, dir } = move;
  const last = size - 1;

  if (axis === 'x') {
    if (layer === last) {
      const cw = dir === -1;
      return {
        notation: cw ? 'R' : "R'",
        description: cw ? 'Turn Right face clockwise' : 'Turn Right face counter-clockwise',
      };
    }
    if (layer === 0) {
      const cw = dir === 1;
      return {
        notation: cw ? 'L' : "L'",
        description: cw ? 'Turn Left face clockwise' : 'Turn Left face counter-clockwise',
      };
    }
    const colLabel =
      size === 3
        ? 'Middle column'
        : layer === 1
          ? 'Inner-left column'
          : layer === last - 1
            ? 'Inner-right column'
            : 'Center column';
    const up = dir === -1;
    const notation =
      size === 3 ? (dir === 1 ? 'M' : "M'") : `${layer + 1}L${dir === -1 ? "'" : ''}`;
    return {
      notation,
      description: `Rotate ${colLabel} ${up ? 'upward' : 'downward'}`,
    };
  }

  if (axis === 'y') {
    if (layer === last) {
      const cw = dir === -1;
      return {
        notation: cw ? 'U' : "U'",
        description: cw ? 'Turn Top face clockwise' : 'Turn Top face counter-clockwise',
      };
    }
    if (layer === 0) {
      const cw = dir === 1;
      return {
        notation: cw ? 'D' : "D'",
        description: cw ? 'Turn Bottom face clockwise' : 'Turn Bottom face counter-clockwise',
      };
    }
    const rowFromTop = size - layer;
    const rowLabel = size === 3 ? 'Middle row' : `Row ${rowFromTop}`;
    const right = dir === 1;
    const notation =
      size === 3 ? (dir === 1 ? 'E' : "E'") : `${rowFromTop}U${dir === 1 ? "'" : ''}`;
    return {
      notation,
      description: `Rotate ${rowLabel} ${right ? 'right' : 'left'}`,
    };
  }

  // axis === 'z'
  if (layer === last) {
    const cw = dir === -1;
    return {
      notation: cw ? 'F' : "F'",
      description: cw ? 'Turn Front face clockwise' : 'Turn Front face counter-clockwise',
    };
  }
  if (layer === 0) {
    const cw = dir === 1;
    return {
      notation: cw ? 'B' : "B'",
      description: cw ? 'Turn Back face clockwise' : 'Turn Back face counter-clockwise',
    };
  }

  const sliceLabel = size === 3 ? 'Standing middle slice' : `Depth slice ${size - layer}`;
  const cw = dir === -1;
  const notation = size === 3 ? (cw ? 'S' : "S'") : `${size - layer}F${cw ? '' : "'"}`;
  return {
    notation,
    description: `Rotate ${sliceLabel} ${cw ? 'clockwise' : 'counter-clockwise'}`,
  };
}

/**
 * Simplifies a solution stack (moves from current state -> solved state) when
 * a new move `appliedMove` is executed on the cube.
 * Pushing the inverse of `appliedMove` and collapsing commuting same-axis turns mod 4
 * keeps the reverse-history hint path optimal with zero redundant turns.
 */
export function updateSolutionStack(
  stack: SliceMove[],
  appliedMove: SliceMove,
): SliceMove[] {
  const next = stack.slice();
  const inv: SliceMove = {
    axis: appliedMove.axis,
    layer: appliedMove.layer,
    dir: (appliedMove.dir === 1 ? -1 : 1) as 1 | -1,
  };
  next.push(inv);

  let runStart = next.length - 1;
  while (runStart > 0 && next[runStart - 1].axis === inv.axis) {
    runStart--;
  }

  const layerCounts = new Map<number, number>();
  const layerOrder: number[] = [];
  for (let i = runStart; i < next.length; i++) {
    const m = next[i];
    if (!layerCounts.has(m.layer)) {
      layerCounts.set(m.layer, 0);
      layerOrder.push(m.layer);
    }
    layerCounts.set(m.layer, (layerCounts.get(m.layer) ?? 0) + m.dir);
  }

  const simplifiedRun: SliceMove[] = [];
  for (const layer of layerOrder) {
    const raw = layerCounts.get(layer) ?? 0;
    const mod = ((raw % 4) + 4) % 4;
    if (mod === 1) {
      simplifiedRun.push({ axis: inv.axis, layer, dir: 1 });
    } else if (mod === 2) {
      simplifiedRun.push({ axis: inv.axis, layer, dir: 1 });
      simplifiedRun.push({ axis: inv.axis, layer, dir: 1 });
    } else if (mod === 3) {
      simplifiedRun.push({ axis: inv.axis, layer, dir: -1 });
    }
  }

  return [...next.slice(0, runStart), ...simplifiedRun];
}
