import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/cn.js';

// Searchable account picker for the Log Payment modal — lists bank accounts
// + trip/guest accounts, each with a radio, optional "Guest" badge, and a subtitle/phone.
// Value is the chosen account's label string.
export default function AccountSelect({ value, onChange, accounts = [], placeholder = 'Type to search…' }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return accounts;
    return accounts.filter((a) => `${a.label} ${a.phone || ''} ${a.subtitle || ''}`.toLowerCase().includes(t));
  }, [q, accounts]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="input flex items-center justify-between text-left">
        <span className={cn('truncate', !value && 'text-slate-400')}>{value || placeholder}</span>
        <ChevronDown size={15} className={cn('shrink-0 text-slate-400 transition', open && 'rotate-180')} />
      </button>
      {/* Same shell as AsyncSelect so every dropdown in the app reads as one control. */}
      {open && (
        <div className="absolute z-30 mt-1 w-full max-w-[340px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg animate-scale-in">
          <div className="border-b border-slate-100 p-1.5">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Type to search…"
              className="w-full rounded-md border border-slate-200 px-2 py-1 text-[12.5px] leading-[18px] outline-none focus:border-brand-400"
            />
          </div>
          <div className="max-h-[196px] overflow-y-auto py-0.5">
            {filtered.length === 0 ? (
              <p className="px-2.5 py-1 text-[12.5px] leading-[18px] text-slate-400">No accounts found</p>
            ) : filtered.map((a) => {
              const chosen = value === a.label;
              return (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => { onChange(a.label); setOpen(false); setQ(''); }}
                  className={cn(
                    'flex w-full items-center gap-2 px-2.5 py-1 text-left text-[12.5px] leading-[18px] hover:bg-slate-100',
                    chosen ? 'font-medium text-slate-900' : 'text-slate-600'
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {a.type === 'guest' && (
                        <span className="rounded bg-slate-100 px-1 py-px text-[9.5px] font-medium uppercase tracking-wide text-slate-500">Guest</span>
                      )}
                      <span className="truncate">{a.label}</span>
                    </span>
                    {(a.subtitle || a.phone) && (
                      <span className="block truncate text-[11px] text-slate-400">
                        {[a.subtitle, a.phone].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </span>
                  {chosen && <Check size={13} strokeWidth={2.75} className="shrink-0 text-brand-600" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
