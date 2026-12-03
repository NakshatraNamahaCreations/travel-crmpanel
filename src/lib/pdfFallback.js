import toast from 'react-hot-toast';

// The server makes PDFs with a headless Chrome. When it cannot (no Chrome on the server, or it
// crashed), every document can still be fetched as the same HTML the PDF is printed from. Then
// the browser prints it instead: the result is the same document, saved with "Save as PDF".

const PRINT_SCRIPT = '<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},500)});</script>';

const textOf = (data) => (typeof data === 'string' ? data : String(data ?? ''));

/**
 * The PDF as a Blob; if the server cannot make one, the document's HTML as a `text/html` Blob
 * that opens its print dialog by itself. Errors other than a failed PDF (no access, not found)
 * still throw.
 */
export async function pdfOrPrintable(getPdf, getHtml) {
  try {
    return await getPdf();
  } catch (err) {
    const status = err?.response?.status;
    if (!getHtml || (status && status < 500)) throw err;
    let html;
    try { html = textOf(await getHtml()); } catch { throw err; }
    if (!/<html|<body|<div/i.test(html)) throw err;
    const printable = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${PRINT_SCRIPT}</body>`) : html + PRINT_SCRIPT;
    return new Blob([printable], { type: 'text/html' });
  }
}

/** Open a document from pdfOrPrintable in a new tab. */
export function openDocument(blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  if (blob.type === 'text/html') toast('In the print window choose "Save as PDF" to keep a copy.', { icon: '🖨️', duration: 6000 });
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Download a document from pdfOrPrintable as a file; the HTML fallback opens to print instead. */
export function saveDocument(blob, filename) {
  if (blob.type === 'text/html') return openDocument(blob);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
