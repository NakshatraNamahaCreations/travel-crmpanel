import { cn } from '../../lib/cn.js';

/**
 * Clean page header: a large plain title, a grey line under it, and the page's own
 * search / buttons on the right. A thin rule separates it from the page body.
 */
export default function PageBanner({ title, subtitle, right, className, children }) {
  return (
    <div className={cn('mb-6 border-b border-slate-200/70 pb-5', className)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight text-slate-900 sm:text-[30px]">{title}</h1>
          {subtitle && <div className="mt-1.5 flex items-center gap-2 text-[14.5px] text-slate-500">{subtitle}</div>}
        </div>
        {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
      </div>
      {children}
    </div>
  );
}
