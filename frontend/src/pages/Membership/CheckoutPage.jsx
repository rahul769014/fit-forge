import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import BrandLogo from '../../components/ui/BrandLogo.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { paymentApi, planApi } from '../../services/api.js';
import { loadRazorpayCheckoutScript } from '../../services/razorpay.js';
import { formatDate, formatINR } from '../../utils/formatters.js';

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const planSlug = searchParams.get('plan') || 'monthly';
  const { user } = useAuth();
  const backToPlansPath =
    location.state?.returnTo || (user?.role === 'member' ? '/dashboard/plans' : '/membership');

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [paymentState, setPaymentState] = useState('ready'); // ready | pending | success | cancelled | failed
  const [stateMessage, setStateMessage] = useState('');
  const [verifiedMembership, setVerifiedMembership] = useState(null);
  const [processing, setProcessing] = useState(false);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await planApi.getPlanBySlug(planSlug);
      setPlan(res?.data?.plan || null);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [planSlug]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  async function handleStartPayment() {
    if (!plan?._id) return;
    setProcessing(true);
    setPaymentState('ready');
    setStateMessage('');

    let createdOrderId = null;
    try {
      const scriptLoaded = await loadRazorpayCheckoutScript();
      if (!scriptLoaded || !window.Razorpay) {
        setPaymentState('failed');
        setStateMessage('Unable to load Razorpay Checkout script. Check your network connection.');
        setProcessing(false);
        return;
      }

      const orderRes = await paymentApi.createOrder(plan._id);
      const orderData = orderRes.data;
      createdOrderId = orderData.orderId;

      if (!orderData.keyId || orderData.keyId.startsWith('rzp_live_')) {
        setPaymentState('failed');
        setStateMessage('Razorpay TEST MODE key is required on the server.');
        setProcessing(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountInPaise,
        currency: orderData.currency || 'INR',
        name: 'Fit Forge',
        description: `${orderData.plan.name} (${orderData.plan.durationLabel})`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.fullName || '',
          email: user?.email || '',
        },
        theme: {
          color: '#DF3700',
        },
        modal: {
          ondismiss: async () => {
            try {
              await paymentApi.recordCancelOrFail({
                razorpayOrderId: createdOrderId,
                outcome: 'cancelled',
                reason: 'Checkout dismissed by user',
              });
            } catch {
              // Ignore background logging error
            }
            setPaymentState('cancelled');
            setStateMessage('Payment was cancelled before completion. No membership was activated.');
            setProcessing(false);
          },
        },
        handler: async (response) => {
          setPaymentState('pending');
          setStateMessage('Verifying payment signature with Fit Forge backend...');
          try {
            const verifyRes = await paymentApi.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setVerifiedMembership(verifyRes?.data?.membership || null);
            setPaymentState('success');
            setStateMessage(verifyRes.message || 'Payment verified and membership activated.');
          } catch (verifyErr) {
            setPaymentState('failed');
            setStateMessage(
              verifyErr.message || 'Backend payment verification failed. Membership not activated.'
            );
          } finally {
            setProcessing(false);
          }
        },
      });

      rzp.on('payment.failed', async (response) => {
        const reason = response?.error?.description || 'Payment failed in Razorpay Checkout.';
        try {
          if (createdOrderId) {
            await paymentApi.recordCancelOrFail({
              razorpayOrderId: createdOrderId,
              outcome: 'failed',
              reason,
            });
          }
        } catch {
          // Ignore background logging error
        }
        setPaymentState('failed');
        setStateMessage(reason);
        setProcessing(false);
      });

      rzp.open();
    } catch (err) {
      setPaymentState('failed');
      setStateMessage(err.message);
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <header className="bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-lg py-md flex items-center justify-between gap-md">
          <Link
            to={backToPlansPath}
            className="inline-flex items-center gap-xs font-label text-label-md text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Plans</span>
          </Link>
          <BrandLogo to="/" />
          <div className="flex items-center gap-xs text-on-surface-variant">
            <span className="material-symbols-outlined text-title-md text-success" aria-hidden="true">
              lock
            </span>
            <span className="hidden sm:inline font-label text-label-sm">Razorpay Test Mode</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-lg py-2xl flex flex-col gap-xl">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Complete your membership
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            One-time payment in INR (₹). Membership activates only after backend signature verification.
          </p>
        </div>

        {paymentState === 'pending' && (
          <AlertBanner tone="warning" title="Verifying payment" message={stateMessage} />
        )}

        {paymentState === 'success' && (
          <AlertBanner
            tone="success"
            title="Payment Verified"
            message={
              verifiedMembership
                ? `${stateMessage} Active period: ${formatDate(
                    verifiedMembership.startDate
                  )} – ${formatDate(verifiedMembership.endDate)} (${verifiedMembership.status}).`
                : stateMessage
            }
            action={
              <Link
                to="/dashboard/membership"
                className="inline-flex items-center justify-center px-md py-sm rounded bg-primary text-on-primary font-label text-label-md"
              >
                View My Membership
              </Link>
            }
          />
        )}

        {paymentState === 'cancelled' && (
          <AlertBanner tone="warning" title="Payment Cancelled" message={stateMessage} />
        )}

        {paymentState === 'failed' && (
          <AlertBanner tone="error" title="Payment Failed" message={stateMessage} />
        )}

        {loadError && (
          <AlertBanner
            tone="error"
            title="Could not load selected plan"
            message={loadError}
            action={
              <div className="flex gap-sm">
                <Button variant="secondary" onClick={loadPlan}>
                  Retry
                </Button>
                <Link
                  to={backToPlansPath}
                  className="inline-flex items-center justify-center px-md py-sm rounded bg-primary text-on-primary font-label text-label-md"
                >
                  Browse Plans
                </Link>
              </div>
            }
          />
        )}

        {loading ? (
          <CardSkeleton rows={3} />
        ) : plan ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            <section className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
              <div className="flex items-center justify-between gap-md border-b border-outline-variant pb-md">
                <div>
                  <span className="font-label text-label-sm text-primary-container">
                    Selected Membership Plan
                  </span>
                  <h2 className="font-headline text-headline-md text-on-surface">{plan.name}</h2>
                </div>
                <Badge tone="primary" icon={null}>
                  {plan.durationLabel}
                </Badge>
              </div>

              <div className="flex flex-col gap-sm">
                <div className="flex items-center justify-between gap-md">
                  <span className="font-body text-body-md text-on-surface-variant">Duration</span>
                  <span className="font-body text-body-md text-on-surface">
                    {plan.durationLabel} ({plan.durationMonths} month(s))
                  </span>
                </div>
                <div className="flex items-center justify-between gap-md">
                  <span className="font-body text-body-md text-on-surface-variant">Currency</span>
                  <span className="font-mono text-mono-md text-on-surface">{plan.currency}</span>
                </div>
                <div className="flex items-center justify-between gap-md">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Tax / GST Treatment
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Confirmed at checkout
                  </span>
                </div>
              </div>

              <div className="border-t border-outline pt-md flex items-center justify-between gap-md">
                <span className="font-title text-title-lg text-on-surface">Total Amount</span>
                <span className="font-display text-display-lg-mobile md:text-display-lg text-on-surface tabular-nums">
                  {formatINR(plan.priceInPaise)}
                </span>
              </div>
            </section>

            <aside className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
              <div className="flex flex-col gap-xs">
                <h2 className="font-title text-title-lg text-on-surface">Payment Gateway</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Clicking below opens the official Razorpay checkout window for UPI, cards, and netbanking (Test Mode).
                </p>
              </div>

              <div className="bg-surface-container-low border border-outline rounded-md p-lg flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-surface-container border border-outline-variant font-label text-label-sm text-on-surface">
                    <span className="material-symbols-outlined text-success text-body-md" aria-hidden="true">
                      lock
                    </span>
                    <span>Secured by Razorpay · 256-bit Encrypted</span>
                  </span>
                </div>

                <div className="flex flex-wrap gap-xs">
                  <div className="inline-flex items-center gap-xs px-sm py-xs rounded bg-surface-container border border-outline-variant">
                    <span className="material-symbols-outlined text-primary-container text-title-md shrink-0" aria-hidden="true">
                      qr_code_2
                    </span>
                    <span className="font-label text-label-sm text-on-surface">UPI</span>
                  </div>
                  <div className="inline-flex items-center gap-xs px-sm py-xs rounded bg-surface-container border border-outline-variant">
                    <span className="material-symbols-outlined text-primary-container text-title-md shrink-0" aria-hidden="true">
                      credit_card
                    </span>
                    <span className="font-label text-label-sm text-on-surface">
                      Cards (Visa / Mastercard / RuPay)
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-xs px-sm py-xs rounded bg-surface-container border border-outline-variant">
                    <span className="material-symbols-outlined text-primary-container text-title-md shrink-0" aria-hidden="true">
                      account_balance
                    </span>
                    <span className="font-label text-label-sm text-on-surface">Netbanking</span>
                  </div>
                  <div className="inline-flex items-center gap-xs px-sm py-xs rounded bg-surface-container border border-outline-variant">
                    <span className="material-symbols-outlined text-primary-container text-title-md shrink-0" aria-hidden="true">
                      account_balance_wallet
                    </span>
                    <span className="font-label text-label-sm text-on-surface">Wallets</span>
                  </div>
                </div>

                <ul className="flex flex-col gap-xs pt-xs border-t border-outline-variant">
                  <li className="flex items-center gap-xs font-body text-body-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-success text-body-md shrink-0" aria-hidden="true">
                      check_circle
                    </span>
                    <span>Instant QR Pass Activation</span>
                  </li>
                  <li className="flex items-center gap-xs font-body text-body-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-success text-body-md shrink-0" aria-hidden="true">
                      check_circle
                    </span>
                    <span>One-time INR Payment — No Auto-Debit</span>
                  </li>
                </ul>
              </div>

              <Button
                className="w-full"
                disabled={
                  processing ||
                  paymentState === 'success' ||
                  !Number.isInteger(plan.priceInPaise) ||
                  plan.priceInPaise <= 0
                }
                onClick={handleStartPayment}
              >
                <span>
                  {processing
                    ? 'Processing Payment...'
                    : paymentState === 'success'
                    ? 'Membership Activated'
                    : 'Continue to Payment'}
                </span>
                {!processing && paymentState !== 'success' && (
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    arrow_forward
                  </span>
                )}
              </Button>

              <div className="flex items-start gap-sm pt-xs">
                <span
                  className="material-symbols-outlined text-success text-title-md mt-0.5 shrink-0"
                  aria-hidden="true"
                >
                  verified_user
                </span>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Membership activates only after backend signature verification. Instant receipt added to Payment History.
                </p>
              </div>
            </aside>
          </div>
        ) : null}
      </main>
    </div>
  );
}
