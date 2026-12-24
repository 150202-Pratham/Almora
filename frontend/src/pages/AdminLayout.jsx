import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui';
import { FiGrid, FiPackage, FiShoppingBag, FiMessageSquare, FiUsers, FiLogOut, FiArrowLeft } from 'react-icons/fi';

const NAV = [
  { to: '/admin', label: 'Overview', icon: FiGrid, end: true },
  { to: '/admin/products', label: 'Products', icon: FiPackage },
  { to: '/admin/orders', label: 'Orders', icon: FiShoppingBag },
  { to: '/admin/reviews', label: 'Reviews', icon: FiMessageSquare },
  { to: '/admin/users', label: 'Users', icon: FiUsers },
];

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="hidden w-60 shrink-0 border-r border-line bg-surface lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-2 border-b border-line px-5">
          <span className="text-[15px] font-extrabold tracking-brand text-ink">ALMORA</span>
          <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-muted">Admin</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                  isActive ? 'bg-accent/10 text-accent' : 'text-ink hover:bg-ink/[0.05]'
                }`
              }
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <p className="truncate px-3 text-[12px] font-medium text-ink">{user?.name}</p>
          <p className="truncate px-3 text-[11px] text-muted">{user?.email}</p>
          <div className="mt-3 flex gap-2">
            <Button to="/" variant="ghost" size="sm" className="flex-1">
              <FiArrowLeft aria-hidden="true" /> Store
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <FiLogOut aria-hidden="true" />
            </Button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden">
        <header className="flex h-16 items-center justify-between border-b border-line bg-surface/80 px-4 backdrop-blur lg:px-8">
          <Link to="/admin" className="text-[14px] font-semibold text-ink lg:hidden">
            Admin
          </Link>
          <div className="ml-auto text-[12px] text-muted">{user?.email}</div>
        </header>
        <div className="p-4 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;