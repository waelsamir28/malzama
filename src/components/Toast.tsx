"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";

type Kind = "ok" | "err";
type Ctx = (msg: string, kind?: Kind) => void;
const ToastCtx = createContext<Ctx>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: Kind }[]>([]);
  const push = useCallback<Ctx>((msg, kind = "ok") => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, msg, kind }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print fixed bottom-5 left-5 z-[60] flex flex-col gap-2">
        {items.map((i) => (
          <div
            key={i.id}
            className={`page-enter flex max-w-sm items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${i.kind === "ok" ? "bg-emerald-600" : "bg-red-600"}`}
          >
            {i.kind === "ok" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            {i.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
