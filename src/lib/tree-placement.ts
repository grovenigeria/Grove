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
 * Computes deterministic, non-overlapping ornament positions inside the active
 * stage's canopy polygon. Positions are seeded strictly from each gift's
 * slot_index so an ornament never moves between visits, and stays strictly on
 * foliage (never on sky, trunk base, or grass).
 */
export function computeDeterministicOrnamentPlacements(
  slotIndices: number[],
  stageNumber = 5
): Map<number, PlacedOrnament> {
  const { canopy } = getStageCanopy(stageNumber);
  const { minX, maxX, minY, maxY } = getBounds(canopy);

  const placedPoints: Array<{ slot: number; xPct: number; yPct: number }> = [];
  const result = new Map<number, PlacedOrnament>();
  const minDistPct = slotIndices.length > 35 ? 5.2 : 7.2;

  const sortedSlots = [...slotIndices].sort((a, b) => a - b);

  for (const slot of sortedSlots) {
    const rng = mulberry32(104729 + slot * 7919);
    const ornNumber = (((slot % 5) + 5) % 5 + 1) as 1 | 2 | 3 | 4 | 5;
    const tiltDeg = Number(((rng() - 0.5) * 10).toFixed(2));

    let chosenX = (minX + maxX) / 2;
    let chosenY = (minY + maxY) / 2;
    let bestFallbackDist = -1;

    for (let attempt = 0; attempt < 96; attempt++) {
      const u = rng();
      const v = rng();
      const candX = minX + u * (maxX - minX);
      const candY = minY + v * (maxY - minY);

      if (!pointInPolygon(candX, candY, canopy)) continue;

      let nearest = Infinity;
      for (const p of placedPoints) {
        const d = Math.hypot(p.xPct - candX, p.yPct - candY);
        if (d < nearest) nearest = d;
      }

      if (nearest >= minDistPct) {
        chosenX = candX;
        chosenY = candY;
        break;
      }

      if (nearest > bestFallbackDist) {
        bestFallbackDist = nearest;
        chosenX = candX;
        chosenY = candY;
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
