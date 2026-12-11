import Link from "next/link";
import { BriefcaseBusiness, Lock, SearchCheck } from "lucide-react";
import { brand } from "@/lib/brand";
import { LogoBadge } from "./logo-badge";

export function BrandHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e2e8f0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <LogoBadge size="sm" />
          <div className="leading-tight">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2f3e68]">
              {brand.eyebrow}
            </p>
            <p className="text-base font-semibold text-[#0f172a] group-hover:text-[#2f3e68] transition-colors">
              Carreiras {brand.companyName}
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/#vagas"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] transition-colors"
          >
            <BriefcaseBusiness className="h-4 w-4 text-[#64748b]" />
            Vagas Abertas
          </Link>
          <Link
            href="/acompanhar"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] transition-colors"
          >
            <SearchCheck className="h-4 w-4 text-[#64748b]" />
            <span className="hidden xs:inline">Acompanhar</span>
            <span className="xs:hidden">Status</span>
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs font-semibold text-[#2f3e68] hover:bg-[#eef2ff] hover:border-[#2f3e68]/40 transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            Área do RH
          </Link>
        </nav>
      </div>
    </header>
  );
}
