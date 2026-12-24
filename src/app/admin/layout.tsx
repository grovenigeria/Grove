import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { getVerifiedAdmin } from "@/lib/admin-auth";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

async function AdminGate({ children }: { children: ReactNode }) {
  await connection();
  const admin = await getVerifiedAdmin();
  if (!admin) {
    notFound();
  }
  return <AdminShell>{children}</AdminShell>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF6E5] p-8 text-center font-bold text-[#111]">
          Loading...
        </div>
      }
    >
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
