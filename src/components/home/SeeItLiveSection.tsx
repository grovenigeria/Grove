"use client";

import { useState } from "react";
import Link from "next/link";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";
import { GiftTree } from "@/components/GiftTree";
import { WishModal } from "@/components/WishModal";
import { ArtSlot } from "@/components/ArtSlot";
import { RevealOnce } from "@/components/RevealOnce";
import type { PublicGift } from "@/lib/types";

export function SeeItLiveSection() {
  const [selectedGift, setSelectedGift] = useState<PublicGift | null>(null);

  return (
    <section className="grove-section border-t-[2.5px] border-[#111] bg-[#E8B4A0] py-16 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-4 text-center">
        <RevealOnce>
          <h2 className="mx-auto max-w-2xl font-display text-4xl font-extrabold tracking-tight text-[#111] sm:text-5xl">
            See how it lands on their phone
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-lg font-medium text-[#111]/85">
            Tap any ornament on Mrs. Adeyemi&apos;s tree to read the wish inside.
          </p>
        </RevealOnce>

        <div className="mt-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <RevealOnce variant="left" className="hidden lg:col-span-3 lg:block">
            <ArtSlot
              src="/Hero-hand-gift.png"
              alt="Friend passing a gift"
              width={600}
              height={600}
              slotName="/Hero-hand-gift.png"
              bgHex="#A8D8EA"
              className="h-[300px]"
            />
          </RevealOnce>

          <RevealOnce className="mx-auto w-full max-w-[400px] rounded-[20px] border-[3px] border-[#111] bg-[#FFF6E5] p-4 lg:col-span-6">
            <div className="mx-auto mb-3 h-2 w-20 rounded-full bg-[#111]" />
            <div className="mb-2 flex items-center justify-between px-2 text-left">
              <span className="font-display text-lg font-extrabold text-[#111]">
                {DEMO_TREE_PAYLOAD.tree.title}
              </span>
              <span className="rounded-full border-[2px] border-[#111] bg-[#7BD389] px-2.5 py-0.5 text-xs font-extrabold">
                6 gifts
              </span>
            </div>
            <div className="mx-auto w-full max-w-[300px]">
              <GiftTree
                title={DEMO_TREE_PAYLOAD.tree.title}
                theme={DEMO_TREE_PAYLOAD.tree.theme}
                totalBoxes={DEMO_TREE_PAYLOAD.totalBoxes}
                gifts={DEMO_TREE_PAYLOAD.gifts}
                onSelectGift={(g) => setSelectedGift(g)}
              />
            </div>
            <div className="mt-3">
              <Link
                href="/demo"
                className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] font-bold text-base font-extrabold text-[#111]"
              >
                Try the demo
              </Link>
            </div>
          </RevealOnce>

          <RevealOnce variant="right" className="hidden lg:col-span-3 lg:block">
            <ArtSlot
              src="/Wishes-chat.png"
              alt="Wish bubbles from friends"
              width={600}
              height={600}
              slotName="/Wishes-chat.png"
              bgHex="#7BD389"
              className="h-[300px]"
            />
          </RevealOnce>
        </div>
      </div>

      <WishModal gift={selectedGift} onClose={() => setSelectedGift(null)} />
    </section>
  );
}
