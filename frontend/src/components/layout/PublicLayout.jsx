import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { BRAND_INFO } from '../../config/placeholders.js';
import BrandLogo from '../ui/BrandLogo.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/membership', label: 'Membership Plans' },
  { to: '/contact', label: 'Contact' },
];

const MEMBER_PORTAL_LINKS = [
  { to: '/dashboard', label: 'Overview', icon: 'dashboard', end: true },
  {
    to: '/dashboard/membership',
    dropdownLabel: 'My Membership & QR',
    label: 'My Membership',
    icon: 'card_membership',
  },
  { to: '/dashboard/payments', label: 'Payment History', icon: 'receipt_long' },
  { to: '/dashboard/profile', label: 'Profile & Settings', icon: 'person' },
];

function AccountAvatar({ user, initials, sizeClass = 'w-8 h-8' }) {
  if (user?.profilePhoto) {
    return (
      <img
        src={user.profilePhoto}
        alt={user.fullName || 'Account avatar'}
        className={`${sizeClass} rounded-full object-cover border border-outline shrink-0`}
      />
    );
  }
  return (
    <span
      className={`${sizeClass} rounded-full bg-surface-container-high border border-outline inline-flex items-center justify-center font-label text-label-md text-on-surface shrink-0`}
    >
      {initials}
    </span>
  );
}

