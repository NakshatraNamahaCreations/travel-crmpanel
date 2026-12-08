/**
 * Link between the API client and the "Admin approval needed" dialog.
 *
 * When the server answers 428 APPROVAL_REQUIRED, the client calls askApproval() and waits:
 * the dialog (components/ApprovalDialog.jsx) asks the person for their admin's code and resolves
 * true once the server accepts it (the client then repeats the original save), or false if they
 * cancel. Several saves to the same record at once share one dialog.
 */
let listener = null;
const pending = new Map(); // `${action}:${resource}` -> Promise<boolean>

export function onApprovalRequest(fn) {
  listener = fn;
  return () => { if (listener === fn) listener = null; };
}

export function askApproval(info) {
  const key = `${info.action}:${info.resource}`;
  if (pending.has(key)) return pending.get(key);
  if (!listener) return Promise.resolve(false);
  const p = new Promise((resolve) => listener({ ...info, resolve })).finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}
