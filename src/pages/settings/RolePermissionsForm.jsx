import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ShieldCheck, RotateCcw, Loader2, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { rolePermissionsApi } from '../../api/rolePermissions.js';
import { PERMISSION_MODULES, ACTION_LABELS } from '../../lib/permissions.js';
import Select from '../../components/form/Select.jsx';
import { cn } from '../../lib/cn.js';
import { capitalise } from '../../lib/format.js';

/**
 * What a role may do in THIS company.
 *
 * The lists shipped in code, so "sales" meant the same thing at every agency — one wanted its
 * sales staff raising invoices, another wanted operations kept away from master data, and
 * neither could say so. Set here, the list becomes the default every new user of that role
 * starts from; a per-user tick in the Add User dialog still overrides it for one person.
 */
export default function RolePermissionsForm({ onSaved, canEdit = true }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: rolePermissionsApi.get,
  });

  const roles = data?.roles || [];
  const [role, setRole] = useState('');
  const [granted, setGranted] = useState([]);

  // Load the chosen role's list. Re-runs when the saved data arrives so the first paint is not
  // an empty grid that fills in a moment later and looks like everything was switched off.
  useEffect(() => {
    if (!roles.length) return;
    const pick = role && roles.some((r) => r.role === role) ? role : roles[0].role;
    if (pick !== role) setRole(pick);
    setGranted(roles.find((r) => r.role === pick)?.permissions || []);
  }, [data, role, roles]);

  const current = roles.find((r) => r.role === role);
  // Admin and manager are shown for completeness but cannot be edited.
  const locked = !!current?.locked;
  const editable = canEdit && !locked;
  const base = current?.permissions || [];
  const dirty = JSON.stringify([...granted].sort()) !== JSON.stringify([...base].sort());

  const toggle = (key) =>
    setGranted((g) => (g.includes(key) ? g.filter((k) => k !== key) : [...g, key]));

  const save = useMutation({
    mutationFn: (permissions) => rolePermissionsApi.save(role, permissions),
    onSuccess: async () => {
      toast.success(`Saved what ${role} can do`);
      await refetch();
      onSaved?.();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
        <Loader2 size={15} className="animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[180px] flex-1">
          <label className="label">Role</label>
          <Select className="input" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
            {roles.map((r) => (
              <option key={r.role} value={r.role}>
                {capitalise(r.role)}{r.locked ? ' — all permissions' : r.customised ? ' — customised' : ''}
              </option>
            ))}
          </Select>
        </div>
        {current?.customised && editable && (
          <button
            type="button"
            onClick={() => save.mutate(null)}
            disabled={save.isPending}
            className="btn-secondary text-[13px]"
            title="Go back to the list this CRM ships with"
          >
            <RotateCcw size={14} /> Reset to default
          </button>
        )}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-slate-500">
        {locked
          ? <Lock size={14} className="mt-px shrink-0 text-slate-400" />
          : <ShieldCheck size={14} className="mt-px shrink-0 text-slate-400" />}
        <span>
          {locked ? (
            <>
              <b className="font-semibold text-slate-600">{capitalise(role)}</b>{' '}
              always has every permission and cannot be restricted.
              <span className="mt-0.5 block text-slate-400">
                This is what stops a company locking itself out of its own settings. To limit
                someone, give them one of the other roles instead — or adjust that one person in
                the Add&nbsp;User dialog.
              </span>
            </>
          ) : (
            <>
              Everyone with this role starts from these. A single person can still be given more
              or less in the Add&nbsp;User dialog.
            </>
          )}
        </span>
      </p>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
        {PERMISSION_MODULES.map((m) => (
          <div key={m.key} className="rounded-lg bg-slate-50 px-3 py-2">
            <div className="mb-1.5 text-xs font-semibold text-slate-600">{m.label}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {m.actions.map((a) => {
                const key = `${m.key}.${a}`;
                const checked = granted.includes(key);
                return (
                  <label
                    key={key}
                    className={cn('flex items-center gap-1.5 text-[13px]', editable ? 'cursor-pointer' : 'cursor-not-allowed')}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!editable}
                      onChange={() => toggle(key)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-50"
                    />
                    <span className={cn(!checked && 'text-slate-400 line-through')}>{ACTION_LABELS[a]}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {editable && (
        <div className="flex items-center justify-end gap-2 pt-1">
          {dirty && <span className="mr-auto text-xs text-slate-500">Unsaved changes</span>}
          <button type="button" onClick={() => setGranted(base)} disabled={!dirty} className="btn-secondary">
            Discard
          </button>
          <button
            type="button"
            onClick={() => save.mutate(granted)}
            disabled={!dirty || save.isPending}
            className="btn-primary"
          >
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
}
