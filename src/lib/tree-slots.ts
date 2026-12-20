export interface TreeSlot {
  x: number;
  y: number;
  scale: number;
}

export type EvolutionStage = "sprout" | "bloom" | "full";

export function getEvolutionStage(
  count: number,
  mode: "boxes" | "tiers" = "tiers"
): {
  stage: EvolutionStage;
  label: string;
  description: string;
} {
  if (mode === "boxes") {
    if (count >= 50) {
      return {
        stage: "full",
        label: "Stage 3: Full Bloom",
        description: "Full crown unlocked! (50+ boxes)",
      };
    }
    if (count >= 10) {
      return {
        stage: "bloom",
        label: "Stage 2: Mid-Bloom",
        description: "Canopy flourishing! (10–49 boxes)",
      };
    }
    return {
      stage: "sprout",
      label: "Stage 1: Sprouting",
      description: "Drop gift boxes to grow the canopy!",
    };
  }

  if (count >= 10) {
    return {
      stage: "full",
      label: "Stage 3: Full Bloom",
      description: "Full crown unlocked! (10+ gifts)",
    };
  }
  if (count >= 5) {
    return {
      stage: "bloom",
      label: "Stage 2: Mid-Bloom",
      description: "Canopy flourishing! (5–9 gifts)",
    };
  }
  return {
    stage: "sprout",
    label: "Stage 1: Sprouting",
    description: "Drop gifts to grow the canopy!",
  };
}

/**
 * 42 deterministic, hand-tuned canopy coordinates within viewBox 0 0 600 500.
 * First 6 slots are distributed evenly across the entire canopy (top, mid, lower, left, right)
 * so early gifts never cluster at the top.
 */
export const CANOPY_SLOTS: TreeSlot[] = [
  // Evenly distributed first 6 slots (visible in Demo Tree)
  { x: 300, y: 112, scale: 1.04 }, // Top center
  { x: 162, y: 186, scale: 1.0 },  // Upper-mid left
  { x: 434, y: 188, scale: 1.0 },  // Upper-mid right
  { x: 296, y: 214, scale: 1.02 }, // Dead center
  { x: 196, y: 296, scale: 1.0 },  // Lower-left bough
  { x: 404, y: 294, scale: 1.0 },  // Lower-right bough

  // Slots 7-14: fill out mid-bloom ring evenly
  { x: 224, y: 130, scale: 0.98 },
  { x: 376, y: 130, scale: 0.98 },
  { x: 122, y: 256, scale: 0.96 },
  { x: 478, y: 256, scale: 0.96 },
  { x: 298, y: 312, scale: 0.98 },
  { x: 234, y: 236, scale: 0.98 },
  { x: 366, y: 236, scale: 0.98 },
  { x: 136, y: 312, scale: 0.94 },

  // Slots 15-28: outer & lower canopy
  { x: 464, y: 312, scale: 0.94 },
  { x: 258, y: 168, scale: 0.96 },
  { x: 342, y: 168, scale: 0.96 },
  { x: 182, y: 138, scale: 0.94 },
  { x: 418, y: 138, scale: 0.94 },
  { x: 152, y: 224, scale: 0.95 },
  { x: 448, y: 224, scale: 0.95 },
  { x: 248, y: 284, scale: 0.95 },
  { x: 352, y: 284, scale: 0.95 },
  { x: 170, y: 334, scale: 0.92 },
  { x: 430, y: 334, scale: 0.92 },
  { x: 232, y: 340, scale: 0.92 },
  { x: 368, y: 340, scale: 0.92 },
  { x: 300, y: 156, scale: 0.94 },

  // Slots 29-42: inner filler slots
  { x: 266, y: 102, scale: 0.92 },
  { x: 334, y: 102, scale: 0.92 },
  { x: 196, y: 194, scale: 0.92 },
  { x: 404, y: 194, scale: 0.92 },
  { x: 266, y: 254, scale: 0.92 },
  { x: 334, y: 254, scale: 0.92 },
  { x: 112, y: 204, scale: 0.9 },
  { x: 488, y: 204, scale: 0.9 },
  { x: 206, y: 262, scale: 0.9 },
  { x: 394, y: 262, scale: 0.9 },
  { x: 274, y: 344, scale: 0.9 },
  { x: 326, y: 344, scale: 0.9 },
  { x: 140, y: 162, scale: 0.88 },
  { x: 460, y: 162, scale: 0.88 },
];

/**
 * Maps any slot_index >= 0 to deterministic (x, y, scale).
 * Past 42 slots, places ornaments on an outer second ring around the canopy.
 */
export function getSlotPosition(slotIndex: number): TreeSlot {
  const safeIndex = Math.max(0, Math.floor(slotIndex));
  if (safeIndex < CANOPY_SLOTS.length) {
    return CANOPY_SLOTS[safeIndex];
  }

  const overflowIdx = safeIndex - CANOPY_SLOTS.length;
  const ring = Math.floor(overflowIdx / 18) + 1;
  const angle = (overflowIdx * 137.508 * Math.PI) / 180; // golden angle
  const rx = 210 + ring * 24;
  const ry = 135 + ring * 18;
  const cx = 300;
  const cy = 225;

  return {
    x: Math.round(cx + Math.cos(angle) * rx),
    y: Math.round(cy + Math.sin(angle) * ry * 0.85),
    scale: Math.max(0.82, 0.92 - ring * 0.05),
  };
}
