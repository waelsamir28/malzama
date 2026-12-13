"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { X } from "lucide-react";
import { useToast } from "./Toast";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`page-enter card max-h-[92vh] w-full overflow-auto ${wide ? "max-w-4xl" : "max-w-xl"}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3">
          <h3 className="text-base font-extrabold">{title}</h3>
          <button className="btn btn-sm" onClick={onClose} aria-label="إغلاق">
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export function Empty({ text, icon }: { text: string; icon?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 py-14 text-center text-muted">
      {icon}
      <p className="text-sm font-semibold">{text}</p>
    </div>
  );
}

export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "blue" | "green" | "orange" | "red" | "navy" }) {
  const t = {
    gray: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    orange: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    red: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    navy: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
  }[tone];
  return <span className={`badge ${t}`}>{children}</span>;
}

type R = { ok: boolean; error?: string; id?: number };

// تشغيل Server Action مع رسالة نجاح/خطأ وتحديث تلقائي
export function useRun() {
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<R>, okMsg?: string, after?: (r: R) => void) =>
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          if (okMsg) toast(okMsg, "ok");
          after?.(r);
        } else toast(r.error || "حدث خطأ", "err");
      } catch (e) {
        console.error(e);
        toast("حدث خطأ غير متوقع. حاول مرة أخرى", "err");
      }
    });
  return { run, pending };
}

export function useLocalState<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) setV(JSON.parse(s));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (n: T) => {
    setV(n);
    try {
      localStorage.setItem(key, JSON.stringify(n));
    } catch {}
  };
  return [v, set] as const;
}

export const money = (n: number, cur = "ج.م") => `${(Math.round(n * 100) / 100).toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ${cur}`;
export const dateAr = (d: string | Date | null) => (d ? new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }) : "—");
