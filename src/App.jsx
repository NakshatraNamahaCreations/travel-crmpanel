import { lazy, Suspense } from 'react';
import { PageLoading } from './components/PageLoading.jsx';

// Pages load on first open, so the first screen appears quickly. A few seconds after the
// CRM has loaded, the rest are fetched quietly in the background, so later clicks are instant.
const pageLoaders = [];
// After a new deploy, a tab opened earlier asks for page files that no longer exist: reload
// once to pick up the new version instead of showing an error.
const page = (load) => {
  pageLoaders.push(load);
  return lazy(() => load().then((m) => { sessionStorage.removeItem('tcrm_chunk_reload'); return m; }).catch((err) => {
    if (!sessionStorage.getItem('tcrm_chunk_reload')) {
      sessionStorage.setItem('tcrm_chunk_reload', '1');
      window.location.reload();
      return new Promise(() => {});
    }
    throw err;
  }));
};
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1));
    setTimeout(() => idle(() => pageLoaders.forEach((load) => load().catch(() => {}))), 3000);
  }, { once: true });
}
import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './layouts/AppLayout.jsx';
import OwnerLayout from './layouts/OwnerLayout.jsx';
import SupplierLayout from './layouts/SupplierLayout.jsx';
import { SupplierAuthProvider, SupplierProtected } from './store/SupplierAuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import { useAuth } from './store/AuthContext.jsx';
import Placeholder from './components/Placeholder.jsx';
import HotelOptionsPage, { HOTEL_OPTION_CONFIGS, CAB_TYPES_CONFIG } from './pages/services/HotelOptionsPage.jsx';
const SignupPage = page(() => import('./pages/SignupPage.jsx'));
const ResetPasswordPage = page(() => import('./pages/ResetPasswordPage.jsx'));
const EnquiryFormPage = page(() => import('./pages/public/EnquiryFormPage.jsx'));
const OverviewPage = page(() => import('./pages/owner/OverviewPage.jsx'));
const CompaniesListPage = page(() => import('./pages/owner/CompaniesListPage.jsx'));
const CompanyDetailPage = page(() => import('./pages/owner/CompanyDetailPage.jsx'));
const PlansPage = page(() => import('./pages/owner/PlansPage.jsx'));
const SuppliersPage = page(() => import('./pages/owner/SuppliersPage.jsx'));
const SupplierDetailPage = page(() => import('./pages/owner/SupplierDetailPage.jsx'));
const MarketplaceListingsPage = page(() => import('./pages/owner/MarketplaceListingsPage.jsx'));
// Supplier Marketplace area (/supplier/*) — its own login, separate from the CRM and owner panel.
const SupplierSignupPage = page(() => import('./pages/supplier/SupplierSignupPage.jsx'));
const SupplierLoginPage = page(() => import('./pages/supplier/SupplierLoginPage.jsx'));
const SupplierDashboardPage = page(() => import('./pages/supplier/SupplierDashboardPage.jsx'));
const SupplierHotelsPage = page(() => import('./pages/supplier/SupplierHotelsPage.jsx'));
const SupplierHotelFormPage = page(() => import('./pages/supplier/SupplierHotelFormPage.jsx'));
const SupplierVehiclesPage = page(() => import('./pages/supplier/SupplierVehiclesPage.jsx'));
const SupplierVehicleFormPage = page(() => import('./pages/supplier/SupplierVehicleFormPage.jsx'));
const SupplierProfilePage = page(() => import('./pages/supplier/SupplierProfilePage.jsx'));
const DashboardPage = page(() => import('./pages/DashboardPage.jsx'));
const TasksPage = page(() => import('./pages/TasksPage.jsx'));
const WhatsappTemplatesPage = page(() => import('./pages/whatsapp/WhatsappTemplatesPage.jsx'));
const WhatsappConnectionPage = page(() => import('./pages/whatsapp/WhatsappConnectionPage.jsx'));
const NotificationsPage = page(() => import('./pages/NotificationsPage.jsx'));
const TripsListPage = page(() => import('./pages/trips/TripsListPage.jsx'));
const TripPlanRequestsPage = page(() => import('./pages/trips/TripPlanRequestsPage.jsx'));
const NewQueryPage = page(() => import('./pages/trips/NewQueryPage.jsx'));
const UploadQueriesPage = page(() => import('./pages/trips/UploadQueriesPage.jsx'));
const QueryDetailPage = page(() => import('./pages/trips/QueryDetailPage.jsx'));
const QuoteBuilderPage = page(() => import('./pages/quotes/QuoteBuilderPage.jsx'));
const QuoteViewPage = page(() => import('./pages/quotes/QuoteViewPage.jsx'));
const CreateItineraryPage = page(() => import('./pages/quotes/CreateItineraryPage.jsx'));
const ConversionPage = page(() => import('./pages/quotes/ConversionPage.jsx'));
const QuotationDocument = page(() => import('./pages/quotes/QuotationDocument.jsx'));
const SalesReportPage = page(() => import('./pages/reports/SalesReportPage.jsx'));
const LeadSourcesPage = page(() => import('./pages/leads/LeadSourcesPage.jsx'));
const LeadAssignmentPage = page(() => import('./pages/leads/LeadAssignmentPage.jsx'));
const TrackingLinksPage = page(() => import('./pages/leads/TrackingLinksPage.jsx'));
const LeadCapturePage = page(() => import('./pages/leads/LeadCapturePage.jsx'));
const LeadSetupPage = page(() => import('./pages/leads/LeadSetupPage.jsx'));
const IntegrationsPage = page(() => import('./pages/leads/IntegrationsPage.jsx'));
const NewIntegrationPage = page(() => import('./pages/leads/NewIntegrationPage.jsx'));
const IntegrationDetailPage = page(() => import('./pages/leads/IntegrationDetailPage.jsx'));
const CreateIntegrationPage = page(() => import('./pages/leads/CreateIntegrationPage.jsx'));
const OperationsReportPage = page(() => import('./pages/reports/OperationsReportPage.jsx'));
const BookingsListPage = page(() => import('./pages/bookings/BookingsListPage.jsx'));
const BookingDetailPage = page(() => import('./pages/bookings/BookingDetailPage.jsx'));
const HotelBookingsPage = page(() => import('./pages/bookings/HotelBookingsPage.jsx'));
const HotelCheckinsPage = page(() => import('./pages/bookings/HotelCheckinsPage.jsx'));
const OperationalBookingsPage = page(() => import('./pages/bookings/OperationalBookingsPage.jsx'));
const QuoteBookingsDiffPage = page(() => import('./pages/bookings/QuoteBookingsDiffPage.jsx'));
const PaymentsLedgerPage = page(() => import('./pages/accounting/PaymentsLedgerPage.jsx'));
const InvoicesPage = page(() => import('./pages/accounting/InvoicesPage.jsx'));
const InvoiceViewPage = page(() => import('./pages/accounting/InvoiceViewPage.jsx'));
const AccountsPage = page(() => import('./pages/accounting/AccountsPage.jsx'));
const NewAccountPage = page(() => import('./pages/accounting/NewAccountPage.jsx'));
const TransactionsPage = page(() => import('./pages/accounting/TransactionsPage.jsx'));
const TripCheckInOutReportPage = page(() => import('./pages/accounting/TripCheckInOutReportPage.jsx'));
const UsersPage = page(() => import('./pages/settings/UsersPage.jsx'));
const OrganizationPage = page(() => import('./pages/settings/OrganizationPage.jsx'));
const OrgProfilePage = page(() => import('./pages/settings/OrgProfilePage.jsx'));
const QuotationTemplatePage = page(() => import('./pages/settings/QuotationTemplatePage.jsx'));
const TermsPoliciesPage = page(() => import('./pages/settings/TermsPoliciesPage.jsx'));
const ProfilePage = page(() => import('./pages/settings/ProfilePage.jsx'));
const InclusionsExclusionsPage = page(() => import('./pages/settings/InclusionsExclusionsPage.jsx'));
const HotelsListPage = page(() => import('./pages/services/HotelsListPage.jsx'));
const HotelDetailPage = page(() => import('./pages/services/HotelDetailPage.jsx'));
const HotelFormPage = page(() => import('./pages/services/HotelFormPage.jsx'));
const HotelPricesPage = page(() => import('./pages/services/HotelPricesPage.jsx'));
const UploadHotelPricesPage = page(() => import('./pages/services/UploadHotelPricesPage.jsx'));
const UploadHotelsPage = page(() => import('./pages/services/UploadHotelsPage.jsx'));
const CalculatePricePage = page(() => import('./pages/services/CalculatePricePage.jsx'));
const CitiesPage = page(() => import('./pages/services/CitiesPage.jsx'));
const StatesPage = page(() => import('./pages/services/StatesPage.jsx'));
const GeneralHotelNotesPage = page(() => import('./pages/services/GeneralHotelNotesPage.jsx'));
const MergeHotelsPage = page(() => import('./pages/services/MergeHotelsPage.jsx'));
const TransportListPage = page(() => import('./pages/services/TransportListPage.jsx'));
const MarketplacePage = page(() => import('./pages/services/MarketplacePage.jsx'));
const TransportDetailPage = page(() => import('./pages/services/TransportDetailPage.jsx'));
const TransportFormPage = page(() => import('./pages/services/TransportFormPage.jsx'));
const TransportPricesPage = page(() => import('./pages/services/TransportPricesPage.jsx'));
const UploadTransportPricesPage = page(() => import('./pages/services/UploadTransportPricesPage.jsx'));
const TransportCalculatePricePage = page(() => import('./pages/services/TransportCalculatePricePage.jsx'));
const ActivitiesListPage = page(() => import('./pages/services/ActivitiesListPage.jsx'));
const ActivityDetailPage = page(() => import('./pages/services/ActivityDetailPage.jsx'));
const ActivityFormPage = page(() => import('./pages/services/ActivityFormPage.jsx'));
const ActivityPricesPage = page(() => import('./pages/services/ActivityPricesPage.jsx'));
const UploadActivityPricesPage = page(() => import('./pages/services/UploadActivityPricesPage.jsx'));
const ActivityCalculatePricePage = page(() => import('./pages/services/ActivityCalculatePricePage.jsx'));
const ImportPage = page(() => import('./pages/services/ImportPage.jsx'));
const DestinationsPage = page(() => import('./pages/services/DestinationsPage.jsx'));

