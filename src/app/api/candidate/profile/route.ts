import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const profileSchema = z.object({
  full_name: z.string().trim().min(3, "Informe seu nome completo."),
  phone: z.string().trim().min(10, "Informe um WhatsApp/telefone válido."),
  city: z.string().trim().min(2, "Informe sua cidade."),
  state: z.string().trim().length(2, "Informe a UF."),
  linkedin_url: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
  professional_summary: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => v || null),
  is_pcd: z.boolean().default(false),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ authenticated: false, candidate: null });
  }

  const admin = createAdminClient();
  const email = (user.email || "").toLowerCase();

  let { data: candidate } = await admin
    .from("candidates")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  // Caso exista cadastro prévio por e-mail sem auth_user_id, vincula agora
  if (!candidate && email) {
    const { data: byEmail } = await admin
      .from("candidates")
      .select("*")
      .ilike("email", email)
      .maybeSingle();

    if (byEmail && !byEmail.auth_user_id) {
      const { data: linked } = await admin
        .from("candidates")
        .update({ auth_user_id: user.id })
        .eq("id", byEmail.id)
        .select("*")
        .single();
      candidate = linked || byEmail;
    } else {
      candidate = byEmail;
    }
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      full_name:
        candidate?.full_name ||
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Candidato",
    },
    candidate,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Faça login para salvar seu perfil." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const parsed = profileSchema.safeParse({
      full_name: formData.get("full_name"),
      phone: formData.get("phone"),
      city: formData.get("city"),
      state: String(formData.get("state") || "").toUpperCase(),
      linkedin_url: formData.get("linkedin_url") || undefined,
      professional_summary: formData.get("professional_summary") || undefined,
      is_pcd: formData.get("is_pcd") === "true",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    let resumePath: string | null = null;
    let resumeFilename: string | null = null;
    const resumeFile = formData.get("resume");

    if (resumeFile instanceof File && resumeFile.size > 0) {
      if (resumeFile.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "O currículo deve ter no máximo 5 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await resumeFile.arrayBuffer());
      const sig = buffer.subarray(0, 5).toString("ascii");
      if (resumeFile.type !== "application/pdf" || sig !== "%PDF-") {
        return NextResponse.json(
          { error: "Envie um arquivo PDF válido." },
          { status: 400 }
        );
      }

      const safeName = resumeFile.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `profiles/${user.id}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await admin.storage
        .from("resumes")
        .upload(storagePath, buffer, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: "Não foi possível salvar o currículo." },
          { status: 500 }
        );
      }

      resumePath = storagePath;
      resumeFilename = resumeFile.name;
    }

    const email = user.email.toLowerCase();
    const { data: updated, error } = await admin
      .from("candidates")
      .upsert(
        {
          auth_user_id: user.id,
          email,
          full_name: parsed.data.full_name,
          phone: parsed.data.phone.replace(/\D/g, ""),
          city: parsed.data.city,
          state: parsed.data.state,
          linkedin_url: parsed.data.linkedin_url,
          professional_summary: parsed.data.professional_summary,
          is_pcd: parsed.data.is_pcd,
          ...(resumePath
            ? { resume_path: resumePath, resume_filename: resumeFilename }
            : {}),
        },
        { onConflict: "email" }
      )
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Erro ao atualizar perfil." },
        { status: 500 }
      );
    }

    return NextResponse.json({ candidate: updated });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
