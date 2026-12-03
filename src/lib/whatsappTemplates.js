// Catalog of the WhatsApp Business templates used across a trip's lifecycle.
//
// IMPORTANT: `name` must match a template that already exists AND is approved
// in the Gallabox dashboard, and every key in `vars` must match that
// template's {{placeholder}} names exactly — Gallabox rejects the send
// otherwise. `body` here is only the on-screen preview so an agent can see
// what the guest will receive; the real copy lives in Gallabox.
//
// `fill(ctx)` maps our trip data onto those placeholders. ctx is:
//   { query, quote, booking, installment, invoice, org, links }

import { format } from 'date-fns';
import { company } from '../config/company.js';
import { tripNo } from './format.js';

const inr = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const dt = (d) => (d ? format(new Date(d), 'd MMM, yyyy') : '');

const guestName = (q) => [q?.guest?.salutation, q?.guest?.name].filter(Boolean).join(' ') || 'Guest';
const travellers = (q) => {
  const a = q?.pax?.adults || 0;
  const c = q?.pax?.children?.length || 0;
  return `${a} Adult${a === 1 ? '' : 's'}${c ? `, ${c} Child${c === 1 ? '' : 'ren'}` : ''}`;
};
const travelDates = (q, quote) => {
  const start = quote?.startDate || q?.startDate;
  const nights = quote?.nights ?? q?.nights ?? 0;
  if (!start) return 'To be confirmed';
  const end = new Date(start);
  end.setDate(end.getDate() + nights);
  return `${dt(start)} – ${dt(end)}`;
};
const duration = (q, quote) => {
  const n = quote?.nights ?? q?.nights ?? 0;
  return `${n} Night${n === 1 ? '' : 's'} / ${n + 1} Day${n === 1 ? '' : 's'}`;
};
const pkgName = (quote) => quote?.packages?.[quote?.selectedPackageIndex || 0]?.name
  || quote?.packages?.[0]?.name || 'Maldives Holiday Package';
const pkgValue = (quote) => quote?.pricing?.total
  || quote?.packages?.[quote?.selectedPackageIndex || 0]?.sellingPrice || 0;

const hotelSummary = (quote) => {
  const pkg = quote?.packages?.[quote?.selectedPackageIndex || 0] || quote?.packages?.[0];
  const names = [...new Set((pkg?.hotels || []).filter((h) => !h.isAlternative).map((h) => h.hotelName).filter(Boolean))];
  return names.join(', ') || 'As per itinerary';
};
const ferrySummary = (quote) => {
  const pkg = quote?.packages?.[quote?.selectedPackageIndex || 0] || quote?.packages?.[0];
  const names = [...new Set((pkg?.activities || [])
    .filter((a) => /ferry|cruise|speed ?boat|seaplane|dhoni/i.test(`${a.name} ${a.ticketType}`))
    .map((a) => String(a.ticketType || a.name).split(':')[0].trim())
    .filter(Boolean))];
  return names.join(', ') || 'As per itinerary';
};

