import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Button from '../../components/ui/Button.jsx';
import { authApi } from '../../services/api.js';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [isDuplicateEmail, setIsDuplicateEmail] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setIsDuplicateEmail(false);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      const res = await authApi.register({
        fullName: fullName.trim(),
        email: cleanEmail,
        password,
      });

      const targetEmail = res?.data?.email || cleanEmail;
      navigate(`/verify-email?email=${encodeURIComponent(targetEmail)}`, {
        state: {
          email: targetEmail,
          expiresInSeconds: res?.data?.expiresInSeconds || 300,
          resendCooldownSeconds: res?.data?.resendCooldownSeconds || 30,
          deliveryMode: res?.data?.deliveryMode,
          notice: res?.message || 'We have sent a verification code to your email address.',
        },
      });
    } catch (err) {
      setError(err.message);
      setIsDuplicateEmail(err.code === 'DUPLICATE_EMAIL' || err.status === 409);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendForExisting() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setError('');
    setResending(true);
    try {
      const res = await authApi.resendVerification(cleanEmail);
      navigate(`/verify-email?email=${encodeURIComponent(cleanEmail)}`, {
        state: {
          email: cleanEmail,
          expiresInSeconds: res?.data?.expiresInSeconds || 300,
          resendCooldownSeconds: res?.data?.resendCooldownSeconds || 30,
          deliveryMode: res?.data?.deliveryMode,
          notice: res?.message || 'We have sent a verification code to your email address.',
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout>
      <div className="bg-surface-container border border-outline-variant rounded-lg p-xl flex flex-col gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Create your member account
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            A 6-digit email verification code is required before logging in or purchasing a membership.
          </p>
        </div>

        {error && (
          <AlertBanner
            tone="error"
            message={
              isDuplicateEmail
                ? `${error} If your account is not verified yet, send a fresh OTP or log in.`
                : error
            }
            action={
              isDuplicateEmail ? (
                <div className="flex flex-wrap gap-sm">
                  <Button
                    variant="secondary"
                    disabled={resending}
                    onClick={handleResendForExisting}
                  >
                    {resending ? 'Sending OTP...' : 'Resend OTP'}
                  </Button>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-md py-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container"
                  >
                    Log In
                  </Link>
                </div>
              ) : null
            }
          />
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-md" noValidate>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-on-surface">Full name</span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              autoComplete="name"
              required
              className="w-full px-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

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

          <div className="flex flex-col gap-xs">
            <label htmlFor="reg-password" className="font-label text-label-md text-on-surface">
              Password
            </label>
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md pointer-events-none"
                aria-hidden="true"
              >
                lock
              </span>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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

          <div className="flex flex-col gap-xs">
            <label htmlFor="reg-confirm-password" className="font-label text-label-md text-on-surface">
              Confirm password
            </label>
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md pointer-events-none"
                aria-hidden="true"
              >
                lock
              </span>
              <input
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                required
                className="w-full pl-10 pr-12 py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 inline-flex items-center justify-center w-9 h-9 rounded text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {showConfirmPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <Button type="submit" disabled={submitting} className="w-full mt-sm">
            {submitting ? 'Creating Account...' : 'Create Account'}
          </Button>
        </form>

        <div className="pt-md border-t border-outline-variant text-center">
          <p className="font-body text-body-sm text-on-surface-variant">
            Already have an account?{' '}
            <Link to="/login" className="font-label text-label-md text-primary-container hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
