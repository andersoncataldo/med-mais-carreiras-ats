import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const noteSchema = z.object({
  content: z.string().trim().min(2, "Escreva uma anotação.").max(2000),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = noteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Nota inválida." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("application_notes")
      .insert({
        application_id: id,
        author_id: staff.id,
        author_name: staff.full_name,
        content: parsed.data.content,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Erro ao salvar anotação." },
        { status: 500 }
      );
    }

    return NextResponse.json({ note: data }, { status: 201 });
  } catch (err) {
    console.error("Erro POST /api/admin/applications/[id]/notes:", err);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
