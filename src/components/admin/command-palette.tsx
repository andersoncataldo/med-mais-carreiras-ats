"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusiness,
  ExternalLink,
  Kanban,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  description: string;
  href: string;
  external?: boolean;
  icon: typeof LayoutDashboard;
}

const COMMANDS: CommandItem[] = [
  {
    id: "home",
    label: "Início / Visão Geral",
    description: "KPIs, Time-to-Hire, canais UTM e funil",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    id: "new-job",
    label: "Criar Nova Vaga",
    description: "Publicar nova oportunidade e perguntas de triagem",
    href: "/admin/vagas/nova",
    icon: Plus,
  },
  {
    id: "jobs",
    label: "Gestão de Vagas",
    description: "Listar, duplicar, gerar QR Code e editar vagas",
    href: "/admin/vagas",
    icon: BriefcaseBusiness,
  },
  {
    id: "kanban",
    label: "Kanban / Funil de Candidatos",
    description: "Arrastar etapas, PDF embutido, Scorecard e Entrevistas",
    href: "/admin/kanban",
    icon: Kanban,
  },
  {
    id: "talents",
    label: "Banco de Talentos",
    description: "Pesquisar todos os perfis e contato rápido WhatsApp",
    href: "/admin/talentos",
    icon: Users,
  },
  {
    id: "admin",
    label: "Administração (Usuários, Áreas, LGPD, Auditoria)",
    description: "Controle RBAC, departamentos, solicitações LGPD e logs",
    href: "/admin/administracao",
    icon: Shield,
  },
  {
    id: "settings",
    label: "Ajustes & Templates WhatsApp",
    description: "Identidade white-label, benefícios padrão e mensagens",
    href: "/admin/ajustes",
    icon: Settings,
  },
  {
    id: "portal",
    label: "Abrir Portal Público de Carreiras",
    description: "Visualizar o site como candidato",
    href: "/",
    external: true,
    icon: ExternalLink,
  },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const q = query.trim().toLowerCase();
  const filtered = COMMANDS.filter(
    (c) =>
      !q ||
      c.label.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
  );

  function handleSelect(item: CommandItem) {
    onClose();
    setQuery("");
    setActiveIndex(0);
    if (item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
    } else {
      router.push(item.href);
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        handleSelect(filtered[activeIndex]);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0c1427]/45 px-4 pt-20 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-lg border border-[#e2e8f0] bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[#e2e8f0] px-4 py-3">
          <Search className="h-4 w-4 text-[#64748b]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Ir para página, ação ou módulo..."
            className="w-full bg-transparent text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none"
          />
          <button
            type="button"
            aria-label="Fechar busca rápida"
            onClick={onClose}
            className="rounded p-1 text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#334155] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748b]">
              Nenhum atalho encontrado.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left cursor-pointer transition-colors ${
                    isSelected ? "bg-[#eef2ff]" : "hover:bg-[#f1f5f9]"
                  }`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#f0f9ff] text-[#2f3e68]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0f172a]">
                      {item.label}
                    </p>
                    <p className="truncate text-[11px] text-[#64748b]">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#f1f5f9] bg-[#f8fafc] px-4 py-2 text-[11px] text-[#64748b]">
          <span>Use ↑ ↓ e Enter para navegar</span>
          <span className="font-mono">ESC para fechar</span>
        </div>
      </div>
    </div>
  );
}
