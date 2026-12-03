import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle, ArrowRight, Check, CheckCircle2, ClipboardList, Code2, Copy, FlaskConical,
  Globe, Info, KeyRound, Loader2, MousePointerClick, Plus, RotateCcw, Save, Settings2, Trash2, X,
} from 'lucide-react';
import { leadCaptureApi } from '../../api/leads.js';
import ChannelBadge from '../../components/leads/ChannelBadge.jsx';
import { useAuth } from '../../store/AuthContext.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { cn } from '../../lib/cn.js';

/* UTM capture setup — what the website records about a visit, where each value is saved, and
   the snippet that does the recording.
   Every control on this page edits local state only. Nothing reaches the server until
   "Save settings", because half-applied capture rules would mis-attribute live traffic.
   The tester and the install snippets are read-only and may be called as often as needed. */

// The house-recommended rule settings. The GET payload carries the tenant's *current* state,
// not the catalog defaults, so "Reset to recommended" needs them stated here.
const RECOMMENDED_RULES = {
  touchMode: 'both',
  retentionDays: 90,
  protectAdTouch: true,
  cleanValues: true,
  trackSubdomains: true,
  requireConsent: false,
  blogParam: 'ref',
};

// Catalog rows that are recommended OFF; everything else is recommended ON.
const RECOMMENDED_OFF = ['msclkid', 'li_fat_id', 'ga_client_id'];

// Sample visits so the tester is usable without typing a tagged URL by hand.
const SAMPLES = [
  {
    label: 'Instagram ad',
    url: 'https://yourtravelsite.com/maldives-packages?utm_source=ig&utm_medium=paid_social&utm_campaign=irs-meta-reels-maldives-202611&utm_content=reel-1&fbclid=IwZXh0bgNhZW0BMQABHZ',
    referrer: 'https://l.instagram.com/',
  },
  {
    label: 'Google ad',
    url: 'https://yourtravelsite.com/kashmir-tour-packages?utm_source=google&utm_medium=cpc&utm_campaign=irs-gads-kashmir-202611&utm_term=kashmir+honeymoon+package&gclid=Cj0KCQjw2pO7BhCbARIsAEwT',
    referrer: '',
  },
  {
    label: 'Google search (free)',
    url: 'https://yourtravelsite.com/blog/best-time-to-visit-maldives',
    referrer: 'https://www.google.com/',
  },
  {
    label: 'WhatsApp broadcast',
    url: 'https://yourtravelsite.com/dubai-offers?utm_source=whatsapp&utm_medium=broadcast&utm_campaign=irs-wa-dubai-diwali-202611',
    referrer: '',
  },
  {
    label: 'Partner link',
    url: 'https://yourtravelsite.com/kerala-backwaters?ref=blog-cta-inline&utm_source=traveldiaries&utm_medium=referral&utm_campaign=irs-partner-traveldiaries',
    referrer: 'https://traveldiaries.in/kerala-guide',
  },
  {
    label: 'No tags at all',
    url: 'https://yourtravelsite.com/contact',
    referrer: '',
  },
];

const POINT_STATUS = {
  ok: { label: 'Capturing', className: 'pill-success' },
  missing: { label: 'Not capturing', className: 'pill-warning' },
  excluded: { label: 'Excluded', className: 'pill-neutral' },
};

const errText = (e, fallback) => e?.response?.data?.message || e?.message || fallback;

/** Turns the saved settings into the editable draft this page works on. */
function toDraft(data) {
  const params = {};
  (data.groups || []).forEach((g) => {
    (g.params || []).forEach((p) => {
      params[p.key] = { field: p.field || '', enabled: !!p.enabled };
    });
  });
  return {
    enabled: !!data.enabled,
    siteHosts: [...(data.siteHosts || [])],
    touchMode: data.touchMode || 'both',
    retentionDays: Number(data.retentionDays) || 90,
    protectAdTouch: !!data.protectAdTouch,
    cleanValues: !!data.cleanValues,
    trackSubdomains: !!data.trackSubdomains,
    requireConsent: !!data.requireConsent,
    blogParam: data.blogParam || '',
    ignoreIps: [...(data.ignoreIps || [])],
    campaignPrefix: data.campaignPrefix || '',
    params,
    custom: (data.custom || []).map((c, i) => ({
      _uid: `saved-${i}`,
      key: c.key || '',
      label: c.label || '',
      field: c.field || '',
      enabled: c.enabled !== false,
    })),
  };
}

