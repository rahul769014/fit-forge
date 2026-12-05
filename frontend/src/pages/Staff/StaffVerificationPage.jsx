import { useCallback, useEffect, useRef, useState } from 'react';
import StaffLayout from '../../components/layout/StaffLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import { staffApi } from '../../services/api.js';
import { formatDate, formatDateTime } from '../../utils/formatters.js';

function getResultBadge(result) {
  switch (result) {
    case 'valid':
      return { tone: 'success', label: 'Valid — Active', icon: 'check_circle' };
    case 'expired':
      return { tone: 'error', label: 'Expired', icon: 'error' };
    case 'invalid':
      return { tone: 'warning', label: 'Invalid / Not Active', icon: 'warning' };
    default:
      return { tone: 'error', label: 'Not Found', icon: 'cancel' };
  }
}

function getCancellationTone(status) {
  if (status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'error';
  return 'neutral';
}

const FILTER_OPTIONS = [
  { value: '', label: 'All (Pending First)' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export default function StaffVerificationPage() {
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);
  const [manualToken, setManualToken] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [cancelData, setCancelData] = useState({
    pendingCount: 0,
    unreadNotificationCount: 0,
    requests: [],
  });
  const [cancelLoading, setCancelLoading] = useState(true);
  const [cancelError, setCancelError] = useState('');
  const [cancelFeedback, setCancelFeedback] = useState(null);

  const [confirmApproveId, setConfirmApproveId] = useState('');
  const [rejectingId, setRejectingId] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await staffApi.getVerifications(20);
      setHistory(res?.data?.verifications || []);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadCancellations = useCallback(async (filter = statusFilter) => {
    setCancelLoading(true);
    setCancelError('');
    try {
      const res = await staffApi.getCancellations(filter);
      setCancelData({
        pendingCount: res?.data?.pendingCount || 0,
        unreadNotificationCount: res?.data?.unreadNotificationCount || 0,
        requests: res?.data?.requests || [],
      });
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setCancelLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    loadCancellations(statusFilter);
  }, [statusFilter, loadCancellations]);

  async function handleVerifyImage(e) {
    e.preventDefault();
    setVerifyError('');
    setVerifyResult(null);

    if (!selectedFile && !manualToken.trim()) {
      setVerifyError('Upload a PNG/JPEG QR image or enter a QR token.');
      return;
    }

    setVerifying(true);
    try {
      const res = selectedFile
        ? await staffApi.verifyQrImage(selectedFile)
        : await staffApi.verifyQrToken(manualToken.trim());
      setVerifyResult(res?.data || null);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setManualToken('');
      await loadHistory();
    } catch (err) {
      setVerifyError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  async function handleApprove(requestId) {
    setActionBusy(true);
    setCancelFeedback(null);
    try {
      const res = await staffApi.approveCancellation(requestId);
      setConfirmApproveId('');
      setCancelFeedback({
        tone: 'success',
        title: 'Cancellation Approved',
        message: res.message,
      });
      await loadCancellations(statusFilter);
    } catch (err) {
      setCancelFeedback({ tone: 'error', title: 'Approval Failed', message: err.message });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleReject(requestId) {
    if (rejectionReason.trim().length < 3) {
      setCancelFeedback({
        tone: 'error',
        title: 'Rejection Reason Required',
        message: 'Please provide a rejection reason of at least 3 characters.',
      });
      return;
    }

    setActionBusy(true);
    setCancelFeedback(null);
    try {
      const res = await staffApi.rejectCancellation(requestId, rejectionReason.trim());
      setRejectingId('');
      setRejectionReason('');
      setCancelFeedback({
        tone: 'info',
        title: 'Cancellation Rejected',
        message: res.message,
      });
      await loadCancellations(statusFilter);
    } catch (err) {
      setCancelFeedback({ tone: 'error', title: 'Rejection Failed', message: err.message });
    } finally {
      setActionBusy(false);
    }
  }

  const resultBadge = verifyResult ? getResultBadge(verifyResult.result) : null;

  return (
    <StaffLayout pendingCount={cancelData.pendingCount}>
      <div className="flex flex-col gap-xs border-b border-outline-variant pb-lg">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Staff Verification Workspace
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Verify member QR images in memory (never stored permanently) and review pending cancellation requests.
        </p>
      </div>

      {cancelData.pendingCount > 0 && (
        <AlertBanner
          tone="warning"
          title={`${cancelData.pendingCount} pending cancellation request(s) awaiting review`}
          message="Notifications clear automatically once a request is approved or rejected."
          action={
            <a
              href="#staff-cancellations"
              className="font-label text-label-md text-primary-container hover:underline"
            >
              Review Below
            </a>
          }
        />
      )}

      {/* QR Verification + Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
        <section className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">Verify Member QR Pass</h2>
            <p className="font-body text-body-sm text-on-surface-variant pt-xs">
              Upload a member&apos;s PNG/JPEG QR image or paste a QR token. Uploaded images are processed in memory only.
            </p>
          </div>

          {verifyError && <AlertBanner tone="error" message={verifyError} />}

          <form onSubmit={handleVerifyImage} className="flex flex-col gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Upload QR Image (PNG / JPEG, max 2 MB)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full text-body-sm text-on-surface-variant file:mr-md file:py-sm file:px-md file:rounded file:border file:border-outline file:bg-surface-container-high file:text-on-surface file:font-label file:cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Or Enter QR Token Manually
              </span>
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="ff_qr_..."
                className="w-full px-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <Button type="submit" disabled={verifying} className="w-full">
              {verifying ? 'Verifying...' : 'Verify QR Pass'}
            </Button>
          </form>
        </section>

        <section className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
          <h2 className="font-title text-title-lg text-on-surface">Verification Result</h2>

          {!verifyResult ? (
            <EmptyState
              icon="qr_code_scanner"
              title="Ready to verify"
              description="Upload a QR image or submit a QR token to check live membership validity."
            />
          ) : (
            <div className="bg-surface-container-low border border-outline rounded-md p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-md">
                <Badge tone={resultBadge.tone} icon={resultBadge.icon}>
                  {resultBadge.label}
                </Badge>
                <span className="font-mono text-body-sm text-on-surface-variant">
                  {formatDateTime(verifyResult.scannedAt)}
                </span>
              </div>

              <p className="font-body text-body-sm text-on-surface-variant">
                {verifyResult.message}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md border-t border-outline-variant pt-md">
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">Full Name</span>
                  <p className="font-body text-body-md text-on-surface">
                    {verifyResult.fullName || '—'}
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">Member ID</span>
                  <p className="font-mono text-mono-md text-on-surface break-all">
                    {verifyResult.memberId || '—'}
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">Plan</span>
                  <p className="font-body text-body-md text-on-surface">
                    {verifyResult.planName || '—'}
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Membership Status
                  </span>
                  <p className="font-body text-body-md text-on-surface">
                    {verifyResult.membershipStatus
                      ? verifyResult.membershipStatus.replace(/_/g, ' ')
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Verification History */}
      <section className="flex flex-col gap-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">Verification History</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Verification logs are automatically removed after 90 days.
            </p>
          </div>
          <Button variant="secondary" onClick={loadHistory} className="py-sm">
            Refresh History
          </Button>
        </div>

        {historyLoading ? (
          <CardSkeleton rows={3} />
        ) : history.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant">
            No QR verifications logged yet.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <div className="w-full bg-surface-container border border-outline-variant rounded-md overflow-hidden">
              <table className="w-full min-w-[720px] text-left border-collapse">
                <thead className="bg-surface-container-high border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                      Member ID
                    </th>
                    <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                      Full Name
                    </th>
                    <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                      Plan
                    </th>
                    <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                      Result
                    </th>
                    <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                      Staff Account
                    </th>
                    <th scope="col" className="px-md py-md text-on-surface-variant font-label text-label-md">
                      Date / Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {history.map((item) => {
                    const badge = getResultBadge(item.result);
                    return (
                      <tr key={item.id}>
                        <td className="px-md py-md font-mono text-body-sm text-on-surface">
                          {item.memberId || '—'}
                        </td>
                        <td className="px-md py-md font-body text-body-md text-on-surface">
                          {item.fullName || '—'}
                        </td>
                        <td className="px-md py-md font-body text-body-sm text-on-surface-variant">
                          {item.planName || '—'}
                        </td>
                        <td className="px-md py-md">
                          <Badge tone={badge.tone} icon={badge.icon}>
                            {item.result}
                          </Badge>
                        </td>
                        <td className="px-md py-md font-body text-body-sm text-on-surface-variant">
                          {item.verifiedBy?.fullName || 'Staff'}
                        </td>
                        <td className="px-md py-md font-mono text-body-sm text-on-surface-variant">
                          {formatDateTime(item.scannedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Minimal Cancellation Management Section */}
      <section id="staff-cancellations" className="flex flex-col gap-md border-t border-outline-variant pt-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Cancellation Requests
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Pending requests appear first. Approving sets cancellation effective at the end of the paid period.
            </p>
          </div>

          <div className="flex flex-wrap gap-xs" role="group" aria-label="Filter cancellation requests">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-sm py-xs rounded font-label text-label-sm cursor-pointer ${
                  statusFilter === opt.value
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {cancelFeedback && (
          <AlertBanner
            tone={cancelFeedback.tone}
            title={cancelFeedback.title}
            message={cancelFeedback.message}
          />
        )}

        {cancelError && (
          <AlertBanner
            tone="error"
            title="Could not load cancellation requests"
            message={cancelError}
            action={
              <Button variant="secondary" onClick={() => loadCancellations(statusFilter)}>
                Retry
              </Button>
            }
          />
        )}

        {cancelLoading ? (
          <CardSkeleton rows={3} />
        ) : cancelData.requests.length === 0 ? (
          <EmptyState
            icon="check_circle"
            title="No cancellation requests in this view"
            description="Pending or processed cancellation requests will appear here."
          />
        ) : (
          <div className="flex flex-col gap-md">
            {cancelData.requests.map((reqItem) => {
              const isPending = reqItem.status === 'pending';
              const isConfirmingApprove = confirmApproveId === reqItem._id;
              const isRejecting = rejectingId === reqItem._id;

              return (
                <article
                  key={reqItem._id}
                  className="bg-surface-container border border-outline-variant rounded-md p-lg flex flex-col gap-md"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
                    <div className="flex flex-col gap-xs">
                      <div className="flex flex-wrap items-center gap-sm">
                        <h3 className="font-title text-title-md text-on-surface">
                          {reqItem.userId?.fullName || 'Member'}
                        </h3>
                        <Badge tone={getCancellationTone(reqItem.status)} icon={null}>
                          {reqItem.status}
                        </Badge>
                      </div>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {reqItem.userId?.email} ·{' '}
                        {reqItem.membershipId?.planNameSnapshot || 'Membership'} · Paid Period Ends:{' '}
                        {formatDate(reqItem.membershipId?.endDate)}
                      </p>
                      <p className="font-body text-body-sm text-on-surface">
                        Reason: {reqItem.reason || 'None provided'}
                      </p>
                      {reqItem.status === 'rejected' && reqItem.rejectionReason && (
                        <p className="font-body text-body-sm text-error">
                          Rejection Reason: {reqItem.rejectionReason}
                        </p>
                      )}
                      {reqItem.status === 'approved' && reqItem.effectiveEndDate && (
                        <p className="font-body text-body-sm text-success">
                          Effective End Date: {formatDate(reqItem.effectiveEndDate)}
                        </p>
                      )}
                    </div>

                    {isPending && !isConfirmingApprove && !isRejecting && (
                      <div className="flex flex-wrap gap-sm shrink-0">
                        <Button
                          variant="primary"
                          className="py-sm"
                          onClick={() => {
                            setRejectingId('');
                            setConfirmApproveId(reqItem._id);
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="secondary"
                          className="py-sm"
                          onClick={() => {
                            setConfirmApproveId('');
                            setRejectionReason('');
                            setRejectingId(reqItem._id);
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>

                  {isPending && isConfirmingApprove && (
                    <div className="bg-surface-container-low border border-warning rounded p-md flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                      <p className="font-body text-body-sm text-on-surface">
                        Confirm approval? Membership remains active until{' '}
                        <strong>{formatDate(reqItem.membershipId?.endDate)}</strong>.
                      </p>
                      <div className="flex gap-sm shrink-0">
                        <Button
                          variant="primary"
                          className="py-sm"
                          disabled={actionBusy}
                          onClick={() => handleApprove(reqItem._id)}
                        >
                          {actionBusy ? 'Approving...' : 'Confirm Approval'}
                        </Button>
                        <Button
                          variant="secondary"
                          className="py-sm"
                          disabled={actionBusy}
                          onClick={() => setConfirmApproveId('')}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  {isPending && isRejecting && (
                    <div className="bg-surface-container-low border border-error rounded p-md flex flex-col gap-sm">
                      <label className="flex flex-col gap-xs">
                        <span className="font-label text-label-md text-on-surface">
                          Mandatory Rejection Reason
                        </span>
                        <input
                          type="text"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Enter clear reason for rejection..."
                          className="w-full px-md py-sm rounded bg-surface-container border border-outline text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                        />
                      </label>
                      <div className="flex gap-sm">
                        <Button
                          variant="danger"
                          className="py-sm"
                          disabled={actionBusy}
                          onClick={() => handleReject(reqItem._id)}
                        >
                          {actionBusy ? 'Rejecting...' : 'Submit Rejection'}
                        </Button>
                        <Button
                          variant="secondary"
                          className="py-sm"
                          disabled={actionBusy}
                          onClick={() => setRejectingId('')}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </StaffLayout>
  );
}
