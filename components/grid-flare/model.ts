export interface GridImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const GRID = {
  columns: 7,
  rows: 7,
  cardWidth: 700,
  cardHeight: 1000,
  gap: 119,
  duration: 20,
  viewHeight: 1080,
} as const;

export const FLARE = {
  amount: 1.54,
  reach: 0.64,
  smear: 60,
  split: 22,
} as const;

// One-based column/row coordinates, as shown in the reference's camera route.
export const ROUTE = [
  [2, 4],
  [4, 2],
  [6, 4],
  [5, 6],
  [4, 4],
  [3, 6],
] as const;

export function gridPosition(column: number, row: number) {
  return {
    x: (column - 4) * (GRID.cardWidth + GRID.gap),
    y: (4 - row) * (GRID.cardHeight + GRID.gap),
  };
}

export function sampleRoute(progress: number) {
  const cycle = ((progress % 1) + 1) % 1;
  const segment = cycle * ROUTE.length;
  const index = Math.floor(segment);
  const t = segment - index;
  const [startColumn, startRow] = ROUTE[index];
  const [endColumn, endRow] = ROUTE[(index + 1) % ROUTE.length];
  const start = gridPosition(startColumn, startRow);
  const end = gridPosition(endColumn, endRow);
  // Quartic in/out is power3.inOut; its derivative also drives the flare.
  const eased = t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
  const speed = t < 0.5 ? 32 * t ** 3 : 32 * (1 - t) ** 3;
  const secondsPerSegment = GRID.duration / ROUTE.length;

  return {
    x: start.x + (end.x - start.x) * eased,
    y: start.y + (end.y - start.y) * eased,
    vx: ((end.x - start.x) * speed) / secondsPerSegment,
    vy: ((end.y - start.y) * speed) / secondsPerSegment,
    strength: speed / 4,
  };
}

export function viewSize(width: number, height: number) {
  const aspect = width / Math.max(height, 1);
  const viewHeight = Math.max(
    GRID.viewHeight,
    (GRID.cardWidth + GRID.gap) / aspect,
  );
  return { width: viewHeight * aspect, height: viewHeight };
}

export function fitImage(image: GridImage) {
  const scale = Math.min(
    GRID.cardWidth / image.width,
    GRID.cardHeight / image.height,
  );
  return [image.width * scale, image.height * scale, 1] as const;
}
