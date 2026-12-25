import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminRecentAuthMaxAgeMs, isSecuritySoftMode } from "@/lib/env";
import { checkRecentAuth } from "@/lib/recent-auth";

export interface VerifiedAdminContext {
  userId: string;
  email: string;
  role: "admin";
  hasRecentReauth: boolean;
}

/**
 * Verifies the current session on the server using Supabase Auth (getUser)
 * before any admin UI or service-role data query runs.
 * Checks profiles.role === 'admin' and !is_banned via the user's client first,
 * falling back to service-role lookup of profiles ONLY for the verified user.id / email
 * if RLS/GRANT on profiles blocks the user client.
 */
export async function getVerifiedAdmin(): Promise<VerifiedAdminContext | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return null;
  }

  if (!user.email_confirmed_at && !isSecuritySoftMode()) {
    return null;
  }

  const { data: initialProfile, error: profileErr } = await supabase
    .from("profiles")
    .select("role, is_banned")
    .eq("id", user.id)
    .maybeSingle();

  let profile = initialProfile;

  if (profileErr || !profile) {
    const admin = createAdminClient();
    if (admin) {
      const byId = await admin
        .from("profiles")
        .select("role, is_banned")
        .eq("id", user.id)
        .maybeSingle();

      if (byId.data) {
        profile = byId.data;
      } else {
        const byEmail = await admin
          .from("profiles")
          .select("role, is_banned")
          .ilike("email", user.email)
          .maybeSingle();
        if (byEmail.data) {
          profile = byEmail.data;
        }
      }
    }
  }

  if (!profile || profile.role !== "admin" || profile.is_banned) {
    return null;
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalData?.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
    return null;
  }

  const sessionRes =
    typeof supabase.auth.getSession === "function"
      ? await supabase.auth.getSession()
      : null;
  const authCheck = checkRecentAuth({
    user,
    accessToken: sessionRes?.data?.session?.access_token,
    maxAgeMs: getAdminRecentAuthMaxAgeMs(),
  });
  const hasRecentReauth = authCheck.ok;

  return {
    userId: user.id,
    email: user.email,
    role: "admin",
    hasRecentReauth,
  };
}
