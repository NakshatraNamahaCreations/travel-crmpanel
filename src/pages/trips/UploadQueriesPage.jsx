import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, UploadCloud, FileSpreadsheet, CheckCircle2, Download, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { queriesApi } from '../../api/queries.js';
import { querySourcesApi, usersApi } from '../../api/masterData.js';
import { useAuth } from '../../store/AuthContext.jsx';
import AsyncSelect from '../../components/form/AsyncSelect.jsx';
import { downloadCsv } from '../../lib/downloadCsv.js';

const COLUMNS = ['Destination', 'Start Date', 'No of Nights', 'Trip ID', 'Guest Name', 'Phone Number', 'Email', 'No of Adults', 'Children', 'Comments'];
const SAMPLE_ROWS = [
  ['Rajasthan', '20-12-2026', '9', '1231312', 'Sudhir M', '9999999999', 'sudhir@example.com', '4', '3,3,5,8', ''],
  ['Sikkim', '13-01-2026', '5', '', 'Anand SS', '', '', '4', '', 'Budget:56,000'],
  ['Kerala', '07-12-2026', '5', 'AB123232', 'Rajat Sharma', '', 'rajat@example.com', '6', '1,2', '5 star Hotels'],
];

export default function UploadQueriesPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(false);
  const [source, setSource] = useState(null);
  const [owner, setOwner] = useState(null); // null = "You"
  const [result, setResult] = useState(null);

  const mut = useMutation({
    mutationFn: () => queriesApi.uploadCsv(file, { source: source?._id, owner: owner?._id }),
    onSuccess: (data) => { setResult(data); setFile(null); toast.success(`Imported ${data.created} quer${data.created === 1 ? 'y' : 'ies'}`); },
    onError: (e) => toast.error(e.message || 'Upload failed'),
  });

  const pick = (f) => {
    if (!f) return;
    if (!/\.(csv|xlsx|xls)$/i.test(f.name)) return toast.error('Please choose a .csv, .xlsx or .xls file');
    setFile(f); setFileError(false); setResult(null);
  };

  const submit = () => {
    if (!file) { setFileError(true); return; }
    mut.mutate();
  };

  const downloadTemplate = () => downloadCsv([COLUMNS, ...SAMPLE_ROWS], 'leads-import-sample.csv');
  const downloadExcelTemplate = async () => {
    try {
      const { blob, filename } = await queriesApi.importSample();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      toast.error(e.message || 'Could not download the sample');
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 text-sm">
        <button onClick={() => navigate(-1)} className="text-slate-600 hover:text-slate-900"><ArrowLeft size={18} /></button>
        <span className="font-semibold text-slate-900">Import Leads</span>
        <span className="text-slate-400">/</span>
        <Link to="/trips" className="text-slate-500 hover:text-slate-800">Trips</Link>
        <span className="text-slate-400">/</span>
        <span className="text-slate-500">CSV / Excel</span>
      </div>

      <div className="px-6 py-7">
        {/* Keeps coming in: a linked sheet instead of a one-off file */}
        {can('leads.edit') && (
          <Link to="/leads/integrations/google-sheet/new" className="mb-6 flex max-w-3xl items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 transition hover:border-emerald-300">
            <FileSpreadsheet size={18} className="shrink-0 text-emerald-700" />
            <span className="flex-1"><b>Your leads are in a Google Sheet that keeps growing?</b> Link the sheet instead: new rows come in as leads automatically.</span>
            <span className="shrink-0 font-semibold text-emerald-700">Link a sheet →</span>
          </Link>
        )}

        {/* File */}
        <label className="label">Select a CSV or Excel file (.csv, .xlsx, .xls)</label>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <span className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700">Choose File</span>
          <span className="text-sm text-slate-500">{file ? file.name : 'No file selected'}</span>
          <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {fileError && (
          <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-red-500 px-2 py-1 text-xs font-medium text-white">
            <AlertTriangle size={12} /> File field is required
          </p>
        )}

        {/* Source + Sales Person */}
        <div className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Trip Source</label>
            <AsyncSelect loadOptions={querySourcesApi.search} value={source} onChange={setSource} creatable onCreate={(name) => querySourcesApi.create({ name })} placeholder="Select a Trip Source" />
          </div>
          <div>
            <label className="label">Sales Person</label>
            <AsyncSelect loadOptions={usersApi.search} value={owner} onChange={setOwner} placeholder="Auto-assign (lead automation)" />
            <p className="mt-1 text-xs text-slate-500">Leave empty and each lead goes to the team by your Auto Assignment rules. If automation is off, they come to you.</p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3 border-t border-slate-200 pt-5">
          <button onClick={submit} disabled={mut.isPending} className="btn-primary"><UploadCloud size={16} /> {mut.isPending ? 'Importing…' : 'Import Leads'}</button>
          <button onClick={() => navigate('/trips')} className="btn-ghost">Cancel</button>
        </div>

        {/* Result */}
        {result && (
          <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-5">
            <p className="flex items-center gap-2 font-semibold text-green-800"><CheckCircle2 size={18} /> Imported {result.created} of {result.totalRows} rows</p>
            {result.autoAssign && (
              <p className="mt-1 text-sm text-green-700">
                {result.assigned} assigned to the team automatically
                {result.created - result.assigned > 0 ? `; ${result.created - result.assigned} stayed with you (Auto Assignment is off, or nobody was available)` : ''}.
              </p>
            )}
            {result.queryNumbers?.length > 0 && <p className="mt-1 text-sm text-green-700">Query #s: {result.queryNumbers.join(', ')}</p>}
            {result.errors?.length > 0 && (
              <div className="mt-2 text-sm text-amber-700">
                <p className="font-medium">{result.errors.length} row(s) skipped:</p>
                <ul className="ml-4 list-disc">{result.errors.slice(0, 10).map((e, i) => <li key={i}>Row {e.row}: {e.error}</li>)}</ul>
              </div>
            )}
            <Link to="/trips?status=all" className="link mt-3 inline-block">View all trips →</Link>
          </div>
        )}

        {/* Format docs */}
        <div className="mt-10">
          <h2 className="heading-h3 text-slate-900">File Format (CSV or Excel)</h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            Use these column headings in the first row of your CSV or Excel sheet (only the first sheet is read). A file exported from the Trips list already has them. <b>Destination, Start Date (DD-MM-YYYY)</b> and <b>Guest Name</b> are the key columns; the rest are optional.
            Multiple children ages go in one cell comma-separated (e.g. <code className="kbd">3,3,5,8</code>).
          </p>
          <div className="rt-wrap card card-flush mt-3 overflow-x-auto">
            <table className="rt w-full text-sm">
              <thead className="bg-slate-100 text-left text-xs font-semibold text-slate-600">
                <tr>{COLUMNS.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2.5">{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {SAMPLE_ROWS.map((row, i) => (
                  <tr key={i} className="even:bg-slate-50/40">
                    {row.map((cell, j) => <td key={j} data-th={COLUMNS[j]} className="whitespace-nowrap px-3 py-2.5 text-slate-600">{cell || <span className="text-slate-300">—</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={downloadTemplate} className="btn-secondary text-sm"><Download size={15} /> Sample CSV</button>
            <button onClick={downloadExcelTemplate} className="btn-secondary text-sm"><FileSpreadsheet size={15} /> Sample Excel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
