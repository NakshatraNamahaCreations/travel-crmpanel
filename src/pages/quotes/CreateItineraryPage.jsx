import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, Hotel, Bus, CalendarDays, StickyNote, ScrollText, Check, Plus, ListChecks, ExternalLink } from 'lucide-react';
import { format, addDays } from 'date-fns';
import toast from 'react-hot-toast';
import { quotesApi } from '../../api/quotes.js';
import { destinationsApi } from '../../api/masterData.js';
import { company } from '../../config/company.js';
import { tripNo } from '../../lib/format.js';
import { groupHotelOptions } from '../../lib/pricing.js';
import InclusionExclusionEditor from './InclusionExclusionEditor.jsx';
import { bestSavedDay, fitsDay } from '../../lib/dayMatch.js';

// Every saved day from Settings › Destinations ("Kashmir › Srinagar to Gulmarg"), so a day
// of this quote can be filled from it instead of typed again.
const titleKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function loadDayLibrary() {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const r = await destinationsApi.list({ page, limit: 100 });
    all.push(...(r.data || []));
    if (page >= (r.meta?.totalPages || 1)) break;
  }
  const out = [];
  for (const dest of all) {
    (dest.itinerary || []).forEach((day, idx) => {
      if (!day.title && !day.description) return;
      out.push({ key: `${dest._id}:${idx}`, destId: String(dest._id), destName: dest.name, pos: idx, ...day, title: day.title || `Day ${idx + 1}` });
    });
  }
  return out;
}
const fromLibrary = (t) => ({
  title: t.title || '',
  subtitle: t.subtitle || '',
  description: t.description || '',
  included: [...(t.included || [])],
  extras: (t.extras || []).map((x) => ({ title: x.title, note: x.note || '' })),
});

const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// One section of the page: its own card, an icon tile, the title with a one-line summary of
// what is in it, and the open/close arrow on the right.
function Section({ icon: Icon, tone = 'brand', title, summary, badge, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const tones = {
    brand: 'bg-brand-50 text-brand-600 ring-brand-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    violet: 'bg-violet-50 text-violet-600 ring-violet-100',
    sky: 'bg-sky-50 text-sky-600 ring-sky-100',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  };
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-slate-50/70 ${open ? 'border-b border-slate-100' : ''}`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${tones[tone]}`}><Icon size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-[15px] font-bold text-slate-900">{title}</span>
            {badge != null && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{badge}</span>}
          </span>
          {summary && <span className="mt-0.5 block truncate text-xs text-slate-500">{summary}</span>}
        </span>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-5 py-5">{children}</div>}
    </section>
  );
}

// The usual things a day's plan covers; anything else is typed in.
const INCLUDED_PRESETS = ['Breakfast', 'Lunch', 'Dinner', 'Transfer', 'Sightseeing', 'Entry tickets', 'Guide', 'Activity'];

