"use client";

import { useState, useEffect, useCallback } from "react";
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
      className={`pointer-events-auto flex items-center gap-3 rounded-lg border ${treatment} px-4 py-3 text-[var(--paper)] shadow-lg`}
    >
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

let toastId = 0;
let toastListener: ((msg: string, type: "success" | "error" | "info") => void) | null = null;

interface ToastEntry {
  id: number;
  message: string;
  type: "success" | "error" | "info";
}

export function showToast(message: string, type: "success" | "error" | "info" = "info") {
  toastListener?.(message, type);
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  useEffect(() => {
    toastListener = (message, type) => {
      const id = ++toastId;
      setToasts((prev) => [...prev, { id, message, type }]);
    };
    return () => { toastListener = null; };
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={remove} />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onRemove,
}: {
  toast: ToastEntry;
  onRemove: (id: number) => void;
}) {
  const handleClose = useCallback(() => {
    onRemove(toast.id);
  }, [onRemove, toast.id]);

  return (
    <Toast
      message={toast.message}
      type={toast.type}
      onClose={handleClose}
    />
  );
}
