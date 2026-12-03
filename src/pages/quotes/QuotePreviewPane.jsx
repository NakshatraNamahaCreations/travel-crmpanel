import { useEffect, useRef, useState } from 'react';
import { Eye, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import { quotesApi } from '../../api/quotes.js';

// The quotation is fixed-width A4 HTML; it is scaled down to the panel's width.
const DOC_WIDTH = 850;
const DEBOUNCE_MS = 900;

/**
 * Live preview of the quotation PDF while a quote is being built. The server renders the
 * form's current state with the same template as the real PDF, so what is shown here is what
 * the guest will get. Refreshes shortly after the agent stops typing.
 */
export default function QuotePreviewPane({ payload, onClose }) {
  const wrapRef = useRef(null);
  const frameRef = useRef(null);
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState(1200);
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(payload);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const fit = () => setScale(Math.min(1, (el.clientWidth || DOC_WIDTH) / DOC_WIDTH));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const out = await quotesApi.previewHtml(JSON.parse(key));
        if (!cancelled) { setHtml(out); setError(''); }
      } catch (e) {
        // The body arrives as text here, so dig the server's message out of it.
        let msg = e?.message || 'Could not build the preview';
        try { msg = JSON.parse(e?.response?.data)?.message || msg; } catch { /* not JSON */ }
        if (!cancelled) setError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => { cancelled = true; clearTimeout(t); };
  }, [key, tick]);

  const onLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (doc?.body) setHeight(Math.max(1100, doc.documentElement.scrollHeight + 20));
  };

  const openFull = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
        <Eye size={15} className="text-brand-600" />
        <span className="text-[13px] font-semibold text-slate-900">PDF preview</span>
        {loading
          ? <span className="flex items-center gap-1 text-[11.5px] text-slate-400"><Loader2 size={12} className="animate-spin" /> Updating…</span>
          : <span className="text-[11.5px] text-slate-400">Updates as you edit</span>}
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setTick((n) => n + 1)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" title="Refresh"><RefreshCw size={14} /></button>
          <button type="button" onClick={openFull} disabled={!html} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40" title="Open full size"><ExternalLink size={14} /></button>
          {onClose && <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" title="Hide preview"><X size={14} /></button>}
        </div>
      </div>

      <div ref={wrapRef} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-slate-100">
        {error && !html && (
          <p className="p-6 text-center text-[13px] text-red-600">{error}</p>
        )}
        {!html && !error && (
          <p className="flex items-center justify-center gap-2 p-10 text-[13px] text-slate-400"><Loader2 size={14} className="animate-spin" /> Building preview…</p>
        )}
        {html && (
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
        {error && html && (
          <p className="sticky bottom-0 bg-red-50 px-3 py-1.5 text-[11.5px] text-red-700">Last update failed: {error}</p>
        )}
      </div>
    </div>
  );
}
