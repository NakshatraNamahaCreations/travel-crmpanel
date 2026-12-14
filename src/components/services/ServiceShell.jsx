import { RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import PageBanner from '../ui/PageBanner.jsx';

/**
 * Standard Services list page chrome: title, search, actions, "Showing N items".
 *
 * @param {function} [onFilterClick] when set, the sliders icon becomes a button (filter drawer trigger)
 * @param {number}   [filterCount]   active-filter badge shown on the sliders icon
 * @param {number}   [rangeStart]    1-based index of first row shown (for "Showing X - Y of Z")
 * @param {number}   [rangeEnd]      1-based index of last row shown
 */
export default function ServiceShell({
  title,
  search,
  onSearch,
  total,
  onRefresh,
  actions,
  children,
  showSearch = true,
  onFilterClick,
  filterCount = 0,
  rangeStart,
  rangeEnd,
}) {
  return (
    <div className="px-4 py-5 sm:px-6 lg:py-6">
      <PageBanner
        title={title}
        subtitle={(total != null || onRefresh) ? (
          <>
            {total != null && (
              <span>
                {total > 0 && rangeStart != null && rangeEnd != null
                  ? `Showing ${rangeStart} - ${rangeEnd} of ${total} Items`
                  : `Showing ${total} Items`}
              </span>
            )}
            {onRefresh && (
              <button onClick={onRefresh} className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600" title="Refresh">
                <RefreshCw size={13} />
              </button>
            )}
          </>
        ) : null}
        right={(showSearch || actions) ? (
          <>
            {showSearch && (
              <div className="flex w-full items-center gap-2 rounded-lg border border-slate-300/80 bg-white px-3 py-2 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100 sm:w-72">
                <Search size={15} className="text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => onSearch?.(e.target.value)}
                  placeholder="Search..."
                  className="w-full bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
                />
                {onFilterClick ? (
                  <button
                    type="button"
                    onClick={onFilterClick}
                    title="Advanced Filters"
                    className="relative -mr-1 rounded-md p-1 text-gray-400 transition-colors hover:bg-slate-100 hover:text-brand-600"
                  >
                    <SlidersHorizontal size={15} />
                    {filterCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white">
                        {filterCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <SlidersHorizontal size={15} className="text-gray-400" />
                )}
              </div>
            )}
              {actions}
          </>
        ) : null}
      />

      {children}
    </div>
  );
}
