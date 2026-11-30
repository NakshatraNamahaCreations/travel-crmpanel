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
