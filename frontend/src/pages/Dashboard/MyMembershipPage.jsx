import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalLayout from '../../components/layout/PortalLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { cancellationApi, membershipApi } from '../../services/api.js';
import { formatDate, formatDateTime, formatINR } from '../../utils/formatters.js';

function getCancellationTone(status) {
  if (status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'error';
  return 'neutral';
}

function getMembershipStatusLabel(status) {
  switch (status) {
    case 'active':
      return 'Active';
    case 'cancelled_at_period_end':
      return 'Cancelled at Period End';
    case 'queued':
      return 'Queued Renewal';
    case 'pending':
      return 'Pending';
    case 'expired':
      return 'Expired';
    default:
      return status || 'Unknown';
  }
}

export default function MyMembershipPage() {
  const { user } = useAuth();
  const [membershipState, setMembershipState] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBanner, setActionBanner] = useState(null);

  const [regenLoading, setRegenLoading] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [memRes, reqRes] = await Promise.all([
        membershipApi.getMyMembership(),
        cancellationApi.getMyRequests(),
      ]);
      setMembershipState(memRes?.data || null);
      setRequests(reqRes?.data?.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const current = membershipState?.currentMembership || null;
  const queued = membershipState?.queuedMembership || null;
  const previous = membershipState?.previousMemberships || [];

  const isCurrentlyValid =
    current &&
    (current.status === 'active' || current.status === 'cancelled_at_period_end');
  const pendingRequest = requests.find(
    (r) =>
      r.status === 'pending' &&
      current &&
      String(r.membershipId?._id || r.membershipId) === String(current.id)
  );

  async function handleRegenerateQr() {
    if (!current) return;
    setActionBanner(null);
    setRegenLoading(true);
    try {
      const res = await membershipApi.regenerateQr(current.id);
      setActionBanner({
        tone: 'success',
        title: 'QR Code Regenerated',
        message:
          res.message ||
          'A new QR pass was generated and confirmation email sent. Previous QR is now invalid.',
      });
      await loadData();
    } catch (err) {
      setActionBanner({ tone: 'error', title: 'QR Regeneration Failed', message: err.message });
    } finally {
      setRegenLoading(false);
    }
  }

  async function handleSubmitCancellation(e) {
    e.preventDefault();
    if (!current) return;
    setActionBanner(null);
    setCancelSubmitting(true);
    try {
      const res = await cancellationApi.createRequest({
        membershipId: current.id,
        reason: cancelReason.trim(),
      });
      setCancelReason('');
      setActionBanner({
        tone: 'success',
        title: 'Cancellation Request Submitted',
        message: res.message,
      });
      await loadData();
    } catch (err) {
      setActionBanner({ tone: 'error', title: 'Cancellation Error', message: err.message });
    } finally {
      setCancelSubmitting(false);
    }
  }

  async function handleWithdraw(requestId) {
    setActionBanner(null);
    setWithdrawingId(requestId);
    try {
      const res = await cancellationApi.withdrawRequest(requestId);
      setActionBanner({
        tone: 'info',
        title: 'Request Withdrawn',
        message: res.message,
      });
      await loadData();
    } catch (err) {
      setActionBanner({ tone: 'error', title: 'Withdraw Failed', message: err.message });
    } finally {
      setWithdrawingId('');
    }
  }

  return (
    <PortalLayout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md border-b border-outline-variant pb-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            My Membership &amp; Digital QR Card
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Manage your active pass, regenerate your QR code (once every 24 hours), or request cancellation.
          </p>
        </div>

        <Link
          to="/dashboard/plans"
          className="inline-flex items-center justify-center px-lg py-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container shrink-0"
        >
          Renew / Browse Plans
        </Link>
      </div>

      {error && (
        <AlertBanner
          tone="error"
          title="Could not load membership"
          message={error}
          action={
            <Button variant="secondary" onClick={loadData}>
              Retry
            </Button>
          }
        />
      )}

      {actionBanner && (
        <AlertBanner
          tone={actionBanner.tone}
          title={actionBanner.title}
          message={actionBanner.message}
        />
      )}

      {loading ? (
        <CardSkeleton rows={4} />
      ) : (
        <>
          {!current ? (
            <EmptyState
              icon="card_membership"
              title="No membership found"
              description="Purchase a 1-month, 6-month, or 1-year plan to receive your digital membership card."
              action={
                <Link
                  to="/dashboard/plans"
                  className="inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
                >
                  Explore Membership Plans
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-lg items-start">
              {/* Membership Details */}
              <section className="xl:col-span-7 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      {current.planName}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {current.durationMonths} Month(s) · Paid {formatINR(current.pricePaidInPaise)}
                    </p>
                  </div>
                  <Badge
                    tone={
                      current.status === 'active'
                        ? 'success'
                        : current.status === 'cancelled_at_period_end'
                        ? 'warning'
                        : 'error'
                    }
                  >
                    {getMembershipStatusLabel(current.status)}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-lg border-t border-outline-variant pt-lg">
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Start Date
                    </span>
                    <span className="font-mono text-mono-md text-on-surface">
                      {formatDate(current.startDate)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Expiry Date
                    </span>
                    <span className="font-mono text-mono-md text-on-surface">
                      {formatDate(current.endDate)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Member ID
                    </span>
                    <span className="font-mono text-mono-md text-on-surface break-all">
                      {user?.id}
                    </span>
                  </div>
                </div>

                {queued && (
                  <AlertBanner
                    tone="info"
                    title={`Upcoming Queued Renewal: ${queued.planName}`}
                    message={`Starts ${formatDate(queued.startDate)} · Ends ${formatDate(
                      queued.endDate
                    )}`}
                  />
                )}

                {/* Cancellation Section */}
                {current.status === 'active' && (
                  <div className="border-t border-outline-variant pt-lg flex flex-col gap-md">
                    <h3 className="font-title text-title-md text-on-surface">
                      Membership Cancellation
                    </h3>
                    {pendingRequest ? (
                      <AlertBanner
                        tone="warning"
                        title="Pending Cancellation Request"
                        message={`Submitted ${formatDateTime(
                          pendingRequest.createdAt
                        )}. If approved, cancellation takes effect at the end of your paid period (${formatDate(
                          current.endDate
                        )}).`}
                        action={
                          <Button
                            variant="secondary"
                            disabled={withdrawingId === pendingRequest._id}
                            onClick={() => handleWithdraw(pendingRequest._id)}
                          >
                            {withdrawingId === pendingRequest._id
                              ? 'Withdrawing...'
                              : 'Withdraw Request'}
                          </Button>
                        }
                      />
                    ) : (
                      <form onSubmit={handleSubmitCancellation} className="flex flex-col gap-md">
                        <label className="flex flex-col gap-xs">
                          <span className="font-label text-label-md text-on-surface">
                            Cancellation reason (optional)
                          </span>
                          <textarea
                            rows="2"
                            maxLength={500}
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Optional note for gym staff..."
                            className="w-full px-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          />
                        </label>
                        <div>
                          <Button type="submit" variant="secondary" disabled={cancelSubmitting}>
                            {cancelSubmitting
                              ? 'Submitting Request...'
                              : 'Request Membership Cancellation'}
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {current.status === 'cancelled_at_period_end' && (
                  <AlertBanner
                    tone="info"
                    title="Scheduled End-of-Period Cancellation"
                    message={`Your cancellation was approved. You keep full gym & QR access until ${formatDate(
                      current.endDate
                    )}.`}
                  />
                )}
              </section>

              {/* Digital Membership Card & QR Code */}
              <section className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
                <div className="flex items-center justify-between gap-sm">
                  <h2 className="font-title text-title-lg text-on-surface">
                    Digital Membership Card
                  </h2>
                  <Badge tone={isCurrentlyValid ? 'success' : 'error'}>
                    {isCurrentlyValid ? 'Valid Pass' : 'Inactive'}
                  </Badge>
                </div>

                {isCurrentlyValid && current.qrDataUrl ? (
                  <div className="bg-surface-container-low border border-outline rounded-md p-lg flex flex-col items-center gap-md text-center">
                    <div className="bg-white p-sm rounded">
                      <img
                        src={current.qrDataUrl}
                        alt="Digital membership QR code"
                        className="w-48 h-48 object-contain"
                      />
                    </div>
                    <div className="flex flex-col gap-xs">
                      <p className="font-title text-title-md text-on-surface">{user?.fullName}</p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {current.planName} · Valid until {formatDate(current.endDate)}
                      </p>
                      <p className="font-mono text-body-sm text-on-surface-variant break-all">
                        ID: {user?.id}
                      </p>
                    </div>

                    <div className="w-full flex flex-col sm:flex-row gap-sm pt-xs">
                      <a
                        href={current.qrDataUrl}
                        download={`fitforge-qr-${user?.id || 'pass'}.png`}
                        className="w-full inline-flex items-center justify-center gap-xs px-md py-sm rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:bg-surface-container-highest"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          download
                        </span>
                        <span>Download QR</span>
                      </a>
                      <Button
                        variant="secondary"
                        disabled={regenLoading}
                        onClick={handleRegenerateQr}
                        className="w-full py-sm"
                      >
                        {regenLoading ? 'Regenerating...' : 'Regenerate QR'}
                      </Button>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      QR regeneration is limited to once every 24 hours and immediately invalidates the old QR.
                      {current.qrLastRegeneratedAt
                        ? ` Last regenerated: ${formatDateTime(current.qrLastRegeneratedAt)}.`
                        : ''}
                    </p>
                  </div>
                ) : (
                  <AlertBanner
                    tone="warning"
                    title="QR Pass Unavailable"
                    message="An active membership is required to display or regenerate your digital QR card."
                  />
                )}
              </section>
            </div>
          )}

          {/* Cancellation Request History */}
          <section className="flex flex-col gap-md">
            <h2 className="font-title text-title-lg text-on-surface">
              Cancellation Request History
            </h2>
            {requests.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                You have not submitted any cancellation requests.
              </p>
            ) : (
              <div className="w-full overflow-x-auto">
                <div className="w-full bg-surface-container border border-outline-variant rounded-md overflow-hidden">
                  <table className="w-full min-w-[680px] text-left border-collapse">
                    <thead className="bg-surface-container-high border-b border-outline-variant">
                      <tr>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Plan
                        </th>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Submitted
                        </th>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Status
                        </th>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Details / Outcome
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {requests.map((reqItem) => (
                        <tr key={reqItem._id}>
                          <td className="px-lg py-md font-body text-body-md text-on-surface">
                            {reqItem.membershipId?.planNameSnapshot || 'Membership'}
                          </td>
                          <td className="px-lg py-md font-mono text-mono-md text-on-surface-variant">
                            {formatDate(reqItem.createdAt)}
                          </td>
                          <td className="px-lg py-md">
                            <Badge tone={getCancellationTone(reqItem.status)} icon={null}>
                              {reqItem.status}
                            </Badge>
                          </td>
                          <td className="px-lg py-md font-body text-body-sm text-on-surface-variant">
                            {reqItem.status === 'approved' && reqItem.effectiveEndDate
                              ? `Effective end of paid period: ${formatDate(reqItem.effectiveEndDate)}`
                              : reqItem.status === 'rejected'
                              ? `Rejected: ${reqItem.rejectionReason || reqItem.staffNotes || 'No reason'}`
                              : reqItem.reason || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* Previous Memberships */}
          {previous.length > 0 && (
            <section className="flex flex-col gap-md">
              <h2 className="font-title text-title-lg text-on-surface">
                Previous Membership Records
              </h2>
              <div className="w-full overflow-x-auto">
                <div className="w-full bg-surface-container border border-outline-variant rounded-md overflow-hidden">
                  <table className="w-full min-w-[600px] text-left border-collapse">
                    <thead className="bg-surface-container-high border-b border-outline-variant">
                      <tr>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Plan
                        </th>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Start Date
                        </th>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Expiry Date
                        </th>
                        <th scope="col" className="px-lg py-md text-on-surface-variant font-label text-label-md">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {previous.map((item) => (
                        <tr key={item.id}>
                          <td className="px-lg py-md font-body text-body-md text-on-surface">
                            {item.planName}
                          </td>
                          <td className="px-lg py-md font-mono text-mono-md text-on-surface-variant">
                            {formatDate(item.startDate)}
                          </td>
                          <td className="px-lg py-md font-mono text-mono-md text-on-surface-variant">
                            {formatDate(item.endDate)}
                          </td>
                          <td className="px-lg py-md">
                            <Badge tone="neutral" icon={null}>
                              {item.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </PortalLayout>
  );
}
