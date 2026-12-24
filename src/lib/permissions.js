// Mirror of server/src/config/permissions.js — used to render the per-user
// permission matrix and to compute the role default for each checkbox.
// Keep this in sync with the server catalog.

export const PERMISSION_MODULES = [
  { key: 'trips', label: 'Trips / Queries', actions: ['create', 'edit', 'delete'] },
  { key: 'quotes', label: 'Quotes & Itineraries', actions: ['create', 'edit', 'delete'] },
  { key: 'bookings', label: 'Bookings', actions: ['create', 'cancel'] },
  { key: 'payments', label: 'Payments', actions: ['create', 'cancel'] },
  { key: 'invoices', label: 'Invoices (Proforma / GST)', actions: ['create', 'edit', 'delete'] },
  { key: 'accounting', label: 'Accounts & Transactions', actions: ['create', 'edit', 'delete'] },
  { key: 'hotels', label: 'Hotels & Hotel Prices', actions: ['create', 'edit', 'delete'] },
  { key: 'transport', label: 'Transport & Prices', actions: ['create', 'edit', 'delete'] },
  { key: 'activities', label: 'Activities & Prices', actions: ['create', 'edit', 'delete'] },
  { key: 'masterdata', label: 'Destinations, Cities, Tags & Sources', actions: ['create', 'edit', 'delete'] },
  { key: 'teams', label: 'Teams', actions: ['create', 'edit', 'delete'] },
  { key: 'settings', label: 'Organization Profile', actions: ['edit'] },
  { key: 'imports', label: 'Excel Imports', actions: ['create'] },
  { key: 'users', label: 'Users', actions: ['create', 'edit', 'delete'] },
  { key: 'whatsapp', label: 'WhatsApp Templates', actions: ['create', 'edit', 'delete'] },
  { key: 'leads', label: 'Lead Sources, Tracking & Assignment', actions: ['edit', 'assign'] },
  { key: 'data', label: 'Whole team data (read)', actions: ['view_all'] },
];

export const ACTION_LABELS = {
  create: 'Create / Add',
  edit: 'Edit',
  delete: 'Delete',
  cancel: 'Cancel / Delete',
  assign: 'Reassign leads',
  view_all: 'See all leads & reports',
};

// Pages under each top menu — mirror of PAGE_SECTIONS on the server, plus the path each page
// lives at. A "view.<id>" tick shows the page in the menu and lets it open.
const STAFF = ['sales', 'operations', 'accounts'];
// Marketing runs the lead side: sources, campaigns, tracking, integrations.
const MKT = ['marketing'];
const STAFF_MKT = [...STAFF, ...MKT];
export const PAGE_SECTIONS = [
  { key: 'trips', label: 'Trips', modules: ['trips', 'quotes', 'imports', 'data'], pages: [
    { id: 'trips', label: 'Trips', to: '/trips', roles: STAFF_MKT },
    { id: 'sales_reports', label: 'Sales Reports', to: '/sales-reports', roles: STAFF_MKT },
    { id: 'trip_plan_requests', label: 'Trip Plan Requests', to: '/trip-plan-requests', roles: STAFF },
  ] },
  { key: 'leads', label: 'Leads', modules: ['leads'], pages: [
    { id: 'lead_sources', label: 'Lead Sources', to: '/leads/sources', roles: STAFF_MKT },
    { id: 'lead_assignment', label: 'Auto Assignment', roles: MKT, to: '/leads/assignment' },
    { id: 'lead_integrations', label: 'Integrations', roles: MKT, to: '/leads/integrations' },
    { id: 'tracking_links', label: 'Tracking Links', to: '/leads/tracking-links', roles: STAFF_MKT },
    { id: 'utm_capture', label: 'UTM Capture', roles: MKT, to: '/leads/capture' },
    { id: 'lead_setup', label: 'Setup', roles: MKT, to: '/leads/setup' },
  ] },
  { key: 'bookings', label: 'Bookings', modules: ['bookings'], pages: [
    { id: 'bookings', label: 'All Bookings', to: '/bookings', roles: STAFF },
    { id: 'hotel_bookings', label: 'Hotel Bookings', to: '/bookings/hotels', roles: STAFF },
    { id: 'hotel_checkins', label: 'Hotel Check-In/Outs', to: '/bookings/hotel-checkins', roles: STAFF },
    { id: 'operational_bookings', label: 'Operational Bookings', to: '/bookings/operational', roles: STAFF },
    { id: 'quote_bookings_diff', label: 'Quote Bookings Diff', to: '/bookings/quote-diff', roles: STAFF },
  ] },
  { key: 'accounting', label: 'Accounting', modules: ['payments', 'invoices', 'accounting'], pages: [
    { id: 'incoming_payments', label: 'Incoming Payments', to: '/accounting/payments', roles: ['accounts'] },
    { id: 'outgoing_payments', label: 'Outgoing Payments', to: '/accounting/ledger', roles: ['accounts'] },
    { id: 'invoices', label: 'Invoices', to: '/accounting/invoices', roles: ['accounts'] },
    { id: 'trip_check_in_out', label: 'Trip Check In/Out Report', to: '/accounting/trip-check-in-out', roles: ['accounts'] },
    { id: 'accounts', label: 'Accounts', to: '/accounting/accounts', roles: ['accounts'] },
    { id: 'transactions', label: 'Transactions', to: '/accounting/transactions', roles: ['accounts'] },
  ] },
  { key: 'services', label: 'Services', modules: ['hotels', 'transport', 'activities'], pages: [
    { id: 'hotels', label: 'Hotels', to: '/services/hotels', roles: ['operations', 'sales'] },
    { id: 'hotel_prices', label: 'Hotel Prices', to: '/services/hotel-prices', roles: ['operations', 'sales'] },
    { id: 'transport', label: 'Transport', to: '/services/transport', roles: ['operations'] },
    { id: 'transport_prices', label: 'Transport Prices', to: '/services/transport-prices', roles: ['operations'] },
    { id: 'activities', label: 'Travel Activities', to: '/services/activities', roles: ['operations'] },
    { id: 'activity_prices', label: 'Travel Activity Prices', to: '/services/activity-prices', roles: ['operations'] },
  ] },
  { key: 'whatsapp', label: 'WhatsApp', modules: ['whatsapp'], pages: [
    { id: 'whatsapp_connection', label: 'Connection', roles: STAFF_MKT, to: '/whatsapp/connection' },
    { id: 'whatsapp_templates', label: 'Message Templates', roles: MKT, to: '/whatsapp/templates' },
  ] },
  { key: 'settings', label: 'Settings', modules: ['users', 'settings', 'teams', 'masterdata'], pages: [
    { id: 'users', label: 'Users & Roles', to: '/settings/users' },
    { id: 'org_profile', label: 'Organization Profile', to: '/settings/org-profile' },
    { id: 'quotation_template', label: 'Quotation Template', to: '/settings/quotation-template' },
    { id: 'terms_policies', label: 'Terms & Policies', to: '/settings/terms-policies' },
    { id: 'organization_teams', label: 'Organization & Teams', to: '/settings/organization' },
    { id: 'destinations', label: 'Destinations', to: '/settings/destinations' },
    { id: 'cities', label: 'Cities / Towns', to: '/settings/cities' },
    { id: 'states', label: 'States / Regions', to: '/settings/states' },
    { id: 'inclusions_exclusions', label: 'Inclusions & Exclusions', to: '/settings/inclusions-exclusions' },
  ] },
];
export const PAGES = PAGE_SECTIONS.flatMap((sec) => sec.pages.map((pg) => ({ ...pg, key: 'view.' + pg.id, section: sec.key })));
export const viewKeyFor = (to) => PAGES.find((pg) => pg.to === to)?.key || null;

