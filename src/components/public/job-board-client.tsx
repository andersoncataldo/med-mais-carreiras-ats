"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODEL_LABELS,
  type Department,
  type EmploymentType,
  type Job,
  type WorkModel,
} from "@/lib/types";
import { formatCurrencyBRL } from "@/lib/utils";

interface JobBoardClientProps {
  jobs: Job[];
  departments: Department[];
}

export function JobBoardClient({ jobs, departments }: JobBoardClientProps) {
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState<string>("all");
  const [selectedWorkModel, setSelectedWorkModel] = useState<string>("all");
  const [selectedContract, setSelectedContract] = useState<string>("all");
  const [onlyPcd, setOnlyPcd] = useState(false);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (selectedDept !== "all" && job.department_id !== selectedDept) {
        return false;
      }
      if (selectedWorkModel !== "all" && job.work_model !== selectedWorkModel) {
        return false;
      }
      if (
        selectedContract !== "all" &&
        job.employment_type !== selectedContract
      ) {
        return false;
      }
      if (onlyPcd && !job.is_pcd_affirmative) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        job.title,
        job.summary,
        job.location_city,
        job.location_state,
        job.department?.name || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [jobs, search, selectedDept, selectedWorkModel, selectedContract, onlyPcd]);

  const hasActiveFilters =
    search.trim() !== "" ||
    selectedDept !== "all" ||
    selectedWorkModel !== "all" ||
    selectedContract !== "all" ||
    onlyPcd;

  function clearFilters() {
    setSearch("");
    setSelectedDept("all");
    setSelectedWorkModel("all");
    setSelectedContract("all");
    setOnlyPcd(false);
  }

  return (
    <section id="vagas" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="enterprise-eyebrow">Oportunidades Abertas</p>
          <h2 className="enterprise-page-title mt-1 text-2xl sm:text-3xl">
            Encontre a vaga ideal para o seu momento
          </h2>
        </div>
        <p className="text-xs font-semibold text-[#64748b]">
          Exibindo{" "}
          <span className="text-[#0f172a]">{filteredJobs.length}</span> de{" "}
          <span className="text-[#0f172a]">{jobs.length}</span>{" "}
          {jobs.length === 1 ? "vaga aberta" : "vagas abertas"}
        </p>
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="card-enterprise mb-8 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cargo, área ou cidade..."
              className="form-input pl-9 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              aria-label="Filtrar por área"
              className="form-input text-sm"
            >
              <option value="all">Todas as áreas</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedWorkModel}
              onChange={(e) => setSelectedWorkModel(e.target.value)}
              aria-label="Filtrar por modelo de trabalho"
              className="form-input text-sm"
            >
              <option value="all">Modelo: Todos</option>
              {(Object.keys(WORK_MODEL_LABELS) as WorkModel[]).map((key) => (
                <option key={key} value={key}>
                  {WORK_MODEL_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedContract}
              onChange={(e) => setSelectedContract(e.target.value)}
              aria-label="Filtrar por tipo de contrato"
              className="form-input text-sm"
            >
              <option value="all">Contrato: Todos</option>
              {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {EMPLOYMENT_TYPE_LABELS[key]}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f5f9] pt-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#475569]">
            <input
              type="checkbox"
              checked={onlyPcd}
              onChange={(e) => setOnlyPcd(e.target.checked)}
              className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68] focus:ring-[#2f3e68]"
            />
            Apenas vagas com destaque para PcD
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f3e68] hover:underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Lista de Vagas */}
      {filteredJobs.length === 0 ? (
        <div className="card-enterprise flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f5f9] text-[#64748b]">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-[#0f172a]">
            Nenhuma vaga encontrada com esses filtros
          </h3>
          <p className="mt-1 max-w-md text-xs text-[#64748b]">
            Tente remover alguns filtros ou buscar por outro termo para ver
            todas as oportunidades disponíveis.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="btn-secondary mt-4 text-xs"
            >
              Ver todas as vagas
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredJobs.map((job) => (
            <Link
              key={job.id}
              href={`/vagas/${job.slug}`}
              className="card-enterprise group flex flex-col justify-between p-5 transition-all hover:border-[#2f3e68]/40 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef2ff] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#2f3e68]">
                    <Building2 className="h-3 w-3" />
                    {job.department?.name || "Geral"}
                  </span>
                  <span className="rounded-full bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                    {EMPLOYMENT_TYPE_LABELS[job.employment_type]}
                  </span>
                  <span className="rounded-full bg-[#f0f9ff] px-2.5 py-1 text-[11px] font-semibold text-[#0369a1]">
                    {WORK_MODEL_LABELS[job.work_model]}
                  </span>
                  {job.is_pcd_affirmative && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-1 text-[11px] font-semibold text-[#047857]">
                      <Sparkles className="h-3 w-3" />
                      Também para PcD
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-lg font-semibold text-[#0f172a] group-hover:text-[#2f3e68] transition-colors">
                  {job.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm text-[#475569]">
                  {job.summary}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f5f9] pt-4 text-xs text-[#64748b]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#94a3b8]" />
                    {job.location_city} - {job.location_state}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#94a3b8]" />
                    {job.vacancies_count}{" "}
                    {job.vacancies_count === 1 ? "vaga" : "vagas"}
                  </span>
                  {job.show_salary && (job.salary_min || job.salary_max) && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                      <Briefcase className="h-3.5 w-3.5" />
                      {job.salary_min && job.salary_max
                        ? `${formatCurrencyBRL(job.salary_min)} – ${formatCurrencyBRL(job.salary_max)}`
                        : formatCurrencyBRL(job.salary_min || job.salary_max)}
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 font-semibold text-[#2f3e68] group-hover:translate-x-0.5 transition-transform">
                  Ver detalhes
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
