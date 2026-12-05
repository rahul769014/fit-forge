import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import BrandLogo from '../ui/BrandLogo.jsx';
import Badge from '../ui/Badge.jsx';

export default function StaffLayout({ pendingCount = 0, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <header className="sticky top-0 z-40 bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg py-md flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-md">
            <BrandLogo to="/staff/verify" />
            <Badge tone="primary" icon="verified_user">
              Staff Verification
            </Badge>
          </div>

          <div className="flex items-center gap-md">
            <a
              href="#staff-cancellations"
              className="inline-flex items-center gap-xs px-sm py-xs rounded bg-surface-container border border-outline-variant font-label text-label-md text-on-surface hover:border-primary transition-colors duration-state-change"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  pendingCount > 0 ? 'text-warning' : 'text-on-surface-variant'
                }`}
                aria-hidden="true"
              >
                notifications
              </span>
              <span>{pendingCount} Pending</span>
            </a>

            <span className="hidden sm:inline font-body text-body-sm text-on-surface-variant">
              {user?.fullName}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-xs px-md py-sm rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:bg-surface-container-highest transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-lg py-xl flex flex-col gap-xl">
        {children}
      </main>
    </div>
  );
}
