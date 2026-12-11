import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn.js';

// Windowed page numbers around the current page, with first/last anchors.
function pageList(page, totalPages) {
  const pages = new Set([1, totalPages, page, page - 1, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  for (const p of sorted) {
    if (prev && p - prev > 1) out.push('…');
    out.push(p);
    prev = p;
  }
  return out;
}

export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  const go = (p) => p >= 1 && p <= totalPages && p !== page && onChange(p);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
      <button
        onClick={() => go(page - 1)}
        disabled={page <= 1}
        className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] font-medium text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft size={15} /> Prev
      </button>

      {pageList(page, totalPages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-1.5 text-sm text-slate-400">…</span>
        ) : (
          <button
            key={p}
            onClick={() => go(p)}
            className={cn(
              'h-8 min-w-8 rounded-lg border px-2 text-[13px] font-medium shadow-xs transition-colors',
              p === page
                ? 'border-brand-600 bg-brand-600 font-semibold text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
          >
            {p}
          </button>
        )
      )}

      <button
        onClick={() => go(page + 1)}
        disabled={page >= totalPages}
        className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] font-medium text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next <ChevronRight size={15} />
      </button>
    </div>
  );
}

// "Showing X - Y of Z" numbers for ServiceShell, from a list response's meta.
export function rangeOf(meta) {
  const total = meta?.total ?? 0;
  if (!meta || total === 0) return {};
  return {
    rangeStart: (meta.page - 1) * meta.limit + 1,
    rangeEnd: Math.min(meta.page * meta.limit, total),
  };
}

// Client-side paging for a list the server sends whole (reports, small lists).
// The page goes back to 1 when `resetKey` changes or the list shrinks below it.
export function useClientPage(rows, size = 20, resetKey) {
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [resetKey]);
  const list = rows || [];
  const totalPages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(page, totalPages);
  return {
    page: current,
    setPage,
    totalPages,
    pageRows: list.slice((current - 1) * size, current * size),
  };
}

/**
 * Wraps a table whose rows the server sends whole: renders `children(pageRows)` for
 * the current page, then the page buttons. Goes back to page 1 when the list length changes.
 *   <ClientPaged rows={items}>{(pageRows) => <table>…{pageRows.map(…)}…</table>}</ClientPaged>
 */
export function ClientPaged({ rows, size = 20, children }) {
  const pg = useClientPage(rows, size, rows?.length);
  return (
    <>
      {children(pg.pageRows)}
      {pg.totalPages > 1 && (
        <div className="pb-4">
          <Pagination page={pg.page} totalPages={pg.totalPages} onChange={pg.setPage} />
        </div>
      )}
    </>
  );
}
