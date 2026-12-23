import { Navbar } from "@/components/Navbar";
import { LeaderboardSkeleton } from "@/components/ui/skeletons";

export default function LeaderboardLoading() {
  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        <div className="space-y-2">
          <div className="grove-shimmer h-10 w-64 rounded-[14px] border-[2px] border-[#111] bg-[#9DBF9E]/45" />
          <div className="grove-shimmer h-5 w-80 max-w-full rounded-[12px] border-[2px] border-[#111] bg-white" />
        </div>
        <LeaderboardSkeleton />
      </main>
    </div>
  );
}
