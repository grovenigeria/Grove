import { Navbar } from "@/components/Navbar";
import { PublicTreeSkeleton } from "@/components/ui/skeletons";

export default function TreeLoading() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <PublicTreeSkeleton />
    </div>
  );
}
