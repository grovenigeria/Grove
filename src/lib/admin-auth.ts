import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface VerifiedAdminContext {
  userId: string;
  email: string;
  role: "admin";
  hasRecentReauth: boolean;
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/**
 * Verifies the current session on the server using the user's own Supabase client
 * (never service-role) before any admin UI or service-role query runs.
 * Requires:
 * - Authenticated user with confirmed email
 * - profiles.role === 'admin' and !is_banned
 * - AAL2 MFA if enrolled
 */
export async function getVerifiedAdmin(): Promise<VerifiedAdminContext | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email || !user.email_confirmed_at) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_banned")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin" || profile.is_banned) {
    return null;
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalData?.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
    return null;
  }

  const lastSignInMs = user.last_sign_in_at
    ? new Date(user.last_sign_in_at).getTime()
    : 0;
  const hasRecentReauth =
    Boolean(lastSignInMs) && Date.now() - lastSignInMs <= FIFTEEN_MINUTES_MS;

  return {
    userId: user.id,
    email: user.email,
    role: "admin",
    hasRecentReauth,
  };
}