export const WHATSAPP_TEMPLATES = [
  {
    key: 'quotation_sent',
    needs: { kind: 'quote', as: 'quotation' },
    label: 'Quotation Sent',
    name: 'quotation_sent',
    stage: 'quote',
    get body() {
      return `🏝️ *Your Maldives Holiday Quotation Is Ready*

Hi {{customer_name}} 👋

Thank you for choosing ${company.shortName || company.name}.

Your customized Maldives holiday quotation is ready:

📅 Travel dates: {{travel_dates}}
👨‍👩‍👧‍👦 Travellers: {{traveller_count}}
🏝️ Duration: {{duration}}
💰 Package value: ₹{{amount}}

📄 View your quotation: {{quotation_link}}

Please review the itinerary and let us know if you'd like any changes.`;
    },
    fill: ({ query, quote, links }) => ({
      customer_name: guestName(query),
      travel_dates: travelDates(query, quote),
      traveller_count: travellers(query),
      duration: duration(query, quote),
      amount: inr(pkgValue(quote)),
      quotation_link: links?.quotation || '',
    }),
  },
  {
    key: 'enquiry_received',
    label: 'Enquiry Received',
    name: 'enquiry_received',
    stage: 'quote',
    get body() {
      return `🙏 *Thank You for Your Enquiry*

Hi {{customer_name}} 👋

We've received your enquiry and our holiday expert is already working on it.

🔖 Reference: {{trip_no}}
📅 Travel dates: {{travel_dates}}
👨‍👩‍👧‍👦 Travellers: {{traveller_count}}

You'll receive a customized quotation shortly. For anything urgent, ${company.phones?.[0] ? `call us on ${company.phones[0]}` : 'reply to this message'}.`;
    },
    fill: ({ query, quote }) => ({
      customer_name: guestName(query),
      trip_no: tripNo(query) || '',
      travel_dates: travelDates(query, quote),
      traveller_count: travellers(query),
    }),
  },
  {
    key: 'quotation_followup',
    needs: { kind: 'quote', as: 'quotation' },
    label: 'Quotation Follow-up',
    name: 'quotation_followup',
    stage: 'quote',
    get body() {
      return `*Quotation Follow-up*

Hi {{customer_name}} 👋

Just checking in regarding your ${company.shortName || company.name} holiday quotation for {{travel_dates}}. 🏝️

If you'd like changes to hotels, itinerary, activities, duration or budget, our team will be happy to customize it.

📄 View your quotation: {{quotation_link}}

If everything looks good, reply "APPROVE" and we'll take you through the next steps.`;
    },
    fill: ({ query, quote, links }) => ({
      customer_name: guestName(query),
      travel_dates: travelDates(query, quote),
      quotation_link: links?.quotation || '',
    }),
  },
  {
    key: 'payment_request',
    label: 'Quotation Approved — Payment Request',
    name: 'payment_request',
    stage: 'payment',
    get body() {
      return `*Quotation Approved - Payment Request*

Hi {{customer_name}} 👋

Your ${company.shortName || company.name} package has been approved and is ready for booking.

💰 Amount payable: ₹{{payment_amount}}

💳 Make Payment: {{payment_link}}

Once payment is received, we'll proceed with the hotel, ferry and travel arrangements.`;
    },
    fill: ({ query, installment, quote, links }) => ({
      customer_name: guestName(query),
      payment_amount: inr(installment?.amount ?? pkgValue(quote)),
      payment_link: links?.payment || '',
    }),
  },
  {
    key: 'payment_receipt',
    needs: { kind: 'receipt', as: 'receipt' },
    label: 'Payment Receipt',
    name: 'payment_receipt',
    stage: 'payment',
    get body() {
      return `✅ *Payment Receipt*

Hi {{customer_name}},

Thank you for your payment towards your ${company.shortName || company.name} holiday package.

💰 Amount received: ₹{{amount}}
🧾 Receipt No.: {{receipt_number}}
📅 Payment Date: {{payment_date}}

📄 View / Download Receipt: {{receipt_link}}

Your booking arrangements will continue as planned. 🏝️`;
    },
    fill: ({ query, installment, links }) => ({
      customer_name: guestName(query),
      amount: inr(installment?.paidAmount ?? installment?.amount),
      receipt_number: String(installment?.installmentNumber || ''),
      payment_date: dt(installment?.paidOn),
      receipt_link: links?.receipt || '',
    }),
  },
  {
    key: 'next_instalment',
    label: 'Next Instalment Reminder',
    name: 'next_instalment_reminder',
    stage: 'payment',
    get body() {
      return `🏝️ *Next Instalment Reminder – ${company.shortName || company.name}*

Hi {{customer_name}},

Thank you for your initial payment. ❤️

The next instalment of ₹{{pending_amount}} is now due, so our team can confirm your hotels, ferry tickets and transfers.

📅 Travel dates: {{travel_dates}}
💰 Next instalment: ₹{{pending_amount}}

💳 Complete Payment: {{payment_link}}

If you've already paid, simply share the payment reference with us.`;
    },
    fill: ({ query, quote, installment, links }) => ({
      customer_name: guestName(query),
      pending_amount: inr((installment?.amount || 0) - (installment?.paidAmount || 0) || installment?.amount),
      travel_dates: travelDates(query, quote),
      payment_link: links?.payment || '',
    }),
  },
  {
    key: 'instalment_overdue',
    label: 'Instalment Overdue',
    name: 'instalment_overdue',
    stage: 'payment',
    get body() {
      return `⏰ *Payment Reminder – ${company.shortName || company.name}*

Hi {{customer_name}},

Your instalment of ₹{{pending_amount}} was due on {{due_date}} and we haven't received it yet.

📅 Travel dates: {{travel_dates}}
💰 Amount pending: ₹{{pending_amount}}

💳 Complete Payment: {{payment_link}}

Hotels and transfers are held only until this payment clears, so please complete it at the earliest. If you've already paid, share the payment reference and we'll update our records.`;
    },
    fill: ({ query, quote, installment, links }) => ({
      customer_name: guestName(query),
      pending_amount: inr((installment?.amount || 0) - (installment?.paidAmount || 0) || installment?.amount),
      due_date: dt(installment?.dueDate),
      travel_dates: travelDates(query, quote),
      payment_link: links?.payment || '',
    }),
  },
  {
    key: 'balance_cleared',
    label: 'Full Payment Received',
    name: 'balance_cleared',
    stage: 'payment',
    needs: { kind: 'receipt', as: 'receipt' },
    body: `✅ *Full Payment Received — Thank You!*

Hi {{customer_name}},

We've received the full payment for your Maldives holiday package. There is nothing further pending. 🎉

💰 Total paid: ₹{{amount_paid}}
🧾 Booking No.: {{booking_no}}

📄 View / Download Receipt: {{receipt_link}}

Your travel documents will reach you shortly before departure. 🏝️`,
    fill: ({ query, booking, links }) => ({
      customer_name: guestName(query),
      amount_paid: inr(booking?.paidAmount ?? booking?.total),
      booking_no: String(booking?.bookingNumber || tripNo(query) || ''),
      receipt_link: links?.receipt || '',
    }),
  },
  {
    key: 'proforma_invoice',
    label: 'Proforma Invoice',
    name: 'proforma_invoice',
    stage: 'payment',
    needs: { kind: 'invoice', as: 'invoice' },
    body: `📄 *Proforma Invoice*

Hi {{customer_name}},

Your proforma invoice for the Maldives holiday package is ready.

Invoice No.: {{invoice_number}}
Invoice Date: {{invoice_date}}
Amount: ₹{{invoice_amount}}

📄 View / Download: {{invoice_link}}

This is a proforma for your approval — the tax invoice follows once payment is received.`,
    fill: ({ query, invoice, links }) => ({
      customer_name: guestName(query),
      invoice_number: String(invoice?.invoiceNumber || ''),
      invoice_date: dt(invoice?.invoiceDate),
      invoice_amount: inr(invoice?.amount),
      invoice_link: links?.invoice || '',
    }),
  },
  {
    key: 'gst_invoice',
    needs: { kind: 'invoice', as: 'invoice' },
    label: 'GST Invoice',
    name: 'gst_invoice',
    stage: 'payment',
    body: `🧾 *GST Invoice*

Hi {{customer_name}},

Your GST Invoice for your Maldives holiday package has been generated.

Invoice No.: {{invoice_number}}
Invoice Date: {{invoice_date}}
Invoice Amount: ₹{{invoice_amount}}

📄 View / Download Invoice: {{invoice_link}}

Please keep this invoice for your records.`,
    fill: ({ query, invoice, links }) => ({
      customer_name: guestName(query),
      invoice_number: String(invoice?.invoiceNumber || ''),
      invoice_date: dt(invoice?.invoiceDate),
      invoice_amount: inr(invoice?.amount),
      invoice_link: links?.invoice || '',
    }),
  },
  {
    key: 'package_confirmed',
    needs: { kind: 'quote', as: 'booking' },
    label: 'Package Confirmed',
    name: 'package_confirmed',
    stage: 'booking',
    get body() {
      return `🎉 *Your Maldives Holiday Is Confirmed!*

Hi {{customer_name}},

We're happy to officially confirm your ${company.shortName || company.name} holiday package.

🏝️ Package: {{package_name}}
📅 Travel dates: {{travel_dates}}
👨‍👩‍👧‍👦 Travellers: {{traveller_count}}
🏨 Hotels: {{hotel_summary}}
🚢 Ferry: {{ferry_summary}}

📄 View confirmed package: {{booking_link}}`;
    },
    fill: ({ query, quote, links }) => ({
      customer_name: guestName(query),
      package_name: pkgName(quote),
      travel_dates: travelDates(query, quote),
      traveller_count: travellers(query),
      hotel_summary: hotelSummary(quote),
      ferry_summary: ferrySummary(quote),
      booking_link: links?.booking || '',
    }),
  },
  {
    key: 'travel_documents',
    needs: { kind: 'voucher', as: 'documents' },
    label: 'Final Travel Documents',
    name: 'travel_documents',
    stage: 'booking',
    body: `🏝️ *Your Maldives Travel Documents Are Ready!*

Hi {{customer_name}},

Your final travel documents are ready — hotel details, ferry details, transfers, sightseeing plan, day-wise itinerary and activity details.

📄 View Your Travel Documents: {{document_link}}

Please keep these accessible during your trip. Our local team will assist you throughout. 🌊`,
    fill: ({ query, links }) => ({
      customer_name: guestName(query),
      document_link: links?.documents || '',
    }),
  },
  {
    key: 'pre_departure',
    label: 'Pre-Departure Reminder',
    name: 'pre_departure',
    stage: 'booking',
    needs: { kind: 'voucher', as: 'documents' },
    get body() {
      return `✈️ *Your Maldives Trip Starts Soon!*

Hi {{customer_name}},

Your holiday begins on {{start_date}} — here's everything in one place.

🏨 Hotels: {{hotel_summary}}
🛥️ Transfers: {{transfer_summary}}
👨‍👩‍👧‍👦 Travellers: {{traveller_count}}

📄 Travel Documents: {{document_link}}

Please carry a valid photo ID for every traveller and keep your documents handy. Anything you need, ${company.phones?.[0] ? `call us on ${company.phones[0]}` : 'reply to this message'}. 🌊`;
    },
    fill: ({ query, quote, links }) => ({
      customer_name: guestName(query),
      start_date: dt(quote?.startDate || query?.startDate),
      hotel_summary: hotelSummary(quote),
      transfer_summary: ferrySummary(quote),
      traveller_count: travellers(query),
      document_link: links?.documents || '',
    }),
  },
  {
    key: 'post_trip_review',
    label: 'Post-Trip / Review',
    name: 'post_trip_review',
    stage: 'booking',
    get body() {
      return `❤️ *We Hope You Had an Amazing Maldives Journey*

Hi {{customer_name}},

We hope you had a wonderful time exploring the Maldives with ${company.shortName || company.name}. 🏝️🌊

If you enjoyed your experience, we'd truly appreciate a review.

⭐ Share your experience: {{review_link}}

Thank you once again — we hope to welcome you back soon!`;
    },
    fill: ({ query, links }) => ({
      customer_name: guestName(query),
      review_link: links?.review || company.whyUs?.reviewLinks?.[0]?.url || company.website || '',
    }),
  },
];

export const templateByKey = (key) => WHATSAPP_TEMPLATES.find((t) => t.key === key);

// Substitute {{placeholders}} into the preview body so the agent sees the
// exact message the guest will get.
export function renderTemplateBody(tpl, values) {
  return String(tpl?.body || '').replace(/\{\{(\w+)\}\}/g, (m, k) => (values?.[k] ?? m));
}
