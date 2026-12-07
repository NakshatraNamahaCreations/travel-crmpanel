import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileSpreadsheet } from 'lucide-react';
import { INTEGRATION_KINDS } from '../../components/leads/IntegrationLogo.jsx';

function KindCard({ kind }) {
  const { Mark } = kind;
  return (
    <Link
      to={`/leads/integrations/${kind.slug}/new`}
      className="group flex w-full items-center gap-5 rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-all hover:border-brand-300 hover:shadow-md"
    >
      <Mark className="h-12 w-12 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-h4 text-slate-900">{kind.title}</span>
        <span className="mt-0.5 block text-[13px] text-slate-500">{kind.subtitle}</span>
      </span>
      <ChevronRight className="h-5 w-5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500" />
    </Link>
  );
}

export function PageBar({ title, crumbs, backTo = '/leads/integrations', right }) {
  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
      <Link to={backTo} className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100" aria-label="Back">
        <ArrowLeft className="h-5 w-5" />
      </Link>
      <h1 className="text-h3 text-slate-900">{title}</h1>
      <span className="hidden h-6 w-px bg-slate-200 sm:block" />
      <nav className="hidden items-center gap-2 text-[13px] text-slate-500 sm:flex">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <ChevronRight className="h-4 w-4" />}
            {c.to ? <Link to={c.to} className="hover:text-slate-800">{c.label}</Link> : <span>{c.label}</span>}
          </span>
        ))}
      </nav>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  );
}

export default function NewIntegrationPage() {
  const platform = INTEGRATION_KINDS.filter((k) => k.group === 'platform');
  const sheet = INTEGRATION_KINDS.filter((k) => k.group === 'sheet');

  return (
    <div>
      <PageBar title="New Integration" crumbs={[{ label: 'Integrations', to: '/leads/integrations' }, { label: 'New' }]} />
      <div className="px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white px-6 py-7 shadow-soft sm:px-10">
          <section>
            <h2 className="text-h2 text-slate-900">Lead Platform Integrations</h2>
            <p className="mt-1 text-[13px] text-slate-500">Use the official integrations to bring leads from following Ads platforms.</p>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {platform.map((k) => <KindCard key={k.type} kind={k} />)}
            </div>
          </section>
          <section className="mt-10">
            <h2 className="text-h2 text-slate-900">Import from Excel or Google Sheets</h2>
            <p className="mt-1 text-[13px] text-slate-500">Upload a file once, or link a sheet that keeps sending its new rows.</p>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {sheet.map((k) => <KindCard key={k.type} kind={k} />)}
              <Link
                to="/trips/upload"
                className="group flex w-full items-center gap-5 rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-all hover:border-brand-300 hover:shadow-md"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"><FileSpreadsheet className="h-6 w-6" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-h4 text-slate-900">Upload Excel / CSV file</span>
                  <span className="mt-0.5 block text-[13px] text-slate-500">One-time import of a .xlsx or .csv file</span>
                </span>
                <ChevronRight className="h-5 w-5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
