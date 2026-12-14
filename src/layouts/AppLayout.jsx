import { PageLoading } from '../components/PageLoading.jsx';
import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import { X, AlertTriangle, Lock } from 'lucide-react';
import TopNav from '../components/TopNav.jsx';
import Sidebar, { DesktopHeader } from '../components/Sidebar.jsx';
import { useAuth } from '../store/AuthContext.jsx';
import { moduleForPath, moduleLabel } from '../config/modules.js';
import { pageForPath } from '../lib/permissions.js';
import { useQuery } from '@tanstack/react-query';
import { orgProfileApi } from '../api/orgProfile.js';
import { applyOrgProfile } from '../config/company.js';

// Renewal reminders start this many days before the subscription lapses, and
// dismissing one only silences it for the snooze window — so the client keeps
// being reminded through the final month instead of dismissing once and
// forgetting until they are locked out.
const REMINDER_DAYS = 30;
const SNOOZE_MS = 60 * 60 * 1000; // 1 hour
const TICK_MS = 60 * 1000; // re-evaluate without needing a page reload
const DAY_MS = 24 * 60 * 60 * 1000;

const snoozeKey = (orgId) => `subRenewalSnoozedAt:${orgId || 'current'}`;

function readSnoozedAt(orgId) {
  try {
    return Number(localStorage.getItem(snoozeKey(orgId))) || 0;
  } catch {
    return 0; // private mode / blocked storage — just keep showing the banner
  }
}

// Amber strip through the last REMINDER_DAYS days of the subscription, red
// once it has lapsed. An expired subscription no longer locks the tenant out
// (only the owner's manual suspension does), so this banner is what an overdue
// client actually sees — and the expired state cannot be snoozed away.
function SubscriptionBanner() {
  const { organization } = useAuth();
  const orgId = organization?._id;
  const exp = organization?.subscription?.expiresAt;

  // Snapshot of "now" that advances on a timer, so the banner comes back on its
  // own once the snooze expires and the day count stays current.
  const [now, setNow] = useState(() => Date.now());
  const [snoozedAt, setSnoozedAt] = useState(() => readSnoozedAt(orgId));

  useEffect(() => setSnoozedAt(readSnoozedAt(orgId)), [orgId]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(t);
  }, []);

  if (!exp) return null; // never expires
  const msLeft = new Date(exp).getTime() - now;
  if (msLeft > REMINDER_DAYS * DAY_MS) return null;

  const lapsed = msLeft < 0;
  // A lapsed subscription is not snoozable — it stays on screen until renewed.
  if (!lapsed && now - snoozedAt < SNOOZE_MS) return null;

  const daysLeft = Math.ceil(msLeft / DAY_MS);
  const daysOver = Math.max(1, Math.floor(-msLeft / DAY_MS));
  const urgent = lapsed || daysLeft <= 7;
  const dateStr = new Date(exp).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const snooze = () => {
    const at = Date.now();
    try {
      localStorage.setItem(snoozeKey(orgId), String(at));
    } catch {
      /* storage blocked — the banner simply stays up */
    }
    setSnoozedAt(at);
  };

  return (
    <div
      className={`flex items-center gap-2 px-4 py-2 text-sm ${
        urgent ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
      }`}
    >
      <AlertTriangle size={15} className="shrink-0" />
      {lapsed ? (
        <span>
          Your subscription expired {daysOver === 1 ? 'yesterday' : `${daysOver} days ago`} (<b>{dateStr}</b>) — please
          renew to keep using the CRM.
        </span>
      ) : (
        <span>
          Your subscription {daysLeft <= 1 ? 'expires today' : `expires in ${daysLeft} days`} (<b>{dateStr}</b>) — renew
          now to avoid interruption.
        </span>
      )}
      {!lapsed && (
        <button
          className={`ml-auto shrink-0 ${urgent ? 'text-red-600 hover:text-red-900' : 'text-amber-600 hover:text-amber-900'}`}
          onClick={snooze}
          title="Remind me again in an hour"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

// Shown instead of the page when the company's plan excludes the module that
// owns the route. The nav already hides these links; this catches a direct URL,
// a bookmark, or a plan that changed mid-session. The API refuses the same
// requests independently — this is the friendly face of that rule.
function ModuleLocked({ module }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Lock size={28} className="mx-auto mb-3 text-slate-300" />
      <h1 className="text-lg font-semibold text-slate-900">{moduleLabel(module)} is not in your plan</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        This part of the CRM is not included in your current subscription. Contact support to add it.
      </p>
      <Link to="/" className="btn-primary mt-5 inline-block">Back to dashboard</Link>
    </div>
  );
}

// Shown when Users & Roles has the page's "View" unticked for this person.
function PageLocked({ label }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Lock size={28} className="mx-auto mb-3 text-slate-300" />
      <h1 className="text-lg font-semibold text-slate-900">You can&apos;t open {label}</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        This page is switched off for your account. Ask your admin to tick it under Settings › Users &amp; Roles.
      </p>
      <Link to="/" className="btn-primary mt-5 inline-block">Back to dashboard</Link>
    </div>
  );
}

function GatedOutlet() {
  const { pathname } = useLocation();
  const { hasModule, user, can } = useAuth();
  const module = moduleForPath(pathname);
  if (module && !hasModule(module)) return <ModuleLocked module={module} />;
  const page = user?.pagePerms && user.role !== 'owner' ? pageForPath(pathname) : null;
  if (page && !can(page.key)) return <PageLocked label={page.label} />;
  return <Suspense fallback={<PageLoading />}><Outlet /></Suspense>;
}

/**
 * Loads the signed-in company's Organization Profile and puts its name, phones, GSTIN and bank
 * details into `company`, which share messages, emails and invoices read. Applied during
 * render so the pages below render with the company's own details, never a placeholder.
 */
function useCompanyIdentity() {
  const { user, isOwner } = useAuth();
  const { data: org } = useQuery({
    queryKey: ['org-profile'],
    queryFn: orgProfileApi.get,
    enabled: !!user && !isOwner,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  if (org) applyOrgProfile(org);
}

export default function AppLayout() {
  useCompanyIdentity();
  return (
    <div className="flex min-h-screen bg-surface print:block print:min-h-0 print:bg-white">
      {/* Light menu on the left (computer screens); phones get the top bar instead */}
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col print:block">
        {/* App chrome is never printed — only the page content (invoices, quotations…) */}
        <div className="contents print:hidden">
          <TopNav />
          <DesktopHeader />
          <SubscriptionBanner />
        </div>
        <main className="min-w-0 flex-1 lg:mb-3 lg:mr-3 lg:rounded-2xl lg:border lg:border-slate-200/80 lg:bg-white lg:shadow-[0_1px_2px_rgba(16,24,40,.03)] print:m-0 print:border-0">
          <GatedOutlet />
        </main>
      </div>
    </div>
  );
}
