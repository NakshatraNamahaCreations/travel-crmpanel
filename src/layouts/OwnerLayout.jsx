import { useNavigate } from 'react-router-dom';
import { BarChart3, Building2, CreditCard, Hotel, ShieldCheck, Store } from 'lucide-react';
import PortalShell from '../components/PortalShell.jsx';
import { useAuth } from '../store/AuthContext.jsx';

// Platform-owner panel, in the same look as the CRM (sidebar on the left) but with its own
// menu, so owner and company screens never mix.
const LINKS = [
  { to: '/owner/overview', label: 'Overview', icon: BarChart3 },
  { to: '/owner/companies', label: 'Companies', icon: Building2 },
  { to: '/owner/plans', label: 'Plans', icon: CreditCard },
  { to: '/owner/suppliers', label: 'Suppliers', icon: Store },
  { to: '/owner/marketplace', label: 'Hotels & Transport', icon: Hotel },
];

export default function OwnerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Go straight to the login page with no remembered page, so whoever signs in next starts
  // from their own home instead of being sent back into the owner panel.
  const handleLogout = async () => {
    await logout();
    navigate('/owner/login', { replace: true });
  };
  return (
    <PortalShell
      brandIcon={ShieldCheck}
      brandTitle="Travel CRM"
      brandSub={<>Platform <span className="font-semibold text-brand-500">Owner</span></>}
      home="/owner/overview"
      links={LINKS}
      userName={user?.name || 'Owner'}
      userSub={user?.email}
      onLogout={handleLogout}
      foldKey="tcrm_owner_sidebar_folded"
    />
  );
}
