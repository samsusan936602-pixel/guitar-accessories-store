"use client";

import { useState, useEffect } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

interface ToastProps {
  message: string;
  type?: "success" | "error" | "info";
  onClose: () => void;
}

export function Toast({ message, type = "info", onClose }: ToastProps) {
  const treatment =
    type === "success"
      ? "border-[var(--sage)] bg-[var(--forest)]"
      : type === "error"
        ? "border-[var(--terracotta)] bg-[var(--ink)]"
        : "border-[var(--line)] bg-[var(--forest-soft)]";
  const Icon = type === "success" ? CheckCircle2 : type === "error" ? AlertCircle : Info;

  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border ${treatment} px-4 py-3 text-[var(--paper)] shadow-lg`}
    >
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

let toastId = 0;
let toastListener: ((msg: string, type: "success" | "error" | "info") => void) | null = null;

export function showToast(message: string, type: "success" | "error" | "info" = "info") {
  toastListener?.(message, type);
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<{ id: number; message: string; type: "success" | "error" | "info" }[]>([]);

  useEffect(() => {
    toastListener = (message, type) => {
      const id = ++toastId;
      setToasts((prev) => [...prev, { id, message, type }]);
    };
    return () => { toastListener = null; };
  }, []);

  const remove = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <>
      {toasts.map((t) => (
        <Toast key={t.id} message={t.message} type={t.type} onClose={() => remove(t.id)} />
      ))}
    </>
  );
}
