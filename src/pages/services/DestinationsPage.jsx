import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Eye, EyeOff, MapPin, CalendarDays, ScrollText, ArrowUp, ArrowDown, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { destinationsApi } from '../../api/masterData.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import ServiceShell from '../../components/services/ServiceShell.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { cn } from '../../lib/cn.js';
import FilterDrawer, { countFilters } from '../../components/ui/FilterDrawer.jsx';

const PAGE_SIZE = 20;

const EMPTY_FILTERS = { region: '' };
const FILTER_FIELDS = [
  { key: 'region', label: 'Region', type: 'text', placeholder: 'e.g. Maldives' },
];

const INCLUDED_PRESETS = ['Breakfast', 'Lunch', 'Dinner', 'Transfer', 'Sightseeing', 'Entry tickets', 'Guide', 'Activity'];
const POLICY_KINDS = [
  { key: 'terms', label: 'Terms & Conditions' },
  { key: 'cancellation', label: 'Cancellation Policy' },
  { key: 'payment', label: 'Payment Terms' },
  { key: 'refund', label: 'Refund Policy' },
  { key: 'other', label: 'Other' },
];
const TABS = [
  { key: 'details', label: 'Details', icon: MapPin },
  { key: 'itinerary', label: 'Itinerary', icon: CalendarDays },
  { key: 'policies', label: 'Terms & policies', icon: ScrollText },
];

