import { Eye } from 'lucide-react';
import { PAGE_SECTIONS, PERMISSION_MODULES, ACTION_LABELS } from '../lib/permissions.js';
import { cn } from '../lib/cn.js';

const MODULE_BY_KEY = Object.fromEntries(PERMISSION_MODULES.map((m) => [m.key, m]));

/**
 * Permission ticks grouped the way the menus are: each menu (Trips, Leads, Accounting…) lists
 * its pages with a "View" tick, then what the person may do there (Create / Edit / Delete).
 *
 * isChecked(key) → bool, onToggle(key), setMany(keys, value) for the section's "all pages" tick,
 * keyClass(key) → extra classes for a label (e.g. to mark a per-person change).
 */
export default function PermissionSections({ isChecked, onToggle, setMany, disabled = false, keyClass }) {
  const box = 'h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-50';
  const labelCls = cn('flex items-center gap-1.5 text-[13px]', disabled ? 'cursor-not-allowed' : 'cursor-pointer');

  return (
    <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 lg:grid-cols-2">
      {PAGE_SECTIONS.map((sec) => {
        const pageKeys = sec.pages.map((pg) => 'view.' + pg.id);
        const onCount = pageKeys.filter((k) => isChecked(k)).length;
        const all = onCount === pageKeys.length;
        return (
          <div key={sec.key} className="rounded-lg bg-slate-50 px-3 py-2.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="text-[13px] font-semibold text-slate-700">{sec.label}</div>
              {setMany && (
                <label className={cn(labelCls, 'text-[12px] text-slate-500')}>
                  <input
                    type="checkbox"
                    className={box}
                    disabled={disabled}
                    checked={all}
                    ref={(el) => { if (el) el.indeterminate = onCount > 0 && !all; }}
                    onChange={() => setMany(pageKeys, !all)}
                  />
                  All pages
                </label>
              )}
            </div>

            <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <Eye size={12} /> Pages it can see
            </div>
            <div className="mb-2.5 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
              {sec.pages.map((pg) => {
                const key = 'view.' + pg.id;
                const checked = isChecked(key);
                return (
                  <label key={key} className={labelCls}>
                    <input type="checkbox" className={box} disabled={disabled} checked={checked} onChange={() => onToggle(key)} />
                    <span className={cn(!checked && 'text-slate-400 line-through', keyClass?.(key))}>{pg.label}</span>
                  </label>
                );
              })}
            </div>

            {sec.modules.map((mk) => {
              const m = MODULE_BY_KEY[mk];
              if (!m) return null;
              return (
                <div key={mk} className="border-t border-slate-200/70 pt-1.5 mt-1.5">
                  <div className="mb-1 text-[12px] font-medium text-slate-500">{m.label}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {m.actions.map((a) => {
                      const key = `${m.key}.${a}`;
                      const checked = isChecked(key);
                      return (
                        <label key={key} className={labelCls}>
                          <input type="checkbox" className={box} disabled={disabled} checked={checked} onChange={() => onToggle(key)} />
                          <span className={cn(!checked && 'text-slate-400 line-through', keyClass?.(key))}>{ACTION_LABELS[a]}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
