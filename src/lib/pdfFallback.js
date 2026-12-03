import toast from 'react-hot-toast';

// The server makes PDFs with a headless Chrome. When it cannot (no Chrome on the server, or it
// crashed), every document can still be fetched as the same HTML the PDF is printed from. Then
// the browser prints it instead: the result is the same document, saved with "Save as PDF".
//
// The server names every document after the trip's reference ID (GA002-Quotation.pdf) in its
// Content-Disposition header; that name travels on the returned Blob as `blob.filename`.

/** The trip's reference for file names: its reference ID (GA002), else TRIP-<number>. */
export function tripRef(query) {
  if (query?.referenceId) return String(query.referenceId).replace(/[^\w.-]+/g, '-');
  if (query?.queryNumber != null) return `TRIP-${String(query.queryNumber).padStart(4, '0')}`;
  return '';
}

const PRINT_SCRIPT = '<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},500)});</script>';

/** The file name from a response's Content-Disposition header, if it has one. */
function nameFrom(res) {
  const h = res?.headers?.['content-disposition'] || res?.headers?.get?.('content-disposition') || '';
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(h);
  if (star) { try { return decodeURIComponent(star[1].trim().replace(/^"|"$/g, '')); } catch { /* fall through */ } }
  const plain = /filename="?([^";]+)"?/i.exec(h);
  return plain ? plain[1].trim() : '';
}

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * The PDF as a Blob; if the server cannot make one, the document's HTML as a `text/html` Blob
 * that opens its print dialog by itself. Errors other than a failed PDF (no access, not found)
 * still throw. `getPdf` / `getHtml` return axios responses (or the body itself).
 */
export async function pdfOrPrintable(getPdf, getHtml) {
  try {
    const res = await getPdf();
    const blob = res?.data instanceof Blob ? res.data : res;
    const name = nameFrom(res);
    if (name) blob.filename = name;
    return blob;
  } catch (err) {
    const status = err?.response?.status;
    if (!getHtml || (status && status < 500)) throw err;
    let res;
    try { res = await getHtml(); } catch { throw err; }
    const html = String(typeof res === 'string' ? res : res?.data ?? '');
    if (!/<html|<body|<div/i.test(html)) throw err;
    // The page title is what the browser offers as the file name in "Save as PDF".
    const name = nameFrom(res).replace(/\.pdf$/i, '');
    let printable = name
      ? (/<title>[\s\S]*?<\/title>/i.test(html)
        ? html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(name)}</title>`)
        : html.replace(/<head[^>]*>/i, (m) => `${m}<title>${escapeHtml(name)}</title>`))
      : html;
    printable = /<\/body>/i.test(printable) ? printable.replace(/<\/body>/i, `${PRINT_SCRIPT}</body>`) : printable + PRINT_SCRIPT;
    const blob = new Blob([printable], { type: 'text/html' });
    if (name) blob.filename = `${name}.pdf`;
    return blob;
  }
}

/**
 * Save a document from pdfOrPrintable as a file named after the trip's reference ID (the name
 * the server gave it, else `fallbackName`). The HTML fallback opens to print instead.
 */
export function saveDocument(blob, fallbackName = 'Document.pdf') {
  const url = URL.createObjectURL(blob);
  if (blob.type === 'text/html') {
    window.open(url, '_blank');
    toast('In the print window choose "Save as PDF" to keep a copy.', { icon: '🖨️', duration: 6000 });
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = blob.filename || fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Kept for the buttons that used to open the PDF in a tab. A PDF opened from memory in a tab
 * loses its name (the browser saves it under a random id), so it is downloaded instead, named.
 */
export const openDocument = (blob, fallbackName) => saveDocument(blob, fallbackName);
