import { useState, useEffect, useRef, useCallback, useMemo, useId } from 'react';
import { X, ChevronDown, Plus, Loader2, Check } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const getId = (o) => o?._id ?? o?.id ?? o;
const getLabel = (o) => o?.name ?? o?.label ?? String(o);

/**
 * Shows which part of a label the search matched, so a list of near-identical names explains
 * itself rather than leaving the agent to compare strings.
 */
function Highlight({ text, term }) {
  const q = term.trim();
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-semibold text-slate-900">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * Async searchable select.
 *
 * @param {object}   props
 * @param {function} props.loadOptions  (search) => Promise<option[]>
 * @param {any}      props.value        option | option[] (controlled)
 * @param {function} props.onChange     (next) => void
 * @param {boolean}  [props.isMulti]
 * @param {boolean}  [props.creatable]  show "Add '<term>'" when no exact match
 * @param {function} [props.onCreate]   (term) => Promise<option>
 * @param {boolean}  [props.checklist]  multi only (default on): keep the search box
 *                                      clean and render selections as checkbox chips
 *                                      below it. Pass false for inline pills.
 */
export default function AsyncSelect({
  loadOptions,
  value,
  onChange,
  isMulti = false,
  creatable = false,
  // Default differs by capability: a picker that can mint a new row says so. "Type to
  // search..." on a creatable field reads as a closed list, so agents opened it, saw five
  // names, and concluded there was no way to add a sixth.
  onCreate,
  checklist = true,
  placeholder,
  disabled = false,
}) {
  const canCreate = creatable && !!onCreate;
  const hint = placeholder ?? (canCreate ? 'Type to search or add…' : 'Type to search...');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  // Which row the keyboard is on. -1 while nothing is highlighted, so opening the list does
  // not pre-select a row the agent did not aim at.
  const [active, setActive] = useState(-1);
  const ref = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const listboxId = useId();

  const selected = isMulti ? (Array.isArray(value) ? value : []) : value ? [value] : [];
  const selectedIds = selected.map(getId);

  // Callers often pass an inline loadOptions, a new function on every parent render. Kept in a
  // ref so a parent re-render does not restart the search and leave the list on "Searching…".
  const loadRef = useRef(loadOptions);
  loadRef.current = loadOptions;

  // Fetch when the dropdown is open: at once on open (empty box), debounced while typing.
  useEffect(() => {
    // Closed: drop the list, so a reopen never offers rows from an older filter.
    if (!open) { setOptions((o) => (o.length ? [] : o)); return; }
    let active_ = true;
    setLoading(true);
    const t = setTimeout(() => {
      Promise.resolve()
        .then(() => loadRef.current(search))
        .then((opts) => active_ && setOptions(opts || []))
        .catch(() => active_ && setOptions([]))
        .finally(() => active_ && setLoading(false));
    }, search ? 220 : 0);
    return () => {
      active_ = false;
      clearTimeout(t);
    };
  }, [search, open]);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = useCallback(
    (opt) => {
      if (isMulti) {
        if (!selectedIds.includes(getId(opt))) onChange([...selected, opt]);
      } else {
        onChange(opt);
        setOpen(false);
      }
      setSearch('');
    },
    [isMulti, onChange, selected, selectedIds]
  );

  const remove = (opt) => {
    if (isMulti) onChange(selected.filter((s) => getId(s) !== getId(opt)));
    else onChange(null);
  };

  const exactExists = options.some(
    (o) => getLabel(o).toLowerCase() === search.trim().toLowerCase()
  );
  const showCreate = canCreate && !!search.trim() && !exactExists;

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const created = await onCreate(search.trim());
      if (created) pick(created);
    } finally {
      setCreating(false);
    }
  };

  // Multi keeps what is already chosen IN the list, ticked, so the checkbox means what it
  // looks like — tick to add, untick to drop. Filtering chosen rows out made clicking a
  // checkbox delete the row instead of ticking it, which reads as the list losing options.
  // Single-select has no checkbox and nothing to toggle, so the current value stays out.
  const available = useMemo(
    () => options
      .filter((o) => isMulti || !selectedIds.includes(getId(o)))
      .sort((a, b) => getLabel(a).localeCompare(getLabel(b), undefined, { sensitivity: 'base', numeric: true })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [options, isMulti, selectedIds.join(',')]
  );

  // One flat list so the arrow keys walk the options and the "Add …" row alike — a creatable
  // select where the new-value row can only be reached with the mouse is half a keyboard UI.
  const rowCount = available.length + (showCreate ? 1 : 0);

  // A changing result set must not leave the highlight pointing past the end of the list.
  useEffect(() => { setActive((i) => (i >= rowCount ? rowCount - 1 : i)); }, [rowCount]);

  // Keep the highlighted row in view when it is driven by the keyboard rather than the mouse.
  useEffect(() => {
    if (active < 0 || !listRef.current) return;
    listRef.current.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  /** Tick adds, untick removes — a chosen row stays put instead of jumping out of the list. */
  const toggle = (opt) => {
    if (isMulti && selectedIds.includes(getId(opt))) { remove(opt); setSearch(''); return; }
    pick(opt);
  };

  const commit = (i) => {
    if (i < 0) return;
    if (i < available.length) toggle(available[i]);
    else if (showCreate) handleCreate();
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      if (!rowCount) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 ? (step > 0 ? 0 : rowCount - 1) : (i + step + rowCount) % rowCount));
      return;
    }
    if (e.key === 'Enter') {
      if (open && active >= 0) { e.preventDefault(); commit(active); }
      else if (open && showCreate && !available.length) { e.preventDefault(); handleCreate(); }
      return;
    }
    if (e.key === 'Escape') { setOpen(false); setActive(-1); return; }
    // Backspace on an empty box takes the last selection off — the shortcut anyone who uses
    // tag inputs reaches for first.
    if (e.key === 'Backspace' && !search && isMulti && selected.length) {
      remove(selected[selected.length - 1]);
    }
  };

  const openList = () => { if (!disabled) { setOpen(true); inputRef.current?.focus(); } };

  return (
    <div className="relative" ref={ref}>
      <div
        className={cn(
          'flex min-h-[42px] w-full flex-wrap items-center gap-1.5 rounded-xl border bg-white px-2 py-1.5 text-sm shadow-sm transition-all',
          disabled && 'cursor-not-allowed bg-slate-50 opacity-70',
          !disabled && 'cursor-text',
          open ? 'border-brand-500 ring-2 ring-brand-200' : 'border-slate-200 hover:border-slate-300'
        )}
        onClick={openList}
      >
        {isMulti && !checklist &&
          selected.map((opt) => (
            <span key={getId(opt)} className="pill-brand">
              {getLabel(opt)}
              <button
                type="button"
                aria-label={`Remove ${getLabel(opt)}`}
                onClick={(e) => { e.stopPropagation(); remove(opt); }}
              >
                <X size={12} />
              </button>
            </span>
          ))}

        {!isMulti && value && !open ? (
          <span className="flex-1 truncate text-gray-900">{getLabel(value)}</span>
        ) : (
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? `${listboxId}-${active}` : undefined}
            autoComplete="off"
            disabled={disabled}
            className="min-w-[80px] flex-1 bg-transparent outline-none placeholder-gray-400 disabled:cursor-not-allowed"
            placeholder={selected.length && !isMulti ? '' : hint}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setOpen(true); setActive(-1); }}
            onFocus={() => !disabled && setOpen(true)}
            onKeyDown={onKeyDown}
          />
        )}

        <span className="ml-auto flex items-center gap-1 text-gray-400">
          {isMulti && selected.length > 0 && (
            <span className="text-[11.5px] font-medium text-slate-400">{selected.length}</span>
          )}
          {!isMulti && value && !disabled && (
            <button
              type="button"
              aria-label="Clear"
              className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600"
              onClick={(e) => { e.stopPropagation(); remove(value); }}
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
        </span>
      </div>

      {checklist && isMulti && selected.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {selected.map((opt) => (
            <span
              key={getId(opt)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 py-0.5 pl-2 pr-1 text-[12px] text-slate-700"
            >
              {getLabel(opt)}
              <button
                type="button"
                aria-label={`Remove ${getLabel(opt)}`}
                className="rounded text-slate-400 transition hover:text-slate-700"
                onClick={() => remove(opt)}
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="absolute z-50 mt-1 w-full max-w-[320px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg animate-scale-in">
          <ul
            id={listboxId}
            role="listbox"
            aria-multiselectable={isMulti || undefined}
            ref={listRef}
            className="max-h-[196px] overflow-auto overscroll-contain py-0.5"
          >
            {/* The last results stay listed while the next search runs, so a typed letter
                never blanks the list; "Searching…" only shows when there is nothing yet. */}
            {loading && !available.length && (
              <li className="flex items-center gap-2 px-2.5 py-1 text-[12.5px] leading-[18px] text-slate-400">
                <Loader2 size={13} className="animate-spin" /> Searching…
              </li>
            )}

            {!loading && !rowCount && (
              <li className="px-2.5 py-1 text-[12.5px] leading-[18px] text-slate-400">
                {search.trim() ? `No match for “${search.trim()}”` : 'Nothing to choose from'}
              </li>
            )}

            {available.map((opt, i) => {
              const on = i === active;
              const chosen = selectedIds.includes(getId(opt));
              return (
                <li key={getId(opt)}>
                  <button
                    type="button"
                    id={`${listboxId}-${i}`}
                    data-row={i}
                    role="option"
                    aria-selected={chosen}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => toggle(opt)}
                    className={cn(
                      'flex w-full items-center gap-2 px-2.5 py-1 text-left text-[12.5px] leading-[18px]',
                      on && 'bg-slate-100',
                      chosen ? 'font-medium text-slate-900' : 'text-slate-600'
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      <Highlight text={getLabel(opt)} term={search} />
                    </span>
                    {/* A tick on the right rather than a box on the left: the row stays a row,
                        and the list reads as names instead of a column of empty squares. */}
                    {chosen && <Check size={13} strokeWidth={2.75} className="shrink-0 text-brand-600" />}
                  </button>
                </li>
              );
            })}

            {!loading && showCreate && (() => {
              const i = available.length;
              const on = i === active;
              return (
                <li className={cn(available.length && 'mt-1 border-t border-slate-100 pt-1')}>
                  <button
                    type="button"
                    id={`${listboxId}-${i}`}
                    data-row={i}
                    role="option"
                    aria-selected={false}
                    onMouseEnter={() => setActive(i)}
                    onClick={handleCreate}
                    disabled={creating}
                    className={cn(
                      'flex w-full items-center gap-2 px-2.5 py-1 text-left text-[12.5px] leading-[18px] font-medium text-brand-600 disabled:opacity-60',
                      on && 'bg-slate-100'
                    )}
                  >
                    {creating
                      ? <Loader2 size={13} className="shrink-0 animate-spin" />
                      : <Plus size={13} className="shrink-0" />}
                    <span className="min-w-0 flex-1 truncate">Add “{search.trim()}”</span>
                  </button>
                </li>
              );
            })()}

            {/* The "Add …" row cannot appear until something has been typed, so with the box
                empty a creatable picker looks exactly like a fixed list. This line is the only
                thing that says otherwise, and it costs one row. */}
            {!loading && canCreate && !search.trim() && (
              <li className={cn('px-2.5 py-1 text-[11.5px] text-slate-400', available.length && 'mt-1 border-t border-slate-100 pt-1.5')}>
                Not in the list? Type a name to add it.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
