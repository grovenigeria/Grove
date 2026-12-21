import { Suspense } from "react";
import { redirect } from "next/navigation";

async function SignInRedirect({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const sp = await searchParams;
  const target = sp.redirectTo
    ? `/login?redirectTo=${encodeURIComponent(sp.redirectTo)}`
    : "/login";
  redirect(target);
  return null;
}

export default function SignInRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <SignInRedirect searchParams={searchParams} />
    </Suspense>
  );
}
