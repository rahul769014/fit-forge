import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Button from '../../components/ui/Button.jsx';
import { authApi } from '../../services/api.js';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!token) {
      setError('Reset token is missing from the link.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({ token, newPassword });
      setSuccessMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div className="bg-surface-container border border-outline-variant rounded-lg p-xl flex flex-col gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Set a new password
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            This reset link is single-use and time-limited.
          </p>
        </div>

        {error && <AlertBanner tone="error" message={error} />}

        {successMessage ? (
          <div className="flex flex-col gap-md">
            <AlertBanner tone="success" title="Password Updated" message={successMessage} />
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
            >
              Log In with New Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-md" noValidate>
            <div className="flex flex-col gap-xs">
              <label htmlFor="reset-password" className="font-label text-label-md text-on-surface">
                New password
              </label>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  required
                  className="w-full pl-10 pr-12 py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 inline-flex items-center justify-center w-9 h-9 rounded text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Confirm new password</span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  required
                  className="w-full pl-10 pr-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>
            </label>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Updating Password...' : 'Reset Password'}
            </Button>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
