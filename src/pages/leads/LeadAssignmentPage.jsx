import { ClientPaged } from '../../components/ui/Pagination.jsx';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle, ArrowDown, ArrowUp, Check, Loader2, Plus, RefreshCw, Trash2, Zap,
} from 'lucide-react';
import { assignmentApi } from '../../api/leads.js';
import { LEAD_CHANNELS, channelMeta, UNASSIGNED_REASONS } from '../../config/leadChannels.js';
import ChannelBadge from '../../components/leads/ChannelBadge.jsx';
import { useAuth } from '../../store/AuthContext.jsx';
import { cn } from '../../lib/cn.js';
import { capitalise } from '../../lib/format.js';

const initials = (n) => String(n || '?').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
const AVATAR_COLORS = ['#1c5cab', '#2a78d6', '#1baf7a', '#eb6834', '#e87ba4', '#6250d6', '#0D1B3E'];
const colorFor = (id) => AVATAR_COLORS[(String(id || '').charCodeAt(0) || 0) % AVATAR_COLORS.length];

function Toggle({ on, onClick, disabled, small, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative shrink-0 rounded-full transition-colors disabled:opacity-50',
        small ? 'h-[19px] w-[34px]' : 'h-6 w-11',
        on ? 'bg-emerald-600' : 'bg-slate-300'
      )}
    >
      <span
        className={cn(
          'absolute top-[3px] rounded-full bg-white shadow transition-all',
          small ? 'h-[13px] w-[13px]' : 'h-[18px] w-[18px]',
          on ? (small ? 'left-[18px]' : 'left-[23px]') : 'left-[3px]'
        )}
      />
    </button>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div>
      <b className={cn('block text-[18px] font-semibold leading-none', tone || 'text-slate-900')}>{value}</b>
      <span className="text-[11.5px] text-slate-500">{label}</span>
    </div>
  );
}

