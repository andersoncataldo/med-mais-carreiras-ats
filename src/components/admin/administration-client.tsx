"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Download,
  FileSearch,
  Loader2,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import type {
  AuditLog,
  Department,
  LgpdRequest,
  StaffProfile,
  StaffRole,
} from "@/lib/types";
import { formatDateTimeBR } from "@/lib/utils";

interface AdministrationClientProps {
  currentStaff: StaffProfile;
  initialUsers: StaffProfile[];
  initialDepartments: Department[];
  initialLgpd: LgpdRequest[];
  initialLogs: AuditLog[];
  initialTab: string;
}

type AdminTab = "usuarios" | "areas" | "lgpd" | "auditoria";

export function AdministrationClient({
  currentStaff,
  initialUsers,
  initialDepartments,
  initialLgpd,
  initialLogs,
  initialTab,
}: AdministrationClientProps) {
  const router = useRouter();
  const isAdmin = currentStaff.role === "admin";

  const [tab, setTab] = useState<AdminTab>(
    (["usuarios", "areas", "lgpd", "auditoria"].includes(initialTab)
      ? initialTab
      : "usuarios") as AdminTab
  );
  const [users, setUsers] = useState(initialUsers);
  const [departments, setDepartments] = useState(initialDepartments);
  const [lgpdRequests, setLgpdRequests] = useState(initialLgpd);
  const [logs] = useState(initialLogs);

  const [feedback, setFeedback] = useState<ToastMessage | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Novo Usuário
  const [showNewUser, setShowNewUser] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<StaffRole>("recruiter");
  const [userSearch, setUserSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Nova Área
  const [newDeptName, setNewDeptName] = useState("");
  const [deptSearch, setDeptSearch] = useState("");

  // Auditoria busca
  const [auditSearch, setAuditSearch] = useState("");

  function notify(type: "success" | "error", text: string) {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setBusyId("create-user");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          role: newUserRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Erro ao cadastrar usuário.");
        return;
      }
      setUsers((prev) => [data.user, ...prev]);
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setShowNewUser(false);
      notify("success", `Usuário ${data.user.full_name} criado com sucesso!`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateUser(
    id: string,
    patch: Partial<Pick<StaffProfile, "role" | "is_active">>
  ) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Erro ao atualizar usuário.");
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === id ? data.user : u)));
      notify("success", "Permissões do usuário atualizadas.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateDept(e: FormEvent) {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    setBusyId("create-dept");
    try {
      const res = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newDeptName.trim(),
          sort_order: departments.length + 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Não foi possível criar a área.");
        return;
      }
      setDepartments((prev) => [...prev, { ...data.department, jobs_count: 0 }]);
      setNewDeptName("");
      notify("success", `Área "${data.department.name}" criada com sucesso!`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleDept(dept: Department) {
    setBusyId(dept.id);
    try {
      const res = await fetch(`/api/admin/departments/${dept.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !dept.is_active }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Erro ao alterar status da área.");
        return;
      }
      setDepartments((prev) =>
        prev.map((d) =>
          d.id === dept.id ? { ...d, is_active: data.department.is_active } : d
        )
      );
      notify(
        "success",
        `Área "${dept.name}" ${data.department.is_active ? "ativada" : "desativada"}.`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function executeDeleteDept(dept: Department) {
    setBusyId(dept.id);
    try {
      const res = await fetch(`/api/admin/departments/${dept.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Erro ao excluir área.");
        return;
      }
      setDepartments((prev) => prev.filter((d) => d.id !== dept.id));
      notify("success", `Área "${dept.name}" removida.`);
    } finally {
      setBusyId(null);
      setConfirmState(null);
    }
  }

  function handleDeleteDept(dept: Department) {
    setConfirmState({
      title: `Excluir área "${dept.name}"`,
      description:
        "Esta área não possui vagas vinculadas e será removida da lista de departamentos.",
      confirmLabel: "Excluir área",
      onConfirm: () => executeDeleteDept(dept),
    });
  }

  async function handleExportLgpd(req: LgpdRequest) {
    setBusyId(req.id);
    try {
      const res = await fetch(`/api/admin/lgpd/${req.id}`);
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Erro ao exportar dados.");
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lgpd-${req.candidate_email}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify("success", "Dossiê LGPD exportado em JSON.");
    } finally {
      setBusyId(null);
    }
  }

  async function executeProcessLgpd(
    req: LgpdRequest,
    action: "anonymize" | "complete" | "reject"
  ) {
    setBusyId(req.id);
    try {
      const res = await fetch(`/api/admin/lgpd/${req.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Erro ao processar solicitação LGPD.");
        return;
      }
      const nextStatus = action === "reject" ? "rejected" : "completed";
      setLgpdRequests((prev) =>
        prev.map((r) =>
          r.id === req.id
            ? { ...r, status: nextStatus, resolved_at: new Date().toISOString() }
            : r
        )
      );
      notify(
        "success",
        action === "anonymize"
          ? "Dados anonimizados e currículo removido com sucesso."
          : action === "reject"
            ? "Solicitação LGPD rejeitada."
            : "Solicitação LGPD marcada como concluída."
      );
      router.refresh();
    } finally {
      setBusyId(null);
      setConfirmState(null);
    }
  }

  function handleProcessLgpd(
    req: LgpdRequest,
    action: "anonymize" | "complete" | "reject"
  ) {
    if (action === "anonymize") {
      setConfirmState({
        title: "Anonimizar dados do titular (LGPD)",
        description: `Os dados pessoais e o currículo PDF de ${req.candidate_email} serão anonimizados/removidos permanentemente, mantendo apenas as estatísticas agregadas do funil. Essa ação não pode ser desfeita.`,
        confirmLabel: "Anonimizar agora",
        onConfirm: () => executeProcessLgpd(req, "anonymize"),
      });
      return;
    }
    if (action === "reject") {
      setConfirmState({
        title: "Rejeitar solicitação LGPD",
        description: `Deseja marcar a solicitação de ${req.candidate_email} como rejeitada (ex.: titular não encontrado ou solicitação duplicada)?`,
        confirmLabel: "Rejeitar",
        onConfirm: () => executeProcessLgpd(req, "reject"),
      });
      return;
    }
    executeProcessLgpd(req, "complete");
  }

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    return (
      !q ||
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const filteredDepts = departments.filter((d) => {
    const q = deptSearch.trim().toLowerCase();
    return !q || d.name.toLowerCase().includes(q);
  });

  const filteredLogs = logs.filter((l) => {
    const q = auditSearch.trim().toLowerCase();
    return (
      !q ||
      l.actor_name.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.entity_type.toLowerCase().includes(q)
    );
  });

  const pendingLgpdCount = lgpdRequests.filter(
    (r) => r.status === "pending"
  ).length;

  return (
    <div className="space-y-5">
      {/* Abas horizontais idênticas à Central (.ds-abas) */}
      <div className="ds-abas" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "usuarios"}
          onClick={() => setTab("usuarios")}
          className="ds-aba"
        >
          <Users className="h-4 w-4" />
          Usuários &amp; Permissões ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "areas"}
          onClick={() => setTab("areas")}
          className="ds-aba"
        >
          <Building2 className="h-4 w-4" />
          Áreas / Departamentos ({departments.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "lgpd"}
          onClick={() => setTab("lgpd")}
          className="ds-aba"
        >
          <ShieldAlert className="h-4 w-4" />
          Solicitações LGPD
          {pendingLgpdCount > 0 && (
            <span className="rounded-full bg-[#e11d48] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {pendingLgpdCount}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "auditoria"}
          onClick={() => setTab("auditoria")}
          className="ds-aba"
        >
          <FileSearch className="h-4 w-4" />
          Auditoria Corporativa
        </button>
      </div>

      {/* ABA 1: USUÁRIOS & PERMISSÕES */}
      {tab === "usuarios" && (
        <div className="tms-card">
          <div className="tms-card-header">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f1f5f9] text-[#2f3e68]">
                <Shield className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                  Equipe de Recrutamento (RBAC)
                </h2>
                <p className="text-xs text-[#64748b]">
                  Controle quem acessa o ATS como Administrador ou Recrutador.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Buscar usuário..."
                  className="form-input min-h-9 w-56 pl-8 text-xs"
                />
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowNewUser((prev) => !prev)}
                  className="btn-primary min-h-9 text-xs"
                >
                  <UserPlus className="h-4 w-4" />
                  Novo Usuário
                </button>
              )}
            </div>
          </div>

          {showNewUser && isAdmin && (
            <form
              onSubmit={handleCreateUser}
              className="grid grid-cols-1 gap-3 border-b border-[#e2e8f0] bg-[#f8fafc] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-3">
                <label className="form-label">Nome completo</label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Ex.: Juliana RH"
                  className="form-input text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="form-label">E-mail corporativo</label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="juliana@dmmsaude.com.br"
                  className="form-input text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="form-label">Senha inicial</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="Mín. 8 dígitos"
                  className="form-input text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="form-label">Perfil</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as StaffRole)}
                  className="form-input text-xs"
                >
                  <option value="recruiter">Recrutador</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={busyId === "create-user"}
                  className="btn-primary w-full text-xs"
                >
                  {busyId === "create-user" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Cadastrar"
                  )}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead className="text-xs font-bold uppercase tracking-[0.04em]">
                <tr>
                  <th className="th-pastel-blue px-3.5 py-2.5">Usuário</th>
                  <th className="th-pastel-purple px-3.5 py-2.5">Perfil</th>
                  <th className="th-pastel-green px-3.5 py-2.5">Status</th>
                  <th className="th-pastel-neutral px-3.5 py-2.5 text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#f8fafc]">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold text-[#0f172a]">
                        {u.full_name}
                        {u.id === currentStaff.id && (
                          <span className="ml-2 rounded bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-bold text-[#2f3e68]">
                            Você
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#64748b]">{u.email}</p>
                    </td>
                    <td className="px-3.5 py-3">
                      {isAdmin && u.id !== currentStaff.id ? (
                        <select
                          disabled={busyId === u.id}
                          value={u.role}
                          onChange={(e) =>
                            handleUpdateUser(u.id, {
                              role: e.target.value as StaffRole,
                            })
                          }
                          className="form-input min-h-8 w-40 py-1 text-xs font-semibold"
                        >
                          <option value="admin">Administrador</option>
                          <option value="recruiter">Recrutador</option>
                        </select>
                      ) : (
                        <span className="status-badge badge-info">
                          {u.role === "admin" ? "Administrador" : "Recrutador"}
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`status-badge ${
                          u.is_active ? "badge-success" : "badge-neutral"
                        }`}
                      >
                        {u.is_active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      {isAdmin && u.id !== currentStaff.id ? (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() =>
                            handleUpdateUser(u.id, { is_active: !u.is_active })
                          }
                          className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
                        >
                          {u.is_active ? "Desativar" : "Reativar"}
                        </button>
                      ) : (
                        <span className="text-xs text-[#94a3b8]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 2: ÁREAS / DEPARTAMENTOS */}
      {tab === "areas" && (
        <div className="tms-card">
          <div className="tms-card-header">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f1f5f9] text-[#2f3e68]">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                  Áreas e Departamentos da Distribuidora
                </h2>
                <p className="text-xs text-[#64748b]">
                  Usadas nos filtros do Portal Público e na criação de vagas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  type="text"
                  value={deptSearch}
                  onChange={(e) => setDeptSearch(e.target.value)}
                  placeholder="Filtrar áreas..."
                  className="form-input min-h-9 w-48 pl-8 text-xs"
                />
              </div>
              {isAdmin && (
                <form onSubmit={handleCreateDept} className="flex gap-2">
                  <input
                    type="text"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="Nova área (ex.: Farmacêutico)"
                    className="form-input min-h-9 w-56 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busyId === "create-dept" || !newDeptName.trim()}
                    className="btn-primary min-h-9 text-xs"
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="text-xs font-bold uppercase tracking-[0.04em]">
                <tr>
                  <th className="th-pastel-blue px-3.5 py-2.5">Área / Setor</th>
                  <th className="th-pastel-purple px-3.5 py-2.5">Slug</th>
                  <th className="th-pastel-amber px-3.5 py-2.5">Vagas</th>
                  <th className="th-pastel-green px-3.5 py-2.5">Status</th>
                  <th className="th-pastel-neutral px-3.5 py-2.5 text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {filteredDepts.map((dept) => (
                  <tr key={dept.id} className="hover:bg-[#f8fafc]">
                    <td className="px-3.5 py-3 font-semibold text-[#0f172a]">
                      {dept.name}
                    </td>
                    <td className="px-3.5 py-3 font-mono text-xs text-[#64748b]">
                      {dept.slug}
                    </td>
                    <td className="px-3.5 py-3 font-mono font-semibold text-[#334155]">
                      {dept.jobs_count ?? 0}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`status-badge ${
                          dept.is_active ? "badge-success" : "badge-neutral"
                        }`}
                      >
                        {dept.is_active ? "Ativa" : "Inativa"}
                      </span>
                    </td>
                    <td className="px-3.5 py-3">
                      {isAdmin ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === dept.id}
                            onClick={() => handleToggleDept(dept)}
                            className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
                          >
                            {dept.is_active ? "Desativar" : "Ativar"}
                          </button>
                          {(dept.jobs_count ?? 0) === 0 && (
                            <button
                              type="button"
                              disabled={busyId === dept.id}
                              onClick={() => handleDeleteDept(dept)}
                              title="Excluir área sem vagas"
                              className="rounded-md border border-[#e2e8f0] p-1.5 text-[#be123c] hover:bg-[#fff1f2] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="block text-right text-xs text-[#94a3b8]">
                          Somente Admin
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 3: SOLICITAÇÕES LGPD */}
      {tab === "lgpd" && (
        <div className="tms-card">
          <div className="tms-card-header">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#fff1f2] text-[#be123c]">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                  Central de Atendimento LGPD (Art. 18)
                </h2>
                <p className="text-xs text-[#64748b]">
                  Exporte dossiês em JSON ou execute anonimização definitiva com
                  remoção de currículo no Storage.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-[13px]">
              <thead className="text-xs font-bold uppercase tracking-[0.04em]">
                <tr>
                  <th className="th-pastel-blue px-3.5 py-2.5">Titular</th>
                  <th className="th-pastel-purple px-3.5 py-2.5">Tipo</th>
                  <th className="th-pastel-green px-3.5 py-2.5">Status</th>
                  <th className="th-pastel-neutral px-3.5 py-2.5">Data</th>
                  <th className="th-pastel-neutral px-3.5 py-2.5 text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {lgpdRequests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-xs text-[#64748b]"
                    >
                      Nenhuma solicitação LGPD registrada até o momento.
                    </td>
                  </tr>
                ) : (
                  lgpdRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-[#f8fafc]">
                      <td className="px-3.5 py-3">
                        <p className="font-semibold text-[#0f172a]">
                          {req.candidate_email}
                        </p>
                        {req.notes && (
                          <p className="text-xs text-[#64748b]">{req.notes}</p>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`status-badge ${
                            req.request_type === "deletion"
                              ? "badge-danger"
                              : "badge-info"
                          }`}
                        >
                          {req.request_type === "deletion"
                            ? "Exclusão / Anonimização"
                            : "Exportação"}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`status-badge ${
                            req.status === "completed"
                              ? "badge-success"
                              : req.status === "rejected"
                                ? "badge-neutral"
                                : "badge-warning"
                          }`}
                        >
                          {req.status === "completed"
                            ? "Concluída"
                            : req.status === "rejected"
                              ? "Rejeitada"
                              : "Pendente"}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 font-mono text-xs text-[#64748b]">
                        {formatDateTimeBR(req.created_at)}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleExportLgpd(req)}
                              className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
                            >
                              <Download className="h-3.5 w-3.5" />
                              JSON
                            </button>
                          )}
                          {req.status === "pending" && isAdmin && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === req.id}
                                onClick={() =>
                                  handleProcessLgpd(
                                    req,
                                    req.request_type === "deletion"
                                      ? "anonymize"
                                      : "complete"
                                  )
                                }
                                className={
                                  req.request_type === "deletion"
                                    ? "btn-danger-outline"
                                    : "btn-primary min-h-8 px-2.5 py-1 text-xs"
                                }
                              >
                                {req.request_type === "deletion"
                                  ? "Anonimizar Dados"
                                  : "Marcar Concluída"}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === req.id}
                                onClick={() => handleProcessLgpd(req, "reject")}
                                className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 4: LOG DE AUDITORIA */}
      {tab === "auditoria" && (
        <div className="tms-card">
          <div className="tms-card-header">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f1f5f9] text-[#2f3e68]">
                <FileSearch className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                  Log de Auditoria Corporativa
                </h2>
                <p className="text-xs text-[#64748b]">
                  Rastreabilidade completa de ações administrativas e acesso a
                  currículos.
                </p>
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filtrar ação ou autor..."
                className="form-input min-h-9 w-56 pl-8 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="text-xs font-bold uppercase tracking-[0.04em]">
                <tr>
                  <th className="th-pastel-blue px-3.5 py-2.5">Responsável</th>
                  <th className="th-pastel-purple px-3.5 py-2.5">Ação</th>
                  <th className="th-pastel-amber px-3.5 py-2.5">Entidade</th>
                  <th className="th-pastel-neutral px-3.5 py-2.5">Data/Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#f8fafc]">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold text-[#0f172a]">
                        {log.actor_name}
                      </p>
                      {log.actor_email && (
                        <p className="text-xs text-[#64748b]">
                          {log.actor_email}
                        </p>
                      )}
                    </td>
                    <td className="px-3.5 py-3 font-mono text-xs font-semibold text-[#2f3e68]">
                      {log.action}
                    </td>
                    <td className="px-3.5 py-3 text-xs text-[#475569]">
                      <span className="font-semibold">{log.entity_type}</span>
                      {log.entity_id && (
                        <span className="ml-1.5 font-mono text-[11px] text-[#94a3b8]">
                          {log.entity_id.slice(0, 12)}
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 font-mono text-xs text-[#64748b]">
                      {formatDateTimeBR(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirmar"}
        loading={busyId !== null}
        onConfirm={() => {
          confirmState?.onConfirm();
        }}
        onCancel={() => setConfirmState(null)}
      />

      <Toast toast={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
