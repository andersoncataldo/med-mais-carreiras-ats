import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { StaffProfile, StaffRole } from "@/lib/types";

export const getCurrentStaff = cache(async (): Promise<StaffProfile | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const appRole = user.app_metadata?.role as StaffRole | undefined;
  if (appRole !== "admin" && appRole !== "recruiter") {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profile && !profile.is_active) {
    return null;
  }

  return (
    (profile as StaffProfile | null) ?? {
      id: user.id,
      full_name:
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Equipe RH",
      email: user.email || "",
      role: appRole,
      is_active: true,
    }
  );
});

export async function requireStaff(): Promise<StaffProfile> {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/login");
  }
  return staff;
}
