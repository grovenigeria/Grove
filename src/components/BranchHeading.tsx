interface BranchHeadingProps {
  title: string;
  subtitle?: string;
  tagColor?: string;
  dark?: boolean;
}

/**
 * Grove's signature device: a bark-colored branch line with the section title
 * hanging from a short string like an ornament.
 */
export function BranchHeading({
  title,
  subtitle,
  tagColor = "#7BD389",
  dark = false,
}: BranchHeadingProps) {
  return (
    <div className="mb-10 flex items-start gap-4">
      {/* Branch + Hanging String */}
      <div className="hidden shrink-0 flex-col items-center sm:flex" aria-hidden="true">
        <div className="h-3 w-3 rounded-full border-[2.5px] border-[#111] bg-[#6B4A2F]" />
        <div className="h-8 w-[3px] bg-[#6B4A2F]" />
        <div
          className="h-5 w-5 rounded-full border-[2.5px] border-[#111]"
          style={{ backgroundColor: tagColor }}
        />
      </div>

      <div>
        <h2
          className={`font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl ${
            dark ? "text-[#FFF6E5]" : "text-[#111]"
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className={`mt-2 max-w-2xl text-base font-medium sm:text-lg ${
              dark ? "text-[#FFF6E5]/80" : "text-[#111]/75"
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
