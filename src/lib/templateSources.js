// Value sources a WhatsApp template placeholder can be filled from.
//
// A stored template is data — it can't carry a function — so each of its
// variables names one of these keys instead, and the send modal resolves it
// against the trip context. Adding a source here makes it available in the
// template editor's dropdown immediately.
//
// ctx = { query, quote, booking, installment, invoice, org, links }

import { format } from 'date-fns';
import { company } from '../config/company.js';

const inr = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const dt = (d) => (d ? format(new Date(d), 'd MMM, yyyy') : '');

const pkgOf = (quote) => quote?.packages?.[quote?.selectedPackageIndex || 0] || quote?.packages?.[0];

const guestName = (q) => [q?.guest?.salutation, q?.guest?.name].filter(Boolean).join(' ') || 'Guest';

const travellers = (q) => {
  const a = q?.pax?.adults || 0;
  const c = q?.pax?.children?.length || 0;
  return `${a} Adult${a === 1 ? '' : 's'}${c ? `, ${c} Child${c === 1 ? '' : 'ren'}` : ''}`;
};

const startOf = (q, quote) => quote?.startDate || q?.startDate;
const nightsOf = (q, quote) => quote?.nights ?? q?.nights ?? 0;

const travelDates = (q, quote) => {
  const start = startOf(q, quote);
  if (!start) return 'To be confirmed';
  const end = new Date(start);
  end.setDate(end.getDate() + nightsOf(q, quote));
  return `${dt(start)} – ${dt(end)}`;
};

const duration = (q, quote) => {
  const n = nightsOf(q, quote);
  return `${n} Night${n === 1 ? '' : 's'} / ${n + 1} Day${n === 1 ? '' : 's'}`;
};

const destination = (q) =>
  (q?.destinations || []).map((d) => d?.name).filter(Boolean).join(', ') || 'your holiday';

const hotelSummary = (quote) => {
  const names = [...new Set((pkgOf(quote)?.hotels || [])
    .filter((h) => !h.isAlternative)
    .map((h) => h.hotelName)
    .filter(Boolean))];
  return names.join(', ') || 'As per itinerary';
};

const transferSummary = (quote) => {
  const names = [...new Set((pkgOf(quote)?.activities || [])
    .filter((a) => /ferry|cruise|speed ?boat|seaplane|dhoni|transfer/i.test(`${a.name} ${a.ticketType}`))
    .map((a) => String(a.ticketType || a.name).split(':')[0].trim())
    .filter(Boolean))];
  return names.join(', ') || 'As per itinerary';
};

const packageValue = (quote) =>
  quote?.pricing?.total || pkgOf(quote)?.sellingPrice || 0;

