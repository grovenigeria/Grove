"use client";

import { useState } from "react";
import initialCanopy from "@/lib/tree-canopy.json";
import type { Point, StageCanopyConfig } from "@/lib/tree-placement";

export default function TreeAnchorsClient() {
  const [stage, setStage] = useState(1);
  const [data, setData] = useState<Record<string, StageCanopyConfig>>(
    initialCanopy as unknown as Record<string, StageCanopyConfig>
  );
  const [copied, setCopied] = useState(false);

  const current = data[String(stage)] ?? { canopy: [], baseY: 80 };

  function handleCanvasClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setData((prev) => ({
      ...prev,
      [String(stage)]: {
        ...current,
        canopy: [...current.canopy, [x, y] as Point],
      },
    }));
  }

  function clearPolygon() {
    setData((prev) => ({
      ...prev,
      [String(stage)]: { ...current, canopy: [] },
    }));
  }

  async function copyJson() {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const polygonPoints = current.canopy.map(([x, y]) => `${x},${y}`).join(" ");

  return (
    <div className="min-h-screen bg-[#FFF6E5] p-6 text-[#111]">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl text-[#12372A]">
              Dev: Tree Canopy Anchors
            </h1>
            <p className="text-sm font-medium text-[#111]/75">
              Click on the stage image to add canopy polygon points, then export to{" "}
              <code>src/lib/tree-canopy.json</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStage(n)}
                className={`rounded-[12px] border-[2px] border-[#111] px-3 py-1.5 text-xs font-bold ${
                  stage === n ? "bg-[#FF6B35]" : "bg-white"
                }`}
              >
                Stage {n}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div
              onClick={handleCanvasClick}
              className="relative aspect-[4/5] w-full cursor-crosshair overflow-hidden rounded-[20px] border-[2.5px] border-[#111] bg-[#12372A]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/tree/stage-${stage}.webp`}
                alt={`Stage ${stage}`}
                className="h-full w-full object-cover"
              />
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {current.canopy.length >= 2 && (
                  <polygon
                    points={polygonPoints}
                    fill="rgba(255,107,53,0.22)"
                    stroke="#FF6B35"
                    strokeWidth="0.7"
                  />
                )}
                {current.canopy.map(([x, y], idx) => (
                  <circle key={idx} cx={x} cy={y} r="1.4" fill="#FFE27A" stroke="#111" strokeWidth="0.4" />
                ))}
                <line
                  x1="0"
                  y1={current.baseY}
                  x2="100"
                  y2={current.baseY}
                  stroke="#7BD389"
                  strokeWidth="0.7"
                  strokeDasharray="2 2"
                />
              </svg>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold uppercase">
                Base Y (%):
                <input
                  type="number"
                  min={50}
                  max={95}
                  value={current.baseY}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      [String(stage)]: { ...current, baseY: Number(e.target.value) },
                    }))
                  }
                  className="nb-input ml-2 w-20 px-2 py-1 text-sm"
                />
              </label>
              <button
                type="button"
                onClick={clearPolygon}
                className="nb-btn bg-white px-4 py-2 text-xs font-bold"
              >
                Clear Stage {stage} Polygon
              </button>
              <button
                type="button"
                onClick={copyJson}
                className="nb-btn bg-[#7BD389] px-4 py-2 text-xs font-bold"
              >
                {copied ? "Copied JSON!" : "Copy tree-canopy.json"}
              </button>
            </div>

            <pre className="scroll-neat max-h-[460px] overflow-auto rounded-[16px] border-[2px] border-[#111] bg-white p-4 text-xs">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
