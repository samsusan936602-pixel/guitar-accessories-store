"use client";

export function LoadingSpinner({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const px = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-12 w-12" : "h-8 w-8";
  return (
    <div className="flex items-center justify-center p-4">
      <div
        role="status"
        className={`${px} animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--forest)]`}
      >
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="flex min-h-[400px] items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  );
}
