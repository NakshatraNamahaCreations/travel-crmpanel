import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Search } from 'lucide-react';
import { integrationsApi } from '../../api/integrations.js';
import { kindForSlug, GoogleAdsMark, MetaMark, SheetMark } from '../../components/leads/IntegrationLogo.jsx';
import { PageBar } from './NewIntegrationPage.jsx';

const errText = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';

// Hostnames the company enters in its Meta app (App Domains / Site URL).
const panelOrigin = window.location.origin;
const panelHost = window.location.hostname;
const apiHost = (() => {
  try { return new URL(import.meta.env.VITE_API_URL, window.location.origin).hostname; } catch { return panelHost; }
})();

const Hl = ({ children }) => <span className="rounded bg-amber-100 px-1 py-0.5 text-slate-900">{children}</span>;

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-[12px] text-slate-500">{hint}</p>}
    </div>
  );
}

function GoogleAbout() {
  return (
    <>
      <div className="flex gap-5">
        <GoogleAdsMark className="h-12 w-12 shrink-0" />
        <div>
          <h2 className="text-h2 text-slate-900">About Lead Form on Google Ads</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
            Lead forms help you generate leads by letting people submit their information in a form directly in your
            Google Ads, which you can bring directly into your CRM as new trips.
          </p>
          <a
            href="https://support.google.com/google-ads/answer/9423234"
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[13px] text-brand-700 underline"
          >
            Checkout official docs on Google Ads Lead Form and how to set them up <ExternalLink className="h-4 w-4" />
          </a>
          <p className="mt-4 text-[13px] font-semibold text-slate-900">How it works</p>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-slate-700">
            <li>Give this integration a name and click <b>Save Details</b>. You don't need any app or key from Google.</li>
            <li>The next screen shows a <Hl>Webhook URL</Hl> and a <Hl>Key</Hl>.</li>
            <li>In Google Ads open your campaign › <b>Assets › Lead forms</b> › edit the form › <b>Lead delivery › Webhook integration</b>, and paste both.</li>
            <li>Click <b>Send test data</b>, then <b>Save</b> the form. New leads now come into the CRM by themselves.</li>
          </ol>
        </div>
      </div>
      <div className="mt-7 flex gap-3.5 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="text-[13px] leading-relaxed">
          <p className="font-semibold">Not the Landing Page / Google Form Leads</p>
          <p className="mt-1.5">
            Google Ads provides a different way to capture leads from your Ads using an Ad Lead Form. These forms are
            different from your Landing Page forms or Google Forms.
          </p>
          <p className="mt-1">
            For your website or landing pages, use <Link to="/leads/capture" className="font-semibold underline">Lead Capture</Link> instead.
          </p>
        </div>
      </div>
    </>
  );
}

const FIELD_LABEL = {
  name: 'Name', phone: 'Phone', email: 'Email', destination: 'Destination', startDate: 'Travel date',
  nights: 'Nights', adults: 'Adults', children: 'Children', city: 'City', message: 'Message',
};

