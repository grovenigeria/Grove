import { Suspense } from "react";
import { redirect } from "next/navigation";

async function SignUpRedirect({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams({ mode: "signup" });
  if (sp.redirectTo) params.set("redirectTo", sp.redirectTo);
  redirect(`/login?${params.toString()}`);
  return null;
}

export default function SignUpRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <SignUpRedirect searchParams={searchParams} />
    </Suspense>
  );
}