export default function LeadAssignmentPage() {
  const qc = useQueryClient();
  const { can, hasRole } = useAuth();
  const canEdit = hasRole('owner') || can('leads.edit');

  const settingsQuery = useQuery({ queryKey: ['lead-assignment', 'settings'], queryFn: assignmentApi.settings });
  const rulesQuery = useQuery({ queryKey: ['lead-assignment', 'rules'], queryFn: assignmentApi.rules });
  const metaQuery = useQuery({ queryKey: ['lead-assignment', 'meta'], queryFn: assignmentApi.meta });
  const teamQuery = useQuery({ queryKey: ['lead-assignment', 'team'], queryFn: assignmentApi.team });
  const logQuery = useQuery({ queryKey: ['lead-assignment', 'log'], queryFn: () => assignmentApi.log({ limit: 200 }) });

  const settings = settingsQuery.data;
  const rules = rulesQuery.data || [];
  const meta = metaQuery.data;
  const team = teamQuery.data || [];

  // Simulator inputs. Defaults chosen to exercise a realistic path rather than an empty one,
  // so the panel shows a decision the moment the page opens.
  const [sim, setSim] = useState({
    channel: 'meta_ads', value: 85000, nights: 4, pax: 2,
    location: '', destination: '', time: 'now',
  });

  const simBody = {
    channel: sim.channel,
    value: Number(sim.value) || 0,
    nights: Number(sim.nights) || 0,
    pax: Number(sim.pax) || 0,
    location: sim.location || undefined,
    destination: sim.destination || undefined,
    // A fixed hour in India time (office hours are read in IST), so the test is the same
    // whatever the browser's clock: 11 PM after hours, 11 AM in office hours.
    at: sim.time === 'now' ? undefined
      : new Date(new Date().toISOString().slice(0, 10) + (sim.time === 'night' ? 'T23:00:00+05:30' : 'T11:00:00+05:30')).toISOString(),
  };

  const simQuery = useQuery({
    queryKey: ['lead-assignment', 'simulate', simBody],
    queryFn: () => assignmentApi.simulate(simBody),
    enabled: !!settings && !!rules.length,
  });

  const onError = (e) => toast.error(e.response?.data?.message || e.message || 'Something went wrong');
  const invalidate = () => qc.invalidateQueries({ queryKey: ['lead-assignment'] });

  const saveSettings = useMutation({
    mutationFn: (patch) => assignmentApi.updateSettings(patch),
    onSuccess: (data) => { qc.setQueryData(['lead-assignment', 'settings'], data); invalidate(); },
    onError,
  });

  const saveRule = useMutation({
    mutationFn: ({ id, patch }) => assignmentApi.updateRule(id, patch),
    onSuccess: () => { toast.success('Rule updated'); invalidate(); },
    onError,
  });

  const addRule = useMutation({
    mutationFn: (payload) => assignmentApi.createRule(payload),
    onSuccess: () => { toast.success('Rule added'); invalidate(); },
    onError,
  });

  const deleteRule = useMutation({
    mutationFn: (id) => assignmentApi.removeRule(id),
    onSuccess: () => { toast.success('Rule deleted'); invalidate(); },
    onError,
  });

  const reorder = useMutation({
    mutationFn: (ids) => assignmentApi.reorderRules(ids),
    onSuccess: () => invalidate(),
    onError,
  });

  const saveRep = useMutation({
    mutationFn: ({ userId, patch }) => assignmentApi.updateRep(userId, patch),
    onSuccess: (_d, vars) => {
      invalidate();
      const rep = team.find((r) => r._id === vars.userId);
      if (!rep || vars.quiet) return;
      const p = vars.patch;
      toast.success(
        p.accepts === false ? rep.name + ' will be skipped'
          : p.accepts === true ? rep.name + ' is available'
            : p.capacity !== undefined ? rep.name + ': limit ' + (p.capacity ? p.capacity + ' open leads' : 'removed (no limit)')
              : p.awayUntil !== undefined ? (p.awayUntil ? rep.name + ' is on leave' : rep.name + ' is back')
                : 'Saved for ' + rep.name
      );
    },
    onError,
  });

  const [newRuleOpen, setNewRuleOpen] = useState(false);

  // Keep the local sim channel valid if the channel list ever shrinks.
  useEffect(() => {
    if (!LEAD_CHANNELS.some((c) => c.key === sim.channel)) setSim((s) => ({ ...s, channel: 'direct' }));
  }, [sim.channel]);

  const move = (index, dir) => {
    const movable = rules.filter((r) => !r.isFallback);
    const target = index + dir;
    if (target < 0 || target >= movable.length) return;
    const next = [...movable];
    [next[index], next[target]] = [next[target], next[index]];
    reorder.mutate([...next, ...rules.filter((r) => r.isFallback)].map((r) => r._id));
  };

  const busy = saveSettings.isPending || saveRule.isPending || reorder.isPending;

  if (settingsQuery.isLoading) {
    return (
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading assignment settings…
        </div>
      </div>
    );
  }

  if (settingsQuery.error) {
    return (
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="card flex items-start gap-2 border-red-200 bg-red-50 text-[13px] text-red-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            {settingsQuery.error.response?.data?.message || settingsQuery.error.message}
            <button className="ml-2 underline" onClick={() => settingsQuery.refetch()}>Try again</button>
          </span>
        </div>
      </div>
    );
  }

  const sla = settings.sla;
  const movableRules = rules.filter((r) => !r.isFallback);

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      <div className="mb-5">
        <h1 className="text-h1 text-slate-900">Automatic lead assignment</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Every new lead goes to the right person within seconds, with nobody forwarding anything by hand.
        </p>
      </div>

      {!canEdit && (
        <div className="card mb-4 flex items-start gap-2 border-sky-200 bg-sky-50 text-[13px] text-sky-900">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>You can see how leads are routed, but changing it needs the Leads edit permission.</span>
        </div>
      )}

      {/* Master switch + today's numbers */}
      <div className="card flex flex-wrap items-center gap-4">
        <Toggle
          on={settings.autoAssign}
          disabled={!canEdit || busy}
          label="Automatic assignment"
          onClick={() => saveSettings.mutate({ autoAssign: !settings.autoAssign })}
        />
        <div className="min-w-0">
          <b className="block text-[13.5px] font-semibold text-slate-900">
            Automatic assignment is {settings.autoAssign ? 'ON' : 'OFF'}
          </b>
          <span className="text-[12px] text-slate-500">
            {settings.autoAssign
              ? 'New leads are routed using the rules below.'
              : 'Every new lead waits in the unassigned list until somebody notices it.'}
          </span>
        </div>
        <div className="ml-auto flex flex-wrap gap-6">
          <Stat label="Routed today" value={`${settings.stats.autoAssignedToday} / ${settings.stats.totalToday}`} />
          <Stat label="Avg first call" value={settings.stats.avgFirstCallMinutes === null ? '—' : settings.stats.avgFirstCallMinutes + ' min'} />
          <Stat label="Waiting for a person" value={settings.stats.awaitingPerson} tone={settings.stats.awaitingPerson ? 'text-amber-700' : undefined} />
          <Stat label="Past the call target" value={settings.stats.overdue} tone={settings.stats.overdue ? 'text-red-700' : undefined} />
        </div>
      </div>

      {/* Rules + simulator */}
      <div className="mt-5 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="card min-w-0">
          <div className="mb-3 flex flex-wrap items-start gap-3">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-slate-900">Routing rules</h2>
              <p className="text-[12px] text-slate-500">
                Checked top to bottom. The first rule that matches decides the lead, so the order matters.
              </p>
            </div>
            {canEdit && (
              <button className="btn-primary ml-auto" onClick={() => setNewRuleOpen((v) => !v)}>
                <Plus size={14} /> Add rule
              </button>
            )}
          </div>

          {newRuleOpen && canEdit && (
            <NewRuleForm
              meta={meta}
              pending={addRule.isPending}
              onCancel={() => setNewRuleOpen(false)}
              onSubmit={(payload) => addRule.mutate(payload, { onSuccess: () => setNewRuleOpen(false) })}
            />
          )}

          {rulesQuery.isLoading && <p className="py-6 text-center text-[13px] text-slate-400">Loading rules…</p>}
          {rulesQuery.error && (
            <p className="py-6 text-center text-[13px] text-red-600">
              {rulesQuery.error.response?.data?.message || rulesQuery.error.message}
            </p>
          )}
          {rulesQuery.data && !rules.length && (
            <p className="py-6 text-center text-[13px] text-slate-400">
              No rules yet. Add one above, or every lead falls to the catch-all.
            </p>
          )}

          <div className="space-y-2">
            {rules.map((r) => {
              const idx = movableRules.findIndex((m) => m._id === r._id);
              const hit = simQuery.data?.ruleId === r._id;
              return (
                <div
                  key={r._id}
                  className={cn(
                    'grid grid-cols-[28px_1fr_auto] items-center gap-3 rounded-xl border bg-white px-3.5 py-3',
                    r.isActive === false && 'opacity-50',
                    hit ? 'border-emerald-500 ring-[3px] ring-emerald-100' : 'border-slate-200'
                  )}
                >
                  <span className="grid h-[26px] w-[26px] place-items-center rounded-lg bg-slate-100 text-[12px] font-semibold text-slate-600">
                    {r.isFallback ? '∗' : (r.order ?? idx + 1)}
                  </span>

                  <div className="min-w-0">
                    <b className="block text-[13px] font-semibold text-slate-900">{r.label}</b>
                    <p className="mt-0.5 break-words text-[12px] leading-relaxed text-slate-600">{r.sentence}</p>
                    {r.slaMinutes && (
                      <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        Call within {r.slaMinutes} min
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-right">
                    <span className="text-[11px] text-slate-500">
                      <b className="block text-[13px] font-semibold text-slate-800">{r.hitsToday}</b>
                      today
                    </span>
                    {canEdit && !r.isFallback && (
                      <div className="flex flex-col gap-0.5">
                        <button
                          className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          disabled={idx <= 0 || reorder.isPending}
                          onClick={() => move(idx, -1)}
                          aria-label="Move up"
                        ><ArrowUp size={13} /></button>
                        <button
                          className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          disabled={idx < 0 || idx >= movableRules.length - 1 || reorder.isPending}
                          onClick={() => move(idx, 1)}
                          aria-label="Move down"
                        ><ArrowDown size={13} /></button>
                      </div>
                    )}
                    {canEdit && !r.isFallback && (
                      <>
                        <Toggle
                          small
                          on={r.isActive !== false}
                          disabled={busy}
                          label={'Rule ' + r.label}
                          onClick={() => saveRule.mutate({ id: r._id, patch: { isActive: r.isActive === false } })}
                        />
                        <button
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          onClick={() => {
                            if (window.confirm(`Delete "${r.label}"? Leads it would have caught fall through to the next rule.`)) {
                              deleteRule.mutate(r._id);
                            }
                          }}
                          aria-label="Delete rule"
                        ><Trash2 size={14} /></button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Simulator — runs the real engine, so what it shows is what would happen. */}
        <div className="card min-w-0">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold text-slate-900">Try it</h2>
            <p className="text-[12px] text-slate-500">A sample lead, run through the real rules</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="label">Came from</span>
              <select className="input" value={sim.channel} onChange={(e) => setSim((s) => ({ ...s, channel: e.target.value }))}>
                {LEAD_CHANNELS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Destination</span>
              <select className="input" value={sim.destination} onChange={(e) => setSim((s) => ({ ...s, destination: e.target.value }))}>
                <option value="">Any</option>
                {(meta?.destinations || []).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Expected value (&#8377;)</span>
              <input className="input" type="number" min="0" value={sim.value} onChange={(e) => setSim((s) => ({ ...s, value: e.target.value }))} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Guest city</span>
              <input className="input" value={sim.location} placeholder="e.g. Madurai" onChange={(e) => setSim((s) => ({ ...s, location: e.target.value }))} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Nights</span>
              <input className="input" type="number" min="0" value={sim.nights} onChange={(e) => setSim((s) => ({ ...s, nights: e.target.value }))} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Travellers</span>
              <input className="input" type="number" min="1" value={sim.pax} onChange={(e) => setSim((s) => ({ ...s, pax: e.target.value }))} />
            </label>
          </div>

          <label className="mt-3 flex items-center gap-2 text-[12.5px] text-slate-700">
            Arrives
            <select className="rounded border border-slate-200 px-1 py-0.5 text-[12.5px]" value={sim.time} onChange={(e) => setSim((s) => ({ ...s, time: e.target.value }))}>
              <option value="now">right now</option>
              <option value="day">at 11:00 AM India time (office hours)</option>
              <option value="night">at 11:00 PM India time (after hours)</option>
            </select>
          </label>

          <div className="mt-4 rounded-xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4">
            {simQuery.isLoading && (
              <div className="flex items-center text-[13px] text-slate-500">
                <Loader2 size={15} className="mr-2 animate-spin" /> Working it out…
              </div>
            )}
            {simQuery.error && (
              <p className="text-[13px] text-red-700">
                {simQuery.error.response?.data?.message || simQuery.error.message}
              </p>
            )}
            {simQuery.data && (
              <>
                {simQuery.data.assignee ? (
                  <div className="flex items-center gap-3">
                    <span
                      className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full text-[14px] font-semibold text-white"
                      style={{ background: colorFor(simQuery.data.assignee._id) }}
                    >{initials(simQuery.data.assignee.name)}</span>
                    <div className="min-w-0">
                      <span className="text-[11.5px] text-slate-500">This lead goes to</span>
                      <b className="block text-[16px] font-semibold text-slate-900">{simQuery.data.assignee.name}</b>
                      <span className="text-[12px] text-slate-500">
                        {simQuery.data.assignee.openLeads} of {simQuery.data.assignee.capacity || '∞'} open leads
                      </span>
                    </div>
                    <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                      <Zap size={11} /> in seconds
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                    <div>
                      <b className="block text-[14px] font-semibold text-slate-900">Nobody would get this lead</b>
                      <p className="text-[12.5px] text-slate-600">
                        {UNASSIGNED_REASONS[simQuery.data.unassignedReason] || 'It could not be routed.'}
                      </p>
                    </div>
                  </div>
                )}

                <ol className="mt-3 list-decimal space-y-1 pl-5 text-[12.5px] text-slate-700">
                  {simQuery.data.reasons.map((r, i) => <li key={i}>{r}</li>)}
                  {simQuery.data.assignee && sla.firstCallMinutes > 0 && (
                    <li>If not called in {simQuery.data.slaMinutes ?? sla.firstCallMinutes} minutes, it moves on.</li>
                  )}
                </ol>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Team availability */}
      <div className="card mt-5">
        <div className="mb-3 flex flex-wrap items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">Team and availability</h2>
            <p className="text-[12px] text-slate-500">
              Leads are shared among the sales users below. Admins and managers only get a lead when a rule names them or it is given to them by hand; open leads they still hold move to the sales team automatically every few minutes. Switch somebody off when they are on leave — they are skipped automatically and their limit is respected.
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 text-[11px]">
            {canEdit && team.length > 1 && (
              <AllLimits
                onApply={async (n) => {
                  for (const r of team) await saveRep.mutateAsync({ userId: r._id, patch: { capacity: n }, quiet: true });
                  toast.success(n ? 'Everyone can now hold ' + n + ' open leads' : 'Limit removed for everyone');
                }}
                busy={saveRep.isPending}
              />
            )}
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
              {team.filter((r) => r.available).length} available
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
              {team.filter((r) => !r.available).length} unavailable
            </span>
          </div>
        </div>

        {teamQuery.isLoading && <p className="py-6 text-center text-[13px] text-slate-400">Loading the team…</p>}
        {teamQuery.data && !team.length && (
          <p className="py-6 text-center text-[13px] text-slate-400">
            No users are in a role that works leads. Add a sales user under Settings → Users.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {team.map((r) => (
            <div key={r._id} className={cn('rounded-xl border border-slate-200 p-3.5', !r.available && 'bg-slate-50')}>
              <div className="flex items-center gap-2.5">
                <span
                  className={cn('grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white', !r.accepts && 'opacity-45')}
                  style={{ background: colorFor(r._id) }}
                >{initials(r.name)}</span>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13px] font-semibold leading-tight text-slate-900">{r.name}</b>
                  <small className="block truncate text-[11px] text-slate-500">
                    {r.team?.name ? r.team.name + ' · ' : ''}{capitalise(r.role)}
                  </small>
                </div>
                <Toggle
                  small
                  on={r.accepts}
                  disabled={!canEdit || saveRep.isPending}
                  label={'Availability for ' + r.name}
                  onClick={() => saveRep.mutate({ userId: r._id, patch: { accepts: !r.accepts } })}
                />
              </div>

              <div className="mt-2">
                {r.available ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <Check size={10} /> Available
                  </span>
                ) : (
                  <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    {r.blockedReason ? r.blockedReason.replace(/^is /, '') : 'Unavailable'}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex justify-between text-[11px] text-slate-500">
                <span>Open leads</span>
                <b className="font-semibold text-slate-800">{r.openLeads} / {r.capacity || '∞'}</b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100">
                <span
                  className="block h-full rounded-r"
                  style={{
                    width: Math.min(100, r.loadPct) + '%',
                    background: r.loadPct > 85 ? '#d03b3b' : r.loadPct > 65 ? '#eda100' : '#1baf7a',
                  }}
                />
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[10.5px] text-slate-500">
                <span>Today<b className="block text-[13px] font-semibold text-slate-800">{r.today}</b></span>
                <span>First call<b className="block text-[13px] font-semibold text-slate-800">{r.avgFirstCallMinutes === null ? '—' : r.avgFirstCallMinutes + 'm'}</b></span>
                <span>Converts<b className="block text-[13px] font-semibold text-slate-800">{r.conversionRate}%</b></span>
              </div>

              {canEdit && (
                <label className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-600">
                  Night shift
                  <Toggle
                    small
                    on={r.nightShift}
                    disabled={saveRep.isPending}
                    label={'Night shift for ' + r.name}
                    onClick={() => saveRep.mutate({ userId: r._id, patch: { nightShift: !r.nightShift } })}
                  />
                </label>
              )}
              {canEdit && <RepLimits rep={r} busy={saveRep.isPending} save={(patch) => saveRep.mutate({ userId: r._id, patch })} />}
            </div>
          ))}
        </div>
      </div>

      {/* SLA ladder + fairness */}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="card min-w-0">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold text-slate-900">If nobody calls the lead</h2>
            <p className="text-[12px] text-slate-500">So a lead does not go cold while everyone assumes somebody else has it</p>
          </div>

          <div className="space-y-2.5">
            <SlaRow
              badge={sla.firstCallMinutes + '\nmin'}
              title="Target for the first call"
              disabled={!canEdit}
              value={sla.firstCallMinutes}
              options={[5, 10, 15, 30, 60]}
              suffix="minutes"
              onChange={(v) => saveSettings.mutate({ sla: { firstCallMinutes: v } })}
              body="How long the assignee has before the lead counts as late."
            />
            <SlaRow
              badge={sla.reassignMinutes ? sla.reassignMinutes + '\nmin' : 'off'}
              tone="warn"
              title="Not called yet? Move it to the next person"
              disabled={!canEdit}
              value={sla.reassignMinutes}
              options={[0, 10, 15, 30, 60]}
              suffix="minutes"
              zeroLabel="Never move it on"
              onChange={(v) => saveSettings.mutate({ sla: { reassignMinutes: v } })}
              body="Reassigns to the least busy available person when nothing has been logged against the lead."
            />
            <SlaRow
              badge={sla.managerMinutes ? sla.managerMinutes + '\nmin' : 'off'}
              tone="bad"
              title="Still untouched? Tell a manager"
              disabled={!canEdit}
              value={sla.managerMinutes}
              options={[0, 30, 60, 120]}
              suffix="minutes"
              zeroLabel="Never escalate"
              onChange={(v) => saveSettings.mutate({ sla: { managerMinutes: v } })}
              body="Every admin and manager gets a notification naming the lead and who was sitting on it."
            />
            <div className="grid grid-cols-[46px_1fr] items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="grid h-[42px] w-[46px] place-items-center whitespace-pre rounded-lg bg-sky-50 text-center text-[11.5px] font-semibold leading-tight text-sky-800">
                {settings.hours.end}
              </span>
              <div className="min-w-0">
                <b className="text-[13px] font-semibold text-slate-900">After office hours</b>
                <p className="mt-0.5 text-[12px] text-slate-600">
                  Office hours are {settings.hours.start}&ndash;{settings.hours.end} India time; in hours night-shift staff are left out.{' '}
                  <select
                    className="rounded border border-slate-200 px-1 py-0.5 text-[12px]"
                    disabled={!canEdit}
                    value={settings.afterHours.mode === 'night_shift' ? 'night_shift' : 'assign_now'}
                    onChange={(e) => saveSettings.mutate({ afterHours: { mode: e.target.value } })}
                  >
                    <option value="night_shift">Send to the night shift</option>
                    <option value="assign_now">Assign now, call in the morning</option>
                  </select>
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="card min-w-0">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold text-slate-900">Fairness and the guest&rsquo;s experience</h2>
            <p className="text-[12px] text-slate-500">Rules that apply before and around the routing</p>
          </div>

          <div className="divide-y divide-slate-100">
            {[
              { key: 'ackEnabled', scope: 'root', label: 'Acknowledge the guest on WhatsApp', body: settings.ackTemplate ? `Sends the "${settings.ackTemplate.label || settings.ackTemplate.name}" template the moment the lead is assigned.` : 'No template found for this key — check WhatsApp → Message Templates.', on: settings.ackEnabled },
              { key: 'repeatToSameRep', scope: 'fairness', label: 'Returning guests go back to the same person', body: 'Continuity beats an even spread when somebody already knows the customer.', on: settings.fairness.repeatToSameRep },
              { key: 'explainSkips', scope: 'fairness', label: 'Record who was skipped and why', body: 'Keeps the assignment log answerable months later. Costs nothing but a few lines of text.', on: settings.fairness.explainSkips },
              { key: 'allowManualOverride', scope: 'fairness', label: 'Managers can reassign by hand', body: 'Even while automatic assignment is on.', on: settings.fairness.allowManualOverride },
            ].map((row) => (
              <div key={row.key} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <b className="block text-[13px] font-semibold text-slate-900">{row.label}</b>
                  <p className="mt-0.5 text-[12px] text-slate-600">{row.body}</p>
                </div>
                <Toggle
                  small
                  on={row.on}
                  disabled={!canEdit || busy}
                  label={row.label}
                  onClick={() => saveSettings.mutate(
                    row.scope === 'root' ? { [row.key]: !row.on } : { fairness: { [row.key]: !row.on } }
                  )}
                />
              </div>
            ))}

            <div className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <b className="block text-[13px] font-semibold text-slate-900">Merge a repeat enquiry</b>
                <p className="mt-0.5 text-[12px] text-slate-600">
                  The same phone number enquiring again inside this window updates the existing lead instead of
                  creating a second one — and the guest is not messaged twice.
                </p>
              </div>
              <select
                className="input w-auto shrink-0"
                disabled={!canEdit}
                value={settings.fairness.mergeDuplicateDays}
                onChange={(e) => saveSettings.mutate({ fairness: { mergeDuplicateDays: Number(e.target.value) } })}
              >
                <option value={0}>Never merge</option>
                {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
              </select>
            </div>
          </div>

          {settings.ackEnabled && settings.ackTemplate?.body && (
            <div className="mt-3 rounded-xl bg-[#ECE5DD] p-3.5">
              <div className="max-w-[360px] whitespace-pre-wrap rounded-xl rounded-bl-sm bg-[#E7FBEF] px-3 py-2.5 text-[12.5px] text-[#14381F]">
                {settings.ackTemplate.body}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Log */}
      <div className="card card-flush rt-wrap mt-5 overflow-x-auto">
        <div className="flex flex-wrap items-start gap-3 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">Assignment history</h2>
            <p className="text-[12px] text-slate-500">Every decision, with the reason it was made</p>
          </div>
          <button className="btn-secondary ml-auto" onClick={() => logQuery.refetch()} disabled={logQuery.isFetching}>
            <RefreshCw size={14} className={logQuery.isFetching ? 'animate-spin' : undefined} /> Refresh
          </button>
        </div>

        <ClientPaged rows={logQuery.data?.items || []}>{(pageRows) => (
        <table className="rt w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
              <th className="whitespace-nowrap px-4 py-2.5">When</th>
              <th className="whitespace-nowrap px-4 py-2.5">Lead</th>
              <th className="whitespace-nowrap px-4 py-2.5">Source</th>
              <th className="whitespace-nowrap px-4 py-2.5">Why</th>
              <th className="whitespace-nowrap px-4 py-2.5">Given to</th>
              <th className="whitespace-nowrap px-4 py-2.5">First call</th>
            </tr>
          </thead>
          <tbody>
            {logQuery.isLoading && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">Loading…</td></tr>}
            {logQuery.data && !logQuery.data.items.length && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                Nothing routed yet. Once automatic assignment is on, every decision lands here.
              </td></tr>
            )}
            {pageRows.map((l) => (
              <tr key={l._id} className="border-b border-slate-100 last:border-0">
                <td data-th="When" className="px-4 py-2.5 text-slate-500">
                  {new Date(l.at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' })}
                </td>
                <td data-card="title" className="px-4 py-2.5">
                  <b className="font-semibold text-slate-900">{l.query?.guest?.name || 'Deleted lead'}</b>
                  {l.query?.queryNumber && (
                    <div className="text-[11px] text-slate-500">#{String(l.query.queryNumber).padStart(4, '0')}</div>
                  )}
                </td>
                <td data-th="Source" className="px-4 py-2.5"><ChannelBadge channel={l.channel} /></td>
                <td data-th="Why" className="whitespace-normal px-4 py-2.5 text-slate-600">
                  {l.manual ? 'Assigned by hand' : l.assignedTo
                    ? <><span className="mr-1.5 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">Auto</span>{l.ruleLabel || ''}</>
                    : l.ruleLabel || UNASSIGNED_REASONS[l.unassignedReason] || '—'}
                  {l.escalations?.length > 0 && (
                    <span className="ml-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      escalated
                    </span>
                  )}
                </td>
                <td data-th="Given to" className="px-4 py-2.5 text-slate-700">
                  {l.assignedTo?.name || <span className="text-amber-700">Unassigned</span>}
                </td>
                <td data-th="First call" className="px-4 py-2.5">
                  {!l.firstCallLabel ? <span className="text-slate-300">—</span>
                    : l.overdue
                      ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">{l.firstCallLabel}</span>
                      : <span className="text-slate-500">{l.firstCallLabel}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}</ClientPaged>
      </div>
    </div>
  );
}

function SlaRow({ badge, tone, title, body, value, options, zeroLabel, suffix, onChange, disabled }) {
  const bg = tone === 'warn' ? 'bg-amber-50 text-amber-800' : tone === 'bad' ? 'bg-red-50 text-red-700' : 'bg-sky-50 text-sky-800';
  return (
    <div className="grid grid-cols-[46px_1fr] items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
      <span className={cn('grid h-[42px] w-[46px] place-items-center whitespace-pre rounded-lg text-center text-[11.5px] font-semibold leading-tight', bg)}>
        {badge}
      </span>
      <div className="min-w-0">
        <b className="text-[13px] font-semibold text-slate-900">{title}</b>
        <p className="mt-0.5 text-[12px] text-slate-600">
          {body}{' '}
          <select
            className="rounded border border-slate-200 px-1 py-0.5 text-[12px]"
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
          >
            {options.map((o) => (
              <option key={o} value={o}>{o === 0 ? zeroLabel || 'Off' : o + ' ' + suffix}</option>
            ))}
          </select>
        </p>
      </div>
    </div>
  );
}

/** Minimal rule builder: one condition, a target and a method. Enough to express the rules
 *  that matter without becoming a query designer — a rule nobody can read is a rule nobody
 *  will audit, and these decide who calls a paying customer. */
function NewRuleForm({ meta, onSubmit, onCancel, pending }) {
  const [label, setLabel] = useState('');
  const [field, setField] = useState('channel');
  const [op, setOp] = useState('eq');
  const [value, setValue] = useState('meta_ads');
  const [targetType, setTargetType] = useState('any');
  const [targetTeam, setTargetTeam] = useState('');
  const [targetUser, setTargetUser] = useState('');
  const [method, setMethod] = useState('least_busy');
  const [slaMinutes, setSlaMinutes] = useState('');

  const spec = (meta?.fields || []).find((f) => f.key === field);
  const ops = (meta?.ops || []).filter((o) => o.types.includes(spec?.type));

  // Keep the operator and value consistent whenever the field changes, so the form cannot be
  // submitted in a combination the server will reject.
  useEffect(() => {
    if (!ops.some((o) => o.key === op)) setOp(ops[0]?.key || 'eq');
    if (spec?.type === 'channel') setValue((v) => (LEAD_CHANNELS.some((c) => c.key === v) ? v : 'meta_ads'));
    else if (spec?.type === 'number') setValue((v) => (Number.isFinite(Number(v)) && v !== '' ? v : '50000'));
    else setValue('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field]);

  const optionsFor = () => {
    if (field === 'channel') return (meta?.channels || LEAD_CHANNELS).map((c) => [c.key, c.label]);
    if (field === 'source') return (meta?.sources || []).map((s) => [s._id, s.name]);
    if (field === 'destination') return (meta?.destinations || []).map((d) => [d._id, d.name]);
    if (field === 'tag') return (meta?.tags || []).map((t) => [t._id, t.name]);
    return null;
  };
  const choices = optionsFor();
  const needsValue = !['exists', 'blank'].includes(op);

  const submit = (e) => {
    e.preventDefault();
    if (!label.trim()) { toast.error('Give the rule a name so the log is readable'); return; }
    if (needsValue && (value === '' || value === null)) { toast.error('The condition needs a value'); return; }
    if (targetType === 'team' && !targetTeam) { toast.error('Pick a team'); return; }
    if (targetType === 'user' && !targetUser) { toast.error('Pick a person'); return; }
    onSubmit({
      label: label.trim(),
      match: 'all',
      conditions: [{ field, op, ...(needsValue ? { value } : {}) }],
      targetType,
      targetTeam: targetType === 'team' ? targetTeam : null,
      targetUsers: targetType === 'user' ? [targetUser] : [],
      method: targetType === 'user' ? 'direct' : method,
      slaMinutes: slaMinutes === '' ? null : Number(slaMinutes),
    });
  };

  return (
    <form onSubmit={submit} className="mb-3 rounded-xl border border-sky-200 bg-sky-50/60 p-3.5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="label">Rule name</span>
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Maldives enquiries to the senior team" />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="label">If</span>
          <select className="input" value={field} onChange={(e) => setField(e.target.value)}>
            {(meta?.fields || []).map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Condition</span>
          <select className="input" value={op} onChange={(e) => setOp(e.target.value)}>
            {ops.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
        </label>

        {needsValue && (
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="label">Value</span>
            {choices ? (
              <select className="input" value={value} onChange={(e) => setValue(e.target.value)}>
                <option value="">Choose…</option>
                {choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ) : (
              <input
                className="input"
                type={spec?.type === 'number' ? 'number' : 'text'}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={spec?.type === 'number' ? '50000' : 'Madurai'}
              />
            )}
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="label">Give it to</span>
          <select className="input" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
            <option value="any">Anyone in sales</option>
            <option value="team">A team</option>
            <option value="user">One person</option>
          </select>
        </label>

        {targetType === 'team' && (
          <label className="flex flex-col gap-1.5">
            <span className="label">Team</span>
            <select className="input" value={targetTeam} onChange={(e) => setTargetTeam(e.target.value)}>
              <option value="">Choose…</option>
              {(meta?.teams || []).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </label>
        )}
        {targetType === 'user' && (
          <label className="flex flex-col gap-1.5">
            <span className="label">Person</span>
            <select className="input" value={targetUser} onChange={(e) => setTargetUser(e.target.value)}>
              <option value="">Choose…</option>
              {(meta?.users || []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
            </select>
          </label>
        )}
        {targetType !== 'user' && (
          <label className="flex flex-col gap-1.5">
            <span className="label">Share it by</span>
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
              {(meta?.methods || []).filter((m) => m.key !== 'direct').map((m) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="label">
            Call target <span className="label-optional">optional</span>
          </span>
          <input
            className="input"
            type="number"
            min="1"
            placeholder="Use the global target"
            value={slaMinutes}
            onChange={(e) => setSlaMinutes(e.target.value)}
          />
        </label>
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add rule
        </button>
      </div>
      <p className="mt-2 text-[11.5px] text-slate-500">
        New rules go above the catch-all. Reorder them with the arrows once added.
      </p>
    </form>
  );
}

/** Most open leads a person holds at once (0 = no limit), and leave dates. */
function RepLimits({ rep, save, busy }) {
  const [cap, setCap] = useState(String(rep.capacity ?? 25));
  const [until, setUntil] = useState(rep.awayUntil ? String(rep.awayUntil).slice(0, 10) : '');
  const [why, setWhy] = useState(rep.awayReason || '');
  useEffect(() => { setCap(String(rep.capacity ?? 25)); }, [rep.capacity]);
  useEffect(() => { setUntil(rep.awayUntil ? String(rep.awayUntil).slice(0, 10) : ''); setWhy(rep.awayReason || ''); }, [rep.awayUntil, rep.awayReason]);
  const capN = Math.round(Number(cap));
  const capOk = cap !== '' && Number.isFinite(capN) && capN >= 0 && capN <= 500;
  const capDirty = capOk && capN !== (rep.capacity ?? 25);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2.5 text-[11.5px] text-slate-600">
      <div className="flex items-center justify-between gap-2">
        <span>Lead limit <small className="text-slate-400">(0 = no limit)</small></span>
        <span className="flex items-center gap-1">
          <input
            type="number" min="0" max="500" value={cap}
            onChange={(e) => setCap(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && capDirty) save({ capacity: capN }); }}
            className="input h-7 w-[64px] px-2 py-0 text-right text-[12px]"
            aria-label={'Lead limit for ' + rep.name}
          />
          {capDirty && <button type="button" disabled={busy} onClick={() => save({ capacity: capN })} className="btn-primary h-7 px-2 py-0 text-[11px]">Save</button>}
        </span>
      </div>
      {!capOk && cap !== '' && <p className="text-[11px] text-red-600">Enter a number from 0 to 500.</p>}
      <div>
        <div className="flex items-center justify-between gap-2">
          <span>On leave until</span>
          <input type="date" min={today} value={until} onChange={(e) => setUntil(e.target.value)} className="input h-7 w-[132px] px-2 py-0 text-[12px]" aria-label={'Leave until for ' + rep.name} />
        </div>
        {until && (
          <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Reason (optional)" maxLength={120} className="input mt-1.5 h-7 px-2 py-0 text-[12px]" />
        )}
        <div className="mt-1.5 flex justify-end gap-1.5">
          {rep.awayUntil && (
            <button type="button" disabled={busy} onClick={() => save({ awayUntil: null })} className="btn-secondary h-7 px-2 py-0 text-[11px]">Back now</button>
          )}
          {until && (until !== (rep.awayUntil ? String(rep.awayUntil).slice(0, 10) : '') || why !== (rep.awayReason || '')) && (
            <button type="button" disabled={busy} onClick={() => save({ awayUntil: until + 'T23:59:59', awayReason: why })} className="btn-primary h-7 px-2 py-0 text-[11px]">Save leave</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** One limit for every sales user at once. */
function AllLimits({ onApply, busy }) {
  const [v, setV] = useState('');
  const n = Math.round(Number(v));
  const okN = v !== '' && Number.isFinite(n) && n >= 0 && n <= 500;
  return (
    <span className="flex items-center gap-1 rounded-full bg-slate-50 py-0.5 pl-2.5 pr-1 text-slate-600">
      Limit for everyone
      <input type="number" min="0" max="500" value={v} onChange={(e) => setV(e.target.value)} placeholder="25" className="input h-6 w-[56px] px-1.5 py-0 text-right text-[11px]" aria-label="Lead limit for everyone" />
      <button type="button" disabled={!okN || busy} onClick={async () => { await onApply(n); setV(''); }} className="btn-primary h-6 px-2 py-0 text-[11px]">Apply</button>
    </span>
  );
}

