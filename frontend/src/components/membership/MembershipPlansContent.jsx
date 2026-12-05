import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PlanCard from '../ui/PlanCard.jsx';
import AlertBanner from '../ui/AlertBanner.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import Button from '../ui/Button.jsx';
import { CardSkeleton } from '../ui/Skeleton.jsx';
import { FALLBACK_PLANS_PLACEHOLDER } from '../../config/placeholders.js';
import { planApi } from '../../services/api.js';
import { useAuth } from '../../hooks/useAuth.js';
import { formatINR } from '../../utils/formatters.js';

/**
 * Shared membership plans view used inside both the public plans pages
 * (/plans, /membership) and the member portal (/dashboard/plans).
 */
export default function MembershipPlansContent({ inPortal = false }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [usingFallback, setUsingFallback] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function loadPlans() {
    setLoading(true);
    setError('');
    setUsingFallback(false);
    try {
      const response = await planApi.getPlans();
      const fetched = response?.data?.plans || [];
      setPlans(fetched);
    } catch (err) {
      setError(err.message);
      setPlans(FALLBACK_PLANS_PLACEHOLDER);
      setUsingFallback(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlans();
  }, []);

  function handleSelectPlan(plan) {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: `/checkout?plan=${plan.slug}`,
          authNotice: 'Please log in or create an account to purchase a membership.',
        },
      });
      return;
    }
    if (user?.role === 'staff') {
      return;
    }
    navigate(`/checkout?plan=${plan.slug}`, {
      state: {
        returnTo: inPortal ? '/dashboard/plans' : location.pathname,
      },
    });
  }

  const headerBlock = inPortal ? (
    <div className="flex flex-col gap-xs border-b border-outline-variant pb-lg">
      <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
        Membership Plans
      </h1>
      <p className="font-body text-body-md text-on-surface-variant">
        Available durations: 1 Month (₹1,500), 6 Months (₹7,500), and 1 Year (₹12,000) in INR. Memberships use one-time payment with manual renewal—early manual renewals take effect after your current membership expires.
      </p>
    </div>
  ) : (
    <div className="flex flex-col gap-md max-w-2xl">
      <h1 className="font-display text-display-xl-mobile md:text-display-xl text-on-surface">
        Membership Plans
      </h1>
      <p className="font-body text-body-lg text-on-surface-variant">
        Available durations: 1 Month (₹1,500), 6 Months (₹7,500), and 1 Year (₹12,000) in INR. Memberships use one-time payment with manual renewal via Razorpay (no auto-debit).
      </p>
    </div>
  );

  const statusBanners = (
    <>
      {user?.role === 'staff' && (
        <AlertBanner
          tone="info"
          title="Signed in as Staff"
          message="Membership purchases are available for member accounts only."
        />
      )}

      {error && (
        <AlertBanner
          tone="error"
          title="Could not load live plans"
          message={error}
          action={
            <Button variant="secondary" onClick={loadPlans}>
              Retry
            </Button>
          }
        />
      )}

      {usingFallback && (
        <AlertBanner
          tone="warning"
          title="Placeholder durations shown"
          message="Live prices and inclusions require backend database configuration and owner approval."
        />
      )}
    </>
  );

  const plansGrid = loading ? (
    <CardSkeleton rows={3} />
  ) : plans.length === 0 ? (
    <EmptyState
      icon="card_membership"
      title="No membership plans available yet"
      description="Plans have not been configured in the database yet. Check back after the owner seeds approved INR plans."
      action={
        <Button variant="secondary" onClick={loadPlans}>
          Refresh Plans
        </Button>
      }
    />
  ) : (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-stretch">
      {plans.map((plan) => (
        <PlanCard
          key={plan._id || plan.id || plan.slug}
          plan={plan}
          onSelect={handleSelectPlan}
          disabled={user?.role === 'staff'}
        />
      ))}
    </div>
  );

  const comparisonTable = plans.length > 0 && (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-sm max-w-xl">
        <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Compare plan benefits
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          All plans use one-time INR payments with manual renewals (no auto-debit). Any early manual renewal you purchase queues to take effect once your current membership expires, billed at the plan price at purchase time.
        </p>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="w-full bg-surface-container border border-outline-variant rounded-md overflow-hidden">
          <table className="w-full min-w-[640px] text-left border-collapse">
            <thead className="bg-surface-container-high border-b border-outline-variant">
              <tr>
                <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                  Detail
                </th>
                {plans.map((plan) => (
                  <th
                    key={plan.slug}
                    scope="col"
                    className={`px-lg py-md font-label text-label-md ${
                      plan.isRecommended ? 'text-primary-container' : 'text-on-surface-variant'
                    }`}
                  >
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              <tr>
                <td className="px-lg py-md font-body text-body-md text-on-surface">Duration</td>
                {plans.map((plan) => (
                  <td
                    key={plan.slug}
                    className="px-lg py-md font-body text-body-md text-on-surface-variant"
                  >
                    {plan.durationLabel}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-lg py-md font-body text-body-md text-on-surface">Price (INR)</td>
                {plans.map((plan) => (
                  <td
                    key={plan.slug}
                    className="px-lg py-md font-mono text-mono-md text-on-surface tabular-nums"
                  >
                    {formatINR(plan.priceInPaise)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-lg py-md font-body text-body-md text-on-surface">Billing Model</td>
                {plans.map((plan) => (
                  <td
                    key={plan.slug}
                    className="px-lg py-md font-body text-body-md text-on-surface-variant"
                  >
                    One-time payment / Manual renewal
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  if (inPortal) {
    return (
      <>
        {headerBlock}
        {statusBanners}
        {plansGrid}
        {comparisonTable && (
          <section className="pt-lg border-t border-outline-variant">{comparisonTable}</section>
        )}
      </>
    );
  }

  return (
    <>
      <section className="py-2xl md:py-section border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          {headerBlock}
          {statusBanners}
          {plansGrid}
        </div>
      </section>

      {comparisonTable && (
        <section className="py-2xl md:py-section bg-surface-container-low">
          <div className="max-w-7xl mx-auto px-lg">{comparisonTable}</div>
        </section>
      )}
    </>
  );
}
