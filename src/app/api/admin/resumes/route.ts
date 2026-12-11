import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

export async function GET(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");
  if (!path) {
    return NextResponse.json({ error: "Caminho ausente." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("resumes")
    .createSignedUrl(path, 120);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: "Não foi possível gerar o link do currículo." },
      { status: 404 }
    );
  }

  await logAudit({
    staff,
    action: "resume.viewed",
    entityType: "storage_object",
    entityId: path,
  });

  return NextResponse.json({ url: data.signedUrl });
}