// Grouped so the editor's dropdown stays navigable as this list grows.
export const TEMPLATE_SOURCES = [
  { key: 'manual', group: 'Manual', label: 'Type it in each time', resolve: () => '' },

  { key: 'guest_name', group: 'Guest', label: 'Guest name (with salutation)', resolve: ({ query }) => guestName(query) },
  { key: 'guest_first_name', group: 'Guest', label: 'Guest first name', resolve: ({ query }) => String(query?.guest?.name || 'Guest').split(/\s+/)[0] },
  { key: 'guest_phone', group: 'Guest', label: 'Guest phone', resolve: ({ query }) => {
    const p = (query?.guest?.phones || []).find((x) => x.isPrimary) || query?.guest?.phones?.[0];
    return p ? `+${p.countryCode || '91'} ${p.number}` : '';
  } },
  { key: 'guest_email', group: 'Guest', label: 'Guest email', resolve: ({ query }) => query?.guest?.email || '' },
  { key: 'traveller_count', group: 'Guest', label: 'Traveller count (2 Adults, 1 Child)', resolve: ({ query }) => travellers(query) },

  { key: 'trip_no', group: 'Trip', label: 'Trip / query number', resolve: ({ query }) => String(query?.queryNumber || '') },
  { key: 'destination', group: 'Trip', label: 'Destination', resolve: ({ query }) => destination(query) },
  { key: 'travel_dates', group: 'Trip', label: 'Travel dates (range)', resolve: ({ query, quote }) => travelDates(query, quote) },
  { key: 'start_date', group: 'Trip', label: 'Start date', resolve: ({ query, quote }) => dt(startOf(query, quote)) },
  { key: 'end_date', group: 'Trip', label: 'End date', resolve: ({ query, quote }) => {
    const start = startOf(query, quote);
    if (!start) return '';
    const end = new Date(start);
    end.setDate(end.getDate() + nightsOf(query, quote));
    return dt(end);
  } },
  { key: 'duration', group: 'Trip', label: 'Duration (3 Nights / 4 Days)', resolve: ({ query, quote }) => duration(query, quote) },

  { key: 'package_name', group: 'Quote', label: 'Package name', resolve: ({ quote }) => pkgOf(quote)?.name || 'Holiday Package' },
  { key: 'package_value', group: 'Quote', label: 'Package value', resolve: ({ quote }) => inr(packageValue(quote)) },
  { key: 'hotel_summary', group: 'Quote', label: 'Hotels in the package', resolve: ({ quote }) => hotelSummary(quote) },
  { key: 'transfer_summary', group: 'Quote', label: 'Transfers / ferries in the package', resolve: ({ quote }) => transferSummary(quote) },

  { key: 'booking_no', group: 'Booking', label: 'Booking number', resolve: ({ booking }) => String(booking?.bookingNumber || '') },
  { key: 'booking_total', group: 'Booking', label: 'Booking total', resolve: ({ booking, quote }) => inr(booking?.totalAmount ?? packageValue(quote)) },

  { key: 'amount_due', group: 'Money', label: 'Amount payable now', resolve: ({ installment, quote }) => inr(installment?.amount ?? packageValue(quote)) },
  { key: 'amount_paid', group: 'Money', label: 'Amount received', resolve: ({ installment }) => inr(installment?.paidAmount ?? installment?.amount) },
  { key: 'balance_due', group: 'Money', label: 'Balance still due', resolve: ({ installment, booking }) => {
    if (installment) return inr((installment.amount || 0) - (installment.paidAmount || 0) || installment.amount);
    return inr(Math.max(0, (booking?.totalAmount || 0) - (booking?.paidAmount || 0)));
  } },
  { key: 'payment_date', group: 'Money', label: 'Payment date', resolve: ({ installment }) => dt(installment?.paidOn) },
  { key: 'due_date', group: 'Money', label: 'Instalment due date', resolve: ({ installment }) => dt(installment?.dueDate) },
  { key: 'receipt_number', group: 'Money', label: 'Receipt number', resolve: ({ installment }) => String(installment?.installmentNumber || '') },
  { key: 'invoice_number', group: 'Money', label: 'Invoice number', resolve: ({ invoice }) => String(invoice?.invoiceNumber || '') },
  { key: 'invoice_date', group: 'Money', label: 'Invoice date', resolve: ({ invoice }) => dt(invoice?.invoiceDate) },
  { key: 'invoice_amount', group: 'Money', label: 'Invoice amount', resolve: ({ invoice }) => inr(invoice?.amount) },

  { key: 'company_name', group: 'Company', label: 'Company name', resolve: ({ org }) => org?.brandName || org?.officialName || company.name },
  { key: 'company_short', group: 'Company', label: 'Company short name', resolve: ({ org }) => org?.brandName || org?.officialName || company.name },
  { key: 'company_phone', group: 'Company', label: 'Company phone', resolve: ({ org }) => org?.supportPhones?.[0] || company.phones?.[0] || '' },
  { key: 'company_website', group: 'Company', label: 'Company website', resolve: ({ org }) => org?.website || company.website || '' },

  { key: 'quotation_link', group: 'Links', label: 'Quotation link', resolve: ({ links }) => links?.quotation_link || links?.quotation || '' },
  { key: 'booking_link', group: 'Links', label: 'Confirmed package link', resolve: ({ links }) => links?.booking_link || links?.booking || '' },
  { key: 'receipt_link', group: 'Links', label: 'Receipt link', resolve: ({ links }) => links?.receipt_link || links?.receipt || '' },
  { key: 'invoice_link', group: 'Links', label: 'GST invoice link', resolve: ({ links }) => links?.invoice_link || links?.invoice || '' },
  { key: 'document_link', group: 'Links', label: 'Travel documents link', resolve: ({ links }) => links?.document_link || links?.documents || '' },
  { key: 'payment_link', group: 'Links', label: 'Payment link', resolve: ({ links }) => links?.payment_link || links?.payment || '' },
  // Mirrors the server's payment_details: a payment link, else the first bank account from the
  // Org Profile, else the company phone.
  { key: 'payment_details', group: 'Money', label: 'How to pay (bank details / link)', resolve: ({ links, org }) => {
    if (links?.payment_link) return links.payment_link;
    const bank = (org?.bankAccounts || []).find((b) => b?.accNo);
    if (bank) {
      return [
        bank.holder && `A/C Name: ${bank.holder}`,
        bank.bank && `Bank: ${bank.bank}${bank.branch ? `, ${bank.branch}` : ''}`,
        `A/C No: ${bank.accNo}`,
        bank.ifsc && `IFSC: ${bank.ifsc}`,
      ].filter(Boolean).join('\n');
    }
    const phone = org?.supportPhones?.[0];
    return phone ? `Please call us on ${phone} for payment details.` : '';
  } },
  { key: 'review_link', group: 'Links', label: 'Review link', resolve: ({ links, org }) =>
    links?.review_link || links?.review || company.whyUs?.reviewLinks?.[0]?.url || org?.website || company.website || '' },
];

