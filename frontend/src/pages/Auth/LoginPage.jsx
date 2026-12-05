import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Button from '../../components/ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { authApi } from '../../services/api.js';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendInfo, setResendInfo] = useState('');

  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const authNotice = location.state?.authNotice || '';
  const redirectTarget = location.state?.from || '';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setResendInfo('');

    if (!email.includes('@') || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({
        email: email.trim(),
        password,
        rememberMe,
      });

      if (loggedInUser?.role === 'staff') {
        navigate('/staff/verify', { replace: true });
      } else {
        navigate(redirectTarget || '/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message);
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Enter your registered email address first.');
      return;
    }
    setResendInfo('');
    setError('');
    setResending(true);
    try {
      const res = await authApi.resendVerification(cleanEmail);
      navigate('/verify-email', {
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
            Welcome back
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Shared login for Fit Forge members and authorized gym staff.
          </p>
        </div>

        {isAuthenticated && (
          <AlertBanner
            tone="info"
            title={`Already signed in as ${user?.fullName}`}
            message="Continue to your portal or sign in with another account below."
            action={
              <Link
                to={user?.role === 'staff' ? '/staff/verify' : '/dashboard'}
                className="font-label text-label-md text-primary-container hover:underline"
              >
                Open Portal
              </Link>
            }
          />
        )}

        {authNotice && !error && <AlertBanner tone="info" message={authNotice} />}
        {error && (
          <AlertBanner
            tone="error"
            message={error}
            action={
              needsVerification ? (
                <div className="flex flex-wrap gap-sm">
                  <Button variant="secondary" disabled={resending} onClick={handleResendVerification}>
                    {resending ? 'Sending OTP...' : 'Resend OTP'}
                  </Button>
                  <Link
                    to="/verify-email"
                    state={{ email: email.trim().toLowerCase() }}
                    className="inline-flex items-center justify-center px-md py-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container"
                  >
                    Enter OTP
                  </Link>
                </div>
              ) : null
            }
          />
        )}
        {resendInfo && <AlertBanner tone="success" message={resendInfo} />}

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

          <div className="flex flex-col gap-xs">
            <label htmlFor="login-password" className="font-label text-label-md text-on-surface">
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
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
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

          <div className="flex items-center justify-between gap-sm pt-xs">
            <label className="inline-flex items-center gap-sm cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded bg-surface-container-low border-outline text-primary focus:ring-primary"
              />
              <span className="font-body text-body-sm text-on-surface-variant">
                Remember me (30 days)
              </span>
            </label>
            <Link
              to="/forgot-password"
              className="font-label text-label-md text-primary-container hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" disabled={submitting} className="w-full mt-sm">
            {submitting ? 'Logging In...' : 'Log In'}
          </Button>
        </form>

        <div className="pt-md border-t border-outline-variant text-center">
          <p className="font-body text-body-sm text-on-surface-variant">
            New to Fit Forge?{' '}
            <Link to="/register" className="font-label text-label-md text-primary-container hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