function DestinationForm({ existing, onSaved }) {
  const isEdit = !!existing;
  const [tab, setTab] = useState('details');
  const [f, setF] = useState({
    name: existing?.name || '', country: existing?.country || 'India', region: existing?.region || '',
  });
  const [days, setDays] = useState(() => (existing?.itinerary || []).map((d) => ({ title: d.title || '', subtitle: d.subtitle || '', description: d.description || '', included: d.included || [], extras: (d.extras || []).map((x) => ({ title: x.title || '', note: x.note || '' })) })));
  const [policies, setPolicies] = useState(() => (existing?.policies || []).map((p) => ({
    kind: p.kind || 'other', title: p.title || '', body: p.body || '',
    showOn: { quotation: p.showOn?.quotation !== false, voucher: p.showOn?.voucher !== false },
  })));
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setDay = (i, patch) => setDays((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const moveDay = (i, by) => setDays((ds) => {
    const j = i + by;
    if (j < 0 || j >= ds.length) return ds;
    const next = [...ds];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const setPolicy = (i, patch) => setPolicies((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        name: f.name.trim(), country: f.country.trim(), region: f.region.trim(),
        itinerary: days, policies,
      };
      return isEdit ? destinationsApi.update(existing._id, payload) : destinationsApi.create(payload);
    },
    onSuccess: () => { toast.success(isEdit ? 'Destination updated' : 'Destination added'); onSaved(); },
    onError: (e) => toast.error(e?.response?.data?.message || e.message),
  });

  const submit = (e) => {
    e.preventDefault();
    if (!f.name.trim()) { setTab('details'); return toast.error('Name required'); }
    const half = policies.find((p) => (p.title.trim() && !p.body.trim()) || (!p.title.trim() && p.body.trim()));
    if (half) { setTab('policies'); return toast.error('Each policy needs a title and its text'); }
    mut.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        {TABS.map((t) => {
          const count = t.key === 'itinerary' ? days.length : t.key === 'policies' ? policies.length : 0;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition',
                tab === t.key ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
            >
              <t.icon size={15} /> {t.label}
              {count > 0 && <span className="rounded-full bg-brand-50 px-1.5 text-[11px] text-brand-700">{count}</span>}
            </button>
          );
        })}
      </div>

      {tab === 'details' && (
        <div className="space-y-3">
          <div><label className="label">Name</label><input className="input" value={f.name} onChange={set('name')} placeholder="e.g. Maafushi" autoFocus /></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="label">Region</label><input className="input" value={f.region} onChange={set('region')} placeholder="e.g. Maldives" /></div>
            <div><label className="label">Country</label><input className="input" value={f.country} onChange={set('country')} /></div>
          </div>
        </div>
      )}

      {tab === 'itinerary' && (
        <div className="space-y-3">
          <p className="rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2.5 text-[12.5px] text-slate-600">
            The day-wise plan for a trip to <b className="text-slate-800">{f.name || 'this destination'}</b>. Every new quote for this destination
            starts its itinerary from these days; the hotel transfers and activities in the quote are added under each day.
          </p>
          {days.map((d, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-lg bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">Day {i + 1}</span>
                <input className="input flex-1" value={d.title} onChange={(e) => setDay(i, { title: e.target.value })} placeholder={i === 0 ? 'e.g. Srinagar - Arrival & Gurdwara Darshan' : 'Title of the day, e.g. Srinagar to Sonamarg - Day Trip'} />
                <button type="button" onClick={() => moveDay(i, -1)} disabled={i === 0} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30" title="Move up"><ArrowUp size={15} /></button>
                <button type="button" onClick={() => moveDay(i, 1)} disabled={i === days.length - 1} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30" title="Move down"><ArrowDown size={15} /></button>
                <button type="button" onClick={() => setDays((ds) => ds.filter((_, j) => j !== i))} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Remove day"><Trash2 size={15} /></button>
              </div>
              <input
                className="input mb-2 text-[13px]"
                value={d.subtitle}
                onChange={(e) => setDay(i, { subtitle: e.target.value })}
                placeholder="Small line under the title, e.g. Pick-up: Srinagar Railway Station  /  Est. Travel Time: 2.5 hrs"
              />
              <textarea
                className="input min-h-[96px]"
                value={d.description}
                onChange={(e) => setDay(i, { description: e.target.value })}
                placeholder="What happens this day, e.g. Meet and greet on arrival, transfer to the hotel, check in and relax. Evening dinner and overnight stay."
              />
              <div className="mt-2 space-y-1.5">
                {d.extras.map((x, k) => (
                  <div key={k} className="flex items-start gap-2 rounded-lg bg-slate-50 p-2">
                    <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-brand-200 bg-white text-sm font-bold text-brand-600">+</span>
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <input className="input" value={x.title} onChange={(e) => setDay(i, { extras: d.extras.map((y, m) => (m === k ? { ...y, title: e.target.value } : y)) })} placeholder="Stop, e.g. Gurdwara Darshan - Srinagar" />
                      <input className="input" value={x.note} onChange={(e) => setDay(i, { extras: d.extras.map((y, m) => (m === k ? { ...y, note: e.target.value } : y)) })} placeholder="Note, e.g. Complimentary • Free of cost" />
                    </div>
                    <button type="button" onClick={() => setDay(i, { extras: d.extras.filter((_, m) => m !== k) })} className="mt-1 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Remove stop"><Trash2 size={14} /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setDay(i, { extras: [...d.extras, { title: '', note: '' }] })} className="text-xs font-semibold text-brand-600 hover:underline">
                  + Add a stop under this day
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="mr-1 self-center text-[11.5px] font-semibold text-slate-500">Included:</span>
                {INCLUDED_PRESETS.map((s) => {
                  const on = d.included.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDay(i, { included: on ? d.included.filter((x) => x !== s) : [...d.included, s] })}
                      className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium transition',
                        on ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500 hover:border-slate-300')}
                    >
                      {on && <Check size={11} className="-ml-0.5 mr-1 inline" />}{s}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <button type="button" className="btn-secondary w-full justify-center" onClick={() => setDays((ds) => [...ds, { title: '', subtitle: '', description: '', included: [], extras: [] }])}>
            <Plus size={15} /> Add Day {days.length + 1}
          </button>
        </div>
      )}

      {tab === 'policies' && (
        <div className="space-y-3">
          <p className="rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2.5 text-[12.5px] text-slate-600">
            Printed on quotations and vouchers for <b className="text-slate-800">{f.name || 'this destination'}</b>, after your company&apos;s
            Terms &amp; Policies. A policy here of the same type (e.g. Cancellation Policy) is printed <b>instead of</b> the company one, not twice.
          </p>
          {policies.map((p, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <select
                  className="input w-auto"
                  value={p.kind}
                  onChange={(e) => {
                    const kind = e.target.value;
                    const prev = POLICY_KINDS.find((k) => k.key === p.kind)?.label;
                    const label = POLICY_KINDS.find((k) => k.key === kind)?.label;
                    setPolicy(i, { kind, ...(!p.title.trim() || p.title === prev ? { title: kind === 'other' ? '' : label } : {}) });
                  }}
                >
                  {POLICY_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                </select>
                <input className="input min-w-[160px] flex-1" value={p.title} onChange={(e) => setPolicy(i, { title: e.target.value })} placeholder="Title, e.g. Maldives Cancellation Policy" />
                <button type="button" onClick={() => setPolicies((ps) => ps.filter((_, j) => j !== i))} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Remove policy"><Trash2 size={15} /></button>
              </div>
              <textarea
                className="input min-h-[110px]"
                value={p.body}
                onChange={(e) => setPolicy(i, { body: e.target.value })}
                placeholder={'One point per line.\ne.g. Resort cancellations 30 days or more before arrival: no charge'}
              />
              <div className="mt-2 flex flex-wrap gap-4 text-[12.5px] text-slate-600">
                <span className="font-semibold text-slate-500">Print on:</span>
                {[['quotation', 'Quotation'], ['voucher', 'Booking voucher']].map(([k, label]) => (
                  <label key={k} className="inline-flex items-center gap-1.5">
                    <input type="checkbox" checked={p.showOn[k]} onChange={(e) => setPolicy(i, { showOn: { ...p.showOn, [k]: e.target.checked } })} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn-secondary w-full justify-center"
            onClick={() => setPolicies((ps) => [...ps, { kind: 'terms', title: 'Terms & Conditions', body: '', showOn: { quotation: true, voucher: true } }])}
          >
            <Plus size={15} /> Add policy
          </button>
        </div>
      )}

      <div className="flex justify-end border-t border-slate-100 pt-3">
        <button className="btn-primary" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : isEdit ? 'Update' : 'Add Destination'}</button>
      </div>
    </form>
  );
}

export default function DestinationsPage() {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // destination | 'new' | null
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const debounced = useDebounced(search);
  const qc = useQueryClient();
  const confirm = useConfirm();

  useEffect(() => { setPage(1); }, [debounced, filters]);

  const { data, isLoading } = useQuery({
    queryKey: ['destinations-admin', debounced, page, filters],
    queryFn: () => destinationsApi.list({ search: debounced, page, limit: PAGE_SIZE, ...(filters.region?.trim() ? { region: filters.region.trim() } : {}) }),
    keepPreviousData: true,
  });

  const rows = data?.data || [];
  const meta = data?.meta;
  const total = meta?.total ?? 0;
  const rangeStart = total === 0 ? 0 : (meta?.page - 1) * meta?.limit + 1;
  const rangeEnd = Math.min(meta?.page * meta?.limit, total);

  const refresh = () => qc.invalidateQueries({ queryKey: ['destinations-admin'] });
  const toggleRow = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = (ids, allSelected) => setSelected(allSelected ? [] : ids);

  const statusMut = useMutation({
    mutationFn: ({ id, isActive }) => destinationsApi.update(id, { isActive }),
    onSuccess: () => { toast.success('Updated'); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (id) => destinationsApi.remove(id),
    onSuccess: () => { toast.success('Destination deleted'); setSelected([]); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const bulkDelMut = useMutation({
    mutationFn: (ids) => Promise.all(ids.map((id) => destinationsApi.remove(id))),
    onSuccess: (_r, ids) => { toast.success(`Deleted ${ids.length} destination${ids.length === 1 ? '' : 's'}`); setSelected([]); refresh(); },
    onError: (e) => toast.error(e.message),
  });

  const askDeleteOne = async (d) => {
    if (await confirm({ title: 'Delete destination?', message: `“${d.name}” will be permanently removed.`, confirmLabel: 'Delete', danger: true })) delMut.mutate(d._id);
  };
  const askDeleteSelected = async () => {
    if (await confirm({ title: `Delete ${selected.length} destination${selected.length === 1 ? '' : 's'}?`, message: 'The selected destinations will be permanently removed.', confirmLabel: 'Delete All', danger: true })) bulkDelMut.mutate(selected);
  };

  const columns = [
    { key: 'name', header: 'Name', render: (d) => <span className="font-medium text-gray-900">{d.name}</span> },
    { key: 'region', header: 'Region', render: (d) => <span className="text-gray-600">{d.region || '—'}</span> },
    { key: 'country', header: 'Country', render: (d) => <span className="text-gray-600">{d.country || '—'}</span> },
    { key: 'plan', header: 'Itinerary / Terms', render: (d) => (
      <button type="button" onClick={() => setEditing(d)} className="text-left text-xs text-slate-500 hover:text-brand-600">
        {d.itinerary?.length ? `${d.itinerary.length} day${d.itinerary.length === 1 ? '' : 's'}` : 'No itinerary'}
        {' · '}
        {d.policies?.length ? `${d.policies.length} polic${d.policies.length === 1 ? 'y' : 'ies'}` : 'No terms'}
      </button>
    ) },
    { key: 'status', header: 'Status', render: (d) => (
      <span className={cn('rounded px-2 py-0.5 text-xs', d.isActive === false ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700')}>
        {d.isActive === false ? 'Disabled' : 'Active'}
      </span>
    ) },
    { key: 'act', header: '', thClassName: 'w-24', render: (d) => (
      <div className="flex gap-2.5 text-slate-400">
        <button onClick={() => setEditing(d)} className="hover:text-brand-600" title="Edit"><Pencil size={15} /></button>
        <button onClick={() => statusMut.mutate({ id: d._id, isActive: d.isActive === false })} className="hover:text-gray-700" title={d.isActive === false ? 'Enable' : 'Disable'}>
          {d.isActive === false ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>
        <button onClick={() => askDeleteOne(d)} className="hover:text-red-600" title="Delete"><Trash2 size={15} /></button>
      </div>
    ) },
  ];

  return (
    <ServiceShell
      title="Destinations"
      search={search}
      onSearch={setSearch}
      total={total}
      rangeStart={rangeStart}
      rangeEnd={rangeEnd}
      onRefresh={refresh}
      onFilterClick={() => setShowFilters(true)}
      filterCount={countFilters(filters)}
      actions={
        <>
          {selected.length > 0 && (
            <button onClick={askDeleteSelected} disabled={bulkDelMut.isPending} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60">
              <Trash2 size={16} /> Delete ({selected.length})
            </button>
          )}
          <button onClick={() => setEditing('new')} className="btn-primary"><Plus size={16} /> Add Destination</button>
        </>
      }
    >
      <DataTable
        columns={columns}
        rows={rows}
        loading={isLoading}
        emptyLabel="No destinations found."
        selectable
        selectedIds={selected}
        onToggleRow={toggleRow}
        onToggleAll={toggleAll}
      />
      <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 1} onChange={setPage} />

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add Destination' : 'Edit Destination'} width="max-w-3xl">
        {editing && <DestinationForm existing={editing === 'new' ? null : editing} onSaved={() => { setEditing(null); refresh(); }} />}
      </Modal>
      <FilterDrawer open={showFilters} onClose={() => setShowFilters(false)} fields={FILTER_FIELDS} initial={filters} empty={EMPTY_FILTERS} onApply={setFilters} />
    </ServiceShell>
  );
}