export default function PublicLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const portalPath = user?.role === 'staff' ? '/staff/verify' : '/dashboard';
  const portalLabel = user?.role === 'staff' ? 'Staff Verification' : 'Dashboard';
  const initials = (user?.fullName || 'FF')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  useEffect(() => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;

    const handleClickOutside = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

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
    setAccountMenuOpen(false);
    await logout();
    navigate('/');
  }

  function isNavItemActive(item, navLinkActive) {
    if (navLinkActive) return true;
    return item.to === '/membership' && location.pathname === '/plans';
  }

  const portalMenuItems =
    user?.role === 'staff'
      ? [{ to: '/staff/verify', label: 'Staff Verification', dropdownLabel: 'Staff Verification', icon: 'qr_code_scanner', end: true }]
      : MEMBER_PORTAL_LINKS;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <header className="sticky top-0 z-40 bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg py-md flex items-center justify-between gap-lg">
          <BrandLogo to="/" />

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-xl">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `font-label text-label-lg transition-colors duration-state-change ${
                    isNavItemActive(item, isActive)
                      ? 'text-primary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-sm">
            <div className="hidden lg:flex items-center gap-sm">
              {isAuthenticated ? (
                <>
                  <Link
                    to={portalPath}
                    className="inline-flex items-center justify-center px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
                  >
                    {portalLabel}
                  </Link>

                  <div className="relative" ref={accountMenuRef}>
                    <button
                      type="button"
                      onClick={() => setAccountMenuOpen((prev) => !prev)}
                      aria-expanded={accountMenuOpen}
                      aria-haspopup="menu"
                      aria-label="Account menu"
                      className="inline-flex items-center gap-xs pl-xs pr-sm py-xs rounded border border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
                    >
                      <AccountAvatar user={user} initials={initials} sizeClass="w-8 h-8" />
                      <span className="font-label text-label-md max-w-[120px] truncate">
                        {user?.fullName}
                      </span>
                      <span className="material-symbols-outlined text-title-md text-on-surface-variant" aria-hidden="true">
                        {accountMenuOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>

                    {accountMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Member account menu"
                        className="absolute right-0 mt-xs w-64 bg-surface-container border border-outline rounded-md shadow-xl py-xs z-50"
                      >
                        <div className="px-md py-sm border-b border-outline-variant">
                          <p className="font-title text-label-lg text-on-surface truncate">
                            {user?.fullName}
                          </p>
                          <p className="font-body text-body-sm text-on-surface-variant truncate">
                            {user?.email}
                          </p>
                        </div>

                        <div className="py-xs flex flex-col">
                          {portalMenuItems.map((item) => (
                            <Link
                              key={item.to}
                              to={item.to}
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-sm px-md py-sm font-label text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
                            >
                              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                {item.icon}
                              </span>
                              <span>{item.dropdownLabel || item.label}</span>
                            </Link>
                          ))}
                        </div>

                        <div className="border-t border-outline-variant pt-xs">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-sm px-md py-sm font-label text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              logout
                            </span>
                            <span>Log Out</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-md py-sm rounded text-on-surface-variant font-label text-label-lg hover:text-on-surface hover:bg-surface-container transition-colors duration-state-change"
                  >
                    Log In
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center px-lg py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-drawer"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {mobileOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Right Slide-Out Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-surface-enter ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          data-testid="public-mobile-backdrop"
        />

        <aside
          id="public-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
          className={`fixed top-0 right-0 bottom-0 w-full max-w-[290px] bg-surface-container-low border-l border-outline-variant flex flex-col justify-between p-lg shadow-xl transition-transform duration-surface-enter ease-surface-enter ${
            mobileOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex flex-col gap-lg min-h-0 overflow-y-auto">
            <div className="flex items-center justify-between gap-sm pb-md border-b border-outline-variant">
              <BrandLogo to="/" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {isAuthenticated && (
              <div className="flex items-center gap-sm px-xs pb-sm border-b border-outline-variant">
                <AccountAvatar user={user} initials={initials} sizeClass="w-10 h-10" />
                <div className="min-w-0">
                  <p className="font-title text-title-md text-on-surface truncate">
                    {user?.fullName}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {user?.email}
                  </p>
                </div>
              </div>
            )}

            <nav aria-label="Mobile navigation" className="flex flex-col gap-xs">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change border ${
                      isNavItemActive(item, isActive)
                        ? 'bg-surface-container-high text-primary-container border-outline'
                        : 'text-on-surface-variant border-transparent hover:text-on-surface hover:bg-surface-container'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {isAuthenticated && (
              <div className="pt-md border-t border-outline-variant flex flex-col gap-xs">
                <span className="px-md font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  {user?.role === 'staff' ? 'Staff Portal' : 'Member Portal'}
                </span>
                {portalMenuItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-sm px-md py-sm rounded font-label text-label-md transition-colors duration-state-change border ${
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
              </div>
            )}
          </div>

          <div className="pt-md border-t border-outline-variant flex flex-col gap-sm">
            {isAuthenticated ? (
              <>
                <Link
                  to={portalPath}
                  onClick={() => setMobileOpen(false)}
                  className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
                >
                  {portalLabel}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-surface-container-high text-on-surface border border-outline font-label text-label-lg hover:bg-surface-container-highest transition-colors duration-state-change cursor-pointer"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-surface-container-high text-on-surface border border-outline font-label text-label-lg hover:bg-surface-container-highest transition-colors duration-state-change"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </aside>
      </div>

      <main className="flex-1">{children}</main>

      <footer className="bg-surface border-t border-outline-variant py-xl">
        <div className="max-w-7xl mx-auto px-lg grid grid-cols-1 md:grid-cols-4 gap-xl">
          <div className="md:col-span-2 flex flex-col gap-md">
            <BrandLogo to="/" />
            <p className="font-body text-body-sm text-on-surface-variant max-w-sm">
              {BRAND_INFO.tagline}
            </p>
          </div>

          <div className="flex flex-col gap-sm">
            <h3 className="font-label text-label-md text-on-surface">Club</h3>
            <Link to="/about" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              About {BRAND_INFO.name}
            </Link>
            <Link to="/#facilities" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Facilities
            </Link>
            <Link to="/membership" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Membership Plans
            </Link>
            <Link to="/contact" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Contact Us
            </Link>
          </div>

          <div className="flex flex-col gap-sm">
            <h3 className="font-label text-label-md text-on-surface">Member Portal</h3>
            <Link to="/login" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Login
            </Link>
            <Link to="/register" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Create Account
            </Link>
            <Link to="/dashboard" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Member Dashboard
            </Link>
            <Link to="/dashboard/payments" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">
              Payment History
            </Link>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-lg mt-xl pt-lg border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-md">
          <p className="font-body text-body-sm text-on-surface-variant">
            © 2026 {BRAND_INFO.legalName}. All rights reserved.
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Payments secured by Razorpay
          </p>
        </div>
      </footer>
    </div>
  );
}
