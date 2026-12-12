import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { evaluateScreeningAnswers } from "@/lib/constants";
import { isSafeHttpUrl } from "@/lib/utils";
import { sendCorporateEmail } from "@/lib/email";
import { extractTextFromPdfBuffer } from "@/lib/rag/pdf-extract";
import { extractSkills } from "@/lib/rag/engine";
import { brand } from "@/lib/brand";

const applicationSchema = z.object({
  job_id: z.string().uuid("Vaga inválida."),
  full_name: z.string().trim().min(3, "Informe seu nome completo.").max(140),
  email: z.string().trim().email("Informe um e-mail válido.").max(180),
  phone: z
    .string()
    .trim()
    .min(10, "Informe um telefone/WhatsApp válido com DDD.")
    .max(24),
  city: z.string().trim().min(2, "Informe sua cidade.").max(100),
  state: z.string().trim().length(2, "Informe a sigla do estado (UF)."),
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
    .max(2000, "Resumo muito longo (máximo 2000 caracteres).")
    .optional()
    .transform((v) => v || null),
  is_pcd: z.boolean().default(false),
  lgpd_accepted: z.literal(true, {
    message: "É obrigatório aceitar o termo de privacidade (LGPD).",
  }),
  utm_source: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) =>
      v ? v.toLowerCase().replace(/[^a-z0-9_-]/g, "") : "portal"
    ),
  answers: z.record(z.string(), z.string().max(1000)).default({}),
});

