import { SUBSCRIPTION_MODULES, MODULE_KEYS, resolveModules } from '../../config/modules.js';

// Checkbox grid for choosing which parts of the CRM a plan (or a single
// company's subscription) includes.
//
// `value` follows the stored contract: a non-array means "never configured",
// which resolves to everything; an array is taken literally, so unticking all
// seven really does mean no modules.
export default function ModulePicker({ value, onChange, hint }) {
  const selected = resolveModules(value);
  const allOn = selected.length === MODULE_KEYS.length;

  const toggle = (key) =>
    onChange(
      selected.includes(key)
        ? selected.filter((k) => k !== key)
        : MODULE_KEYS.filter((k) => selected.includes(k) || k === key)
    );

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="label mb-0">
          Modules included
          <span className="ml-1.5 font-normal text-slate-400">
            {selected.length}/{MODULE_KEYS.length}
          </span>
        </label>
        <button
          type="button"
          className="text-xs font-medium text-brand-600 hover:underline"
          onClick={() => onChange(allOn ? [] : [...MODULE_KEYS])}
        >
          {allOn ? 'Clear all' : 'Select all'}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-2">
        {SUBSCRIPTION_MODULES.map((m) => (
          <label key={m.key} className="flex cursor-pointer items-start gap-2 rounded-md p-1.5 hover:bg-slate-50">
            <input type="checkbox" className="mt-0.5" checked={selected.includes(m.key)} onChange={() => toggle(m.key)} />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-slate-800">{m.label}</span>
              <span className="block text-[11px] leading-tight text-slate-500">{m.description}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-slate-500">
        {hint || 'Unticked modules are hidden in the client’s app and refused by the API.'}
      </p>
    </div>
  );
}
