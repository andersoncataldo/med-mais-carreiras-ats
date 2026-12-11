import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b]">
          <SearchX className="h-5 w-5" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-[#2f3e68]">
          Erro 404
        </p>
        <h1 className="enterprise-page-title mt-1 text-2xl sm:text-3xl">
          Página ou vaga não encontrada
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#64748b]">
          O endereço acessado pode ter sido removido ou esta oportunidade já foi
          encerrada. Confira todas as vagas abertas no portal.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link href="/" className="btn-primary text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para vagas abertas
          </Link>
          <Link href="/acompanhar" className="btn-secondary text-xs">
            Acompanhar candidatura
          </Link>
        </div>
      </main>
      <BrandFooter />
    </div>
  );
}
