import { cn } from '../../lib/cn.js';

// Travel photos behind the navy page banners (beaches, flights, lakes).
// Each page gets the same picture every time, picked from its title.
const PHOTOS = [
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=70',
  'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=1600&q=70',
  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1600&q=70',
  'https://images.unsplash.com/photo-1530521954074-e64f6810b32d?w=1600&q=70',
  'https://images.unsplash.com/photo-1586500036706-41963de24d8b?w=1600&q=70',
];
const photoFor = (key = '') => PHOTOS[[...String(key)].reduce((n, c) => n + c.charCodeAt(0), 0) % PHOTOS.length];

/**
 * Navy & gold page header with a soft travel photo: serif title, a small line under it,
 * and the page's own search / buttons on the right.
 */
export default function PageBanner({ title, subtitle, right, className, children }) {
  return (
    <div className={cn('lux-banner relative mb-5 overflow-hidden rounded-2xl bg-brand-900 text-white shadow-md', className)}>
      <img src={photoFor(title)} alt="" aria-hidden="true" loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-brand-900 via-brand-900/90 to-brand-900/40" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-gold-400/0 via-gold-400/80 to-gold-400/0" />
      <div className="relative flex flex-wrap items-end justify-between gap-4 px-5 py-5 sm:px-7 sm:py-6">
        <div className="min-w-0">
          <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold-300/90">Travel CRM</p>
          <h1 className="text-[24px] font-semibold leading-tight text-white sm:text-[28px]">{title}</h1>
          {subtitle && <div className="mt-1.5 flex items-center gap-2 text-[13px] text-slate-300">{subtitle}</div>}
        </div>
        {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
      </div>
      {children}
    </div>
  );
}
