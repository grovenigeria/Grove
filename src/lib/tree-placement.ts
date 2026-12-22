import canopyData from "./tree-canopy.json";

export type Point = [number, number];

export interface StageCanopyConfig {
  canopy: Point[];
  baseY: number;
}

const CANOPY_MAP = canopyData as unknown as Record<string, StageCanopyConfig>;

export function getStageCanopy(stageNumber: number): StageCanopyConfig {
  return CANOPY_MAP[String(stageNumber)] ?? CANOPY_MAP["5"];
}

/**
 * Deterministic 32-bit PRNG (Mulberry32)
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointInPolygon(x: number, y: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getBounds(poly: Point[]) {
  let minX = 100;
  let maxX = 0;
  let minY = 100;
  let maxY = 0;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

export interface PlacedOrnament {
  xPct: number;
  yPct: number;
  ornamentNumber: 1 | 2 | 3 | 4 | 5;
  tiltDeg: number;
}

/**
 * Computes deterministic, non-overlapping ornament positions inside the canopy.
 * Positions are seeded strictly from each gift's slot_index so an ornament never
 * moves between visits or when the tree grows across stages.
 */
export function computeDeterministicOrnamentPlacements(
  slotIndices: number[],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _stageNumber?: number
): Map<number, PlacedOrnament> {
  const { canopy } = getStageCanopy(5);
  const { minX, maxX, minY, maxY } = getBounds(canopy);

  // Pre-compute deterministic normalized (u, v) coordinates in [0,1]x[0,1] inside an oval/canopy
  // using a fixed canonical seed so slot N never jumps wildly when stage grows.
  const placedPoints: Array<{ slot: number; xPct: number; yPct: number }> = [];
  const result = new Map<number, PlacedOrnament>();
  const minDistPct = 6.2;

  const sortedSlots = [...slotIndices].sort((a, b) => a - b);

  for (const slot of sortedSlots) {
    const rng = mulberry32(104729 + slot * 7919);
    const ornNumber = (((slot % 5) + 5) % 5 + 1) as 1 | 2 | 3 | 4 | 5;
    const tiltDeg = Number(((rng() - 0.5) * 10).toFixed(2));

    let chosenX = (minX + maxX) / 2;
    let chosenY = (minY + maxY) / 2;

    for (let attempt = 0; attempt < 48; attempt++) {
      const u = rng();
      const v = rng();
      const candX = minX + u * (maxX - minX);
      const candY = minY + v * (maxY - minY);

      if (!pointInPolygon(candX, candY, canopy)) continue;

      const tooClose = placedPoints.some((p) => {
        const dx = p.xPct - candX;
        const dy = p.yPct - candY;
        return Math.hypot(dx, dy) < minDistPct;
      });

      if (!tooClose || attempt === 47) {
        chosenX = candX;
        chosenY = candY;
        break;
      }
    }

    placedPoints.push({ slot, xPct: chosenX, yPct: chosenY });
    result.set(slot, {
      xPct: Number(chosenX.toFixed(2)),
      yPct: Number(chosenY.toFixed(2)),
      ornamentNumber: ornNumber,
      tiltDeg,
    });
  }

  return result;
}
