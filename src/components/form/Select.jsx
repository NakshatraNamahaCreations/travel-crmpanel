import { useState, useRef, useEffect, useMemo, useId } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/cn.js';

/**
 * A plain dropdown that looks like the rest of the app's selects.
 *
 * A native <select> draws its list with the operating system: on Windows that is a grey menu
 * with its own type and spacing, which sits beside AsyncSelect looking like a different
 * product. This renders the list itself so every dropdown matches.
 *
 * Deliberately a drop-in for <select>: same `value`, same `onChange(e)` carrying
 * `e.target.value`, and the same <option> children. Swapping one is a one-word change at the
 * call site, which is what makes converting the rest safe to do a screen at a time.
 *
 *   <Select className="input" value={v} onChange={(e) => setV(e.target.value)}>
 *     <option value="">Any</option>
 *     <option value="mr">Mr.</option>
 *   </Select>
 */
export default function Select({
  value,
  onChange,
  children,
  className,
  disabled = false,
  name,
  placeholder,
  'aria-label': ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useRef(null);
  const listRef = useRef(null);
  const listboxId = useId();

  // Read the <option> children the caller already writes, so a call site keeps its markup.
  const options = useMemo(() => {
    const out = [];
    const walk = (nodes) => {
      for (const node of [].concat(nodes ?? [])) {
        if (!node || typeof node !== 'object') continue;
        if (Array.isArray(node)) { walk(node); continue; }
        if (node.type === 'option') {
          out.push({
            value: node.props.value ?? '',
            label: typeof node.props.children === 'string'
              ? node.props.children
              : [].concat(node.props.children ?? []).join(''),
            disabled: !!node.props.disabled,
          });
        } else if (node.props?.children) {
          // <optgroup> and fragments — flattened; the labels carry the grouping.
          walk(node.props.children);
        }
      }
    };
    walk(children);
    return out;
  }, [children]);

  const current = options.find((o) => String(o.value) === String(value ?? ''));
  // A first option with an empty value is the "nothing chosen" row every native select uses
  // as its prompt; show it as placeholder text rather than as a chosen value.
  const isPrompt = !current || current.value === '';
  const shown = current?.label || placeholder || '';

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Open on the row that is currently chosen, so the keyboard starts where the eye is.
  useEffect(() => {
    if (open) setActive(options.findIndex((o) => String(o.value) === String(value ?? '')));
  }, [open, options, value]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const commit = (opt) => {
    if (opt.disabled) return;
    onChange?.({ target: { value: opt.value, name } });
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => {
        let n = i;
        for (let k = 0; k < options.length; k += 1) {
          n = (n + step + options.length) % options.length;
          if (!options[n].disabled) return n;
        }
        return i;
      });
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) setOpen(true);
      else if (active >= 0) commit(options[active]);
      return;
    }
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className={cn(className, 'flex items-center justify-between gap-2 text-left')}
      >
        <span className={cn('min-w-0 flex-1 truncate', isPrompt && 'text-slate-400')}>{shown}</span>
        <ChevronDown size={15} className={cn('shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full min-w-[150px] max-w-[320px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg animate-scale-in">
          <ul id={listboxId} role="listbox" ref={listRef} className="max-h-[196px] overflow-auto overscroll-contain py-0.5">
            {options.map((opt, i) => {
              const chosen = String(opt.value) === String(value ?? '');
              return (
                <li key={`${opt.value}-${i}`}>
                  <button
                    type="button"
                    data-row={i}
                    role="option"
                    aria-selected={chosen}
                    disabled={opt.disabled}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => commit(opt)}
                    className={cn(
                      'flex w-full items-center gap-2 px-2.5 py-1 text-left text-[12.5px] leading-[18px] disabled:opacity-40',
                      i === active && !opt.disabled && 'bg-slate-100',
                      chosen ? 'font-medium text-slate-900' : 'text-slate-600'
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{opt.label || <span className="text-slate-400">—</span>}</span>
                    {chosen && <Check size={13} strokeWidth={2.75} className="shrink-0 text-brand-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
