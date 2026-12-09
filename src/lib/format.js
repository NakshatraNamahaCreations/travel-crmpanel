// Human-friendly trip/query id: zero-padded to at least 4 digits (1 → "0001").
export const tripNo = (n) => {
  const s = String(n ?? '').trim();
  return /^\d+$/.test(s) ? s.padStart(4, '0') : s;
};

/**
 * First letter up, the rest left alone: "sales" → "Sales".
 *
 * For values that are stored lower-case because something depends on it — a role name used as
 * a key, a tag whose unique index guards against "Budget" and "budget" being two tags — but
 * that read like a mistake when a screen prints them raw. The rest of the string is untouched
 * on purpose, so "early bird" stays "Early bird" rather than becoming "Early Bird".
 */
export const capitalise = (s) => {
  const v = String(s ?? '');
  return v ? v[0].toUpperCase() + v.slice(1) : v;
};

/**
 * A datetime-local box's value ("2026-12-08T21:51") as a full ISO time in the user's own
 * timezone. Sent raw, the server (which runs on UTC) reads it as 21:51 UTC, which is 03:21 the
 * next day in India: a payment logged at 9:51 PM showed up dated the following day.
 */
export const localInputToIso = (v) => {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};
