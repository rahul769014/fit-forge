import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalLayout from '../../components/layout/PortalLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { membershipApi } from '../../services/api.js';
import {
  formatDate,
  formatINR,
  getRemainingDays,
  getTermRemainingPercent,
  getTermTotalDays,
} from '../../utils/formatters.js';

function getMembershipBadge(status) {
  switch (status) {
    case 'active':
      return { tone: 'success', label: 'Active', icon: 'check_circle' };
    case 'cancelled_at_period_end':
      return { tone: 'warning', label: 'Cancelled at Period End', icon: 'event_busy' };
    case 'queued':
      return { tone: 'warning', label: 'Queued Renewal', icon: 'schedule' };
    case 'pending':
      return { tone: 'warning', label: 'Pending', icon: 'schedule' };
    case 'expired':
      return { tone: 'error', label: 'Expired', icon: 'error' };
    default:
      return { tone: 'neutral', label: status || 'Unknown', icon: 'info' };
  }
}

function getPaymentTone(status) {
  if (status === 'paid') return 'success';
  if (status === 'pending' || status === 'created') return 'warning';
  if (status === 'failed' || status === 'cancelled') return 'error';
  return 'neutral';
}

export default function MemberDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await membershipApi.getDashboard();
      setData(res?.data || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const current = data?.currentMembership || null;
  const queued = data?.queuedMembership || null;
  const cancellation = data?.cancellationRequest || null;
  const recentPayments = data?.recentPayments || [];

  const isCurrentlyValid =
    current &&
    (current.status === 'active' || current.status === 'cancelled_at_period_end');
  const remainingDays = isCurrentlyValid ? getRemainingDays(current.endDate) : 0;
  const totalDays = isCurrentlyValid ? getTermTotalDays(current.startDate, current.endDate) : 0;
  const remainingPercent = isCurrentlyValid
    ? getTermRemainingPercent(current.startDate, current.endDate)
    : 0;
  const badge = current ? getMembershipBadge(current.status) : null;

  return (
    <PortalLayout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md border-b border-outline-variant pb-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Welcome back, {user?.fullName?.split(' ')[0] || 'Member'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Your membership summary, renewal options, digital pass, and recent Razorpay payments.
          </p>
        </div>

        <Link
          to="/dashboard/plans"
          className="inline-flex items-center justify-center px-lg py-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container shrink-0"
        >
          {isCurrentlyValid ? 'Renew Membership' : 'Explore Plans'}
        </Link>
      </div>

      {error && (
        <AlertBanner
          tone="error"
          title="Unable to load dashboard"
          message={error}
          action={
            <Button variant="secondary" onClick={loadDashboard}>
              Retry
            </Button>
          }
        />
      )}

      {loading ? (
        <CardSkeleton rows={3} />
      ) : (
        <>
          {!current ? (
            <EmptyState
              icon="card_membership"
              title="No active membership yet"
              description="Choose a 1-month, 6-month, or 1-year plan to activate your digital membership card."
              action={
                <Link
                  to="/dashboard/plans"
                  className="inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
                >
                  Browse Membership Plans
                </Link>
              }
            />
          ) : (
            <section
              className={`bg-surface-container border rounded-md p-xl flex flex-col gap-lg ${
                current.status === 'expired' ? 'border-error' : 'border-outline-variant'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                <div className="flex flex-col gap-xs">
                  <div className="flex flex-wrap items-center gap-sm">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Current Membership
                    </span>
                    <Badge tone={badge.tone} icon={badge.icon}>
                      {badge.label}
                    </Badge>
                  </div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    {current.planName}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-sm">
                  {isCurrentlyValid && (
                    <Link
                      to="/dashboard/membership"
                      className="inline-flex items-center justify-center px-md py-sm rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:bg-surface-container-highest"
                    >
                      Digital QR Card
                    </Link>
                  )}
                  <Link
                    to="/dashboard/plans"
                    className="inline-flex items-center justify-center px-md py-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container"
                  >
                    Renew Membership
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-lg border-t border-outline-variant pt-lg">
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Start Date
                  </span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {formatDate(current.startDate)}
                  </span>
                </div>
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Expiry Date
                  </span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {formatDate(current.endDate)}
                  </span>
                </div>
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Remaining Days
                  </span>
                  <span className="font-title text-title-lg text-primary-container tabular-nums">
                    {isCurrentlyValid ? `${remainingDays} days left` : 'Expired'}
                  </span>
                </div>
              </div>

              {isCurrentlyValid && totalDays > 0 && (
                <div className="flex flex-col gap-xs">
                  <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary-container transition-all duration-surface-enter"
                      style={{ width: `${remainingPercent}%` }}
                    />
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    {remainingPercent}% of your {totalDays}-day term remaining
                  </span>
                </div>
              )}

              {cancellation?.status === 'pending' && (
                <AlertBanner
                  tone="warning"
                  title="Cancellation Request Pending"
                  message="Your cancellation request is awaiting staff review. You can withdraw it from My Membership."
                  action={
                    <Link
                      to="/dashboard/membership"
                      className="font-label text-label-md text-primary-container hover:underline"
                    >
                      Manage Request
                    </Link>
                  }
                />
              )}

              {current.status === 'cancelled_at_period_end' && (
                <AlertBanner
                  tone="info"
                  title="Cancellation Approved"
                  message={`Access remains active until the end of your paid period (${formatDate(
                    current.endDate
                  )}).`}
                />
              )}

              {queued && (
                <AlertBanner
                  tone="info"
                  title={`Queued Early Renewal: ${queued.planName}`}
                  message={`Takes effect on ${formatDate(
                    queued.startDate
                  )} once your active plan ends, running through ${formatDate(queued.endDate)}.`}
                />
              )}
            </section>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-lg items-start">
            <section className="xl:col-span-7 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md">
              <div className="flex items-center justify-between gap-md">
                <h2 className="font-title text-title-lg text-on-surface">
                  Recent Payment Activity
                </h2>
                <Link
                  to="/dashboard/payments"
                  className="font-label text-label-md text-primary-container hover:underline shrink-0"
                >
                  View All
                </Link>
              </div>

              {recentPayments.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-variant">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left border-collapse">
                    <thead className="border-b border-outline-variant">
                      <tr>
                        <th scope="col" className="py-sm pr-md font-label text-label-sm text-on-surface-variant">
                          Order ID
                        </th>
                        <th scope="col" className="py-sm pr-md font-label text-label-sm text-on-surface-variant">
                          Date
                        </th>
                        <th scope="col" className="py-sm pr-md font-label text-label-sm text-on-surface-variant">
                          Amount
                        </th>
                        <th scope="col" className="py-sm font-label text-label-sm text-on-surface-variant">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {recentPayments.map((p) => (
                        <tr key={p._id || p.id}>
                          <td className="py-md pr-md font-mono text-mono-md text-on-surface">
                            {p.razorpayOrderId}
                          </td>
                          <td className="py-md pr-md font-body text-body-sm text-on-surface-variant">
                            {formatDate(p.createdAt)}
                          </td>
                          <td className="py-md pr-md font-mono text-mono-md text-on-surface tabular-nums">
                            {formatINR(p.amountInPaise)}
                          </td>
                          <td className="py-md">
                            <Badge tone={getPaymentTone(p.status)} icon={null}>
                              {p.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md">
              <div className="flex items-center justify-between gap-md">
                <h2 className="font-title text-title-lg text-on-surface">Account Summary</h2>
                <Link
                  to="/dashboard/profile"
                  className="font-label text-label-md text-primary-container hover:underline"
                >
                  View Profile
                </Link>
              </div>
              <div className="flex flex-col gap-sm border-t border-outline-variant pt-md">
                <div className="flex items-center justify-between gap-md">
                  <span className="font-body text-body-sm text-on-surface-variant">Full Name</span>
                  <span className="font-body text-body-md text-on-surface">{user?.fullName}</span>
                </div>
                <div className="flex items-center justify-between gap-md">
                  <span className="font-body text-body-sm text-on-surface-variant">Email</span>
                  <span className="font-body text-body-md text-on-surface">{user?.email}</span>
                </div>
                <div className="flex items-center justify-between gap-md">
                  <span className="font-body text-body-sm text-on-surface-variant">Member ID</span>
                  <span className="font-mono text-mono-md text-on-surface">{user?.id}</span>
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </PortalLayout>
  );
}
