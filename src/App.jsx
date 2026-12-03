import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './layouts/AppLayout.jsx';
import OwnerLayout from './layouts/OwnerLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import SignupPage from './pages/SignupPage.jsx';
import { useAuth } from './store/AuthContext.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import EnquiryFormPage from './pages/public/EnquiryFormPage.jsx';
import OverviewPage from './pages/owner/OverviewPage.jsx';
import CompaniesListPage from './pages/owner/CompaniesListPage.jsx';
import CompanyDetailPage from './pages/owner/CompanyDetailPage.jsx';
import PlansPage from './pages/owner/PlansPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import WhatsappTemplatesPage from './pages/whatsapp/WhatsappTemplatesPage.jsx';
import WhatsappConnectionPage from './pages/whatsapp/WhatsappConnectionPage.jsx';
import Placeholder from './components/Placeholder.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import TripsListPage from './pages/trips/TripsListPage.jsx';
import TripPlanRequestsPage from './pages/trips/TripPlanRequestsPage.jsx';
import NewQueryPage from './pages/trips/NewQueryPage.jsx';
import UploadQueriesPage from './pages/trips/UploadQueriesPage.jsx';
import QueryDetailPage from './pages/trips/QueryDetailPage.jsx';
import QuoteBuilderPage from './pages/quotes/QuoteBuilderPage.jsx';
import QuoteViewPage from './pages/quotes/QuoteViewPage.jsx';
import CreateItineraryPage from './pages/quotes/CreateItineraryPage.jsx';
import ConversionPage from './pages/quotes/ConversionPage.jsx';
import QuotationDocument from './pages/quotes/QuotationDocument.jsx';
import SalesReportPage from './pages/reports/SalesReportPage.jsx';
import LeadSourcesPage from './pages/leads/LeadSourcesPage.jsx';
import LeadAssignmentPage from './pages/leads/LeadAssignmentPage.jsx';
import TrackingLinksPage from './pages/leads/TrackingLinksPage.jsx';
import LeadCapturePage from './pages/leads/LeadCapturePage.jsx';
import LeadSetupPage from './pages/leads/LeadSetupPage.jsx';
import IntegrationsPage from './pages/leads/IntegrationsPage.jsx';
import NewIntegrationPage from './pages/leads/NewIntegrationPage.jsx';
import IntegrationDetailPage from './pages/leads/IntegrationDetailPage.jsx';
import CreateIntegrationPage from './pages/leads/CreateIntegrationPage.jsx';
import OperationsReportPage from './pages/reports/OperationsReportPage.jsx';
import BookingsListPage from './pages/bookings/BookingsListPage.jsx';
import BookingDetailPage from './pages/bookings/BookingDetailPage.jsx';
import HotelBookingsPage from './pages/bookings/HotelBookingsPage.jsx';
import HotelCheckinsPage from './pages/bookings/HotelCheckinsPage.jsx';
import OperationalBookingsPage from './pages/bookings/OperationalBookingsPage.jsx';
import QuoteBookingsDiffPage from './pages/bookings/QuoteBookingsDiffPage.jsx';
import PaymentsLedgerPage from './pages/accounting/PaymentsLedgerPage.jsx';
import InvoicesPage from './pages/accounting/InvoicesPage.jsx';
import InvoiceViewPage from './pages/accounting/InvoiceViewPage.jsx';
import AccountsPage from './pages/accounting/AccountsPage.jsx';
import NewAccountPage from './pages/accounting/NewAccountPage.jsx';
import TransactionsPage from './pages/accounting/TransactionsPage.jsx';
import TripCheckInOutReportPage from './pages/accounting/TripCheckInOutReportPage.jsx';
import UsersPage from './pages/settings/UsersPage.jsx';
import OrganizationPage from './pages/settings/OrganizationPage.jsx';
import OrgProfilePage from './pages/settings/OrgProfilePage.jsx';
import QuotationTemplatePage from './pages/settings/QuotationTemplatePage.jsx';
import ProfilePage from './pages/settings/ProfilePage.jsx';
import InclusionsExclusionsPage from './pages/settings/InclusionsExclusionsPage.jsx';
import HotelsListPage from './pages/services/HotelsListPage.jsx';
import HotelDetailPage from './pages/services/HotelDetailPage.jsx';
import HotelFormPage from './pages/services/HotelFormPage.jsx';
import HotelPricesPage from './pages/services/HotelPricesPage.jsx';
import UploadHotelPricesPage from './pages/services/UploadHotelPricesPage.jsx';
import UploadHotelsPage from './pages/services/UploadHotelsPage.jsx';
import CalculatePricePage from './pages/services/CalculatePricePage.jsx';
import HotelOptionsPage, { HOTEL_OPTION_CONFIGS, CAB_TYPES_CONFIG } from './pages/services/HotelOptionsPage.jsx';
import CitiesPage from './pages/services/CitiesPage.jsx';
import StatesPage from './pages/services/StatesPage.jsx';
import GeneralHotelNotesPage from './pages/services/GeneralHotelNotesPage.jsx';
import MergeHotelsPage from './pages/services/MergeHotelsPage.jsx';
import TransportListPage from './pages/services/TransportListPage.jsx';
import TransportDetailPage from './pages/services/TransportDetailPage.jsx';
import TransportFormPage from './pages/services/TransportFormPage.jsx';
import TransportPricesPage from './pages/services/TransportPricesPage.jsx';
import UploadTransportPricesPage from './pages/services/UploadTransportPricesPage.jsx';
import TransportCalculatePricePage from './pages/services/TransportCalculatePricePage.jsx';
import ActivitiesListPage from './pages/services/ActivitiesListPage.jsx';
import ActivityDetailPage from './pages/services/ActivityDetailPage.jsx';
import ActivityFormPage from './pages/services/ActivityFormPage.jsx';
import ActivityPricesPage from './pages/services/ActivityPricesPage.jsx';
import UploadActivityPricesPage from './pages/services/UploadActivityPricesPage.jsx';
import ActivityCalculatePricePage from './pages/services/ActivityCalculatePricePage.jsx';
import ImportPage from './pages/services/ImportPage.jsx';
import DestinationsPage from './pages/services/DestinationsPage.jsx';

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