// _uid is a React key only — it must not count towards the dirty check.
const normalize = (d) =>
  JSON.stringify({ ...d, custom: d.custom.map(({ _uid, ...rest }) => rest) });

async function copyText(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error('Copy failed — your browser blocked clipboard access');
  }
}

/* ── small building blocks (plain components: no hooks are called conditionally) ─────────── */

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1',
        checked ? 'bg-brand-600' : 'bg-slate-300',
        disabled && 'cursor-not-allowed opacity-50'
      )}
    >
      <span
        className={cn(
          'inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-150',
          checked ? 'translate-x-[1.19rem]' : 'translate-x-[0.19rem]'
        )}
      />
    </button>
  );
}

function Section({ icon: Icon, n, title, hint, children, flush }) {
  return (
    <section className={cn('card', flush && 'card-flush')}>
      <div className={cn('flex items-start gap-3', flush ? 'p-4 pb-3' : 'mb-3')}>
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
          <Icon size={15} />
        </span>
        <div className="min-w-0">
          <h2 className="text-h4 font-bold text-slate-900">
            <span className="mr-1.5 text-slate-400">{n}.</span>
            {title}
          </h2>
          {hint ? <p className="mt-0.5 text-[13px] text-slate-500">{hint}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Chip editor for a list of short strings (hostnames, IP addresses). */
function TagList({ values, onChange, placeholder, disabled, inputMode }) {
  const [text, setText] = useState('');
  const add = () => {
    const parts = text
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !values.includes(s));
    if (parts.length) onChange([...values, ...parts]);
    setText('');
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {values.length ? (
          values.map((v) => (
            <span key={v} className="pill-neutral font-mono text-[11.5px]">
              {v}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(values.filter((x) => x !== v))}
                  className="ml-0.5 text-slate-400 hover:text-red-600"
                  aria-label={`Remove ${v}`}
                >
                  <X size={11} />
                </button>
              )}
            </span>
          ))
        ) : (
          <span className="text-xs italic text-slate-400">Nothing added yet.</span>
        )}
      </div>
      {!disabled && (
        <div className="mt-2 flex gap-2">
          <input
            className="input font-mono text-[12px]"
            value={text}
            inputMode={inputMode}
            placeholder={placeholder}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className="btn-secondary shrink-0" onClick={add} disabled={!text.trim()}>
            <Plus size={13} /> Add
          </button>
        </div>
      )}
    </div>
  );
}

/** One labelled rule row: explanation on the left, control on the right. */
function RuleRow({ title, hint, children, stacked }) {
  return (
    <div
      className={cn(
        'flex gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0',
        stacked ? 'flex-col' : 'flex-col sm:flex-row sm:items-center sm:justify-between'
      )}
    >
      <div className="min-w-0">
        <p className="text-[13.5px] font-semibold text-slate-900">{title}</p>
        {hint ? <p className="mt-0.5 text-xs leading-snug text-slate-500">{hint}</p> : null}
      </div>
      <div className={cn('shrink-0', stacked ? 'w-full' : 'sm:max-w-[18rem]')}>{children}</div>
    </div>
  );
}

function CodeBlock({ code, onCopy, copied, label }) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onCopy}
        className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/10 px-2 py-1 text-[11.5px] font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : `Copy ${label}`}
      </button>
      <pre className="max-h-96 overflow-auto rounded-lg bg-slate-900 p-4 pr-24 font-mono text-[11.5px] leading-relaxed text-slate-100">
        {code}
      </pre>
    </div>
  );
}

/* ── the page ───────────────────────────────────────────────────────────────────────────── */

