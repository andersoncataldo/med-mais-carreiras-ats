import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isSafeHttpUrl } from "@/lib/utils";

const profileSchema = z.object({
  full_name: z.string().trim().min(3, "Informe seu nome completo.").max(140),
  phone: z.string().trim().min(10, "Informe um WhatsApp/telefone válido.").max(24),
  city: z.string().trim().min(2, "Informe sua cidade.").max(100),
  state: z.string().trim().length(2, "Informe a UF."),
  linkedin_url: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || isSafeHttpUrl(v), {
      message: "Informe uma URL válida começando com http:// ou https://.",
    }),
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

  // Isola contas de equipe RH da Área do Candidato
  const role = user.app_metadata?.role;
  if (role === "admin" || role === "recruiter") {
    return NextResponse.json({
      authenticated: false,
      isStaff: true,
      candidate: null,
    });
  }

  const admin = createAdminClient();
  const email = (user.email || "").toLowerCase();

  let { data: candidate } = await admin
    .from("candidates")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  // Só vincula cadastro prévio por e-mail se o e-mail estiver confirmado E sem outro dono!
  if (!candidate && email && user.email_confirmed_at) {
    const { data: byEmail } = await admin
      .from("candidates")
      .select("*")
      .eq("email", email)
      .is("auth_user_id", null)
      .maybeSingle();

    if (byEmail) {
      const { data: linked } = await admin
        .from("candidates")
        .update({ auth_user_id: user.id })
        .eq("id", byEmail.id)
        .is("auth_user_id", null)
        .select("*")
        .maybeSingle();
      candidate = linked;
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
    return NextResponse.json(
      { error: "Faça login para salvar seu perfil." },
      { status: 401 }
    );
  }

  const role = user.app_metadata?.role;
  if (role === "admin" || role === "recruiter") {
    return NextResponse.json(
      { error: "Contas internas de RH não podem editar perfil de candidato." },
      { status: 403 }
    );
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
    const email = user.email.toLowerCase();

    const { data: existing } = await admin
      .from("candidates")
      .select("id, auth_user_id, resume_path")
      .eq("email", email)
      .maybeSingle();

    if (existing?.auth_user_id && existing.auth_user_id !== user.id) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
    }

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
