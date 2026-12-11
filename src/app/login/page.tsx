"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Shield,
  UserCheck,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { brand } from "@/lib/brand";
import { sanitizeRedirectPath } from "@/lib/constants";
import { LogoBadge } from "@/components/logo-badge";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(searchParams.get("redirect"), "/admin");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [quickLoading, setQuickLoading] = useState<"admin" | "recruiter" | null>(
    null
  );
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "unauthorized"
      ? "Sua conta não possui permissão de acesso ao painel de RH."
      : null
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError("E-mail ou senha inválidos. Verifique suas credenciais.");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Erro de conexão ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDevQuickLogin(role: "admin" | "recruiter") {
    setError(null);
    setQuickLoading(role);
    try {
      const res = await fetch("/api/dev/quick-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível entrar em modo rápido.");
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError(
        "Erro ao conectar ao Supabase local. Verifique se o Docker Desktop está aberto e execute `npm run db:start`."
      );
    } finally {
      setQuickLoading(null);
    }
  }

  const year = new Date().getFullYear();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-[#e2e8f0] bg-white p-6 shadow-lg sm:p-8">
        {/* Cabeçalho fiel à Central Grupo Mais */}
        <div className="flex flex-col items-center text-center">
          <LogoBadge size="lg" />
          <p className="mt-4 text-xs font-bold uppercase tracking-[2.5px] text-[#2f3e68]">
            {brand.eyebrow}
          </p>
          <h1 className="enterprise-page-title mt-2 text-[clamp(1.5rem,2.5vw,1.9rem)]">
            Bem-vindo ao Portal de RH
          </h1>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#64748b]">
            Gestão de vagas, triagem e funil de candidatos. Entre com seu e-mail
            corporativo para começar.
          </p>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-lg border border-[#e11d48]/30 bg-[#fff1f2] p-3 text-xs font-medium text-[#be123c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Formulário corporativo */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <div>
            <label htmlFor="login-email" className="form-label">
              E-mail corporativo <span className="text-[#be123c]">*</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={`nome@${brand.domain}`}
                className="form-input pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="form-label">
              Senha <span className="text-[#be123c]">*</span>
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="form-input pl-9 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Mostrar ou ocultar senha"
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#94a3b8] hover:text-[#475569] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || quickLoading !== null}
            className="btn-primary mt-2 w-full"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Entrando...
              </>
            ) : (
              <>
                Entrar na Plataforma
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Acesso Rápido para Testes (desativável via NEXT_PUBLIC_ENABLE_DEV_LOGIN=false) */}
        {brand.enableDevLogin && (
          <div className="mt-6 rounded-xl border border-[#0284c7]/25 bg-[#f0f9ff] p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0369a1]">
              <Zap className="h-3.5 w-3.5" />
              Acesso Rápido (Modo Testes)
            </div>
            <p className="mt-1 text-[11px] text-[#475569]">
              Autentica um usuário real no Supabase local para testar o painel
              sem digitar senha. Desative em produção via{" "}
              <code className="font-mono text-[#0f172a]">
                NEXT_PUBLIC_ENABLE_DEV_LOGIN=false
              </code>
              .
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={quickLoading !== null || loading}
                onClick={() => handleDevQuickLogin("admin")}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#2f3e68] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3a4b7c] disabled:opacity-55 cursor-pointer transition-colors"
              >
                {quickLoading === "admin" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Shield className="h-3.5 w-3.5" />
                )}
                Entrar Admin
              </button>
              <button
                type="button"
                disabled={quickLoading !== null || loading}
                onClick={() => handleDevQuickLogin("recruiter")}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs font-semibold text-[#2f3e68] hover:bg-[#eef2ff] disabled:opacity-55 cursor-pointer transition-colors"
              >
                {quickLoading === "recruiter" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5" />
                )}
                Entrar Recrutador
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 border-t border-[#e2e8f0] pt-4 text-center">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#2f3e68] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para o Portal Público de Vagas
          </Link>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-[#64748b]">
        Todos os direitos reservados &copy; {brand.groupName} {year}
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] text-xs text-[#64748b]">
          Carregando acesso...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
