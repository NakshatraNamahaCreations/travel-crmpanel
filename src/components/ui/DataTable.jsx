import { Info } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { ClientPaged } from './Pagination.jsx';

/**
 * Lightweight table.
 * @param {Array<{key,header,render,className,thClassName}>} columns
 * @param {Array} rows
 * @param {function} [rowKey]  (row) => key
 * @param {boolean} [selectable]        render a leading checkbox column
 * @param {Array<string>} [selectedIds] ids of currently-selected rows
 * @param {function} [onToggleRow]      (id) => void
 * @param {function} [onToggleAll]      (allIds, allSelected) => void
 */
export default function DataTable({
  columns, rows, rowKey, loading, emptyLabel = 'No results found.',
  selectable = false, selectedIds = [], onToggleRow, onToggleAll,
}) {
  if (loading)
    return (
      <div className="card card-flush flex items-center justify-center gap-2 py-16 text-[13px] text-slate-400">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-brand-500" /> Loading…
      </div>
    );
  if (!rows?.length)
    return (
      <div className="card card-flush flex flex-col items-center justify-center px-6 py-16 text-center">
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
          <Info size={22} className="text-slate-400" />
        </span>
        <p className="max-w-sm text-[13.5px] text-slate-500">{emptyLabel}</p>
      </div>
    );

  const keyOf = (row, i) => (rowKey ? rowKey(row) : row._id || i);
  const selected = new Set(selectedIds);
  const allIds = rows.map((r, i) => keyOf(r, i));
  const allSelected = selectable && allIds.length > 0 && allIds.every((id) => selected.has(id));

  // Which column acts as the mobile card heading: the first one with a
  // non-empty header (headerless leading columns are usually icons/actions).
  const titleKey = columns.find((c) => c.header)?.key;

  return (
    // Long lists the server sends whole get page buttons (20 rows a page); lists the
    // page already pages on the server never exceed that, so they look the same.
    <ClientPaged rows={rows}>{(pageRows) => (
    <div className="rt-wrap card card-flush overflow-x-auto">
      <table className="rt w-full text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            {selectable && (
              <th className="w-10 px-4 py-3.5">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => onToggleAll?.(allIds, allSelected)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </th>
            )}
            {columns.map((c) => (
              <th key={c.key} className={cn('whitespace-nowrap px-4 py-3', c.thClassName)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {pageRows.map((row, i) => {
            const id = keyOf(row, i);
            const isSel = selected.has(id);
            return (
              <tr key={id} className={cn('transition-colors hover:bg-slate-50/80', isSel && 'bg-brand-50/60')}>
                {selectable && (
                  <td className="px-4 py-3.5 align-top">
                    <input
                      type="checkbox"
                      checked={isSel}
                      onChange={() => onToggleRow?.(id)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                  </td>
                )}
                {columns.map((c) => (
                  <td
                    key={c.key}
                    {...(c.key === titleKey
                      ? { 'data-card': 'title' }
                      : typeof c.header === 'string' && c.header
                        ? { 'data-th': c.header }
                        : {})}
                    className={cn('px-4 py-3.5 align-top', c.className)}
                  >
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    )}</ClientPaged>
  );
}
