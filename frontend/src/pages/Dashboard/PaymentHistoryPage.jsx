import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalLayout from '../../components/layout/PortalLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import { paymentApi } from '../../services/api.js';
import { formatDateTime, formatINR } from '../../utils/formatters.js';

function getStatusBadge(status) {
  switch (status) {
    case 'paid':
      return { tone: 'success', label: 'Paid', icon: 'check_circle' };
    case 'pending':
    case 'created':
      return { tone: 'warning', label: status === 'pending' ? 'Pending' : 'Created', icon: 'schedule' };
    case 'failed':
      return { tone: 'error', label: 'Failed', icon: 'error' };
    case 'cancelled':
      return { tone: 'error', label: 'Cancelled', icon: 'cancel' };
    default:
      return { tone: 'neutral', label: status || 'Unknown', icon: 'info' };
  }
}

export default function PaymentHistoryPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentApi.getHistory();
      setPayments(res?.data?.payments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <PortalLayout>
      <div className="flex flex-col gap-xs border-b border-outline-variant pb-lg">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Payment History
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Your personal Razorpay membership and renewal transaction records in INR (₹).
        </p>
      </div>

      {error && (
        <AlertBanner
          tone="error"
          title="Could not load payment history"
          message={error}
          action={
            <Button variant="secondary" onClick={loadHistory}>
              Retry
            </Button>
          }
        />
      )}

      {loading ? (
        <CardSkeleton rows={4} />
      ) : payments.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="No payment records yet"
          description="Once you purchase or renew a membership via Razorpay, your transactions will appear here."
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
        <section className="w-full overflow-x-auto">
          <div className="w-full bg-surface-container border border-outline-variant rounded-md overflow-hidden">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead className="bg-surface-container-high border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                    Razorpay Order / Payment ID
                  </th>
                  <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                    Plan
                  </th>
                  <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                    Date
                  </th>
                  <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                    Amount
                  </th>
                  <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {payments.map((p) => {
                  const badge = getStatusBadge(p.status);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-surface-container-high transition-colors duration-state-change"
                    >
                      <td className="px-md py-md font-mono text-mono-md text-on-surface">
                        <div>{p.razorpayOrderId}</div>
                        {p.razorpayPaymentId && (
                          <div className="text-body-sm text-on-surface-variant">
                            {p.razorpayPaymentId}
                          </div>
                        )}
                      </td>
                      <td className="px-md py-md font-body text-body-md text-on-surface">
                        {p.plan?.name || 'Membership Plan'}
                        {p.isRenewal ? ' (Renewal)' : ''}
                      </td>
                      <td className="px-md py-md font-body text-body-sm text-on-surface-variant">
                        {formatDateTime(p.createdAt)}
                      </td>
                      <td className="px-md py-md font-mono text-mono-md text-on-surface tabular-nums">
                        {formatINR(p.amountInPaise)}
                      </td>
                      <td className="px-md py-md">
                        <Badge tone={badge.tone} icon={badge.icon}>
                          {badge.label}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </PortalLayout>
  );
}