function SheetDetails({ form, set }) {
  const [preview, setPreview] = useState(null);
  const checkMut = useMutation({
    mutationFn: () => integrationsApi.sheetPreview(form.sheetUrl.trim()),
    onSuccess: (p) => { setPreview(p); set({ checked: form.sheetUrl.trim() }); },
    onError: (e) => { setPreview(null); set({ checked: '' }); toast.error(errText(e), { duration: 9000 }); },
  });
  const ok = preview && form.checked === form.sheetUrl.trim();
  const hasContact = ok && (preview.mappedFields.includes('phone') || preview.mappedFields.includes('email'));

  return (
    <>
      <div className="flex gap-5">
        <SheetMark className="h-12 w-12 shrink-0" />
        <div>
          <h2 className="text-h2 text-slate-900">Leads from a Google Sheet</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
            Paste the link of a Google Sheet, or of an Excel / CSV file on Google Drive. Every row becomes a lead, and rows added
            later (by your team, a Google Form, Zapier, a vendor…) come in by themselves within 5 minutes.
          </p>
          <p className="mt-4 text-[13px] font-semibold text-slate-900">Before you paste</p>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-slate-700">
            <li>Open the sheet › <b>Share</b> › General access: <Hl>Anyone with the link</Hl> › <b>Viewer</b> › <b>Copy link</b>.</li>
            <li>Row 1 holds the column names, e.g. <b>Name</b>, <b>Phone</b>, <b>Email</b>, <b>Destination</b>, <b>Travel date</b>, <b>Adults</b>, <b>Nights</b>.</li>
            <li>Leads are read from the first tab (or the tab open when you copied the link).</li>
          </ol>
        </div>
      </div>

      <div className="mt-7 space-y-3">
        <label className="label">Sheet or Drive link</label>
        <div className="flex flex-wrap gap-2">
          <input
            className="input min-w-[260px] flex-1 text-[13px]"
            value={form.sheetUrl}
            onChange={(e) => set({ sheetUrl: e.target.value })}
            placeholder="https://docs.google.com/spreadsheets/d/…/edit"
          />
          <button type="button" className="btn-secondary" disabled={!form.sheetUrl.trim() || checkMut.isPending} onClick={() => checkMut.mutate()}>
            {checkMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Check link
          </button>
        </div>

        {ok && (
          <div className={`rounded-xl border px-4 py-3 text-[13px] ${hasContact ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
            <p className="flex items-center gap-2 font-semibold">
              {hasContact ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              Found {preview.rowCount} row{preview.rowCount === 1 ? '' : 's'}
              {preview.withoutContact > 0 && <span className="font-normal">· {preview.withoutContact} without phone or email (skipped)</span>}
            </p>
            <p className="mt-1.5">
              Columns understood: {preview.mappedFields.length
                ? preview.mappedFields.map((f) => <b key={f} className="mr-1.5 inline-block">{FIELD_LABEL[f] || f}</b>)
                : <b>none</b>}
            </p>
            {!hasContact && <p className="mt-1">No <b>Phone</b> or <b>Email</b> column was found. Name one of the columns "Phone" or "Email".</p>}
            {preview.sample?.length > 0 && (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead><tr className="text-slate-500"><th className="pr-4 font-medium">Name</th><th className="pr-4 font-medium">Phone</th><th className="pr-4 font-medium">Email</th><th className="pr-4 font-medium">Destination</th></tr></thead>
                  <tbody>
                    {preview.sample.map((r, i) => (
                      <tr key={i} className="text-slate-800"><td className="pr-4">{r.name || '—'}</td><td className="pr-4">{r.phone || '—'}</td><td className="pr-4">{r.email || '—'}</td><td className="pr-4">{r.destination || '—'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {ok && preview.rowCount > 0 && (
          <div className="space-y-2 rounded-xl border border-slate-200 px-4 py-3 text-[13px]">
            <p className="font-semibold text-slate-900">Rows already in the sheet</p>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="radio" className="mt-0.5" checked={form.importExisting} onChange={() => set({ importExisting: true })} />
              <span>Import all {preview.rowCount} now, and new rows from then on</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="radio" className="mt-0.5" checked={!form.importExisting} onChange={() => set({ importExisting: false })} />
              <span>Skip them: only rows added from now on become leads <span className="text-slate-500">(they are already in the CRM)</span></span>
            </label>
          </div>
        )}
      </div>
    </>
  );
}

function MetaAppDetails({ form, set }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <div className="flex items-center gap-4">
          <MetaMark className="h-12 w-12" />
          <h2 className="text-h2 text-slate-900">Meta App Details</h2>
        </div>
        <p className="mt-2 text-[13px] text-slate-700">Do these steps once in your Meta (Facebook) account:</p>
        <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-[13px] leading-relaxed text-slate-700">
          <li>
            Open{' '}
            <a className="text-brand-700 hover:underline" href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">
              developers.facebook.com
            </a>{' '}
            and click <Hl>Get Started</Hl> to register as a developer with the Facebook account that manages your Page.
          </li>
          <li>
            If you don't have a business portfolio yet, create one at{' '}
            <a className="text-brand-700 hover:underline" href="https://business.facebook.com/overview" target="_blank" rel="noreferrer">
              business.facebook.com
            </a>
            . Then go to <b>Settings › Accounts › Pages</b> and add your Facebook Page (and Instagram account, if you run Instagram ads).
          </li>
          <li>Back on developers.facebook.com, click <Hl>Create App</Hl>. Select <b>Other</b> as the use case and click <Hl>Next</Hl>.</li>
          <li>Select <b>Business</b> as the app type, give it a name (e.g. "My Company CRM"), choose your business portfolio and create it.</li>
          <li>
            In the app open <b>App settings › Basic</b> and fill in:
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li><b>App Domains:</b> <Hl>{panelHost}</Hl> and <Hl>{apiHost}</Hl></li>
              <li><b>Privacy Policy URL:</b> your website's privacy policy page</li>
              <li>At the bottom click <b>Add platform › Website</b> and enter Site URL <Hl>{panelOrigin}/</Hl></li>
            </ul>
            Click <Hl>Save changes</Hl>.
          </li>
          <li>On the same page copy the <Hl>App ID</Hl>. Next to <b>App Secret</b> click <b>Show</b> and copy it. Keep the secret private.</li>
          <li>Paste both here and click <b>Save Details</b>. The next screen shows the last steps (Facebook Login and connecting your Pages).</li>
        </ol>
      </div>
      <div className="space-y-5">
        <p className="text-[13px] leading-relaxed text-slate-700">
          From the Meta Developer App Dashboard, click on <b>Settings &gt; Basic</b>. Copy the <Hl>App ID</Hl> and <Hl>App Secret</Hl> and
          paste them in the following required fields.
        </p>
        <Field label="App ID">
          <input className="input text-[13px]" value={form.appId} onChange={(e) => set({ appId: e.target.value.trim() })} placeholder="e.g. 1311141115111151" inputMode="numeric" />
        </Field>
        <Field label="App secret">
          <input
            className="input font-mono text-[13px]"
            type="password"
            autoComplete="off"
            value={form.appSecret}
            onChange={(e) => set({ appSecret: e.target.value.trim() })}
            placeholder="e.g. dd1dd3dddd123123dd4ddd12312322dd"
          />
        </Field>
      </div>
    </div>
  );
}

export default function CreateIntegrationPage() {
  const { kind: slug } = useParams();
  const kind = kindForSlug(slug);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: kind?.defaultName || '',
    description: kind?.defaultDescription || '',
    appId: '',
    appSecret: '',
    sheetUrl: '',
    checked: '',
    importExisting: true,
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const createMut = useMutation({
    mutationFn: () => integrationsApi.create({
      type: kind.type,
      name: form.name.trim(),
      description: form.description.trim(),
      ...(kind.type === 'meta' ? { meta: { appId: form.appId, appSecret: form.appSecret } } : {}),
      ...(kind.type === 'google_sheet' ? { sheet: { url: form.sheetUrl.trim(), importExisting: form.importExisting } } : {}),
    }),
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['integrations'] });
      if (row.type === 'google_sheet') {
        const f = row.firstSync || {};
        if (f.error) toast.error(f.error, { duration: 8000 });
        else toast.success(f.created || f.merged ? `Sheet linked: ${f.created} new lead${f.created === 1 ? '' : 's'}${f.merged ? `, ${f.merged} merged` : ''}` : 'Sheet linked: new rows will come in automatically');
        navigate(`/leads/integrations/${row._id}?tab=${f.created ? 'leads' : 'setup'}`, { replace: true });
        return;
      }
      toast.success('Integration saved — finish the setup');
      navigate(`/leads/integrations/${row._id}?tab=setup`, { replace: true });
    },
    onError: (e) => toast.error(errText(e)),
  });

  if (!kind) return <Navigate to="/leads/integrations/new" replace />;

  const missing = !form.name.trim()
    || (kind.type === 'meta' && (!form.appId || !form.appSecret))
    || (kind.type === 'google_sheet' && (!form.sheetUrl.trim() || form.checked !== form.sheetUrl.trim()));
  const isMeta = kind.type === 'meta';

  const details = (
    <>
      <Field label="Name">
        <input className="input text-[13px]" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. My Integration, Marketing Site" />
      </Field>
      <Field label="Description" hint="Some description or overview of your integration">
        <input
          className="input text-[13px]"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="e.g. Automate enquiry creation by bringing leads from our marketing site into the CRM."
        />
      </Field>
    </>
  );

  return (
    <div>
      <PageBar
        title={`New ${kind.newTitle}`}
        backTo="/leads/integrations/new"
        crumbs={[{ label: 'Integrations', to: '/leads/integrations' }, { label: kind.newTitle }]}
      />
      <div className="px-4 py-8 sm:px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!missing) createMut.mutate();
          }}
          className={`mx-auto rounded-xl border border-slate-200 bg-white px-6 py-7 shadow-soft sm:px-10 ${isMeta ? 'max-w-7xl' : 'max-w-4xl'}`}
        >
          {kind.type === 'google_ads' && <><GoogleAbout /><div className="mt-8 space-y-6">{details}</div></>}
          {kind.type === 'google_sheet' && <><SheetDetails form={form} set={set} /><div className="mt-8 space-y-6">{details}</div></>}
          {isMeta && (
            <>
              <MetaAppDetails form={form} set={set} />
              <hr className="my-8 border-slate-200" />
              <div className="grid gap-8 lg:grid-cols-2">
                <div>
                  <h2 className="text-h2 text-slate-900">Integration Details</h2>
                  <p className="mt-2 text-[13px] text-slate-600">Please provide a name and description for this integration.</p>
                </div>
                <div className="space-y-6">{details}</div>
              </div>
            </>
          )}

          <hr className="my-8 border-slate-200" />
          <div className="flex gap-3">
            <button type="submit" className="btn-primary" disabled={missing || createMut.isPending}>
              {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />} {kind.type === 'google_sheet' ? 'Link sheet' : 'Save Details'}
            </button>
            <Link to="/leads/integrations/new" className="btn-secondary">Cancel</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
