"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Erro inesperado na aplicação:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 text-center">
      <div className="w-full max-w-md rounded-lg border border-[#e2e8f0] bg-white p-7 shadow-sm">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#fff1f2] text-[#be123c]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="enterprise-page-title mt-4 text-2xl">
          Ocorreu um erro inesperado
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#64748b]">
          Não foi possível carregar esta página agora. Tente novamente ou volte
          para a página inicial.
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[11px] text-[#94a3b8]">
            Ref.: {error.digest}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-2.5">
          <button type="button" onClick={reset} className="btn-primary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Tentar novamente
          </button>
          <Link href="/" className="btn-secondary text-xs">
            Início
          </Link>
        </div>
      </div>
    </div>
  );
}
