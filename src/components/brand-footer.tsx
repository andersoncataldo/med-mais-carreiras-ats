import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { brand } from "@/lib/brand";

export function BrandFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-[#e2e8f0] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1 text-xs text-[#64748b]">
          <p className="font-semibold text-[#334155]">
            {brand.legalName} &bull; CNPJ {brand.cnpj}
          </p>
          <p>
            Todos os direitos reservados &copy; {brand.groupName} {year}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#64748b]">
          <Link
            href="/acompanhar"
            className="hover:text-[#2f3e68] transition-colors"
          >
            Acompanhar candidatura
          </Link>
          <Link
            href="/lgpd"
            className="inline-flex items-center gap-1.5 hover:text-[#2f3e68] transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
            Privacidade &amp; LGPD
          </Link>
          <Link
            href="/login"
            className="hover:text-[#2f3e68] transition-colors"
          >
            Acesso Recrutador
          </Link>
        </div>
      </div>
    </footer>
  );
}
