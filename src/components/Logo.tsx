interface LogoProps {
  variant?: "color" | "white" | "mono";
  size?: "sm" | "nav" | "lg";
  className?: string;
}

const HEIGHT_MAP = {
  sm: 26,
  nav: 30,
  lg: 54,
};

/**
 * Grove inline SVG wordmark with text converted to paths (zero layout shift).
 * The "o" is replaced by a hand-drawn #FF6B35 round ornament with a tiny cap
 * and a curved 2px string running up to the "r".
 */
export function Logo({
  variant = "color",
  size = "nav",
  className = "",
}: LogoProps) {
  const height = HEIGHT_MAP[size];
  const width = Math.round((height * 212) / 56);

  const textFill =
    variant === "white" ? "#FFFFFF" : variant === "mono" ? "#111111" : "#12372A";
  const ornamentFill =
    variant === "mono" ? "none" : "#FF6B35";
  const strokeColor =
    variant === "white" ? "#FFFFFF" : "#111111";

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 212 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Grove"
      className={`shrink-0 select-none ${className}`}
    >
      {/* G (bold rounded serif path) */}
      <path
        d="M36.5 19.2C33.5 15.6 29.2 13.8 24.4 13.8C16.2 13.8 11.4 19.8 11.4 28.4C11.4 37.2 16.4 42.6 24.2 42.6C29.4 42.6 33.2 40.4 34.4 37.2V31.8H26.8C25.3 31.8 24.4 30.8 24.4 29.4C24.4 28 25.3 27 26.8 27H40.6C42 27 42.9 27.9 42.9 29.3V43.8C42.9 45.4 41.9 46.4 40.3 46.4C38.8 46.4 37.8 45.6 37.3 44.3C34.3 46.6 29.7 48 24.2 48C11.6 48 3.6 39.8 3.6 28.4C3.6 16.8 11.8 8.4 24.6 8.4C32.2 8.4 38.4 11.4 41.8 15.8C42.9 17.2 42.4 19 40.9 19.9C39.5 20.8 37.6 20.5 36.5 19.2Z"
        fill={textFill}
      />

      {/* r (bold rounded path with top-right terminal) */}
      <path
        d="M50.4 23.2C50.4 21.4 51.6 20.2 53.4 20.2H56.6C58.2 20.2 59.3 21.2 59.6 22.8C61.4 20.6 64 19.5 67.2 19.5C70.8 19.5 73.2 21.6 73.2 24.6C73.2 27.3 71.2 29.2 68.5 29.2C66.4 29.2 65.1 28 64.2 26.6C62.2 26.8 60.4 28.4 60.4 31.4V44.4C60.4 46.2 59.2 47.4 57.4 47.4H53.4C51.6 47.4 50.4 46.2 50.4 44.4V23.2Z"
        fill={textFill}
      />

      {/* Curved 2px string running from ornament cap up to the "r" */}
      <path
        d="M95 16.5C92.5 10.5 82.5 12.5 71.5 22.5"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Tiny cap on top of the ornament */}
      <rect
        x="90.5"
        y="15.5"
        width="9"
        height="4.8"
        rx="1.4"
        fill={variant === "white" ? "#FFFFFF" : "#FF6B35"}
        stroke={strokeColor}
        strokeWidth="2"
      />

      {/* Hand-drawn round ornament replacing "o" */}
      <path
        d="M95 20.5C102.2 20.3 108 26.1 107.8 33.4C107.6 40.8 102.1 46.6 94.8 46.5C87.4 46.4 81.9 40.6 82.1 33.3C82.3 26.1 87.9 20.7 95 20.5Z"
        fill={ornamentFill}
        stroke={strokeColor}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* v (bold rounded path) */}
      <path
        d="M115.6 24.4C114.9 22.3 116.2 20.2 118.4 20.2H122.4C124.2 20.2 125.6 21.3 126.2 23L131.6 38.6L137 23C137.6 21.3 139 20.2 140.8 20.2H144.6C146.8 20.2 148.1 22.3 147.4 24.4L138.8 45.2C138.1 46.8 136.7 47.6 134.8 47.6H128.4C126.5 47.6 125.1 46.8 124.4 45.2L115.6 24.4Z"
        fill={textFill}
      />

      {/* e (bold rounded path) */}
      <path
        d="M172.2 35.8H161.4C162.1 39.6 164.9 41.8 169 41.8C171.8 41.8 173.9 40.8 175.6 39.5C176.9 38.5 178.7 38.8 179.6 40.1C180.5 41.4 180.2 43.2 178.8 44.3C176.1 46.5 172.3 47.8 167.8 47.8C157.8 47.8 151.4 41.5 151.4 33.6C151.4 25.4 157.9 19.4 167.2 19.4C176.1 19.4 181.6 25.1 181.6 32.8C181.6 34.6 180.4 35.8 178.6 35.8H172.2ZM161.4 30.8H172.8C172.4 27.2 170.2 25.1 167.1 25.1C163.9 25.1 161.8 27.2 161.4 30.8Z"
        fill={textFill}
      />
    </svg>
  );
}
