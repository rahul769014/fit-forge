import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import BrandLogo from '../ui/BrandLogo.jsx';

const PORTAL_NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/dashboard', label: 'Overview', icon: 'dashboard', end: true },
  { to: '/dashboard/membership', label: 'My Membership', icon: 'card_membership' },
  { to: '/dashboard/payments', label: 'Payment History', icon: 'receipt_long' },
  { to: '/dashboard/profile', label: 'Profile & Settings', icon: 'person' },
  { to: '/dashboard/plans', label: 'Explore Plans', icon: 'explore' },
];

function UserAvatar({ user, initials, sizeClass = 'w-8 h-8' }) {
  if (user?.profilePhoto) {
    return (
      <img
        src={user.profilePhoto}
        alt={user.fullName || 'Member profile'}
        className={`${sizeClass} rounded-full object-cover border border-outline shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full bg-surface-container-high border border-outline flex items-center justify-center font-label text-label-md text-on-surface shrink-0`}
    >
      {initials}
    </div>
  );
}

export default function PortalLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initials = (user?.fullName || 'FF')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      document.body.style.overflow = '';
      return undefined;
    }

    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  async function handleLogout() {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Sticky Top Navbar (Desktop links on lg+, Hamburger button below lg) */}
      <header className="sticky top-0 z-40 bg-surface-container-low/95 backdrop-blur border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-md lg:px-lg h-16 flex items-center justify-between gap-sm xl:gap-md">
          <div className="shrink-0">
            <BrandLogo to="/" />
          </div>

          <nav
            aria-label="Member portal navigation"
            className="hidden lg:flex items-center justify-center gap-xs xl:gap-sm shrink-0"
          >
            {PORTAL_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center px-2.5 xl:px-sm py-xs rounded font-label text-label-md whitespace-nowrap transition-colors duration-state-change border ${
                    isActive
                      ? 'bg-surface-container-high text-primary-container border-outline'
                      : 'text-on-surface-variant border-transparent hover:text-on-surface hover:bg-surface-container'
                  }`
                }
              >
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-sm shrink-0">
            <div className="flex items-center gap-xs min-w-0" title={user?.fullName || ''}>
              <UserAvatar user={user} initials={initials} sizeClass="w-8 h-8" />
              <span className="hidden xl:inline font-title text-label-md text-on-surface max-w-[130px] truncate">
                {user?.fullName}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label text-label-md whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
              <span>Log Out</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close portal menu' : 'Open portal menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-portal-drawer"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {mobileOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Slide-Out Sidebar Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-surface-enter ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-scrim/70"
          data-testid="mobile-drawer-backdrop"
        />

        <aside
          id="mobile-portal-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Member portal menu"
          className={`fixed top-0 left-0 bottom-0 w-72 max-w-[85vw] bg-surface-container-low border-r border-outline-variant flex flex-col justify-between p-lg shadow-xl transition-transform duration-surface-enter ease-surface-enter ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex flex-col gap-lg min-h-0 overflow-y-auto">
            <div className="flex items-center justify-between gap-sm pb-md border-b border-outline-variant">
              <BrandLogo to="/" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close portal menu"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex items-center gap-sm px-xs">
              <UserAvatar user={user} initials={initials} sizeClass="w-10 h-10" />
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-surface truncate">
                  {user?.fullName}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant truncate">
                  {user?.email}
                </p>
              </div>
            </div>

            <nav aria-label="Mobile portal navigation" className="flex flex-col gap-xs">
              {PORTAL_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-sm px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change border ${
                      isActive
                        ? 'bg-surface-container-high text-primary-container border-outline'
                        : 'text-on-surface-variant border-transparent hover:text-on-surface hover:bg-surface-container'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="border-t border-outline-variant pt-md">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-sm px-md py-sm rounded border border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label text-label-md transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
              <span>Log Out</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Main Content Centered Container */}
      <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto px-md sm:px-lg lg:px-xl py-lg lg:py-2xl flex flex-col gap-xl">
        {children}
      </main>
    </div>
  );
}
