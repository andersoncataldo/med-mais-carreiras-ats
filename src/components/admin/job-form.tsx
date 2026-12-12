"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODEL_LABELS,
  type Department,
  type EmploymentType,
  type Job,
  type JobStatus,
  type WorkModel,
} from "@/lib/types";
import { UF_OPTIONS } from "@/lib/constants";

interface QuestionDraft {
  question_text: string;
  question_type: "text" | "yes_no" | "select";
  options?: string[] | null;
  is_required: boolean;
  is_knockout: boolean;
  expected_answer: string;
}

interface JobFormProps {
  departments: Department[];
  initialJob?: Job | null;
  defaultBenefits?: string;
}

export function JobForm({
  departments,
  initialJob,
  defaultBenefits = "",
}: JobFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialJob);

  const [title, setTitle] = useState(initialJob?.title || "");
  const [departmentId, setDepartmentId] = useState(
    initialJob?.department_id || departments[0]?.id || ""
  );
  const [locationCity, setLocationCity] = useState(
    initialJob?.location_city || "Goiânia"
  );
  const [locationState, setLocationState] = useState(
    initialJob?.location_state || "GO"
  );
  const [workModel, setWorkModel] = useState<WorkModel>(
    initialJob?.work_model || "presencial"
  );
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    initialJob?.employment_type || "clt"
  );
  const [vacanciesCount, setVacanciesCount] = useState(
    String(initialJob?.vacancies_count || 1)
  );
  const [salaryMin, setSalaryMin] = useState(
    initialJob?.salary_min ? String(initialJob.salary_min) : ""
  );
  const [salaryMax, setSalaryMax] = useState(
    initialJob?.salary_max ? String(initialJob.salary_max) : ""
  );
  const [showSalary, setShowSalary] = useState(
    initialJob?.show_salary ?? false
  );
  const [isPcd, setIsPcd] = useState(initialJob?.is_pcd_affirmative ?? false);
  const [status, setStatus] = useState<JobStatus>(
    initialJob?.status || "published"
  );

  const [summary, setSummary] = useState(initialJob?.summary || "");
  const [description, setDescription] = useState(initialJob?.description || "");
  const [requirements, setRequirements] = useState(
    initialJob?.requirements || ""
  );
  const [differentials, setDifferentials] = useState(
    initialJob?.differentials || ""
  );
  const [benefits, setBenefits] = useState(
    initialJob?.benefits || (!isEditing ? defaultBenefits : "")
  );
  const [closesAt, setClosesAt] = useState(
    initialJob?.closes_at ? initialJob.closes_at.slice(0, 10) : ""
  );

  const [questions, setQuestions] = useState<QuestionDraft[]>(
    (initialJob?.questions || []).map((q) => ({
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.options ?? null,
      is_required: q.is_required,
      is_knockout: q.is_knockout,
      expected_answer: q.expected_answer || "",
    }))
  );

  const [saving, setSaving] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotInfo, setCopilotInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runJobCopilot() {
    if (title.trim().length < 3) {
      setError("Informe primeiro o título da vaga para usar o Copiloto RAG.");
      return;
    }
    setError(null);
    setCopilotInfo(null);
    setCopilotLoading(true);
    try {
      const res = await fetch("/api/admin/rag/job-copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          department_id: departmentId,
          work_model: workModel,
          employment_type: employmentType,
          location_city: locationCity,
          location_state: locationState,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.blueprint) {
        setError(data.error || "Não foi possível gerar o rascunho com IA.");
        return;
      }
      setSummary(data.blueprint.summary);
      setDescription(data.blueprint.description);
      setRequirements(data.blueprint.requirements);
      setDifferentials(data.blueprint.differentials);
      if (
        questions.length === 0 &&
        Array.isArray(data.blueprint.suggestedQuestions)
      ) {
        setQuestions(
          data.blueprint.suggestedQuestions.map(
            (q: {
              question_text: string;
              question_type: "text" | "yes_no" | "select";
              options?: string[];
              is_required: boolean;
              is_knockout: boolean;
              expected_answer?: string;
            }) => ({
              question_text: q.question_text,
              question_type: q.question_type,
              options: q.options ?? null,
              is_required: q.is_required,
              is_knockout: q.is_knockout,
              expected_answer: q.expected_answer || "",
            })
          )
        );
      }
      setCopilotInfo(
        `Rascunho gerado via ${data.blueprint.model}. Revise e ajuste antes de publicar.`
      );
    } catch {
      setError("Erro de conexão ao acionar o Copiloto RAG.");
    } finally {
      setCopilotLoading(false);
    }
  }

  function addQuestion() {
    setQuestions((prev) => [
      ...prev,
      {
        question_text: "",
        question_type: "yes_no",
        is_required: true,
        is_knockout: false,
        expected_answer: "Sim",
      },
    ]);
  }

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, ...patch } : q))
    );
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        title,
        department_id: departmentId,
        location_city: locationCity,
        location_state: locationState,
        work_model: workModel,
        employment_type: employmentType,
        vacancies_count: Number(vacanciesCount) || 1,
        salary_min: salaryMin ? Number(salaryMin) : null,
        salary_max: salaryMax ? Number(salaryMax) : null,
        show_salary: showSalary,
        is_pcd_affirmative: isPcd,
        closes_at: closesAt || null,
        status,
        summary,
        description,
        requirements,
        differentials: differentials || null,
        benefits: benefits || null,
        questions: questions
          .filter((q) => q.question_text.trim().length >= 3)
          .map((q) => ({
            ...q,
            options:
              q.question_type === "select" && q.options?.length
                ? q.options
                : null,
            expected_answer:
              q.question_type === "yes_no" ? q.expected_answer || "Sim" : null,
          })),
      };

      const url = isEditing
        ? `/api/admin/jobs/${initialJob!.id}`
        : "/api/admin/jobs";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Não foi possível salvar a vaga.");
        return;
      }

      router.push("/admin/vagas");
      router.refresh();
    } catch {
      setError("Erro de conexão ao salvar vaga.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#e11d48]/30 bg-[#fff1f2] p-3.5 text-xs font-medium text-[#be123c]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Dados Básicos */}
      <div className="card-enterprise p-6 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
          Informações Principais
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-7">
            <label className="form-label" htmlFor="job-title">
              Título da vaga <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="job-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Analista Financeiro Pleno"
              className="form-input"
            />
          </div>

          <div className="md:col-span-5">
            <label className="form-label" htmlFor="job-dept">
              Área / Departamento <span className="text-[#be123c]">*</span>
            </label>
            <select
              id="job-dept"
              required
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="form-input"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="form-label" htmlFor="job-city">
              Cidade <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="job-city"
              type="text"
              required
              value={locationCity}
              onChange={(e) => setLocationCity(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="job-uf">
              UF <span className="text-[#be123c]">*</span>
            </label>
            <select
              id="job-uf"
              required
              value={locationState}
              onChange={(e) => setLocationState(e.target.value)}
              className="form-input"
            >
              {UF_OPTIONS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="job-model">
              Modelo
            </label>
            <select
              id="job-model"
              value={workModel}
              onChange={(e) => setWorkModel(e.target.value as WorkModel)}
              className="form-input"
            >
              {(Object.keys(WORK_MODEL_LABELS) as WorkModel[]).map((k) => (
                <option key={k} value={k}>
                  {WORK_MODEL_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="job-type">
              Contrato
            </label>
            <select
              id="job-type"
              value={employmentType}
              onChange={(e) =>
                setEmploymentType(e.target.value as EmploymentType)
              }
              className="form-input"
            >
              {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map(
                (k) => (
                  <option key={k} value={k}>
                    {EMPLOYMENT_TYPE_LABELS[k]}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="form-label" htmlFor="job-vacancies">
              Qtd. Posições
            </label>
            <input
              id="job-vacancies"
              type="number"
              min={1}
              value={vacanciesCount}
              onChange={(e) => setVacanciesCount(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="job-sal-min">
              Salário mínimo (R$)
            </label>
            <input
              id="job-sal-min"
              type="number"
              step="100"
              value={salaryMin}
              onChange={(e) => setSalaryMin(e.target.value)}
              placeholder="Opcional"
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="job-sal-max">
              Salário máximo (R$)
            </label>
            <input
              id="job-sal-max"
              type="number"
              step="100"
              value={salaryMax}
              onChange={(e) => setSalaryMax(e.target.value)}
              placeholder="Opcional"
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="job-status">
              Status da vaga
            </label>
            <select
              id="job-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as JobStatus)}
              className="form-input"
            >
              <option value="published">Publicada (visível no portal)</option>
              <option value="draft">Rascunho (oculta)</option>
              <option value="paused">Pausada</option>
              <option value="closed">Encerrada</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-center">
          <div>
            <label className="form-label" htmlFor="job-closes">
              Prazo de encerramento (opcional)
            </label>
            <input
              id="job-closes"
              type="date"
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              className="form-input"
            />
          </div>
          <div className="sm:col-span-3 flex flex-wrap gap-6 pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#334155]">
              <input
                type="checkbox"
                checked={showSalary}
                onChange={(e) => setShowSalary(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
              />
              Exibir faixa salarial no portal público
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#334155]">
              <input
                type="checkbox"
                checked={isPcd}
                onChange={(e) => setIsPcd(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
              />
              Destacar como vaga também para PcD
            </label>
          </div>
        </div>
      </div>

      {/* Descrição e Requisitos */}
      <div className="card-enterprise p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
            Descrição Completa
          </h2>
          <button
            type="button"
            onClick={runJobCopilot}
            disabled={copilotLoading}
            className="btn-secondary min-h-8 px-3 py-1 text-xs"
          >
            {copilotLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-[#2f3e68]" />
            )}
            Gerar rascunho com Copiloto RAG
          </button>
        </div>

        {copilotInfo && (
          <div className="rounded-lg border border-[#c7d2fe] bg-[#eef2ff] px-3 py-2 text-xs text-[#2f3e68]">
            {copilotInfo}
          </div>
        )}

        <div>
          <label className="form-label" htmlFor="job-summary">
            Resumo curto (aparece no card e no Google){" "}
            <span className="text-[#be123c]">*</span>
          </label>
          <input
            id="job-summary"
            type="text"
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Uma frase direta explicando a missão da vaga..."
            className="form-input"
          />
        </div>

        <div>
          <label className="form-label" htmlFor="job-desc">
            Sobre a oportunidade e responsabilidades{" "}
            <span className="text-[#be123c]">*</span>
          </label>
          <textarea
            id="job-desc"
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="form-input min-h-[110px] py-2"
          />
        </div>

        <div>
          <label className="form-label" htmlFor="job-req">
            Requisitos (use uma linha com &quot;- &quot; por item){" "}
            <span className="text-[#be123c]">*</span>
          </label>
          <textarea
            id="job-req"
            required
            rows={4}
            value={requirements}
            onChange={(e) => setRequirements(e.target.value)}
            placeholder={"- Ensino superior completo ou cursando\n- Experiência na área"}
            className="form-input min-h-[110px] py-2"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="form-label" htmlFor="job-diff">
              Diferenciais (opcional)
            </label>
            <textarea
              id="job-diff"
              rows={3}
              value={differentials}
              onChange={(e) => setDifferentials(e.target.value)}
              className="form-input min-h-[90px] py-2"
            />
          </div>
          <div>
            <label className="form-label" htmlFor="job-ben">
              Benefícios (opcional)
            </label>
            <textarea
              id="job-ben"
              rows={3}
              value={benefits}
              onChange={(e) => setBenefits(e.target.value)}
              placeholder={"- Vale-alimentação\n- Plano de saúde"}
              className="form-input min-h-[90px] py-2"
            />
          </div>
        </div>
      </div>

      {/* Perguntas de Triagem */}
      <div className="card-enterprise p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
              Perguntas de Triagem / Knockout
            </h2>
            <p className="mt-0.5 text-xs text-[#64748b]">
              Agilize a filtragem dos candidatos perguntando requisitos
              essenciais direto no formulário.
            </p>
          </div>
          <button
            type="button"
            onClick={addQuestion}
            className="btn-secondary min-h-9 px-3 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar pergunta
          </button>
        </div>

        {questions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#cbd5e1] p-4 text-center text-xs text-[#64748b]">
            Nenhuma pergunta personalizada adicionada.
          </p>
        ) : (
          <div className="space-y-3">
            {questions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <label className="form-label">
                      Pergunta #{idx + 1}
                    </label>
                    <input
                      type="text"
                      value={q.question_text}
                      onChange={(e) =>
                        updateQuestion(idx, { question_text: e.target.value })
                      }
                      placeholder="Ex.: Possui CNH categoria B e veículo próprio?"
                      className="form-input text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQuestion(idx)}
                    aria-label="Remover pergunta"
                    className="mt-6 rounded-lg p-2 text-[#64748b] hover:bg-[#fff1f2] hover:text-[#be123c] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <select
                    value={q.question_type}
                    onChange={(e) =>
                      updateQuestion(idx, {
                        question_type: e.target.value as
                          | "text"
                          | "yes_no"
                          | "select",
                        options:
                          e.target.value === "select"
                            ? q.options?.length
                              ? q.options
                              : ["Opção 1", "Opção 2"]
                            : null,
                      })
                    }
                    className="rounded-lg border border-[#cbd5e1] bg-white px-2.5 py-1.5 font-semibold text-[#334155]"
                  >
                    <option value="yes_no">Sim / Não</option>
                    <option value="text">Texto livre</option>
                    <option value="select">Lista de opções</option>
                  </select>

                  {q.question_type === "select" && (
                    <input
                      type="text"
                      value={(q.options || []).join(", ")}
                      onChange={(e) =>
                        updateQuestion(idx, {
                          options: e.target.value
                            .split(",")
                            .map((o) => o.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="Opções separadas por vírgula"
                      className="form-input min-h-8 flex-1 text-xs"
                    />
                  )}

                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#475569]">
                    <input
                      type="checkbox"
                      checked={q.is_required}
                      onChange={(e) =>
                        updateQuestion(idx, { is_required: e.target.checked })
                      }
                    />
                    Obrigatória
                  </label>

                  {q.question_type === "yes_no" && (
                    <label className="inline-flex items-center gap-1.5 font-semibold text-[#475569]">
                      <input
                        type="checkbox"
                        checked={q.is_knockout}
                        onChange={(e) =>
                          updateQuestion(idx, { is_knockout: e.target.checked })
                        }
                      />
                      Requisito eliminatório (esperado: Sim)
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ações */}
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="btn-secondary"
        >
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {isEditing ? "Salvar alterações" : "Criar vaga"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