// One day of the trip: filled only by the automatic "today's plan" message each morning.
TEMPLATE_SOURCES.push(
  { key: 'day_number', group: 'Trip day', label: 'Day number (automatic daily message)', resolve: ({ day }) => (day?.dayNumber ? String(day.dayNumber) : '') },
  { key: 'day_title', group: 'Trip day', label: "Day's title (automatic daily message)", resolve: ({ day }) => String(day?.title || '') },
  { key: 'day_plan', group: 'Trip day', label: "Day's plan (automatic daily message)", resolve: ({ day }) => String(day?.description || '') },
);

export const SOURCE_GROUPS = [...new Set(TEMPLATE_SOURCES.map((s) => s.group))];

export const sourceByKey = (key) => TEMPLATE_SOURCES.find((s) => s.key === key);

export const sourceLabel = (key) => sourceByKey(key)?.label || key;

// Resolves one source against a trip context, never throwing — a template that
// references a field this trip doesn't have yet should render blank and be
// flagged in the modal, not break the whole preview.
export function resolveSource(key, ctx) {
  const src = sourceByKey(key);
  if (!src) return '';
  try {
    return String(src.resolve(ctx || {}) ?? '');
  } catch {
    return '';
  }
}

// { placeholder: value } for a stored template.
export function resolveTemplateValues(tpl, ctx) {
  const out = {};
  for (const v of tpl?.variables || []) {
    out[v.name] = resolveSource(v.source, ctx) || v.fallback || '';
  }
  // A placeholder typed into the body but never given a variable row still
  // needs a box in the modal, so surface it as a blank manual field.
  for (const m of String(tpl?.body || '').matchAll(/\{\{(\w+)\}\}/g)) {
    if (!(m[1] in out)) out[m[1]] = '';
  }
  return out;
}

// Substitutes {{placeholders}} so the agent previews the exact message.
export function renderBody(body, values) {
  return String(body || '').replace(/\{\{(\w+)\}\}/g, (m, k) => (values?.[k] ?? m));
}
