// Mirror of server/src/config/modules.js — the modules a subscription plan can
// include. Kept client-side so the nav can gate itself without waiting on a
// round trip; the server is still the authority and refuses ungranted modules.
export const SUBSCRIPTION_MODULES = [
  { key: 'trips', label: 'Trips & Quotes', description: 'Queries, quotes, itineraries, sales reports' },
  { key: 'bookings', label: 'Bookings', description: 'Bookings, hotel check-ins, operational views' },
  { key: 'accounting', label: 'Accounting', description: 'Payments, invoices, accounts, transactions' },
  { key: 'tasks', label: 'Tasks', description: 'Task list and follow-ups' },
  { key: 'hotels', label: 'Hotels', description: 'Hotel inventory and hotel prices' },
  { key: 'transport', label: 'Transport', description: 'Transport services and transport prices' },
  { key: 'activities', label: 'Travel Activities', description: 'Activities and activity prices' },
  { key: 'whatsapp', label: 'WhatsApp Templates', description: 'Message templates sent to guests over WhatsApp' },
  { key: 'leads', label: 'Lead Sources & Assignment', description: 'Ad attribution, tracking links, automatic lead routing' },
];

export const MODULE_KEYS = SUBSCRIPTION_MODULES.map((m) => m.key);

// Absent list = never configured = everything. A stored list is exact,
// including empty. Mirrors orgModules() on the server.
export function resolveModules(list) {
  if (!Array.isArray(list)) return [...MODULE_KEYS];
  return MODULE_KEYS.filter((k) => list.includes(k));
}

export const moduleLabel = (key) =>
  SUBSCRIPTION_MODULES.find((m) => m.key === key)?.label || key;

// Route prefix → module that owns it. First match wins, so longer prefixes are
// listed before the shorter ones they sit under.
export const ROUTE_MODULES = [
  ['/trips', 'trips'],
  ['/quotes', 'trips'],
  ['/sales-reports', 'trips'],
  ['/trip-plan-requests', 'trips'],
  ['/bookings', 'bookings'],
  ['/reports', 'bookings'],
  ['/accounting', 'accounting'],
  ['/leads', 'leads'],
  ['/tasks', 'tasks'],
  ['/services/hotels', 'hotels'],
  ['/services/hotel-prices', 'hotels'],
  ['/services/transport', 'transport'],
  ['/services/transport-prices', 'transport'],
  ['/services/activities', 'activities'],
  ['/services/activity-prices', 'activities'],
  ['/whatsapp', 'whatsapp'],
];

// The module that owns a path, or null when the path is always available
// (dashboard, settings, notifications, profile…).
export function moduleForPath(pathname) {
  const hit = ROUTE_MODULES.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + '/'));
  return hit ? hit[1] : null;
}
