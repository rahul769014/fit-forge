import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Button from '../../components/ui/Button.jsx';
import { authApi } from '../../services/api.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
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
            Reset your password
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Enter your email to receive a secure, single-use, time-limited password reset link.
          </p>
        </div>

        {error && <AlertBanner tone="error" message={error} />}
        {successMessage && (
          <AlertBanner
            tone="success"
            message={
              import.meta.env.DEV
                ? `${successMessage} If SMTP is not configured locally, check the backend development terminal for the reset link.`
                : successMessage
            }
          />
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-md" noValidate>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-on-surface">Email address</span>
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md pointer-events-none"
                aria-hidden="true"
              >
                mail
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className="w-full pl-10 pr-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </label>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
          </Button>
        </form>

        <div className="pt-md border-t border-outline-variant text-center">
          <Link to="/login" className="font-label text-label-md text-primary-container hover:underline">
            Back to Log In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
