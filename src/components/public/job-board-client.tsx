"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, SlidersHorizontal, X } from "lucide-react";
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

  // Conta vagas abertas por departamento para chips horizontais limpos
  const deptCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const j of jobs) {
      counts.set(j.department_id, (counts.get(j.department_id) || 0) + 1);
    }
    return counts;
  }, [jobs]);

  const activeDepartments = useMemo(
    () => departments.filter((d) => (deptCounts.get(d.id) || 0) > 0),
    [departments, deptCounts]
  );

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
    <section id="vagas" className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="enterprise-page-title text-2xl">Vagas abertas</h2>
        </div>
        <p className="text-xs text-[#64748b]">
          Exibindo <strong className="text-[#0f172a]">{filteredJobs.length}</strong>{" "}
          de <strong className="text-[#0f172a]">{jobs.length}</strong>{" "}
          {jobs.length === 1 ? "oportunidade" : "oportunidades"}
        </p>
      </div>

      {/* Chips horizontais de Áreas (rápido e natural) */}
      {activeDepartments.length > 0 && (
        <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedDept("all")}
            className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selectedDept === "all"
                ? "border-[#2f3e68] bg-[#2f3e68] text-white"
                : "border-[#e2e8f0] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]"
            }`}
          >
            Todas ({jobs.length})
          </button>
          {activeDepartments.map((dept) => {
            const active = selectedDept === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDept(dept.id)}
                className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[#2f3e68] bg-[#2f3e68] text-white"
                    : "border-[#e2e8f0] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]"
                }`}
              >
                {dept.name} ({deptCounts.get(dept.id) || 0})
              </button>
            );
          })}
        </div>
      )}

      {/* Barra de Busca e Filtros Compacta */}
      <div className="card-enterprise mb-5 p-3.5">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cargo, área ou cidade..."
              className="form-input min-h-9 pl-9 text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedWorkModel}
              onChange={(e) => setSelectedWorkModel(e.target.value)}
              aria-label="Filtrar por modelo de trabalho"
              className="form-input min-h-9 text-xs"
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
              className="form-input min-h-9 text-xs"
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

          <div className="flex items-center justify-between md:col-span-2 md:justify-end">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#475569]">
              <input
                type="checkbox"
                checked={onlyPcd}
                onChange={(e) => setOnlyPcd(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
              />
              Vagas PcD
            </label>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-2.5 flex justify-end border-t border-[#f1f5f9] pt-2">
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f3e68] hover:underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtros
            </button>
          </div>
        )}
      </div>

      {/* Lista Editorial de Vagas (sóbria, sem sopa de badges) */}
      {filteredJobs.length === 0 ? (
        <div className="card-enterprise flex flex-col items-center justify-center px-6 py-12 text-center">
          <SlidersHorizontal className="h-5 w-5 text-[#94a3b8]" />
          <h3 className="mt-2.5 text-sm font-semibold text-[#0f172a]">
            Nenhuma vaga encontrada com esses filtros
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[#64748b]">
            Remova algum filtro ou limpe a busca para visualizar todas as
            oportunidades abertas.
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
        <div className="card-enterprise divide-y divide-[#e2e8f0] overflow-hidden">
          {filteredJobs.map((job) => {
            const salaryLabel =
              job.show_salary && (job.salary_min || job.salary_max)
                ? job.salary_min && job.salary_max
                  ? `${formatCurrencyBRL(job.salary_min)} – ${formatCurrencyBRL(job.salary_max)}`
                  : formatCurrencyBRL(job.salary_min || job.salary_max)
                : null;

            return (
              <Link
                key={job.id}
                href={`/vagas/${job.slug}`}
                className="group flex flex-col justify-between gap-3 bg-white px-5 py-4 transition-colors hover:bg-[#f8fafc] sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-[#0f172a] group-hover:text-[#2f3e68] transition-colors">
                      {job.title}
                    </h3>
                    {job.is_pcd_affirmative && (
                      <span className="rounded bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                        PcD
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs text-[#64748b]">
                    <span className="font-semibold text-[#334155]">
                      {job.department?.name || "Geral"}
                    </span>
                    {" · "}
                    {WORK_MODEL_LABELS[job.work_model]}
                    {" · "}
                    {EMPLOYMENT_TYPE_LABELS[job.employment_type]}
                    {" · "}
                    {job.location_city}/{job.location_state}
                    {" · "}
                    {job.vacancies_count}{" "}
                    {job.vacancies_count === 1 ? "vaga" : "vagas"}
                    {salaryLabel && (
                      <>
                        {" · "}
                        <span className="font-semibold text-[#047857]">
                          {salaryLabel}
                        </span>
                      </>
                    )}
                  </p>

                  <p className="mt-1.5 line-clamp-1 text-xs text-[#475569]">
                    {job.summary}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1 text-xs font-semibold text-[#2f3e68]">
                  <span>Ver vaga</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