export default function App() {
  return (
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
        <Route path="/trips/upload" element={<UploadQueriesPage />} />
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
        <Route path="/leads/assignment" element={<ProtectedRoute roles={['admin', 'manager']}><LeadAssignmentPage /></ProtectedRoute>} />
        <Route path="/leads/tracking-links" element={<TrackingLinksPage />} />
        <Route path="/leads/capture" element={<ProtectedRoute roles={['admin', 'manager']}><LeadCapturePage /></ProtectedRoute>} />
        <Route path="/leads/setup" element={<ProtectedRoute roles={['admin', 'manager']}><LeadSetupPage /></ProtectedRoute>} />
        <Route path="/leads/integrations" element={<ProtectedRoute roles={['admin', 'manager']}><IntegrationsPage /></ProtectedRoute>} />
        <Route path="/leads/integrations/new" element={<ProtectedRoute roles={['admin', 'manager']}><NewIntegrationPage /></ProtectedRoute>} />
        <Route path="/leads/integrations/:kind/new" element={<ProtectedRoute roles={['admin', 'manager']}><CreateIntegrationPage /></ProtectedRoute>} />
        <Route path="/leads/integrations/:id" element={<ProtectedRoute roles={['admin', 'manager']}><IntegrationDetailPage /></ProtectedRoute>} />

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
        <Route path="/settings/users" element={<ProtectedRoute roles={['admin', 'manager']}><UsersPage /></ProtectedRoute>} />
        <Route path="/settings/organization" element={<ProtectedRoute roles={['admin', 'manager']}><OrganizationPage /></ProtectedRoute>} />
        <Route path="/settings/quotation-template" element={<ProtectedRoute roles={["admin","manager"]}><QuotationTemplatePage /></ProtectedRoute>} />
        <Route path="/settings/org-profile" element={<ProtectedRoute roles={['admin', 'manager']}><OrgProfilePage /></ProtectedRoute>} />
        <Route path="/settings/destinations" element={<ProtectedRoute roles={['admin', 'manager']}><DestinationsPage /></ProtectedRoute>} />
        <Route path="/settings/cities" element={<ProtectedRoute roles={['admin', 'manager']}><CitiesPage /></ProtectedRoute>} />
        <Route path="/settings/states" element={<ProtectedRoute roles={['admin', 'manager']}><StatesPage /></ProtectedRoute>} />
        <Route path="/settings/inclusions-exclusions" element={<ProtectedRoute roles={['admin', 'manager']}><InclusionsExclusionsPage /></ProtectedRoute>} />
        <Route path="/settings/profile" element={<ProfilePage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/whatsapp/connection" element={<ProtectedRoute roles={["admin", "manager"]}><WhatsappConnectionPage /></ProtectedRoute>} />
        <Route path="/whatsapp/templates" element={<ProtectedRoute roles={["admin", "manager"]}><WhatsappTemplatesPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/whats-new" element={<Placeholder title="What's New" />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
