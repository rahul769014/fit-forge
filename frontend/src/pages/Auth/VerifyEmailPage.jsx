import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Button from '../../components/ui/Button.jsx';
import { authApi } from '../../services/api.js';
import { formatCountdown, maskEmail } from '../../utils/formatters.js';

const OTP_LENGTH = 6;
const DEFAULT_EXPIRY_SECONDS = 300;
const DEFAULT_RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyEmailPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialEmail = (location.state?.email || searchParams.get('email') || '').trim().toLowerCase();

  const [email, setEmail] = useState(initialEmail);
  const [editingEmail, setEditingEmail] = useState(!initialEmail);
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const inputRefs = useRef([]);

  const [expiresIn, setExpiresIn] = useState(
    initialEmail ? location.state?.expiresInSeconds || DEFAULT_EXPIRY_SECONDS : 0
  );
  const [resendCooldown, setResendCooldown] = useState(
    initialEmail ? location.state?.resendCooldownSeconds || DEFAULT_RESEND_COOLDOWN_SECONDS : 0
  );
  const [deliveryMode, setDeliveryMode] = useState(location.state?.deliveryMode || '');
  const [notice, setNotice] = useState(
    location.state?.notice ||
      (initialEmail ? 'We have sent a verification code to your email address.' : '')
  );

  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (verified || (expiresIn <= 0 && resendCooldown <= 0)) return undefined;
    const timer = setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [verified, expiresIn, resendCooldown]);

  const otpValue = digits.join('');
  const isOtpComplete = otpValue.length === OTP_LENGTH && /^\d{6}$/.test(otpValue);
  const isExpired = Boolean(email) && !editingEmail && expiresIn === 0;

  function handleDigitChange(index, rawValue) {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && index + offset < OTP_LENGTH; offset += 1) {
        next[index + offset] = cleaned[offset];
      }
      setDigits(next);
      const focusIdx = Math.min(OTP_LENGTH - 1, index + cleaned.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitKeyDown(index, e) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
        return;
      }
      if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e) {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    const focusIdx = Math.min(OTP_LENGTH - 1, pasted.length - 1);
    inputRefs.current[Math.max(0, focusIdx)]?.focus();
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter your registered email address.');
      return;
    }
    if (!isOtpComplete) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }

    setVerifying(true);
    try {
      const res = await authApi.verifyEmail({
        email: cleanEmail,
        otp: otpValue,
      });
      setVerified(true);
      setSuccessMessage(res?.message || 'Email verified successfully. You can now log in.');
    } catch (err) {
      setError(err.message);
      if (err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED') {
        setDigits(Array(OTP_LENGTH).fill(''));
        setExpiresIn(0);
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleResendOtp() {
    const cleanEmail = email.trim().toLowerCase();
    setError('');

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address first.');
      setEditingEmail(true);
      return;
    }

    setResending(true);
    try {
      const res = await authApi.resendVerification(cleanEmail);
      setEmail(cleanEmail);
      setEditingEmail(false);
      setDigits(Array(OTP_LENGTH).fill(''));
      setExpiresIn(res?.data?.expiresInSeconds || DEFAULT_EXPIRY_SECONDS);
      setResendCooldown(res?.data?.resendCooldownSeconds || DEFAULT_RESEND_COOLDOWN_SECONDS);
      setDeliveryMode(res?.data?.deliveryMode || '');
      setNotice(res?.message || 'We have sent a verification code to your email address.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  }

  const masked = maskEmail(email);

  return (
    <AuthLayout>
      <div className="bg-surface-container border border-outline-variant rounded-lg p-xl flex flex-col gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Verify your email
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {email && !editingEmail ? (
              <>
                We have sent a verification code to{' '}
                <span className="font-mono text-on-surface">{masked}</span>.
              </>
            ) : (
              'Enter your registered email address and 6-digit verification code.'
            )}
          </p>
        </div>

        {verified ? (
          <div className="flex flex-col gap-md">
            <AlertBanner tone="success" title="Email Verified" message={successMessage} />
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              Continue to Log In
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-md">
            {notice && !error && (
              <AlertBanner
                tone={deliveryMode === 'dev_terminal' ? 'info' : 'success'}
                message={notice}
              />
            )}
            {error && <AlertBanner tone="error" message={error} />}

            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-lg" noValidate>
              {editingEmail || !email ? (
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
              ) : (
                <div className="flex items-center justify-between gap-sm bg-surface-container-low border border-outline-variant rounded px-md py-sm">
                  <span className="font-mono text-mono-md text-on-surface truncate">{masked}</span>
                  <button
                    type="button"
                    onClick={() => setEditingEmail(true)}
                    className="font-label text-label-sm text-primary-container hover:underline shrink-0 cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-sm">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-md text-on-surface">
                    6-digit OTP code
                  </span>
                  {email && !editingEmail && (
                    <span
                      className={`font-mono text-label-md tabular-nums ${
                        isExpired ? 'text-error' : 'text-on-surface-variant'
                      }`}
                    >
                      {isExpired ? 'OTP expired' : `Expires in ${formatCountdown(expiresIn)}`}
                    </span>
                  )}
                </div>

                <div
                  className="grid grid-cols-6 gap-sm"
                  role="group"
                  aria-label="6-digit verification code"
                >
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      aria-label={`Digit ${idx + 1} of 6`}
                      className="w-full h-12 rounded bg-surface-container-low border border-outline text-center font-mono text-title-lg text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
                    />
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                disabled={verifying || !isOtpComplete}
                className="w-full"
              >
                {verifying ? 'Verifying OTP...' : 'Verify OTP'}
              </Button>
            </form>

            <div className="pt-md border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
              <Button
                variant="secondary"
                disabled={resending || resendCooldown > 0}
                onClick={handleResendOtp}
                className="py-sm"
              >
                {resending
                  ? 'Sending OTP...'
                  : resendCooldown > 0
                  ? `Resend OTP (${resendCooldown}s)`
                  : 'Resend OTP'}
              </Button>
              <Link
                to="/login"
                className="font-label text-label-md text-primary-container hover:underline text-center"
              >
                Back to Log In
              </Link>
            </div>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
