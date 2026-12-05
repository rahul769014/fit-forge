import { Link } from 'react-router-dom';
import BrandLogo from '../ui/BrandLogo.jsx';
import { BRAND_INFO } from '../../config/placeholders.js';

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col justify-between px-lg py-xl">
      <header className="max-w-md w-full mx-auto flex items-center justify-between gap-md">
        <BrandLogo to="/" />
        <Link
          to="/"
          className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
        >
          Back to Home
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-xl">{children}</main>

      <footer className="max-w-md w-full mx-auto text-center">
        <p className="font-body text-body-sm text-on-surface-variant">
          © 2026 {BRAND_INFO.name} · Secure Member Portal
        </p>
      </footer>
    </div>
  );
}
