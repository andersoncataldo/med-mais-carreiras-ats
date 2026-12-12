import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (value === null || value === undefined) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Neutraliza CSV Formula Injection (CWE-1236) para exportações abertas no Excel.
 */
export function csvSafeCell(val: unknown): string {
  let s = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export const APP_TIMEZONE = "America/Sao_Paulo";

export function formatCurrencyBRL(
  value: number | null | undefined,
  options?: { showCents?: boolean }
): string {
  if (value === null || value === undefined) return "";
  const hasCents = options?.showCents || Math.abs(value % 1) > 0.001;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(value);
}

/**
 * Formata datas evitando deslocamento de fuso (-1 dia) em colunas DATE ("YYYY-MM-DD").
 */
export function formatDateBR(date: string | Date): string {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    const [y, m, d] = date.trim().split("-");
    return `${d}/${m}/${y}`;
  }
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: APP_TIMEZONE,
  }).format(d);
}

export function formatDateTimeBR(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: APP_TIMEZONE,
  }).format(d);
}

/**
 * Converte "YYYY-MM-DD" para o fim do dia no fuso de Brasília (23:59:59-03:00),
 * evitando que vagas expirem na véspera em servidores UTC.
 */
export function parseDateEndOfDayISO(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T23:59:59-03:00`).toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export const STAGE_SLA_DAYS: Record<string, number> = {
  inscrito: 3,
  triagem: 4,
  entrevista_rh: 5,
  entrevista_gestor: 7,
  proposta: 5,
};

export function computeStageAging(
  stage: string,
  enteredAt: string | null | undefined,
  nowMs: number = Date.now()
): { days: number; slaDays: number | null; status: "ok" | "warning" | "overdue" } {
  const slaDays = STAGE_SLA_DAYS[stage] ?? null;
  if (!enteredAt || !slaDays) {
    return { days: 0, slaDays, status: "ok" };
  }
  const ts = new Date(enteredAt).getTime();
  if (Number.isNaN(ts)) return { days: 0, slaDays, status: "ok" };
  const days = Math.max(0, Math.floor((nowMs - ts) / 86_400_000));
  if (days >= slaDays) return { days, slaDays, status: "overdue" };
  if (days >= Math.max(1, slaDays - 1)) return { days, slaDays, status: "warning" };
  return { days, slaDays, status: "ok" };
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  // Evita confundir DDD 55 (ex.: 55999998888 com 11 dígitos) com código do país +55
  const normalized =
    digits.length > 11 && digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function formatPhoneBR(phone: string): string {
  const d = phone.replace(/\D/g, "").slice(0, 11);
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return phone;
}
