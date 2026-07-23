"use client";

import { useState } from "react";

interface PaginationProps {
  total: number;
  limit: number;
  currentCursor?: string;
  onLoadMore: (cursor: string) => void;
  loading?: boolean;
}

export function Pagination({ total, limit, currentCursor, onLoadMore, loading }: PaginationProps) {
  const loaded = currentCursor ? parseInt(currentCursor, 36) : 0;
  const hasMore = loaded < total;

  return (
    <div className="mt-8 flex justify-center">
      {hasMore ? (
        <button
          onClick={() => {
            const nextOffset = loaded + limit;
            onLoadMore(nextOffset.toString(36));
          }}
          disabled={loading}
          className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "Loading..." : "Load More"}
        </button>
      ) : (
        <p className="text-sm text-gray-500">Showing all {total} results</p>
      )}
    </div>
  );
}