/**
 * What sits at "/".
 *
 * The CRM used to answer its own front door with a login box, which only helps people who
 * already have an account. A visitor now gets the landing page; anyone signed in gets the
 * dashboard exactly as before, so the logo, "Back to dashboard" and every other link to "/"
 * keep working without being rewritten.
 */
function RootRoute() {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <div className="flex h-screen items-center justify-center text-gray-500">Loading…</div>;
  }
  if (!isAuthenticated) return <LandingPage />;
  return (
    <ProtectedRoute redirectOwner>
      <AppLayout />
    </ProtectedRoute>
  );
}

// Each page is downloaded the first time it is opened, not all of them up front.
export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* Self-serve: an agency creating its own company by paying for a plan. */}
      <Route path="/signup" element={<SignupPage />} />
      {/* The owner panel signs in on its own path. Sharing /login meant a browser already
          holding an agent session was bounced straight back into the CRM, so the owner form
          was unreachable without signing the agent out first. */}
      <Route path="/owner/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Customer-facing enquiry form. Public by design — the token in the URL names the
          company, and this is the link an agency shares in an Instagram bio or under a QR
          code. No app chrome: a customer must never see the staff navigation. */}
      <Route path="/enquiry/:token" element={<EnquiryFormPage />} />

      {/* Platform owner panel (separate chrome from the tenant app) */}
      <Route
        element={
          <ProtectedRoute roles={['owner']}>
            <OwnerLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/owner" element={<Navigate to="/owner/overview" replace />} />
        <Route path="/owner/overview" element={<OverviewPage />} />
        <Route path="/owner/companies" element={<CompaniesListPage />} />
        <Route path="/owner/companies/:id" element={<CompanyDetailPage />} />
        <Route path="/owner/plans" element={<PlansPage />} />
        <Route path="/owner/suppliers" element={<SuppliersPage />} />
        <Route path="/owner/suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="/owner/marketplace" element={<MarketplaceListingsPage />} />
      </Route>

      {/* Supplier Marketplace: hotel owners and transport operators. Own session (SupplierAuthProvider),
          own chrome, never the CRM sidebar. Sign-up is public; the owner approves from /owner/suppliers. */}
      <Route element={<SupplierAuthProvider />}>
        <Route path="/supplier/signup" element={<SupplierSignupPage />} />
        <Route path="/supplier/login" element={<SupplierLoginPage />} />
        <Route element={<SupplierProtected><SupplierLayout /></SupplierProtected>}>
          <Route path="/supplier" element={<Navigate to="/supplier/dashboard" replace />} />
          <Route path="/supplier/dashboard" element={<SupplierDashboardPage />} />
          <Route path="/supplier/profile" element={<SupplierProfilePage />} />
          <Route element={<SupplierProtected type="hotel" />}>
            <Route path="/supplier/hotels" element={<SupplierHotelsPage />} />
            <Route path="/supplier/hotels/new" element={<SupplierHotelFormPage />} />
            <Route path="/supplier/hotels/:id" element={<SupplierHotelFormPage />} />
          </Route>
          <Route element={<SupplierProtected type="transport" />}>
            <Route path="/supplier/vehicles" element={<SupplierVehiclesPage />} />
            <Route path="/supplier/vehicles/new" element={<SupplierVehicleFormPage />} />
            <Route path="/supplier/vehicles/:id" element={<SupplierVehicleFormPage />} />
          </Route>
        </Route>
      </Route>

      {/* Standalone print document (no app chrome) */}
      <Route path="/quotes/:id/quotation" element={<ProtectedRoute><QuotationDocument /></ProtectedRoute>} />

      {/* The front door. A visitor sees what the product is and what it costs; someone
          already signed in gets their dashboard, at the same address, so every existing link
          to "/" still lands where it always did. */}
      <Route path="/" element={<RootRoute />}>
        <Route index element={<DashboardPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute redirectOwner>
            <AppLayout />
          </ProtectedRoute>
        }
      >

        {/* Trips menu — Module 3 */}
        <Route path="/trips" element={<TripsListPage />} />
        <Route path="/trips/upload" element={<ProtectedRoute roles={["admin", "manager"]} perms={['imports.create']}><UploadQueriesPage /></ProtectedRoute>} />
        <Route path="/trips/new" element={<NewQueryPage />} />
        <Route path="/trips/:id/edit" element={<NewQueryPage />} />
        <Route path="/trips/:id" element={<QueryDetailPage />} />
        <Route path="/trips/:queryId/quote/new" element={<QuoteBuilderPage mode="new" />} />
        <Route path="/trips/:queryId/convert/:quoteId" element={<ConversionPage />} />
        <Route path="/quotes/:id" element={<QuoteViewPage />} />
        <Route path="/quotes/:id/edit" element={<QuoteBuilderPage mode="edit" />} />
        <Route path="/quotes/:id/itinerary" element={<CreateItineraryPage />} />
        <Route path="/sales-reports" element={<SalesReportPage />} />
        <Route path="/reports/:view" element={<OperationsReportPage />} />
        <Route path="/bookings" element={<BookingsListPage />} />
        <Route path="/bookings/hotels" element={<HotelBookingsPage />} />
        <Route path="/bookings/hotel-checkins" element={<HotelCheckinsPage />} />
        <Route path="/bookings/operational" element={<OperationalBookingsPage />} />
        <Route path="/bookings/quote-diff" element={<QuoteBookingsDiffPage />} />
        <Route path="/bookings/:id" element={<BookingDetailPage />} />
        <Route path="/trip-plan-requests" element={<TripPlanRequestsPage />} />

        {/* Lead Sources & Assignment — where leads come from, and who they go to.
            Reporting is open to every sales role; the pages that change how leads are
            routed or captured are admin/manager, since one wrong rule silently
            misroutes every enquiry that follows. */}
        <Route path="/leads/sources" element={<LeadSourcesPage />} />
        <Route path="/leads/assignment" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit', 'leads.assign']}><LeadAssignmentPage /></ProtectedRoute>} />
        <Route path="/leads/tracking-links" element={<TrackingLinksPage />} />
        <Route path="/leads/capture" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit']}><LeadCapturePage /></ProtectedRoute>} />
        <Route path="/leads/setup" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit']}><LeadSetupPage /></ProtectedRoute>} />
        <Route path="/leads/integrations" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit']}><IntegrationsPage /></ProtectedRoute>} />
        <Route path="/leads/integrations/new" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit']}><NewIntegrationPage /></ProtectedRoute>} />
        <Route path="/leads/integrations/:kind/new" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit']}><CreateIntegrationPage /></ProtectedRoute>} />
        <Route path="/leads/integrations/:id" element={<ProtectedRoute roles={['admin', 'manager']} perms={['leads.edit']}><IntegrationDetailPage /></ProtectedRoute>} />

        {/* Accounting menu — Module 7 */}
        <Route path="/accounting/payments" element={<PaymentsLedgerPage direction="incoming" />} />
        <Route path="/accounting/invoices" element={<InvoicesPage />} />
        <Route path="/accounting/invoices/:id" element={<InvoiceViewPage />} />
        <Route path="/accounting/ledger" element={<PaymentsLedgerPage direction="outgoing" />} />
        <Route path="/accounting/accounts" element={<AccountsPage />} />
        <Route path="/accounting/accounts/new" element={<NewAccountPage />} />
        <Route path="/accounting/transactions" element={<TransactionsPage />} />
        <Route path="/accounting/trip-check-in-out" element={<TripCheckInOutReportPage />} />

        {/* Services / supplier inventory — Module 6 */}
        <Route path="/services/hotels" element={<HotelsListPage />} />
        <Route path="/services/hotels/new" element={<HotelFormPage />} />
        <Route path="/services/hotels/upload" element={<UploadHotelsPage />} />
        <Route path="/services/hotels/groups" element={<HotelOptionsPage config={HOTEL_OPTION_CONFIGS.groups} />} />
        <Route path="/services/hotels/meal-plans" element={<HotelOptionsPage config={HOTEL_OPTION_CONFIGS['meal-plans']} />} />
        <Route path="/services/hotels/room-types" element={<HotelOptionsPage config={HOTEL_OPTION_CONFIGS['room-types']} />} />
        <Route path="/services/hotels/payment-preferences" element={<HotelOptionsPage config={HOTEL_OPTION_CONFIGS['payment-preferences']} />} />
        <Route path="/services/hotels/notes" element={<GeneralHotelNotesPage />} />
        <Route path="/services/hotels/merge" element={<MergeHotelsPage />} />
        <Route path="/services/hotels/:id" element={<HotelDetailPage />} />
        <Route path="/services/hotels/:id/edit" element={<HotelFormPage />} />
        <Route path="/services/hotel-prices" element={<HotelPricesPage />} />
        <Route path="/services/hotel-prices/upload" element={<UploadHotelPricesPage />} />
        <Route path="/services/hotel-prices/calculator" element={<CalculatePricePage />} />
        <Route path="/services/marketplace" element={<MarketplacePage />} />
        <Route path="/services/transport" element={<TransportListPage />} />
        <Route path="/services/transport/new" element={<TransportFormPage />} />
        <Route path="/services/transport/cab-types" element={<HotelOptionsPage config={CAB_TYPES_CONFIG} />} />
        <Route path="/services/transport/:id" element={<TransportDetailPage />} />
        <Route path="/services/transport/:id/edit" element={<TransportFormPage />} />
        <Route path="/services/transport-prices" element={<TransportPricesPage />} />
        <Route path="/services/transport-prices/upload" element={<UploadTransportPricesPage />} />
        <Route path="/services/transport-prices/calculator" element={<TransportCalculatePricePage />} />
        <Route path="/services/activities" element={<ActivitiesListPage />} />
        <Route path="/services/activities/new" element={<ActivityFormPage />} />
        <Route path="/services/activities/:id/edit" element={<ActivityFormPage />} />
        <Route path="/services/activities/:id" element={<ActivityDetailPage />} />
        <Route path="/services/activity-prices" element={<ActivityPricesPage />} />
        <Route path="/services/activity-prices/upload" element={<UploadActivityPricesPage />} />
        <Route path="/services/activity-prices/calculator" element={<ActivityCalculatePricePage />} />
        <Route path="/services/import" element={<ImportPage />} />

        {/* Settings / admin */}
        <Route path="/settings/users" element={<ProtectedRoute roles={['admin', 'manager']} perms={['users.create', 'users.edit', 'users.delete']}><UsersPage /></ProtectedRoute>} />
        <Route path="/settings/organization" element={<ProtectedRoute roles={['admin', 'manager']} perms={['teams.create', 'teams.edit', 'teams.delete']}><OrganizationPage /></ProtectedRoute>} />
        <Route path="/settings/quotation-template" element={<ProtectedRoute roles={["admin","manager"]} perms={['settings.edit']}><QuotationTemplatePage /></ProtectedRoute>} />
        <Route path="/settings/terms-policies" element={<ProtectedRoute roles={['admin', 'manager']} perms={['settings.edit']}><TermsPoliciesPage /></ProtectedRoute>} />
        <Route path="/settings/org-profile" element={<ProtectedRoute roles={['admin', 'manager']} perms={['settings.edit']}><OrgProfilePage /></ProtectedRoute>} />
        <Route path="/settings/destinations" element={<ProtectedRoute roles={['admin', 'manager']} perms={['masterdata.create', 'masterdata.edit', 'masterdata.delete']}><DestinationsPage /></ProtectedRoute>} />
        <Route path="/settings/cities" element={<ProtectedRoute roles={['admin', 'manager']} perms={['masterdata.create', 'masterdata.edit', 'masterdata.delete']}><CitiesPage /></ProtectedRoute>} />
        <Route path="/settings/states" element={<ProtectedRoute roles={['admin', 'manager']} perms={['masterdata.create', 'masterdata.edit', 'masterdata.delete']}><StatesPage /></ProtectedRoute>} />
        <Route path="/settings/inclusions-exclusions" element={<ProtectedRoute roles={['admin', 'manager']} perms={['masterdata.create', 'masterdata.edit', 'masterdata.delete']}><InclusionsExclusionsPage /></ProtectedRoute>} />
        <Route path="/settings/profile" element={<ProfilePage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/whatsapp/connection" element={<ProtectedRoute roles={["admin", "manager", "sales", "operations", "accounts", "marketing"]}><WhatsappConnectionPage /></ProtectedRoute>} />
        <Route path="/whatsapp/templates" element={<ProtectedRoute roles={["admin", "manager"]} perms={['whatsapp.create', 'whatsapp.edit', 'whatsapp.delete']}><WhatsappTemplatesPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/whats-new" element={<Placeholder title="What's New" />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
