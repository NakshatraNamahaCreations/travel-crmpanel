import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, UserCheck, UserX, Trash2, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { usersApi } from '../../api/settings.js';
import { rolePermissionsApi } from '../../api/rolePermissions.js';
import RolePermissionsForm from './RolePermissionsForm.jsx';
import Select from '../../components/form/Select.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import ServiceShell from '../../components/services/ServiceShell.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Pagination, { rangeOf } from '../../components/ui/Pagination.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { cn } from '../../lib/cn.js';
import { capitalise } from '../../lib/format.js';
import { roleDefaultGranted } from '../../lib/permissions.js';
import PermissionSections from '../../components/PermissionSections.jsx';
import FilterDrawer, { countFilters } from '../../components/ui/FilterDrawer.jsx';

const ROLES = ['admin', 'manager', 'sales', 'operations', 'accounts', 'marketing', 'viewer'];
// 'viewer' is the read-only login: sees every page's data, cannot change anything.
const roleName = (r) => (r === 'viewer' ? 'Viewer (read only)' : capitalise(r));

const EMPTY_FILTERS = { role: '' };
const FILTER_FIELDS = [
  { key: 'role', label: 'Role', type: 'select', options: ROLES.map((r) => ({ value: r, label: roleName(r) })) },
];
const ROLE_BADGE = {
  admin: 'bg-purple-50 text-purple-700', manager: 'bg-blue-50 text-blue-700',
  sales: 'bg-green-50 text-green-700', operations: 'bg-amber-50 text-amber-700', accounts: 'bg-cyan-50 text-cyan-700', marketing: 'bg-pink-50 text-pink-700', viewer: 'bg-slate-100 text-slate-700',
};

