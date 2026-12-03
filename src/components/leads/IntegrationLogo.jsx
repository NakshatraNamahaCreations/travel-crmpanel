import { Code2 } from 'lucide-react';
import { cn } from '../../lib/cn.js';

/** Platform marks for the Integrations pages. Simple SVGs so no image assets are needed. */
export function GoogleAdsMark({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M17.6 7.4a6 6 0 0 1 8.2 2.2l13.6 23.6a6 6 0 1 1-10.4 6L15.4 15.6a6 6 0 0 1 2.2-8.2z" fill="#4285F4" />
      <path d="M15.6 15.4 4.8 34.2a6 6 0 0 0 10.4 6l10.4-18z" fill="#FBBC04" />
      <circle cx="10" cy="37.2" r="6" fill="#34A853" />
    </svg>
  );
}

export function MetaMark({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M8.5 30.5c0-7.2 3.7-14 8.3-14 3.4 0 5.8 3 8.9 8.2 3 5 5.3 8.6 8 8.6 2.3 0 3.8-2.2 3.8-5.6 0-5.4-2.6-11.2-6-11.2-1.9 0-3.6 1.5-5.3 3.7"
        fill="none" stroke="#0866FF" strokeWidth="4.2" strokeLinecap="round"
      />
      <path
        d="M25.7 24.7C22.6 19.5 20.2 16.5 16.8 16.5c-4.6 0-8.3 6.8-8.3 14 0 2.6 1.2 4.4 3.3 4.4 2.6 0 4.6-2.7 7.6-7.8"
        fill="none" stroke="#0866FF" strokeWidth="4.2" strokeLinecap="round"
      />
    </svg>
  );
}

export function ApiMark({ className = 'h-12 w-12' }) {
  return (
    <span className={cn('grid place-items-center rounded-xl bg-slate-900 text-white', className)} aria-hidden="true">
      <Code2 className="h-1/2 w-1/2" strokeWidth={2.5} />
    </span>
  );
}

export const INTEGRATION_KINDS = [
  {
    type: 'google_ads',
    slug: 'google-ads',
    group: 'platform',
    title: 'Google Ads Lead Form',
    subtitle: 'Integrate Lead Form on Ads',
    newTitle: 'Google Ads Integration',
    defaultName: 'Google Ads',
    defaultDescription: 'Leads from Google Ads Lead Forms',
    Mark: GoogleAdsMark,
  },
  {
    type: 'meta',
    slug: 'meta',
    group: 'platform',
    title: 'Meta (FB/Insta) Page Leads',
    subtitle: 'Bring leads from FB/Insta Pages',
    newTitle: 'Meta Integration',
    defaultName: 'Meta Ads',
    defaultDescription: "Leads from Meta (Facebook / Instagram) Page's Ads",
    Mark: MetaMark,
  },
  {
    type: 'api',
    slug: 'api',
    group: 'custom',
    title: 'API Integration',
    subtitle: 'Integrate with Landing Page, ChatBots using API and Tokens',
    newTitle: 'API Integration',
    defaultName: '',
    defaultDescription: '',
    Mark: ApiMark,
  },
];

export const kindFor = (type) => INTEGRATION_KINDS.find((k) => k.type === type) || INTEGRATION_KINDS[2];
export const kindForSlug = (slug) => INTEGRATION_KINDS.find((k) => k.slug === slug) || null;

export default function IntegrationLogo({ type, className }) {
  const { Mark } = kindFor(type);
  return <Mark className={className} />;
}
