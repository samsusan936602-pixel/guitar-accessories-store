interface EmptyStateProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--paper-strong)] px-6 py-16 text-center">
      <PackageOpen aria-hidden="true" className="mb-5 h-12 w-12 text-[var(--sage)]" strokeWidth={1.5} />
      <h3 className="font-display text-2xl font-semibold text-[var(--forest)]">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-6 text-[var(--forest-soft)]">{description}</p>}
      {action?.onClick ? (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-5 min-h-11 rounded-md bg-[var(--forest)] px-5 py-3 text-sm font-semibold text-[var(--paper)] transition-colors hover:bg-[var(--forest-soft)]"
        >
          {action.label}
        </button>
      ) : action?.href ? (
        <Link
          href={action.href}
          className="mt-5 min-h-11 rounded-md bg-[var(--forest)] px-5 py-3 text-sm font-semibold text-[var(--paper)] transition-colors hover:bg-[var(--forest-soft)]"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
import Link from "next/link";
import { PackageOpen } from "lucide-react";