function UserForm({ existing, onSaved }) {
  const isEdit = !!existing;
  const [showPw, setShowPw] = useState(false);
  const [f, setF] = useState({
    name: existing?.name || '', email: existing?.email || '', phone: existing?.phone || '',
    role: existing?.role || 'sales', password: '',
  });
  // Sparse map of explicit per-user overrides (only deviations from the role default).
  const [overrides, setOverrides] = useState(() => ({ ...(existing?.permissionOverrides || {}) }));
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target?.value ?? e }));

  // This company's own idea of what each role may do. Falls back to the built-in lists while
  // it loads, so the boxes are never blank.
  const { data: policy } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: rolePermissionsApi.get,
    staleTime: 60_000,
  });
  const saved = policy?.roles?.find((r) => r.role === f.role);
  const roleGrants = (key) =>
    (saved ? saved.permissions.includes(key) : roleDefaultGranted(f.role, key));

  // Picking a role shows that role's permissions straight away. Deviations recorded against
  // the PREVIOUS role are dropped: "edit hotels, unlike other sales staff" says nothing once
  // the person is operations, and leaving it behind silently grants or blocks against a list
  // nobody looked at.
  const pickRole = (e) => {
    const role = e.target?.value ?? e;
    setF((s) => ({ ...s, role }));
    setOverrides({});
  };

  const effective = (key) =>
    (overrides[key] !== undefined ? overrides[key] : roleGrants(key));
  const togglePerm = (key) => setOverrides((o) => {
    const next = { ...o };
    const cur = next[key] !== undefined ? next[key] : roleGrants(key);
    const val = !cur;
    // Back in step with the role: stop recording it, so the person follows the role from here.
    if (val === roleGrants(key)) delete next[key];
    else next[key] = val;
    return next;
  });

  // The section's "All pages" tick: every page in it on (or off) for this person.
  const setPerms = (keys, val) => setOverrides((o) => {
    const next = { ...o };
    for (const key of keys) {
      if (val === roleGrants(key)) delete next[key];
      else next[key] = val;
    }
    return next;
  });

  const mut = useMutation({
    mutationFn: () => {
      const payload = { name: f.name, phone: f.phone, role: f.role, permissionOverrides: overrides };
      if (f.password) payload.password = f.password;
      if (isEdit) return usersApi.update(existing._id, payload);
      return usersApi.create({ ...payload, email: f.email, password: f.password });
    },
    onSuccess: () => { toast.success(isEdit ? 'User updated' : 'User created'); onSaved(); },
    onError: (e) => toast.error(e.message),
  });

  const submit = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return toast.error('Name required');
    if (!isEdit && (!f.email.trim() || !f.password)) return toast.error('Email and password required');
    mut.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Name</label><input className="input" value={f.name} onChange={set('name')} /></div>
        <div><label className="label">Phone</label><input className="input" value={f.phone} onChange={set('phone')} /></div>
      </div>
      <div><label className="label">Email</label><input type="email" name="new-user-email" autoComplete="off" className="input" value={f.email} onChange={set('email')} disabled={isEdit} /></div>
      <div><label className="label">Role</label><Select className="input" value={f.role} onChange={pickRole} aria-label="Role">{ROLES.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}</Select></div>
      <div><label className="label">{isEdit ? 'Reset Password (optional)' : 'Password'}</label><div className="relative">
        <input type={showPw ? 'text' : 'password'} name="new-user-password" autoComplete="new-password" className="input pr-11" value={f.password} onChange={set('password')} placeholder={isEdit ? 'Leave blank to keep' : ''} />
        <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title={showPw ? 'Hide password' : 'Show password'} aria-label={showPw ? 'Hide password' : 'Show password'}>
          {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div></div>

      <div className="pt-1">
        <div className="mb-1 flex items-center justify-between">
          <label className="label mb-0">Permissions</label>
          {Object.keys(overrides).length > 0 && (
            <button type="button" onClick={() => setOverrides({})} className="text-xs font-medium text-brand-600 hover:underline">Reset to role defaults</button>
          )}
        </div>
        <p className="mb-2 text-xs text-slate-400">Unchecked = blocked for this user. Ticked boxes are what this role already allows; anything you change here applies to this person only.</p>
        <PermissionSections
          isChecked={effective}
          onToggle={togglePerm}
          setMany={setPerms}
          keyClass={(key) => overrides[key] !== undefined && 'font-semibold text-brand-700'}
        />
      </div>

      <div className="flex justify-end pt-2"><button className="btn-primary" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : isEdit ? 'Update User' : 'Create User'}</button></div>
    </form>
  );
}

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // user | 'new' | null
  const [showFilters, setShowFilters] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const debounced = useDebounced(search);
  const qc = useQueryClient();
  const { can, user: me } = useAuth();
  const confirm = useConfirm();

  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [debounced, filters]);
  const { data, isLoading } = useQuery({
    queryKey: ['users', debounced, filters, page],
    queryFn: () => usersApi.list({ search: debounced, page, limit: 20, ...(filters.role ? { role: filters.role } : {}) }),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, isActive }) => usersApi.setStatus(id, isActive),
    onSuccess: (_, v) => { toast.success(v.isActive ? 'User enabled' : 'User disabled'); refresh(); },
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });

  const delMut = useMutation({
    mutationFn: (id) => usersApi.remove(id),
    onSuccess: () => { toast.success('User deleted'); refresh(); },
    // The server refuses to delete a user who still owns trips/bookings and
    // explains why — surface that rather than a generic failure.
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });

  const askStatus = async (u) => {
    const enabling = u.isActive === false;
    const okay = await confirm({
      title: enabling ? `Enable ${u.name}?` : `Disable ${u.name}?`,
      message: enabling
        ? `${u.name} (${u.email}) will be able to log in again.`
        : `${u.name} (${u.email}) will be logged out and cannot log in until enabled again. Their trips and bookings stay as they are.`,
      confirmLabel: enabling ? 'Enable' : 'Disable',
      danger: !enabling,
    });
    if (okay) statusMut.mutate({ id: u._id, isActive: enabling });
  };

  const askDelete = async (u) => {
    const okToDelete = await confirm({
      title: `Delete ${u.name}?`,
      message: 'This permanently removes the account. Users who own trips or bookings cannot be deleted — disable them instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (okToDelete) delMut.mutate(u._id);
  };

  const columns = [
    { key: 'name', header: 'Name', render: (u) => (
      <div><div className="font-medium text-gray-900">{u.name}</div><div className="text-xs text-gray-400">{u.email}</div></div>
    ) },
    { key: 'role', header: 'Role', render: (u) => <span className={cn('rounded px-2 py-0.5 text-xs font-medium capitalize', ROLE_BADGE[u.role])}>{u.role === 'viewer' ? 'Viewer (read only)' : u.role}</span> },
    { key: 'team', header: 'Team', render: (u) => u.team?.name || '—' },
    { key: 'phone', header: 'Phone', render: (u) => u.phone || '—' },
    { key: 'status', header: 'Status', render: (u) => (
      <span className={cn('rounded px-2 py-0.5 text-xs', u.isActive === false ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700')}>
        {u.isActive === false ? 'Disabled' : 'Active'}
      </span>
    ) },
    { key: 'act', header: '', render: (u) => (
      <div className="flex gap-2">
        {can('users.edit') && <button onClick={() => setEditing(u)} className="text-gray-400 hover:text-brand-600" title="Edit"><Pencil size={15} /></button>}
        {u._id !== me?._id && (
          <button onClick={() => askStatus(u)} className="text-gray-400 hover:text-gray-700" title={u.isActive === false ? 'Enable' : 'Disable'}>
            {u.isActive === false ? <UserCheck size={15} /> : <UserX size={15} />}
          </button>
        )}
        {can('users.delete') && u._id !== me?._id && (
          <button onClick={() => askDelete(u)} className="text-gray-400 hover:text-red-600" title="Delete user">
            <Trash2 size={15} />
          </button>
        )}
      </div>
    ) },
  ];

  return (
    <ServiceShell title="Users & Teams" search={search} onSearch={setSearch} total={data?.meta?.total} {...rangeOf(data?.meta)} onRefresh={refresh}
      onFilterClick={() => setShowFilters(true)} filterCount={countFilters(filters)}
      actions={<>
        {can('users.edit') && <button onClick={() => setRolesOpen(true)} className="btn-secondary"><ShieldCheck size={16} /> Role Permissions</button>}
        {can('users.create') && <button onClick={() => setEditing('new')} className="btn-primary"><Plus size={16} /> Add User</button>}
      </>}>
      <DataTable columns={columns} rows={data?.data || []} loading={isLoading} emptyLabel="No users found." />
      <Pagination page={data?.meta?.page || 1} totalPages={data?.meta?.totalPages || 1} onChange={setPage} />
      <FilterDrawer open={showFilters} onClose={() => setShowFilters(false)} fields={FILTER_FIELDS} initial={filters} empty={EMPTY_FILTERS} onApply={setFilters} />
      <Modal open={rolesOpen} onClose={() => setRolesOpen(false)} title="Role Permissions" width="max-w-2xl">
        {rolesOpen && <RolePermissionsForm canEdit={can('users.edit')} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add User' : 'Edit User'} width="max-w-2xl">
        {editing && <UserForm existing={editing === 'new' ? null : editing} onSaved={() => { setEditing(null); refresh(); }} />}
      </Modal>
    </ServiceShell>
  );
}
