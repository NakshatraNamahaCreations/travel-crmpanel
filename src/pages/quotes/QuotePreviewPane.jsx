import { useEffect, useRef, useState } from 'react';
import { Eye, ExternalLink, FileText, LayoutTemplate, Loader2, RefreshCw, X } from 'lucide-react';
import { quotesApi } from '../../api/quotes.js';
import { cn } from '../../lib/cn.js';

// The quotation is fixed-width A4 HTML; in the layout view it is scaled to the panel's width.
const DOC_WIDTH = 850;
const DEBOUNCE_MS = 1000;

const messageOf = async (e, fallback) => {
  // Error bodies arrive as a Blob (PDF request) or text (HTML request): dig the message out.
  let data = e?.response?.data;
  try { if (data instanceof Blob) data = await data.text(); } catch { /* ignore */ }
  try { return JSON.parse(data)?.message || e?.message || fallback; } catch { return e?.message || fallback; }
};

/**
 * Live preview of the quotation while a quote or the company's template is being edited.
 *
 * "Pages" shows the real PDF the server makes, page by page with its page breaks, exactly what
 * the guest receives. "Layout" shows the same document as one scrolling page, which is quicker
 * and works even when the server cannot make PDFs; it is also the automatic fallback.
 */
export default function QuotePreviewPane({ payload, onClose }) {
  const wrapRef = useRef(null);
  const frameRef = useRef(null);
  const [mode, setMode] = useState(() => localStorage.getItem('tcrm_preview_mode') || 'pages');
  const [pdfUrl, setPdfUrl] = useState('');
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState(1200);
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(payload);

  const choose = (m) => { setMode(m); localStorage.setItem('tcrm_preview_mode', m); };

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const fit = () => setScale(Math.min(1, (el.clientWidth || DOC_WIDTH) / DOC_WIDTH));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      const body = JSON.parse(key);
      try {
        if (mode === 'pages') {
          try {
            const blob = await quotesApi.previewPdf(body);
            if (cancelled) return;
            const url = URL.createObjectURL(blob);
            setPdfUrl((old) => { if (old) URL.revokeObjectURL(old); return url; });
            setError(''); setNotice('');
            return;
          } catch (e) {
            if (cancelled) return;
            // No PDF from the server (e.g. no Chrome there yet): show the layout instead.
            if (!e?.response || e.response.status >= 500) {
              setNotice(`Page view is not available right now (${await messageOf(e, 'PDF could not be made')}). Showing the layout instead.`);
            } else {
              throw e;
            }
          }
        }
        const out = await quotesApi.previewHtml(body);
        if (!cancelled) { setHtml(out); setError(''); }
      } catch (e) {
        if (!cancelled) setError(await messageOf(e, 'Could not build the preview'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => { cancelled = true; clearTimeout(t); };
  }, [key, tick, mode]);

  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);

  const showPdf = mode === 'pages' && pdfUrl && !notice;
  const showHtml = !showPdf && html;

  const onLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (doc?.body) setHeight(Math.max(1100, doc.documentElement.scrollHeight + 20));
  };

  const openFull = () => {
    if (showPdf) return window.open(pdfUrl, '_blank');
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
        <Eye size={15} className="text-brand-600" />
        <span className="text-[13px] font-semibold text-slate-900">PDF preview</span>
        {loading && <Loader2 size={13} className="animate-spin text-slate-400" />}
        <div className="ml-2 flex rounded-lg border border-slate-200 p-0.5 text-[12px]">
          <button type="button" onClick={() => choose('pages')} title="The real PDF, page by page"
            className={cn('flex items-center gap-1 rounded-md px-2 py-0.5', mode === 'pages' ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-500 hover:text-slate-800')}>
            <FileText size={12} /> Pages
          </button>
          <button type="button" onClick={() => choose('layout')} title="One scrolling page — quicker"
            className={cn('flex items-center gap-1 rounded-md px-2 py-0.5', mode === 'layout' ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-500 hover:text-slate-800')}>
            <LayoutTemplate size={12} /> Layout
          </button>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setTick((n) => n + 1)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" title="Refresh"><RefreshCw size={14} /></button>
          <button type="button" onClick={openFull} disabled={!showPdf && !html} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40" title="Open full size"><ExternalLink size={14} /></button>
          {onClose && <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" title="Hide preview"><X size={14} /></button>}
        </div>
      </div>

      {notice && <p className="bg-amber-50 px-3 py-1.5 text-[11.5px] text-amber-800">{notice}</p>}

      <div ref={wrapRef} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-slate-200/70">
        {error && !showPdf && !showHtml && <p className="p-6 text-center text-[13px] text-red-600">{error}</p>}
        {!error && !showPdf && !showHtml && (
          <p className="flex items-center justify-center gap-2 p-10 text-[13px] text-slate-500">
            <Loader2 size={14} className="animate-spin" /> {mode === 'pages' ? 'Making the PDF pages…' : 'Building preview…'}
          </p>
        )}
        {showPdf && (
          <iframe
            title="Quotation PDF"
            src={`${pdfUrl}#view=FitH&pagemode=none`}
            className={cn('h-full w-full border-0 bg-slate-200 transition-opacity', loading && 'opacity-70')}
          />
        )}
        {showHtml && (
          <div style={{ width: DOC_WIDTH * scale, height: height * scale }} className={loading ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
            <iframe
              ref={frameRef}
              title="Quotation preview"
              srcDoc={html}
              onLoad={onLoad}
              sandbox="allow-same-origin"
              style={{ width: DOC_WIDTH, height, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', background: '#fff' }}
            />
          </div>
        )}
        {error && (showPdf || showHtml) && (
          <p className="sticky bottom-0 bg-red-50 px-3 py-1.5 text-[11.5px] text-red-700">Last update failed: {error}</p>
        )}
      </div>
    </div>
  );
}
