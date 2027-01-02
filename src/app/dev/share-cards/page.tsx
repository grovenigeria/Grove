import { readFileSync } from "fs";
import path from "path";
import { notFound } from "next/navigation";

function getReferenceDataUri(filename: string): string | null {
  try {
    const full = path.join(process.cwd(), "design", "references", filename);
    const buf = readFileSync(full);
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export default function DevShareCardsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const kinds = [
    { kind: "gift", label: "Gifts", refFile: "blocks-gifts.png" },
    { kind: "support", label: "Support", refFile: "blocks-support.png" },
    { kind: "fundraiser", label: "Fundraiser", refFile: "blocks-fundraiser.png" },
  ] as const;

  return (
    <main className="min-h-screen bg-[#FFF5E1] p-8 text-[#12372A]">
      <div className="mx-auto max-w-6xl space-y-10">
        <div>
          <h1 className="font-display text-3xl">Share Cards — Dev Visual Comparison</h1>
          <p className="mt-1 text-sm text-[#12372A]/75">
            Generated 1080×1920 Story PNGs side-by-side with{" "}
            <code>design/references/blocks-*.png</code>.
          </p>
        </div>

        <div className="space-y-12">
          {kinds.map(({ kind, label, refFile }) => {
            const refUri = getReferenceDataUri(refFile);
            const genSrc = `/api/trees/demo/share?format=story&template=blocks&kind=${kind}&simBoxes=1`;
            return (
              <section key={kind} className="space-y-3">
                <h2 className="font-display text-2xl">{label}</h2>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wide">
                      Generated ({kind})
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={genSrc}
                      alt={`Generated ${label} Story Card`}
                      className="w-full max-w-[420px] border-2 border-[#12372A]"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wide">
                      Reference ({refFile})
                    </div>
                    {refUri ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={refUri}
                        alt={`Reference ${label} Story Card`}
                        className="w-full max-w-[420px] border-2 border-[#12372A]"
                      />
                    ) : (
                      <div className="rounded-lg border p-6 text-sm">
                        Reference not found: {refFile}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
