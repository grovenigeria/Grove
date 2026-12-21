interface WavyDividerProps {
  fillHex: string;
  bgHex?: string;
}

/**
 * Organic hand-drawn wavy SVG divider between flat color sections.
 */
export function WavyDivider({ fillHex, bgHex = "transparent" }: WavyDividerProps) {
  return (
    <div
      aria-hidden="true"
      className="-mb-px w-full overflow-hidden leading-none"
      style={{ backgroundColor: bgHex }}
    >
      <svg
        viewBox="0 0 1440 56"
        preserveAspectRatio="none"
        className="block h-9 w-full sm:h-12"
      >
        <path
          d="M0,28 C180,54 360,4 540,26 C720,48 900,8 1080,30 C1260,50 1350,18 1440,28 L1440,56 L0,56 Z"
          fill={fillHex}
        />
        <path
          d="M0,28 C180,54 360,4 540,26 C720,48 900,8 1080,30 C1260,50 1350,18 1440,28"
          fill="none"
          stroke="#111111"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
}
