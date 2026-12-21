import { redirect } from "next/navigation";

export default async function SignUpRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams({ mode: "signup" });
  if (sp.redirectTo) params.set("redirectTo", sp.redirectTo);
  redirect(`/login?${params.toString()}`);
}
