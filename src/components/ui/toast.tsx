"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export interface ToastMessage {
  type: "success" | "error" | "info";
  text: string;
}

export function Toast({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  if (!toast) return null;

  const styles =
    toast.type === "success"
      ? "border-[#a7f3d0] bg-white text-[#065f46]"
      : toast.type === "error"
        ? "border-[#fecdd3] bg-white text-[#be123c]"
        : "border-[#bae6fd] bg-white text-[#0369a1]";

  const Icon =
    toast.type === "success"
      ? CheckCircle2
      : toast.type === "error"
        ? AlertCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm"
    >
      <div
        className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs font-semibold shadow-lg ${styles}`}
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="leading-relaxed">{toast.text}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar aviso"
          className="ml-1 rounded p-0.5 text-[#94a3b8] hover:text-[#334155] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
