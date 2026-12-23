import { AppShell } from "@/components/AppShell";
import { NewTreeSkeletonBody } from "@/components/ui/skeletons";

export default function NewTreeLoading() {
  return (
    <AppShell>
      <NewTreeSkeletonBody />
    </AppShell>
  );
}