export default function LeadCapturePage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can, hasRole } = useAuth();
  // Mirrors the server gate on PATCH /leads/capture.
  const canEdit = hasRole('owner') || can('leads.edit');

  const [draft, setDraft] = useState(null);
  const [stack, setStack] = useState(null);
  const [copied, setCopied] = useState(null);
  const [testUrl, setTestUrl] = useState(SAMPLES[0].url);
  const [testRef, setTestRef] = useState(SAMPLES[0].referrer);
  const [newRows, setNewRows] = useState(0);

  const settingsQ = useQuery({ queryKey: ['lead-capture'], queryFn: leadCaptureApi.get });
  const installQ = useQuery({ queryKey: ['lead-capture', 'install'], queryFn: leadCaptureApi.install });

  const dUrl = useDebounced(testUrl, 400);
  const dRef = useDebounced(testRef, 400);
  const testQ = useQuery({
    queryKey: ['lead-capture', 'test', dUrl, dRef],
    queryFn: () => leadCaptureApi.test({ url: dUrl.trim(), referrer: dRef.trim() }),
    enabled: !!dUrl.trim(),
    retry: false,
  });

  const saveMut = useMutation({
    mutationFn: (payload) => leadCaptureApi.update(payload),
    onSuccess: (data) => {
      qc.setQueryData(['lead-capture'], data);
      setDraft(toDraft(data));
      toast.success('Capture settings saved');
      // The snippet embeds the settings, so it has to be re-read after a save.
      qc.invalidateQueries({ queryKey: ['lead-capture', 'install'] });
      qc.invalidateQueries({ queryKey: ['lead-capture', 'test'] });
    },
    onError: (e) => toast.error(errText(e, 'Could not save the capture settings')),
  });

  const rotateMut = useMutation({
    mutationFn: leadCaptureApi.rotateToken,
    onSuccess: () => {
      toast.success('A new token has been issued — update the snippet on your website now');
      qc.invalidateQueries({ queryKey: ['lead-capture'] });
      qc.invalidateQueries({ queryKey: ['lead-capture', 'install'] });
    },
    onError: (e) => toast.error(errText(e, 'Could not rotate the token')),
  });

  const data = settingsQ.data;

  // Seed the draft once the settings land; later server pushes are folded in by the mutation.
  useEffect(() => {
    if (data && !draft) setDraft(toDraft(data));
  }, [data, draft]);

  // Default the install tab to the first stack the server offers.
  useEffect(() => {
    if (installQ.data?.stacks?.length && !stack) setStack(installQ.data.stacks[0].key);
  }, [installQ.data, stack]);

  const baseline = useMemo(() => (data ? toDraft(data) : null), [data]);
  const dirty = !!draft && !!baseline && normalize(draft) !== normalize(baseline);

  /* ── loading / error gates ───────────────────────────────────────────────────────────── */

  if (settingsQ.isLoading || (!draft && !settingsQ.error)) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 size={20} className="mr-2 animate-spin" /> Loading capture settings…
      </div>
    );
  }

  if (settingsQ.error) {
    return (
      <div className="page-container py-6">
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Could not load the capture settings.</p>
            <p className="mt-0.5">{errText(settingsQ.error, 'Please try again.')}</p>
            <button className="btn-secondary mt-3" onClick={() => settingsQ.refetch()}>
              <RotateCcw size={13} /> Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── draft helpers (plain functions — no hooks inside) ───────────────────────────────── */

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setParam = (key, patch) =>
    setDraft((d) => ({ ...d, params: { ...d.params, [key]: { ...d.params[key], ...patch } } }));
  const setCustom = (uid, patch) =>
    setDraft((d) => ({ ...d, custom: d.custom.map((c) => (c._uid === uid ? { ...c, ...patch } : c)) }));
  const addCustom = () => {
    const uid = `new-${newRows}`;
    setNewRows((n) => n + 1);
    setDraft((d) => ({ ...d, custom: [...d.custom, { _uid: uid, key: '', label: '', field: '', enabled: true }] }));
  };
  const removeCustom = (uid) =>
    setDraft((d) => ({ ...d, custom: d.custom.filter((c) => c._uid !== uid) }));

  const groups = data.groups || [];
  const points = data.capturePoints || [];
  const touchModes = data.touchModes || [];
  const retentionChoices = data.retentionChoices || [];

  const liveCount = Object.values(draft.params).filter((p) => p.enabled).length
    + draft.custom.filter((c) => c.enabled && c.key.trim()).length;
  const watched = points.filter((p) => p.status !== 'excluded');
  const okPoints = watched.filter((p) => p.status === 'ok').length;
  // Not part of the documented capture payload — shown only when the server includes it.
  const sourcePct = data.health?.pct ?? data.withSourcePct ?? null;
  const firstHost = draft.siteHosts[0] || 'your website';

  const onSave = () => {
    const custom = draft.custom
      .map((c) => ({ key: c.key.trim(), label: c.label.trim(), field: c.field.trim(), enabled: c.enabled }))
      .filter((c) => c.key);
    const blank = Object.entries(draft.params).find(([, p]) => p.enabled && !p.field.trim());
    if (blank) return toast.error(`"${blank[0]}" is on but has no attribution field`);
    if (custom.some((c) => !c.field)) return toast.error('Every custom parameter needs a field to save into');
    saveMut.mutate({
      enabled: draft.enabled,
      siteHosts: draft.siteHosts,
      touchMode: draft.touchMode,
      retentionDays: Number(draft.retentionDays),
      protectAdTouch: draft.protectAdTouch,
      cleanValues: draft.cleanValues,
      trackSubdomains: draft.trackSubdomains,
      requireConsent: draft.requireConsent,
      blogParam: draft.blogParam.trim(),
      ignoreIps: draft.ignoreIps,
      campaignPrefix: draft.campaignPrefix.trim(),
      params: Object.entries(draft.params).map(([key, p]) => ({ key, field: p.field.trim(), enabled: p.enabled })),
      custom,
    });
  };

  const onReset = async () => {
    const ok = await confirm({
      title: 'Reset to recommended?',
      message:
        'The capture rules and the on/off state of every standard parameter go back to what we recommend. Your own field mappings and custom parameters are left alone, and nothing is saved until you press "Save settings".',
      confirmLabel: 'Reset',
    });
    if (!ok) return;
    setDraft((d) => {
      const params = {};
      Object.entries(d.params).forEach(([key, p]) => {
        params[key] = { ...p, enabled: !RECOMMENDED_OFF.includes(key) };
      });
      return { ...d, ...RECOMMENDED_RULES, params };
    });
    toast.success('Recommended settings loaded — press Save settings to apply');
  };

  const onRotate = async () => {
    const ok = await confirm({
      title: 'Rotate the tracking token?',
      message:
        'Every website already using the old token stops sending visits and leads the moment you do this. You must paste the new snippet into every site before any further enquiry can be tracked.',
      confirmLabel: 'Rotate token',
    });
    if (ok) rotateMut.mutate();
  };

  const flash = (what, text) => {
    copyText(text, what);
    setCopied(what);
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 1600);
  };

  const install = installQ.data;
  const stacks = install?.stacks || [];
  const activeStack = stacks.find((s) => s.key === stack) || stacks[0] || null;
  const test = testQ.data;

  /* ── render ──────────────────────────────────────────────────────────────────────────── */

  return (
    <div className="page-container space-y-5 py-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-h1 text-slate-900">UTM capture setup</h1>
          <p className="mt-1 text-sm text-slate-500">
            Decide what your website remembers about a visit, where each value is saved, and paste the
            snippet that does the remembering.
          </p>
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-2">
            <button className="btn-secondary" onClick={onReset} disabled={saveMut.isPending}>
              <RotateCcw size={14} /> Reset to recommended
            </button>
            <button className="btn-primary" onClick={onSave} disabled={!dirty || saveMut.isPending}>
              {saveMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saveMut.isPending ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        )}
      </div>

      {!canEdit && (
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[13px] text-slate-600">
          <Info size={15} className="mt-0.5 shrink-0 text-slate-400" />
          You can read this setup but not change it. Ask an administrator for the
          &ldquo;Lead Sources, Tracking &amp; Assignment&rdquo; edit permission.
        </div>
      )}

      {/* Status strip */}
      <div className="card flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <Toggle
            checked={draft.enabled}
            disabled={!canEdit}
            onChange={(v) => set({ enabled: v })}
            label="Capture enabled"
          />
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-slate-900">
              {draft.enabled ? `Capture is ON for ${firstHost}` : `Capture is OFF for ${firstHost}`}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {draft.enabled
                ? 'Every visit is read for campaign tags and kept with the enquiry it leads to.'
                : 'New enquiries will have no source. Switch this on to start attributing leads again.'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:shrink-0 lg:text-right">
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-[17px] font-bold tabular-nums text-slate-900">{liveCount}</p>
            <p className="text-[11.5px] text-slate-500">fields captured</p>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-[17px] font-bold tabular-nums text-slate-900">
              {okPoints}
              <span className="text-slate-400">/{watched.length}</span>
            </p>
            <p className="text-[11.5px] text-slate-500">forms capturing</p>
          </div>
          {sourcePct != null && (
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[17px] font-bold tabular-nums text-slate-900">{sourcePct}%</p>
              <p className="text-[11.5px] text-slate-500">leads with a known source</p>
            </div>
          )}
        </div>
      </div>

      {/* 1 — What to capture */}
      <Section
        n={1}
        icon={ClipboardList}
        title="What to capture"
        hint="Each row is one value the tracking code looks for, and the attribution field it is saved into."
      >
        {groups.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
            No parameters are available to configure.
          </p>
        ) : (
          <div className="space-y-3">
            {groups.map((g) => {
              const rows = g.params || [];
              const on = rows.filter((p) => draft.params[p.key]?.enabled).length;
              const isClickGroup = g.key === 'click' || /click id/i.test(g.label || '');
              return (
                <div key={g.key} className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-slate-900">{g.label}</p>
                      {g.note ? <p className="text-xs text-slate-500">{g.note}</p> : null}
                    </div>
                    <span className="pill-neutral shrink-0 tabular-nums">
                      {on} of {rows.length} on
                    </span>
                  </div>

                  {isClickGroup && (
                    <div className="flex items-start gap-2 border-t border-amber-100 bg-amber-50/70 px-3 py-2 text-xs leading-snug text-amber-900">
                      <MousePointerClick size={13} className="mt-0.5 shrink-0" />
                      <span>
                        These are what let completed sales be reported back to Google and Meta, so the ad
                        platforms can find more people like the ones who actually bought.
                      </span>
                    </div>
                  )}

                  {rows.map((p) => {
                    const row = draft.params[p.key] || { field: '', enabled: false };
                    const names = [p.key, ...(p.aliases || [])].join(' / ');
                    return (
                      <div
                        key={p.key}
                        className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3"
                      >
                        <div className="flex items-start gap-2.5 sm:w-[44%]">
                          <div className="pt-0.5">
                            <Toggle
                              checked={row.enabled}
                              disabled={!canEdit}
                              onChange={(v) => setParam(p.key, { enabled: v })}
                              label={`Capture ${p.key}`}
                            />
                          </div>
                          <div className="min-w-0">
                            <code className="block break-all font-mono text-[12.5px] font-semibold text-slate-900">
                              {names}
                            </code>
                            <p className="text-xs leading-snug text-slate-500">
                              {p.label}
                              {p.derived && (
                                <span className="text-slate-400"> · recorded by the script, not read from the URL</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <ArrowRight size={14} className="hidden shrink-0 text-slate-300 sm:block" />

                        <div className="min-w-0 flex-1 pl-[3.1rem] sm:pl-0">
                          <input
                            className="input font-mono text-[12px]"
                            value={row.field}
                            disabled={!canEdit}
                            placeholder="attribution field"
                            aria-label={`Field for ${p.key}`}
                            onChange={(e) => setParam(p.key, { field: e.target.value })}
                          />
                          {p.example ? (
                            <p className="mt-1 truncate font-mono text-[11px] text-slate-400" title={p.example}>
                              e.g. {p.example}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Custom parameters */}
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-slate-900">Custom parameters</p>
                  <p className="text-xs text-slate-500">
                    Your own tags — partner codes, blog button ids, anything you add to a link yourself.
                  </p>
                </div>
                <span className="pill-neutral shrink-0 tabular-nums">
                  {draft.custom.filter((c) => c.enabled).length} of {draft.custom.length} on
                </span>
              </div>

              {draft.custom.length === 0 ? (
                <p className="border-t border-slate-100 px-3 py-4 text-center text-xs italic text-slate-400">
                  No custom parameters yet.
                </p>
              ) : (
                draft.custom.map((c) => (
                  <div
                    key={c._uid}
                    className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3"
                  >
                    <div className="flex items-start gap-2.5 sm:w-[44%]">
                      <div className="pt-1.5">
                        <Toggle
                          checked={c.enabled}
                          disabled={!canEdit}
                          onChange={(v) => setCustom(c._uid, { enabled: v })}
                          label={`Capture ${c.key || 'this parameter'}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <input
                          className="input font-mono text-[12px]"
                          value={c.key}
                          disabled={!canEdit}
                          placeholder="partner_code"
                          aria-label="Parameter name"
                          onChange={(e) => setCustom(c._uid, { key: e.target.value })}
                        />
                        <input
                          className="input text-[12px]"
                          value={c.label}
                          disabled={!canEdit}
                          placeholder="What it means, e.g. Partner code"
                          aria-label="Parameter description"
                          onChange={(e) => setCustom(c._uid, { label: e.target.value })}
                        />
                      </div>
                    </div>

                    <ArrowRight size={14} className="hidden shrink-0 text-slate-300 sm:block" />

                    <div className="flex min-w-0 flex-1 items-start gap-2 pl-[3.1rem] sm:pl-0">
                      <div className="min-w-0 flex-1">
                        <input
                          className="input font-mono text-[12px]"
                          value={c.field}
                          disabled={!canEdit}
                          placeholder="custom.partnerCode"
                          aria-label="Field to save into"
                          onChange={(e) => setCustom(c._uid, { field: e.target.value })}
                        />
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => removeCustom(c._uid)}
                          className="mt-1.5 shrink-0 text-slate-400 hover:text-red-600"
                          aria-label="Delete this parameter"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}

              {canEdit && (
                <div className="border-t border-slate-100 px-3 py-2.5">
                  <button type="button" className="btn-ghost text-brand-700" onClick={addCustom}>
                    <Plus size={13} /> Add parameter
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Section>

      {/* 2 — Which visit to save */}
      <Section
        n={2}
        icon={Globe}
        title="Which visit to save"
        hint="A guest usually visits several times before enquiring. Choose which of those visits the reports should credit."
      >
        {touchModes.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
            No options were returned by the server.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {touchModes.map((m) => {
              const active = draft.touchMode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => set({ touchMode: m.key })}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-all duration-150',
                    active ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-200/70' : 'border-slate-200 bg-white hover:border-slate-300',
                    !canEdit && 'cursor-not-allowed opacity-70'
                  )}
                >
                  <span className="flex items-start gap-2">
                    <span
                      className={cn(
                        'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                        active ? 'border-brand-600 bg-brand-600' : 'border-slate-300 bg-white'
                      )}
                    >
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-bold text-slate-900">{m.label}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-slate-500">{m.description}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Section>

      {/* 3 — Capture rules */}
      <Section n={3} icon={Settings2} title="Capture rules" hint="How long a visit is remembered, and what counts." flush>
        <div className="border-t border-slate-100">
          <RuleRow title="Remember a visitor for" hint="After this many days with no visit, the saved campaign tags are forgotten.">
            <select
              className="input"
              value={draft.retentionDays}
              disabled={!canEdit}
              onChange={(e) => set({ retentionDays: Number(e.target.value) })}
            >
              {(retentionChoices.length ? retentionChoices : [draft.retentionDays]).map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </RuleRow>

          <RuleRow
            title="Do not let a direct visit replace an ad"
            hint="Someone clicks an ad, then types your URL two days later — the ad keeps the credit it earned."
          >
            <div className="sm:text-right">
              <Toggle checked={draft.protectAdTouch} disabled={!canEdit} onChange={(v) => set({ protectAdTouch: v })} label="Protect ad touch" />
            </div>
          </RuleRow>

          <RuleRow
            title="Clean up values automatically"
            hint="Trims spaces and lowercases campaign tags, so IG and ig are not counted as two sources."
          >
            <div className="sm:text-right">
              <Toggle checked={draft.cleanValues} disabled={!canEdit} onChange={(v) => set({ cleanValues: v })} label="Clean values" />
            </div>
          </RuleRow>

          <RuleRow
            title="Track subdomains as one website"
            hint="A hop from blog.yoursite.com to www.yoursite.com is navigation inside your site, not a new referral."
          >
            <div className="sm:text-right">
              <Toggle checked={draft.trackSubdomains} disabled={!canEdit} onChange={(v) => set({ trackSubdomains: v })} label="Track subdomains" />
            </div>
          </RuleRow>

          <RuleRow
            title="Ask for cookie consent first — only for EU/UK visitors"
            hint="Nothing is recorded until the visitor accepts. Leave off if you do not serve EU or UK traffic: a consent gate nobody needs simply loses data."
          >
            <div className="sm:text-right">
              <Toggle checked={draft.requireConsent} disabled={!canEdit} onChange={(v) => set({ requireConsent: v })} label="Require consent" />
            </div>
          </RuleRow>

          <RuleRow
            stacked
            title="Your website addresses"
            hint="The hostnames you own. A visitor arriving from one of these is moving around inside your site."
          >
            <TagList
              values={draft.siteHosts}
              disabled={!canEdit}
              placeholder="yourtravelsite.com"
              onChange={(v) => set({ siteHosts: v })}
            />
          </RuleRow>

          <RuleRow
            stacked
            title="Ignore office and team visits"
            hint="Visits from these IP addresses are never recorded, so your own staff do not show up as leads."
          >
            <TagList
              values={draft.ignoreIps}
              disabled={!canEdit}
              inputMode="numeric"
              placeholder="49.207.1.1"
              onChange={(v) => set({ ignoreIps: v })}
            />
          </RuleRow>

          <RuleRow title="Blog call-to-action parameter" hint="Marks a click on a blog button, e.g. ?ref=blog-cta-inline">
            <input
              className="input font-mono text-[12px]"
              value={draft.blogParam}
              disabled={!canEdit}
              placeholder="ref"
              onChange={(e) => set({ blogParam: e.target.value })}
            />
          </RuleRow>

          <RuleRow title="Campaign name prefix" hint="Put in front of every campaign name this CRM generates for a tracking link.">
            <input
              className="input font-mono text-[12px]"
              value={draft.campaignPrefix}
              disabled={!canEdit}
              placeholder="irs"
              onChange={(e) => set({ campaignPrefix: e.target.value })}
            />
          </RuleRow>
        </div>
      </Section>

      {/* 4 — Where to capture */}
      <Section n={4} icon={CheckCircle2} title="Where to capture" hint="Every enquiry form we have seen, and whether the snippet is reaching it." flush>
        <div className="rt-wrap overflow-x-auto border-t border-slate-100">
          <table className="rt w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Form</th>
                <th className="px-4 py-2.5">Pages</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5 text-right">Leads (30 days)</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {points.length ? (
                points.map((p, i) => {
                  const s = POINT_STATUS[p.status] || POINT_STATUS.excluded;
                  return (
                    <tr key={`${p.formName}-${i}`}>
                      <td data-card="title" className="px-4 py-3 font-medium text-slate-800">
                        {p.formName || '—'}
                      </td>
                      <td data-th="Pages" className="px-4 py-3 text-slate-600">{p.pages || '—'}</td>
                      <td data-th="Type" className="px-4 py-3 text-slate-500">{p.type || '—'}</td>
                      <td data-th="Leads (30 days)" className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {p.leads30d ?? 0}
                      </td>
                      <td data-th="Status" className="px-4 py-3">
                        <span className={s.className}>{s.label}</span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No forms have been seen yet. Install the snippet below, then submit a test enquiry.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

      {/* 5 — Install */}
      <Section n={5} icon={Code2} title="Install on the website" hint="Paste this once per site, before the closing </body> tag.">
        {installQ.isLoading ? (
          <div className="flex items-center justify-center py-10 text-sm text-slate-500">
            <Loader2 size={18} className="mr-2 animate-spin" /> Building your snippet…
          </div>
        ) : installQ.error ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-800">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <div>
              {errText(installQ.error, 'Could not build the install snippet.')}
              <button className="btn-secondary ml-2" onClick={() => installQ.refetch()}>
                <RotateCcw size={12} /> Retry
              </button>
            </div>
          </div>
        ) : !activeStack ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
            No install snippets are available.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              {stacks.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStack(s.key)}
                  className={cn(
                    'shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors',
                    s.key === activeStack.key
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <CodeBlock
              code={activeStack.code || ''}
              label="snippet"
              copied={copied === 'snippet'}
              onCopy={() => flash('snippet', activeStack.code || '')}
            />

            {install.hiddenFields ? (
              <div>
                <p className="text-[13.5px] font-bold text-slate-900">Hidden fields for your enquiry form</p>
                <p className="mb-2 text-xs text-slate-500">
                  Add these inside every form — the script fills them in on page load, so the campaign tags
                  travel with the enquiry even when the visitor submits days later.
                </p>
                <CodeBlock
                  code={install.hiddenFields}
                  label="fields"
                  copied={copied === 'fields'}
                  onCopy={() => flash('fields', install.hiddenFields)}
                />
              </div>
            ) : null}

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900">
                    <KeyRound size={14} className="text-slate-400" /> Script address
                  </p>
                  <p className="mt-1 break-all font-mono text-[11.5px] text-slate-600">
                    {install.scriptUrl || '—'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    This address contains your tracking token. Anyone holding it can post visits to your
                    account, so rotate it if it leaks.
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {install.scriptUrl && (
                    <button
                      className="btn-secondary"
                      onClick={() => flash('address', install.scriptUrl)}
                    >
                      {copied === 'address' ? <Check size={13} /> : <Copy size={13} />} Copy
                    </button>
                  )}
                  {canEdit && (
                    <button className="btn-secondary text-red-600" onClick={onRotate} disabled={rotateMut.isPending}>
                      {rotateMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                      Rotate token
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Section>

      {/* 6 — Test it */}
      <Section
        n={6}
        icon={FlaskConical}
        title="Test it"
        hint="Paste a link a guest might land on and see exactly what would be stored. This runs the real classifier and saves nothing."
      >
        <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setTestUrl(s.url);
                setTestRef(s.referrer);
              }}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors',
                testUrl === s.url
                  ? 'border-brand-300 bg-brand-50 text-brand-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div>
            <label className="label">Landing page link</label>
            <input
              className="input font-mono text-[12px]"
              value={testUrl}
              placeholder="https://yoursite.com/page?utm_source=…"
              onChange={(e) => setTestUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="label">
              Came from <span className="label-optional">(referrer, optional)</span>
            </label>
            <input
              className="input font-mono text-[12px]"
              value={testRef}
              placeholder="https://l.instagram.com/"
              onChange={(e) => setTestRef(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4">
          {!dUrl.trim() ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
              Paste a link above, or pick one of the samples, to see what would be captured.
            </p>
          ) : testQ.isFetching && !test ? (
            <div className="flex items-center justify-center py-8 text-sm text-slate-500">
              <Loader2 size={18} className="mr-2 animate-spin" /> Checking this link…
            </div>
          ) : testQ.error ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-800">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              {errText(testQ.error, 'That link could not be tested.')}
            </div>
          ) : !test ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
              Nothing to show for this link.
            </p>
          ) : (
            <div className={cn('space-y-3 transition-opacity', testQ.isFetching && 'opacity-60')}>
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <ChannelBadge channel={test.channel} size="md" />
                <span className="text-[13px] text-slate-600">{test.because}</span>
                <span className={cn('ml-auto', test.tracked ? 'pill-success' : 'pill-warning')}>
                  {test.tracked ? 'Tracked' : 'Untracked'}
                </span>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Saved into</th>
                      <th className="px-3 py-2">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(test.stored || []).length ? (
                      test.stored.map((s, i) => (
                        <tr key={`${s.field}-${i}`} className="align-top">
                          <td className="px-3 py-2 font-mono text-[12px] font-semibold text-slate-800">
                            {s.field}
                            {s.from ? (
                              <span className="block font-sans text-[11px] font-normal text-slate-400">
                                from {s.from}
                              </span>
                            ) : null}
                          </td>
                          <td className="break-all px-3 py-2 font-mono text-[12px] text-slate-600">{s.value}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2} className="px-3 py-6 text-center text-slate-400">
                          This link carries no tags, so nothing would be stored for it.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {(test.skipped || []).length ? (
                <p className="text-xs leading-snug text-slate-400">
                  Not stored: {test.skipped.map((s) => `${s.from || s.field} (${s.why})`).join(' · ')}
                </p>
              ) : null}
            </div>
          )}
        </div>
      </Section>

      {/* Sticky save bar — a page this long must not hide the save button at the top. */}
      {canEdit && dirty && (
        <div className="sticky bottom-4 z-20 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-md backdrop-blur">
          <span className="text-[13px] font-medium text-slate-700">You have unsaved changes.</span>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => setDraft(toDraft(data))} disabled={saveMut.isPending}>
              Discard
            </button>
            <button className="btn-primary" onClick={onSave} disabled={saveMut.isPending}>
              {saveMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saveMut.isPending ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
