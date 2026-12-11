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
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { brand } from "@/lib/brand";
import { sanitizeRedirectPath, UF_OPTIONS } from "@/lib/constants";
import { LogoBadge } from "@/components/logo-badge";

function CandidateAuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(
    searchParams.get("redirect"),
    "/candidato"
  );

  const [mode, setMode] = useState<"login" | "register">(
    searchParams.get("modo") === "cadastro" ? "register" : "login"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Goiânia");
  const [state, setState] = useState("GO");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInError) {
        setError("E-mail ou senha inválidos.");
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

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/candidate/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          phone,
          city,
          state,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível criar sua conta.");
        return;
      }
      if (data.requiresConfirmation) {
        setInfoMessage(data.message);
        setMode("login");
        return;
      }
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Erro de conexão ao criar conta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-[#e2e8f0] bg-white p-6 shadow-md sm:p-8">
        <div className="flex flex-col items-center text-center">
          <LogoBadge size="md" />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[#2f3e68]">
            {brand.eyebrow}
          </p>
          <h1 className="enterprise-page-title mt-1.5 text-2xl">
            Área do Candidato
          </h1>
          <p className="mt-1.5 text-xs text-[#64748b]">
            Salve seu currículo uma única vez, acompanhe todas as suas
            candidaturas e acesse propostas digitais.
          </p>
        </div>

        {/* Abas Entrar / Criar conta */}
        <div
          className="ds-abas mt-5 !mb-5 grid grid-cols-2"
          role="tablist"
          aria-label="Modo de acesso"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className="ds-aba justify-center"
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className="ds-aba justify-center"
          >
            Criar conta
          </button>
        </div>

        {infoMessage && (
          <div className="mb-4 rounded-md border border-[#bae6fd] bg-[#f0f9ff] p-3 text-xs font-medium text-[#0369a1]">
            {infoMessage}
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-md border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-medium text-[#be123c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="form-label" htmlFor="cand-email">
                E-mail <span className="text-[#be123c]">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="cand-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                  className="form-input pl-9"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="cand-pass">
                Senha <span className="text-[#be123c]">*</span>
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="cand-pass"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="form-input pl-9 pr-10"
                />
                <button
                  type="button"
                  aria-label="Mostrar ou ocultar senha"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[#94a3b8] hover:text-[#475569] cursor-pointer"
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
              disabled={loading}
              className="btn-primary mt-2 w-full"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Entrar na minha conta
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="form-label" htmlFor="reg-name">
                Nome completo <span className="text-[#be123c]">*</span>
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="form-input pl-9"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="reg-email">
                E-mail <span className="text-[#be123c]">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label" htmlFor="reg-phone">
                WhatsApp / Telefone <span className="text-[#be123c]">*</span>
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(62) 99999-9999"
                className="form-input"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="form-label" htmlFor="reg-city">
                  Cidade <span className="text-[#be123c]">*</span>
                </label>
                <input
                  id="reg-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label className="form-label" htmlFor="reg-uf">
                  UF
                </label>
                <select
                  id="reg-uf"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="form-input"
                >
                  {UF_OPTIONS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="reg-pass">
                Crie uma senha (mín. 8 caracteres){" "}
                <span className="text-[#be123c]">*</span>
              </label>
              <input
                id="reg-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="form-input"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary mt-2 w-full"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Criar conta gratuita
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-[#f1f5f9] pt-4 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#2f3e68]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para as vagas abertas
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CandidateAuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] text-xs text-[#64748b]">
          Carregando...
        </div>
      }
    >
      <CandidateAuthContent />
    </Suspense>
  );
}
