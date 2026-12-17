import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, FileSpreadsheet, Upload } from 'lucide-react';
import { useAuth } from '../../store/AuthContext.jsx';
import { SheetMark } from './IntegrationLogo.jsx';

/**
 * "Import leads": a one-time Excel / CSV upload, or a Google Sheet / Drive link whose new rows
 * keep coming in. Linking a sheet is an integration, so admins and managers only.
 */
export default function ImportLeadsMenu() {
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // "Excel Imports › Create" decides who may upload leads from a file.
  const canUpload = can('imports.create');
  const canLink = can('leads.edit');
  if (!canUpload && !canLink) return null;

  const item = 'flex items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50';
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn-primary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Upload size={15} /> Import leads <ChevronDown size={14} className={open ? 'rotate-180 transition' : 'transition'} />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1.5 w-80 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {canUpload && (
            <Link to="/trips/upload" className={item} onClick={() => setOpen(false)}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"><FileSpreadsheet size={18} /></span>
              <span>
                <span className="block text-[13px] font-semibold text-slate-900">Upload Excel / CSV file</span>
                <span className="block text-[12px] text-slate-500">One-time import of a .xlsx or .csv file</span>
              </span>
            </Link>
          )}
          {canLink && (
            <Link to="/leads/integrations/google-sheet/new" className={item} onClick={() => setOpen(false)}>
              <SheetMark className="h-9 w-9 shrink-0" />
              <span>
                <span className="block text-[13px] font-semibold text-slate-900">Link a Google Sheet / Drive file</span>
                <span className="block text-[12px] text-slate-500">New rows come in as leads automatically, every 5 minutes</span>
              </span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
