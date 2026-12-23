import { useNavigate } from 'react-router-dom';
import { Bus, Hotel, LayoutDashboard, Store, UserCog } from 'lucide-react';
import PortalShell from '../components/PortalShell.jsx';
import { useSupplierAuth } from '../store/SupplierAuthContext.jsx';

// Supplier Marketplace area, in the same look as the CRM (sidebar on the left). Its own menu,
// apart from the CRM and the owner panel.
export default function SupplierLayout() {
  const { supplier, logout, isHotel } = useSupplierAuth();
  const navigate = useNavigate();

  const links = [
    { to: '/supplier/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    isHotel
      ? { to: '/supplier/hotels', label: 'My Hotels', icon: Hotel }
      : { to: '/supplier/vehicles', label: 'My Vehicles', icon: Bus },
    { to: '/supplier/profile', label: 'Profile & Bank', icon: UserCog },
  ];

  const handleLogout = () => {
    logout();
    navigate('/supplier/login', { replace: true });
  };

  return (
    <PortalShell
      brandIcon={Store}
      brandTitle={supplier?.businessName || 'Supplier'}
      brandSub={<>{isHotel ? 'Hotel supplier' : 'Transport supplier'} · <span className="font-semibold text-brand-500">Travel CRM</span></>}
      home="/supplier/dashboard"
      links={links}
      userName={supplier?.contactName || supplier?.businessName || 'Supplier'}
      userSub={supplier?.email}
      onLogout={handleLogout}
      foldKey="tcrm_supplier_sidebar_folded"
    />
  );
}
