"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Kanban,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import { brand } from "@/lib/brand";
import type { StaffProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";

interface AdminShellProps {
  staff: StaffProfile;
  newApplicationsCount: number;
  pendingLgpdCount: number;
  children: React.ReactNode;
}

interface NavGroup {
  title: string;
  items: {
    href: string;
    label: string;
    icon: typeof LayoutGrid;
    exact?: boolean;
    external?: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "VISÃO GERAL",
    items: [{ href: "/admin", label: "Início", icon: LayoutGrid, exact: true }],
  },
  {
    title: "RECRUTAMENTO",
    items: [
      { href: "/admin/vagas", label: "Vagas", icon: BriefcaseBusiness },
      { href: "/admin/kanban", label: "Kanban / Funil", icon: Kanban },
      { href: "/admin/talentos", label: "Banco de Talentos", icon: Users },
    ],
  },
  {
    title: "ADMINISTRAÇÃO",
    items: [
      {
        href: "/admin/administracao",
        label: "Administração",
        icon: Shield,
      },
    ],
  },
  {
    title: "CONFIGURAÇÕES",
    items: [
      { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
      {
        href: "/",
        label: "Portal Público",
        icon: ExternalLink,
        external: true,
      },
    ],
  },
];

function getBreadcrumbs(pathname: string): string[] {
  if (pathname === "/admin") return ["Início", "Portal", "Visão Geral ATS"];
  if (pathname.startsWith("/admin/vagas/nova")) {
    return ["Início", "Recrutamento", "Vagas", "Nova Vaga"];
  }
  if (pathname.includes("/editar")) {
    return ["Início", "Recrutamento", "Vagas", "Editar Vaga"];
  }
  if (pathname.startsWith("/admin/vagas")) {
    return ["Início", "Recrutamento", "Gestão de Vagas"];
  }
  if (pathname.startsWith("/admin/kanban")) {
    return ["Início", "Recrutamento", "Kanban / Funil"];
  }
  if (pathname.startsWith("/admin/talentos")) {
    return ["Início", "Recrutamento", "Banco de Talentos"];
  }
  if (pathname.startsWith("/admin/administracao")) {
    return ["Início", "Administração", "Governança & Acessos"];
  }
  if (pathname.startsWith("/admin/ajustes")) {
    return ["Início", "Configurações", "Ajustes do Portal"];
  }
  return ["Início", "Portal ATS"];
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\([^)]*\)/g, "")
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-ZÀ-ÿ]/g, ""))
    .filter(Boolean);
  if (parts.length === 0) return "RH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AdminShell({
  staff,
  newApplicationsCount,
  pendingLgpdCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const totalNotifications = newApplicationsCount + pendingLgpdCount;
  const breadcrumbs = getBreadcrumbs(pathname);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function renderSidebarBody(isCollapsed: boolean) {
    return (
      <div className="flex h-full flex-col bg-[#0c1427] text-[#94a3b8]">
        {/* Cabeçalho da Sidebar alinhado em 64px com a Topbar */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-white/10",
            isCollapsed ? "justify-center px-2" : "gap-3 px-4"
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={brand.logoPath}
            alt={brand.companyName}
            className="h-9 w-9 shrink-0 rounded-lg object-contain"
          />
          {!isCollapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[15px] font-bold text-[#f8fafc]">
                {brand.companyName}
              </p>
              <p className="truncate text-xs font-semibold text-[#94a3b8]">
                Carreiras &amp; ATS
              </p>
            </div>
          )}
        </div>

        {/* Grupos de Navegação */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!isCollapsed && (
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#94a3b8]/70">
                  {group.title}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.external
                  ? false
                  : item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center rounded-lg text-[13px] transition-colors",
                      isCollapsed
                        ? "justify-center p-2.5"
                        : "gap-3 px-3 py-2.5",
                      active
                        ? "bg-[#1e293b] font-bold text-[#38bdf8]"
                        : "font-semibold text-[#94a3b8] hover:bg-white/6 hover:text-[#f8fafc]"
                    )}
                  >
                    <Icon
                      className="h-5 w-5 shrink-0"
                      strokeWidth={active ? 2.2 : 1.8}
                    />
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Rodapé da Sidebar (Perfil — fiel à Central) */}
        <div className="border-t border-[#1e293b] px-3 py-2.5">
          <Link
            href="/admin/ajustes"
            title={isCollapsed ? "Perfil & Ajustes" : undefined}
            className={cn(
              "flex items-center rounded-lg text-[13px] font-semibold text-[#94a3b8] hover:bg-white/6 hover:text-[#f8fafc] transition-colors",
              isCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2"
            )}
          >
            <User className="h-5 w-5 shrink-0" />
            {!isCollapsed && <span>Perfil</span>}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f8fafc] text-[#0f172a]">
      {/* Sidebar Desktop Fixa & Recolhível */}
      <aside
        className={cn(
          "relative hidden shrink-0 border-r border-[#1e293b] bg-[#0c1427] transition-[width] duration-200 lg:block",
          collapsed ? "w-[76px]" : "w-[240px]"
        )}
      >
        <div className="sticky top-0 h-screen">
          {renderSidebarBody(collapsed)}

          {/* Botão flutuante circular de recolher (idêntico à Central) */}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            className="absolute -right-3 top-5 z-40 flex h-6 w-6 items-center justify-center rounded-full border border-[#1e293b] bg-[#0c1427] text-[#94a3b8] shadow-sm hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw] shadow-2xl">
            {renderSidebarBody(false)}
          </div>
          <button
            type="button"
            aria-label="Fechar menu"
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Área Principal com Topbar Sticky */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#e2e8f0] bg-white px-4 sm:px-6">
          {/* Esquerda: Menu Mobile + Título Corporativo + Breadcrumbs */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Abrir navegação"
              className="rounded-lg p-2 text-[#475569] hover:bg-[#f1f5f9] lg:hidden cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            <div className="min-w-0 flex-1 overflow-hidden leading-tight">
              <p className="truncate text-xs font-extrabold uppercase tracking-[0.05em] text-[#1e3a5f]">
                CARREIRAS {brand.groupName.toUpperCase()} |{" "}
                {brand.companyName.toUpperCase()}
              </p>
              <nav
                aria-label="Breadcrumb"
                className="mt-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-xs text-[#64748b]"
              >
                {breadcrumbs.map((crumb, idx) => (
                  <span
                    key={crumb}
                    className={cn(
                      "inline-flex items-center gap-1",
                      idx === breadcrumbs.length - 1 ? "min-w-0 truncate" : "shrink-0"
                    )}
                  >
                    {idx > 0 && (
                      <ChevronRight className="h-3 w-3 shrink-0 text-[#94a3b8]" />
                    )}
                    <span
                      className={
                        idx === breadcrumbs.length - 1
                          ? "truncate font-semibold text-[#334155]"
                          : ""
                      }
                    >
                      {crumb}
                    </span>
                  </span>
                ))}
              </nav>
            </div>
          </div>

          {/* Direita: Ctrl+K + Sino Notificações + Divisor + User Chip + Sair */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Busca rápida"
              className="hidden items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs text-[#64748b] hover:border-[#cbd5e1] hover:bg-white lg:inline-flex cursor-pointer transition-colors"
            >
              <Search className="h-3.5 w-3.5 text-[#94a3b8]" />
              <span className="hidden xl:inline">Busca rápida</span>
              <kbd className="rounded border border-[#cbd5e1] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#475569]">
                Ctrl K
              </kbd>
            </button>

            {/* Sino com contador de alertas */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notificações"
                className="relative rounded-lg p-2 text-[#475569] hover:bg-[#f1f5f9] cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {totalNotifications > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[11px] font-bold text-white">
                    {totalNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Fechar notificações"
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 top-11 z-50 w-76 rounded-lg border border-[#e2e8f0] bg-white p-3 shadow-xl">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#1e3a5f]">
                      Pendências do ATS
                    </p>
                    <div className="mt-2.5 space-y-2">
                      <Link
                        href="/admin/kanban"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-md bg-[#f8fafc] p-2.5 text-xs hover:bg-[#eef2ff]"
                      >
                        <span className="font-medium text-[#334155]">
                          Novas candidaturas em triagem
                        </span>
                        <span className="rounded-full bg-[#2f3e68] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          {newApplicationsCount}
                        </span>
                      </Link>
                      <Link
                        href="/admin/administracao?aba=lgpd"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-md bg-[#f8fafc] p-2.5 text-xs hover:bg-[#fff1f2]"
                      >
                        <span className="font-medium text-[#334155]">
                          Solicitações LGPD pendentes
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 font-mono text-[11px] font-bold",
                            pendingLgpdCount > 0
                              ? "bg-[#e11d48] text-white"
                              : "bg-[#e2e8f0] text-[#475569]"
                          )}
                        >
                          {pendingLgpdCount}
                        </span>
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="hidden h-6 w-px bg-[#e2e8f0] sm:block" />

            {/* User Chip fiel à Central */}
            <Link
              href="/admin/ajustes"
              className="hidden items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-[#f8fafc] md:flex"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0f172a] text-xs font-bold text-white">
                {getInitials(staff.full_name)}
              </div>
              <div className="leading-tight">
                <p className="max-w-[160px] truncate text-xs font-bold text-[#1e293b]">
                  {staff.full_name}
                </p>
                <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748b]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0284c7]" />
                  {staff.role === "admin" ? "Administrador" : "Recrutador"}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="btn-danger-outline"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {loggingOut ? "Saindo..." : "Sair"}
              </span>
            </button>
          </div>
        </header>

        {/* Conteúdo da página (max-w 1680px fiel à Central) */}
        <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-5 sm:px-6 sm:pb-8">
          {children}
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