// "Included this day": tap the common ones, or type your own and press Enter. Printed under
// the day in the quotation PDF, the voucher and the WhatsApp / email messages.
function DayIncluded({ value, onChange }) {
  const [custom, setCustom] = useState('');
  const has = (s) => value.some((v) => v.toLowerCase() === s.toLowerCase());
  const toggle = (s) => onChange(has(s) ? value.filter((v) => v.toLowerCase() !== s.toLowerCase()) : [...value, s]);
  const addCustom = () => {
    const s = custom.trim();
    if (s && !has(s)) onChange([...value, s]);
    setCustom('');
  };
  const extras = value.filter((v) => !INCLUDED_PRESETS.some((p) => p.toLowerCase() === v.toLowerCase()));
  return (
    <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3">
      <label className="label mb-2">Included this day <span className="label-optional">tap to add</span></label>
      <div className="flex flex-wrap gap-1.5">
        {[...INCLUDED_PRESETS, ...extras].map((s) => {
          const on = has(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${on ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300'}`}
              aria-pressed={on}
            >
              {on ? <Check size={12} /> : <Plus size={12} />} {s}
            </button>
          );
        })}
        <input
          className="input h-[30px] w-48 rounded-full px-3 py-1 text-[12px]"
          placeholder="Other, e.g. Shikara ride ↵"
          value={custom}
          maxLength={60}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
          onBlur={addCustom}
        />
      </div>
    </div>
  );
}

// Sembark-style "Create Itinerary" step shown right after a quote is saved:
// day-wise schedule, inclusions/exclusions, notes and T&C on one page.
export default function CreateItineraryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: q, isLoading } = useQuery({ queryKey: ['quote', id], queryFn: () => quotesApi.get(id) });

  const [days, setDays] = useState([]);
  const [inclusions, setInclusions] = useState([]);
  const [exclusions, setExclusions] = useState([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const { data: library = [] } = useQuery({ queryKey: ['destination-day-library'], queryFn: loadDayLibrary, staleTime: 60_000 });
  const autoFilled = useRef(false);

  useEffect(() => {
    if (!q) return;
    const total = Math.max((q.nights || 0) + 1, q.days?.length || 0, 1);
    const byNo = new Map((q.days || []).map((d) => [d.dayNumber, d]));
    // Older quotes had the cab's name added as a line to every day's text; the PDF prints
    // transport on its own line now, so those lines are dropped here (and on the next save).
    const key = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const cab = new Set((q.packages || []).flatMap((p) => (p.transports || []).flatMap((t) => [
      t.serviceLocation, t.serviceType, [t.serviceType, t.startTime].filter(Boolean).join(' · '),
    ])).map(key).filter(Boolean));
    const clean = (text) => String(text || '').split('\n').filter((l) => !cab.has(key(l))).join('\n').trim();
    setDays(Array.from({ length: total }, (_, i) => {
      const d = byNo.get(i + 1) || {};
      const title = d.title && !/^day\s*\d+$/i.test(String(d.title).trim()) ? d.title : '';
      return { dayNumber: i + 1, title, subtitle: d.subtitle || '', description: clean(d.description), sightseeing: d.sightseeing || '', included: d.included || [], extras: d.extras || [] };
    }));
    setInclusions(q.inclusions || []);
    setExclusions(q.exclusions || []);
    setNotes(q.terms || '');
  }, [q]);

  // Blank days are filled once both have loaded: first the saved day that matches the route
  // picked for them in the quote ("srinagar to gulmarg" → the saved "Srinagar to Gulmarg"),
  // then the trip destination's own day-wise plan from Settings › Destinations (day 1 from its
  // day 1, the last day from its departure day). Days that already have text are left alone.
  useEffect(() => {
    if (autoFilled.current || !q || !library.length || !days.length) return;
    autoFilled.current = true;
    const pkg0 = (q.packages || [])[q.selectedPackageIndex || 0] || {};
    const routes = new Map();
    const add = (n, r) => { if (r) routes.set(n, [...(routes.get(n) || []), r]); };
    for (const t of pkg0.transports || []) for (const n of (t.days?.length ? t.days : [t.day || 1])) add(n, t.serviceLocation);
    for (const a of pkg0.activities || []) for (const n of (a.days?.length ? a.days : [1])) add(n, a.name);
    const tripOrder = (q.query?.destinations || []).map((d) => String(d?._id || d));
    const tripIds = new Set(tripOrder);
    const lib = [...library].sort((a, b) => (tripIds.has(b.destId) ? 1 : 0) - (tripIds.has(a.destId) ? 1 : 0));
    const used = new Set();
    let filled = 0;
    const next = days.map((d, i) => {
      if (d.title || String(d.description || '').trim()) return d;
      const m = bestSavedDay(routes.get(d.dayNumber) || [], lib, used, { first: i === 0, last: i === days.length - 1 });
      if (!m) return d;
      used.add(m.key);
      filled++;
      return { ...d, ...fromLibrary(m), autoDesc: String(m.description || '').trim() };
    });
    // The destination's plan: the first trip destination with a multi-day plan (e.g. Kashmir,
    // 6 days), else every trip destination's saved days in the trip's order.
    const daysOfDest = (did) => library.filter((t) => t.destId === did).sort((a, b) => a.pos - b.pos);
    let plan = [];
    for (const did of tripOrder) { const ds = daysOfDest(did); if (ds.length >= 2) { plan = ds; break; } }
    if (!plan.length) plan = tripOrder.flatMap(daysOfDest);
    const departure = plan.find((t) => !fitsDay(t.title, { first: true, last: false }));
    for (let i = 0; i < next.length; i++) {
      const d = next[i];
      if (d.title || String(d.description || '').trim()) continue;
      const first = i === 0, last = i === next.length - 1;
      const t = last && next.length > 1 && departure && !used.has(departure.key) ? departure : plan[i];
      if (!t || used.has(t.key) || !fitsDay(t.title, { first, last })) continue;
      used.add(t.key);
      filled++;
      next[i] = { ...d, ...fromLibrary(t), autoDesc: String(t.description || '').trim() };
    }
    if (filled) {
      setDays(next);
      toast.success(`${filled} day${filled === 1 ? '' : 's'} filled from your saved itinerary (Settings › Destinations) — check and save`);
    }
  }, [q, library, days]);

  if (isLoading) return <div className="py-20 text-center text-gray-400">Loading…</div>;
  if (!q) return <div className="py-20 text-center text-gray-500">Quote not found.</div>;

  const pkg = (q.packages || [])[q.selectedPackageIndex || 0] || {};
  const start = q.startDate ? new Date(q.startDate) : null;
  const setDay = (i, patch) => setDays((ds) => ds.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));

  // Saved days, the trip's own destinations first (they win when two share a title).
  const tripDestIds = new Set((q.query?.destinations || []).map((d) => String(d?._id || d)));
  const saved = [...library].sort((a, b) => (tripDestIds.has(b.destId) ? 1 : 0) - (tripDestIds.has(a.destId) ? 1 : 0));
  const savedGroups = [];
  for (const t of saved) {
    let g = savedGroups.find((x) => x.destId === t.destId);
    if (!g) savedGroups.push((g = { destId: t.destId, name: t.destName, days: [] }));
    g.days.push(t);
  }
  const uniqueTitles = [...new Set(saved.map((t) => t.title))];

  // Pick a saved day: fills title, sub-line, description, "Included" and "+" stops.
  const pickSaved = (i, key) => {
    const t = saved.find((x) => x.key === key);
    if (!t) return;
    const cur = days[i];
    const typed = String(cur.description || '').trim();
    if (typed && typed !== cur.autoDesc && typed !== String(t.description || '').trim()
      && !window.confirm(`Day ${cur.dayNumber} already has text. Replace it with "${t.title}"?`)) return;
    setDay(i, { ...fromLibrary(t), autoDesc: String(t.description || '').trim() });
  };
  // Fill every day from one saved plan ("Kashmir" 6 days): day 1 from its day 1, and so on.
  // An arrival day only goes on day 1 and a departure day only on the last day.
  const plans = savedGroups.filter((g) => g.days.length >= 2);
  const fillAll = (destId) => {
    const g = plans.find((x) => x.destId === destId);
    if (!g) return;
    const written = days.filter((d) => String(d.description || '').trim() && String(d.description || '').trim() !== d.autoDesc).length;
    if (written && !window.confirm(`${written} day${written === 1 ? ' has' : 's have'} text already. Replace all days with "${g.name}"?`)) return;
    const list = [...g.days].sort((a, b) => a.pos - b.pos);
    const departure = list.find((t) => !fitsDay(t.title, { first: true, last: false }));
    setDays((ds) => ds.map((d, i) => {
      const first = i === 0, last = i === ds.length - 1;
      let t = list[i];
      if (last && departure) t = departure;
      else if (t && !fitsDay(t.title, { first, last })) t = null;
      return t ? { ...d, ...fromLibrary(t), autoDesc: String(t.description || '').trim() } : { ...d, title: '', subtitle: '', description: '', included: [], extras: [], autoDesc: '' };
    }));
    toast.success(`Days filled from "${g.name}" — change any day below, then save`);
  };

  // Typing a title that matches a saved day fills that day's text — unless someone has
  // already written their own description for it.
  const setTitle = (i, title) => setDays((ds) => ds.map((d, idx) => {
    if (idx !== i) return d;
    const next = { ...d, title };
    const typed = String(d.description || '').trim();
    if (typed && typed !== d.autoDesc) return next;
    const k = titleKey(title);
    const m = k && saved.find((t) => titleKey(t.title) === k);
    return m ? { ...next, ...fromLibrary(m), title, autoDesc: String(m.description || '').trim() } : next;
  }));

  const save = async () => {
    setSaving(true);
    try {
      await quotesApi.update(id, {
        days: days.map(({ autoDesc, ...d }) => d),
        inclusions: inclusions.map((t) => t.trim()).filter(Boolean),
        exclusions: exclusions.map((t) => t.trim()).filter(Boolean),
        terms: notes,
        daysCustomized: true,
      });
      qc.invalidateQueries({ queryKey: ['quote', id] });
      qc.invalidateQueries({ queryKey: ['quote-full', id] });
      // The quotation preview caches the rendered document — drop it so the
      // edited itinerary shows immediately instead of the pre-save version.
      qc.invalidateQueries({ queryKey: ['quote-doc-html', id] });
      qc.invalidateQueries({ queryKey: ['quotes'] });
      toast.success('Itinerary details saved');
      // Back to the trip's quotes tab — like Sembark's flow.
      navigate(q.query?._id ? `/trips/${q.query._id}` : `/quotes/${id}`);
    } catch (e) { toast.error(e.message || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const tcSections = Array.isArray(company.termsAndConditions) ? company.termsAndConditions : [];
  const hotelGroups = (pkg.hotels || []).length ? groupHotelOptions(pkg.hotels) : [];
  const serviceCount = (pkg.transports || []).length + (pkg.activities || []).length;
  const filledDays = days.filter((d) => d.title || d.description).length;

  return (
    <div className="min-h-full bg-slate-50/70">
      <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-6 py-3 text-sm backdrop-blur">
        <button onClick={() => navigate(-1)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><ArrowLeft size={17} /></button>
        <span className="font-bold text-slate-900">Create Itinerary</span>
        <span className="text-slate-300">/</span>
        <span className="text-slate-500">Quote #{q.quoteNumber}</span>
        {q.query && <><span className="text-slate-300">/</span><Link to={`/trips/${q.query._id}`} className="text-slate-500 hover:text-slate-800">#{tripNo(q.query.queryNumber)}</Link></>}
      </div>

      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        {/* Day-wise Schedule — the main job of this page, so first and open */}
        <Section
          icon={CalendarDays}
          title="Day-wise Schedule"
          badge={`${days.length} day${days.length === 1 ? '' : 's'}`}
          summary={`${filledDays} of ${days.length} days written${start ? ` · ${format(start, 'd MMM yyyy')} → ${format(addDays(start, Math.max(days.length - 1, 0)), 'd MMM yyyy')}` : ''}`}
          defaultOpen
        >
          <datalist id="saved-day-titles">{uniqueTitles.map((t) => <option key={t} value={t} />)}</datalist>
          {plans.length > 0 && (
            <div className="mb-5 flex flex-col gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 sm:flex-row sm:items-center sm:gap-3">
              <div className="shrink-0">
                <p className="text-sm font-semibold text-brand-900">Fill all days from a saved itinerary</p>
                <p className="text-[11px] text-brand-700">Day 1 gets its day 1, and so on. The last day gets its departure day.</p>
              </div>
              <select className="input h-9 flex-1 py-1 text-sm" value="" onChange={(e) => fillAll(e.target.value)} aria-label="Fill all days from a saved itinerary">
                <option value="">Choose — e.g. Kashmir ({plans[0].days.length} days)…</option>
                {plans.map((g) => <option key={g.destId} value={g.destId}>{g.name} — {g.days.length} days</option>)}
              </select>
            </div>
          )}
          <ol className="relative space-y-5">
            {days.map((d, i) => {
              const dt = start ? addDays(start, i) : null;
              const done = !!(d.title || d.description);
              return (
                <li key={d.dayNumber} className="relative flex flex-col gap-2 sm:flex-row sm:gap-4">
                  {/* timeline rail */}
                  <div className="flex shrink-0 flex-col items-stretch sm:w-[88px] sm:items-center">
                    <div className={`flex w-full items-baseline gap-2 rounded-xl border px-3 py-2 sm:block sm:px-2 sm:py-2.5 sm:text-center ${done ? 'border-brand-200 bg-brand-50' : 'border-slate-200 bg-slate-50'}`}>
                      <p className={`text-[11px] font-bold uppercase tracking-wide ${done ? 'text-brand-700' : 'text-slate-500'}`}>Day {d.dayNumber}</p>
                      {dt ? <>
                        <p className="text-[15px] font-bold leading-tight text-slate-900 sm:mt-1">{format(dt, 'd MMM')}</p>
                        <p className="text-[11px] text-slate-500">{format(dt, 'EEE, yyyy')}</p>
                      </> : <p className="mt-1 text-[11px] text-slate-400">{ordinal(d.dayNumber)} day</p>}
                    </div>
                    {i < days.length - 1 && <div className="mt-2 hidden w-px flex-1 bg-slate-200 sm:block" />}
                  </div>

                  <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3 sm:p-4 shadow-[0_1px_0_rgba(15,23,42,0.03)]">
                    {savedGroups.length > 0 && (
                      <div className="mb-4 flex flex-col gap-1.5 rounded-lg border border-brand-100 bg-brand-50/50 p-2.5 sm:flex-row sm:items-center sm:gap-3">
                        <label htmlFor={`saved-${d.dayNumber}`} className="shrink-0 text-xs font-semibold text-brand-800">Pick from saved itinerary</label>
                        <select id={`saved-${d.dayNumber}`} className="input h-9 flex-1 py-1 text-sm" value="" onChange={(e) => pickSaved(i, e.target.value)}>
                          <option value="">Choose a day — e.g. Srinagar to Gulmarg…</option>
                          {savedGroups.map((g) => (
                            <optgroup key={g.destId} label={g.name}>
                              {g.days.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
                      <div className="space-y-3">
                        <div>
                          <label className="label">Title</label>
                          <input className="input" list="saved-day-titles" placeholder="e.g. Arrival in Srinagar" value={d.title} onChange={(e) => setTitle(i, e.target.value)} />
                          {d.subtitle && <p className="mt-1 truncate text-[11px] text-slate-500">{d.subtitle}</p>}
                          {d.extras?.length > 0 && <p className="mt-0.5 truncate text-[11px] text-slate-500">+ {d.extras.map((x) => x.title).join(' · ')}</p>}
                        </div>
                        <div>
                          <label className="label">Sightseeing <span className="label-optional">optional</span></label>
                          <input className="input" placeholder="e.g. Dal Lake, Mughal Gardens" value={d.sightseeing || ''} onChange={(e) => setDay(i, { sightseeing: e.target.value })} />
                        </div>
                      </div>
                      <div>
                        <label className="label">Description</label>
                        <textarea className="input min-h-[118px]" placeholder="What happens this day — pickup time, places, overnight stay…" value={d.description} onChange={(e) => setDay(i, { description: e.target.value })} />
                      </div>
                    </div>
                    <div className="mt-4">
                      <DayIncluded value={d.included || []} onChange={(included) => setDay(i, { included })} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Section>

        {/* Inclusion / Exclusion */}
        <Section
          icon={ListChecks}
          tone="emerald"
          title="Inclusions & Exclusions"
          summary={inclusions.length || exclusions.length
            ? `${inclusions.length} included · ${exclusions.length} excluded (custom for this quote)`
            : 'Using the default lists from Settings'}
        >
          <InclusionExclusionEditor
            embedded
            inclusions={inclusions}
            exclusions={exclusions}
            onChange={({ inclusions: inc, exclusions: exc }) => { setInclusions(inc); setExclusions(exc); }}
          />
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Hotels — read-only summary */}
          <Section icon={Hotel} tone="violet" title="Hotels" badge={hotelGroups.length || null} summary={hotelGroups.length ? hotelGroups.map(({ opts }) => opts[0]?.hotelName || 'Hotel').join(', ') : 'No hotels in this package'}>
            {hotelGroups.length ? (
              <div className="space-y-2">
                {hotelGroups.map(({ base, opts }, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-700">
                    {opts.map((o, k) => (
                      <p key={k}>
                        {k > 0 && <span className="mr-1 text-[11px] font-bold text-amber-600">OR</span>}
                        <b className="text-slate-900">{o.hotelName || 'Hotel'}</b>
                        <span className="text-slate-500"> · {o.roomType || '—'}{o.mealPlan ? ` · ${o.mealPlan}` : ''}</span>
                      </p>
                    ))}
                    <p className="mt-0.5 text-xs text-slate-400">Night {(base.nights || []).join(', ')}</p>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-slate-400">No hotels in this package.</p>}
            <Link to={`/quotes/${id}/edit#hotels`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">Edit hotels in the quote builder <ExternalLink size={12} /></Link>
          </Section>

          {/* Cabs / services — read-only summary */}
          <Section icon={Bus} tone="sky" title="Cabs & Services" badge={serviceCount || null} summary={serviceCount ? `${(pkg.transports || []).length} transport · ${(pkg.activities || []).length} activity` : 'No transports or activities'}>
            {serviceCount ? (
              <div className="space-y-2">
                {(pkg.transports || []).map((t, i) => (
                  <div key={`t${i}`} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm">
                    <span className="shrink-0 rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-sky-700">Day {(t.days || []).join(', ') || '—'}</span>
                    <b className="truncate text-slate-800">{t.serviceType || t.serviceLocation || 'Transport'}</b>
                  </div>
                ))}
                {(pkg.activities || []).map((a, i) => (
                  <div key={`a${i}`} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm">
                    <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-700">Day {(a.days || []).join(', ') || '—'}</span>
                    <b className="truncate text-slate-800">{[a.name, a.ticketType].filter(Boolean).join(' — ') || 'Activity'}</b>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-slate-400">No transports or activities in this package.</p>}
            <Link to={`/quotes/${id}/edit#transport`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">Edit services in the quote builder <ExternalLink size={12} /></Link>
          </Section>
        </div>

        {/* Important Notes */}
        <Section icon={StickyNote} tone="amber" title="Important Notes" summary={notes.trim() ? notes.trim().split('\n')[0] : 'Contact details, guidelines, things to carry…'}>
          <textarea className="input min-h-[120px]" placeholder="Any other information like contact details or guidelines…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Section>

        {/* Terms and Conditions */}
        <Section icon={ScrollText} tone="slate" title="Terms and Conditions" summary="Applied from your company settings (read-only here)">
          <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            {tcSections.length ? tcSections.map((s) => (
              <div key={s.heading} className="mb-3 last:mb-0">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-700">{s.heading}</p>
                {s.intro && <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.intro}</p>}
                {(s.table?.rows || []).map((r, k) => <p key={`t${k}`} className="mt-1 text-xs leading-relaxed text-slate-600">• <b>{r[0]}:</b> {r.slice(1).join(' — ')}</p>)}
                {(s.items || []).map((it, k) => <p key={k} className="mt-1 text-xs leading-relaxed text-slate-600">• {it}</p>)}
              </div>
            )) : <p className="text-xs text-slate-400">No terms set.</p>}
          </div>
          <Link to="/settings/terms-policies" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">Manage Terms &amp; Policies <ExternalLink size={12} /></Link>
        </Section>
      </div>

      <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-6 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <p className="mr-auto hidden text-xs text-slate-500 sm:block">{filledDays} of {days.length} days written</p>
          <button onClick={save} disabled={saving} className="btn-primary px-6">{saving ? 'Saving…' : 'Save Details'}</button>
          <button onClick={() => navigate(q.query?._id ? `/trips/${q.query._id}` : `/quotes/${id}`)} disabled={saving} className="btn-secondary">Cancel</button>
        </div>
      </div>
    </div>
  );
}
