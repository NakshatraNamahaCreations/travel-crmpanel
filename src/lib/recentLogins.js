/**
 * Accounts recently used to sign in on this browser, for one-click picking on the login page.
 *
 * Only the email, display name and which login (CRM or owner panel) are kept, never the
 * password: anything in localStorage can be read by any script on the page. Passwords are left
 * to the browser's own password manager, which the login form is marked up for.
 */
const KEY = 'tcrm_recent_logins';
const MAX = 5;

const read = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((a) => a && typeof a.email === 'string') : [];
  } catch {
    return [];
  }
};

const write = (list) => {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch { /* storage full or blocked */ }
};

/** Newest first. `owner` true = the owner panel's login, false = the CRM's. */
export const recentLogins = (owner) => read().filter((a) => !!a.owner === !!owner);

export function rememberLogin({ email, name, owner }) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return;
  write([{ email: e, name: String(name || '').slice(0, 60), owner: !!owner, at: Date.now() }, ...read().filter((a) => a.email !== e)]);
}

export function forgetLogin(email) {
  const e = String(email || '').trim().toLowerCase();
  write(read().filter((a) => a.email !== e));
}

// Whether to keep the email after signing in ("Remember me"); on unless switched off.
const PREF = 'tcrm_remember_me';
export const rememberMePref = () => localStorage.getItem(PREF) !== '0';
export const setRememberMePref = (on) => { try { localStorage.setItem(PREF, on ? '1' : '0'); } catch { /* ignore */ } };
