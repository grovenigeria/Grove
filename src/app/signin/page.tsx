import { redirect } from "next/navigation";

export default async function SignInRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const sp = await searchParams;
  const target = sp.redirectTo
    ? `/login?redirectTo=${encodeURIComponent(sp.redirectTo)}`
    : "/login";
  redirect(target);
}