function generateProtocol(): string {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `MMS-${year}-${token}`;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`apply:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Muitas tentativas em sequência. Aguarde um minuto e tente novamente.",
      },
      { status: 429 }
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (brand.requireCandidateLogin && !authUser) {
      return NextResponse.json(
        {
          error:
            "Faça login ou crie sua conta de candidato antes de enviar sua inscrição.",
        },
        { status: 401 }
      );
    }

    const formData = await request.formData();

    const rawAnswers = formData.get("answers");
    let parsedAnswers: Record<string, string> = {};
    if (typeof rawAnswers === "string" && rawAnswers.trim()) {
      try {
        parsedAnswers = JSON.parse(rawAnswers);
      } catch {
        return NextResponse.json(
          { error: "Formato inválido das respostas de triagem." },
          { status: 400 }
        );
      }
    }

    const parsed = applicationSchema.safeParse({
      job_id: formData.get("job_id"),
      full_name: formData.get("full_name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      city: formData.get("city"),
      state: String(formData.get("state") || "").toUpperCase(),
      linkedin_url: formData.get("linkedin_url") || undefined,
      professional_summary: formData.get("professional_summary") || undefined,
      is_pcd: formData.get("is_pcd") === "true",
      lgpd_accepted: formData.get("lgpd_accepted") === "true",
      utm_source: formData.get("utm_source") || undefined,
      answers: parsedAnswers,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Dados inválidos.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const data = parsed.data;
    const normalizedEmail = data.email.toLowerCase();
    const admin = createAdminClient();

    // 1. Confirma vaga publicada, prazo e perguntas obrigatórias
    const { data: job, error: jobError } = await admin
      .from("jobs")
      .select("id, title, status, closes_at, questions:job_questions(*)")
      .eq("id", data.job_id)
      .maybeSingle();

    if (jobError || !job) {
      return NextResponse.json(
        { error: "Vaga não encontrada." },
        { status: 404 }
      );
    }

    if (job.status !== "published") {
      return NextResponse.json(
        { error: "Esta vaga não está mais recebendo candidaturas." },
        { status: 400 }
      );
    }

    if (job.closes_at && new Date(job.closes_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "O prazo de inscrições para esta vaga já foi encerrado." },
        { status: 400 }
      );
    }

    const jobQuestions = (job.questions || []) as {
      question_text: string;
      is_required: boolean;
      is_knockout: boolean;
      expected_answer: string | null;
    }[];

    for (const q of jobQuestions) {
      if (q.is_required && !(data.answers[q.question_text] || "").trim()) {
        return NextResponse.json(
          { error: `Responda à pergunta obrigatória: "${q.question_text}"` },
          { status: 400 }
        );
      }
    }

    const { screeningScore, knockoutPassed } = evaluateScreeningAnswers(
      jobQuestions,
      data.answers
    );

    // 2. Verifica candidato, proteção de conta e duplicidade ANTES de subir PDF ou gravar PII!
    const isAuthenticatedOwner =
      Boolean(authUser) &&
      authUser!.email?.toLowerCase() === normalizedEmail &&
      authUser!.app_metadata?.role === "candidate";

    const { data: existingCand } = await admin
      .from("candidates")
      .select("id, auth_user_id, resume_path, resume_filename")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingCand && existingCand.auth_user_id && !isAuthenticatedOwner) {
      return NextResponse.json(
        {
          error:
            "Este e-mail já possui uma conta protegida. Faça login na Área do Candidato para enviar sua inscrição com segurança.",
        },
        { status: 401 }
      );
    }

    if (existingCand) {
      const { data: existingApp } = await admin
        .from("applications")
        .select("protocol")
        .eq("job_id", data.job_id)
        .eq("candidate_id", existingCand.id)
        .maybeSingle();

      if (existingApp) {
        return NextResponse.json(
          {
            error: `Você já se candidatou para esta vaga. Seu protocolo é ${existingApp.protocol}.`,
            protocol: existingApp.protocol,
          },
          { status: 409 }
        );
      }
    }

    // 3. Upload validado de PDF (%PDF- magic bytes) + extração RAG segura
    let resumePath: string | null = null;
    let resumeFilename: string | null = null;
    let extractedResumeText: string | null = null;
    const resumeFile = formData.get("resume");

    if (resumeFile instanceof File && resumeFile.size > 0) {
      if (resumeFile.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "O currículo deve ter no máximo 5 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await resumeFile.arrayBuffer());
      const headerSignature = buffer.subarray(0, 5).toString("ascii");

      if (resumeFile.type !== "application/pdf" || headerSignature !== "%PDF-") {
        return NextResponse.json(
          {
            error:
              "Envie um arquivo PDF válido (assinatura binária verificada).",
          },
          { status: 400 }
        );
      }

      const safeName = resumeFile.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${data.job_id}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await admin.storage
        .from("resumes")
        .upload(storagePath, buffer, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        console.error("Erro upload currículo:", uploadError);
        return NextResponse.json(
          { error: "Não foi possível salvar o currículo. Tente novamente." },
          { status: 500 }
        );
      }

      resumePath = storagePath;
      resumeFilename = resumeFile.name;

      // Extração RAG determinística (sem bloquear se PDF for escaneado)
      const pdfExtraction = extractTextFromPdfBuffer(buffer);
      if (pdfExtraction.text) {
        extractedResumeText = pdfExtraction.text;
      }
    }

    const cleanupUploadedPdf = async () => {
      if (resumePath) {
        await admin.storage.from("resumes").remove([resumePath]).catch(() => {});
      }
    };

    const effectiveResumePath =
      resumePath || (isAuthenticatedOwner ? existingCand?.resume_path : null) || null;
    const effectiveResumeFilename =
      resumeFilename ||
      (isAuthenticatedOwner ? existingCand?.resume_filename : null) ||
      null;

    const retentionUntil = new Date();
    retentionUntil.setMonth(retentionUntil.getMonth() + 12);

    const detectedSkills = extractSkills(
      `${data.professional_summary || ""} ${extractedResumeText || ""}`
    );

    let candidateId: string;

    if (existingCand && !isAuthenticatedOwner) {
      // Candidato anônimo já existe sem conta: não sobrescreve PII cadastrado anteriormente sem login
      candidateId = existingCand.id;
    } else {
      const candidatePayload = {
        ...(isAuthenticatedOwner && (!existingCand || !existingCand.auth_user_id)
          ? { auth_user_id: authUser!.id }
          : {}),
        full_name: data.full_name,
        email: normalizedEmail,
        phone: data.phone.replace(/\D/g, ""),
        city: data.city,
        state: data.state,
        linkedin_url: data.linkedin_url,
        professional_summary: data.professional_summary,
        is_pcd: data.is_pcd,
        lgpd_consent_at: new Date().toISOString(),
        lgpd_retention_until: retentionUntil.toISOString(),
        ...(resumePath
          ? { resume_path: resumePath, resume_filename: resumeFilename }
          : {}),
        ...(extractedResumeText
          ? { resume_extracted_text: extractedResumeText }
          : {}),
        ...(detectedSkills.length > 0 ? { extracted_skills: detectedSkills } : {}),
      };

      const { data: candidate, error: candidateError } = await admin
        .from("candidates")
        .upsert(candidatePayload, { onConflict: "email" })
        .select("id")
        .single();

      if (candidateError || !candidate) {
        await cleanupUploadedPdf();
        return NextResponse.json(
          { error: "Erro ao registrar dados do candidato." },
          { status: 500 }
        );
      }
      candidateId = candidate.id;
    }

    // 5. Cria candidatura com retry em caso raro de colisão de protocolo e limpeza de PDF órfão
    const utmSource = data.utm_source || "portal";
    let application: { id: string; protocol: string } | null = null;
    let lastAppError: { code?: string; message?: string } | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const protocol = generateProtocol();
      const { data: inserted, error: appError } = await admin
        .from("applications")
        .insert({
          protocol,
          job_id: data.job_id,
          candidate_id: candidateId,
          stage: "inscrito",
          answers: data.answers,
          resume_path: effectiveResumePath,
          resume_filename: effectiveResumeFilename,
          source: utmSource,
          utm_source: utmSource,
          screening_score: screeningScore,
          knockout_passed: knockoutPassed,
        })
        .select("id, protocol")
        .single();

      if (!appError && inserted) {
        application = inserted;
        break;
      }
      lastAppError = appError;
      if (
        appError?.code === "23505" &&
        appError.message?.toLowerCase().includes("protocol")
      ) {
        continue;
      }
      break;
    }

    if (!application) {
      await cleanupUploadedPdf();
      if (lastAppError?.code === "23505") {
        return NextResponse.json(
          { error: "Você já possui uma candidatura registrada para esta vaga." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Não foi possível concluir a candidatura." },
        { status: 500 }
      );
    }

    await admin.from("application_events").insert({
      application_id: application.id,
      actor_name: "Portal de Carreiras",
      event_type: "created",
      from_stage: null,
      to_stage: "inscrito",
      metadata: {
        utm_source: utmSource,
        screening_score: screeningScore,
        knockout_passed: knockoutPassed,
      },
    });

    // 6. Envia e-mail de confirmação com protocolo + link de rastreamento (best-effort)
    try {
      const trackUrl = `${brand.appUrl}/acompanhar?protocolo=${encodeURIComponent(application.protocol)}&email=${encodeURIComponent(normalizedEmail)}`;
      await sendCorporateEmail({
        to: normalizedEmail,
        subject: `Candidatura Recebida — ${job.title} (${application.protocol})`,
        text: `Olá ${data.full_name.split(" ")[0]}!\n\nRecebemos sua candidatura para a vaga de ${job.title} na ${brand.companyName}.\n\nProtocolo de acompanhamento: ${application.protocol}\n\nAcompanhe o andamento em tempo real pelo link abaixo:\n${trackUrl}\n\nObrigado pelo interesse em fazer parte da nossa equipe!\nEquipe de Pessoas & Cultura — ${brand.legalName}`,
      });
    } catch (mailErr) {
      console.warn("Aviso envio e-mail de confirmação de candidatura:", mailErr);
    }

    return NextResponse.json(
      {
        protocol: application.protocol,
        jobTitle: job.title,
        message: "Candidatura enviada com sucesso!",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Erro inesperado POST /api/public/applications:", err);
    return NextResponse.json(
      { error: "Erro interno ao processar candidatura." },
      { status: 500 }
    );
  }
}
