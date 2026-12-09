import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { format } from 'date-fns';
import { bookingsApi } from '../../api/bookings.js';
import { orgProfileApi } from '../../api/orgProfile.js';
import { money } from '../../lib/pricing.js';
import { company } from '../../config/company.js';

export default function InvoiceViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: b, isLoading } = useQuery({ queryKey: ['booking', id], queryFn: () => bookingsApi.get(id) });
  // The letterhead is the tenant's own, not the static config — every company
  // on the platform prints this page.
  const { data: org } = useQuery({ queryKey: ['org-profile'], queryFn: orgProfileApi.get, staleTime: 300_000 });
  const seller = {
    name: org?.brandName || org?.officialName || company.name,
    email: org?.emails?.[0] || company.emails?.[0],
    phone: org?.supportPhones?.[0] || company.phones?.[0],
  };

  if (isLoading) return <div className="py-20 text-center text-gray-400">Loading…</div>;
  if (!b) return <div className="py-20 text-center text-gray-500">Invoice not found.</div>;

  const cur = b.currency;
  const guest = b.guest;

  return (
    <div>
      <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-6 py-3 text-sm print:hidden">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-600 hover:text-gray-900"><ArrowLeft size={18} /></button>
          <span className="font-semibold text-gray-900">Invoice INV-{b.bookingNumber}</span>
          <Link to="/accounting/invoices" className="text-gray-500 hover:text-gray-800">/ Invoices</Link>
        </div>
        <button onClick={() => window.print()} className="btn-primary text-sm"><Printer size={14} /> Print</button>
      </div>

      <div className="mx-auto max-w-3xl px-8 py-10">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">PROFORMA INVOICE</h1>
            <p className="text-sm text-gray-500">INV-{b.bookingNumber} · {format(new Date(b.createdAt), 'd MMM yyyy')}</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-lg font-bold text-brand-700">{seller.name}</p>
            <p className="text-gray-500">{seller.email}</p>
            <p className="text-gray-500">{seller.phone}</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 border-y border-gray-200 py-5">
          <div>
            <p className="text-xs uppercase text-gray-400">Billed To</p>
            <p className="font-semibold text-gray-900">{[guest?.salutation, guest?.name].filter(Boolean).join(' ')}</p>
            {guest?.phones?.[0] && <p className="text-sm text-gray-500">+{guest.phones[0].countryCode} {guest.phones[0].number}</p>}
            {guest?.email && <p className="text-sm text-gray-500">{guest.email}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase text-gray-400">Trip</p>
            <p className="font-semibold text-gray-900">{(b.destinations || []).map((d) => d.name).join(', ')}</p>
            <p className="text-sm text-gray-500">{b.startDate ? format(new Date(b.startDate), 'd MMM') : ''}{b.endDate ? ` – ${format(new Date(b.endDate), 'd MMM yyyy')}` : ''} · {b.nights}N/{b.days_count}D</p>
          </div>
        </div>

        {/* The guest is billed the package at its selling price. The booking's cost lines are
            what the agency pays its suppliers, so they are listed only as what the package
            includes — never with their rates or amounts. */}
        <table className="rt mt-6 w-full text-sm">
          <thead className="border-b border-gray-300 text-left text-xs uppercase text-gray-400">
            <tr><th className="py-2">Description</th><th className="text-right">Amount</th></tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-100 align-top">
              <td data-card="title" className="py-2">
                <span className="font-medium text-gray-900">
                  Tour package{(b.destinations || []).length ? ` — ${b.destinations.map((d) => d.name).join(', ')}` : ''}{b.nights ? ` (${b.nights}N/${b.days_count || b.nights + 1}D)` : ''}
                </span>
                {(b.costItems || []).length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-xs text-gray-500">
                    {b.costItems.map((it, i) => (
                      <li key={it._id || i}>{it.label}{it.meta ? ` (${it.meta})` : ''}</li>
                    ))}
                  </ul>
                )}
              </td>
              <td data-th="Amount" className="py-2 text-right font-medium">{money(b.totalAmount, cur)}</td>
            </tr>
          </tbody>
        </table>

        <div className="ml-auto mt-6 w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-base font-bold text-gray-900"><span>Grand Total</span><span>{money(b.totalAmount, cur)}</span></div>
          <div className="flex justify-between text-green-700"><span>Paid</span><span>{money(b.paidAmount, cur)}</span></div>
          <div className="flex justify-between border-t border-gray-200 pt-1 font-semibold text-red-600"><span>Balance Due</span><span>{money(b.balanceDue, cur)}</span></div>
        </div>

        <p className="mt-10 text-xs text-gray-400">This is a proforma invoice and not a tax invoice. {seller.name} · Thank you for your business.</p>
      </div>
    </div>
  );
}