/** The page a path belongs to (longest matching menu path), e.g. /trips/123 → view.trips. */
export function pageForPath(pathname) {
  let best = null;
  for (const pg of PAGES) {
    if ((pathname === pg.to || pathname.startsWith(pg.to + '/')) && (!best || pg.to.length > best.to.length)) best = pg;
  }
  return best;
}

export const ALL_PERMISSIONS = [
  ...PERMISSION_MODULES.flatMap((m) => m.actions.map((a) => `${m.key}.${a}`)),
  ...PAGES.map((pg) => pg.key),
];

export const SUPER_ROLES = ['admin', 'manager'];

const BASE = [
  'trips.create', 'trips.edit', 'bookings.create',
  'quotes.create', 'quotes.edit',
];
const ROLE_ACTIONS = {
  sales: [...BASE, 'hotels.create'],
  operations: [
    ...BASE,
    'hotels.create', 'hotels.edit', 'hotels.delete',
    'transport.create', 'transport.edit', 'transport.delete',
    'activities.create', 'activities.edit', 'activities.delete',
    'masterdata.create', 'masterdata.edit',
    'imports.create',
  ],
  // Marketing adds and edits leads, imports lead sheets, and manages lead sources, tracking,
  // integrations and message templates. Reassigning leads stays with managers unless ticked.
  // Read only: the whole team's data, no actions (the server also refuses every change).
  viewer: ['data.view_all'],
  marketing: [
    'data.view_all',
    'trips.create', 'trips.edit',
    'imports.create',
    'leads.edit',
    'whatsapp.create', 'whatsapp.edit',
  ],
  accounts: [
    ...BASE,
    'payments.create', 'payments.cancel',
    'invoices.create', 'invoices.edit', 'invoices.delete',
    'accounting.create', 'accounting.edit', 'accounting.delete',
  ],
};
export const ROLE_DEFAULTS = Object.fromEntries(
  Object.entries(ROLE_ACTIONS).map(([role, keys]) => [
    role, [...keys, ...PAGES.filter((pg) => (role === 'viewer' ? pg.section !== 'settings' : (pg.roles || []).includes(role))).map((pg) => pg.key)],
  ])
);

// Whether a role grants a permission by default (before per-user overrides).
export function roleDefaultGranted(role, key) {
  if (SUPER_ROLES.includes(role)) return true;
  return (ROLE_DEFAULTS[role] || []).includes(key);
}
