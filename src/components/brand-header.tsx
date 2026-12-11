import Link from "next/link";
import { Lock, User } from "lucide-react";
import { brand } from "@/lib/brand";
import { LogoBadge } from "./logo-badge";

export function BrandHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e2e8f0] bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="group flex min-w-0 items-center gap-2.5 sm:gap-3">
          <LogoBadge size="sm" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[#2f3e68]">
              {brand.eyebrow}
            </p>
            <p className="truncate text-sm font-semibold text-[#0f172a] transition-colors group-hover:text-[#2f3e68]">
              Carreiras {brand.companyName}
            </p>
          </div>
        </Link>

        <nav className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href="/#vagas"
            className="hidden sm:inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] transition-colors whitespace-nowrap"
          >
            Vagas
          </Link>
          <Link
            href="/acompanhar"
            className="inline-flex items-center rounded-md px-2 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] transition-colors whitespace-nowrap sm:px-3"
          >
            Acompanhar
          </Link>
          <Link
            href="/candidato"
            aria-label="Área do Candidato"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#f1f5f9] hover:text-[#0f172a] transition-colors whitespace-nowrap sm:px-3"
          >
            <User className="h-3.5 w-3.5 text-[#64748b]" />
            <span className="hidden sm:inline">Candidato</span>
          </Link>
          <div className="mx-1 hidden h-4 w-px bg-[#e2e8f0] sm:block" />
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2f3e68] hover:bg-[#f8fafc] transition-colors whitespace-nowrap sm:px-3"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Área do </span>RH
          </Link>
        </nav>
      </div>
    </header>
  );
}
