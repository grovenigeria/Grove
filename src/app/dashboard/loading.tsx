import { AppShell } from "@/components/AppShell";
import { DashboardSkeletonBody } from "@/components/ui/skeletons";

export default function DashboardLoading() {
  return (
    <AppShell>
      <DashboardSkeletonBody />
    </AppShell>
  );
}
