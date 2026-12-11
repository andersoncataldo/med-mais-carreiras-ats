import { createAdminClient } from "@/lib/supabase/server";
import type { StaffProfile } from "@/lib/types";

interface AuditEntry {
  staff?: StaffProfile | null;
  actorName?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}

export async function logAudit(entry: AuditEntry) {
  try {
    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: entry.staff?.id ?? null,
      actor_name: entry.staff?.full_name || entry.actorName || "Sistema",
      actor_email: entry.staff?.email || entry.actorEmail || null,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      details: entry.details ?? {},
    });
  } catch (err) {
    console.error("Falha ao registrar audit_log:", err);
  }
}
