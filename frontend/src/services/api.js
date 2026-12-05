const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor(message, status = 500, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiRequest(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the Fit Forge server. Please check your connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.message || `Request failed with status ${response.status}.`,
      response.status,
      payload?.code || 'REQUEST_FAILED'
    );
  }

  return payload;
}

export const authApi = {
  register: (data) =>
    apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  verifyEmail: (payload) =>
    apiRequest('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resendVerification: (email) =>
    apiRequest('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  login: (data) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  forgotPassword: (email) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (data) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMe: () => apiRequest('/auth/me'),
};

export const planApi = {
  getPlans: () => apiRequest('/plans'),
  getPlanBySlug: (slug) => apiRequest(`/plans/${encodeURIComponent(slug)}`),
};

export const paymentApi = {
  createOrder: (planId) =>
    apiRequest('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  verifyPayment: (data) =>
    apiRequest('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  recordCancelOrFail: (data) =>
    apiRequest('/payments/cancel-or-fail', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getHistory: () => apiRequest('/payments/history'),
};

export const membershipApi = {
  getDashboard: () => apiRequest('/memberships/dashboard'),
  getMyMembership: () => apiRequest('/memberships/my-membership'),
  regenerateQr: (membershipId) =>
    apiRequest('/memberships/regenerate-qr', {
      method: 'POST',
      body: JSON.stringify(membershipId ? { membershipId } : {}),
    }),
  getProfile: () => apiRequest('/member/profile'),
  updateProfile: (data) =>
    apiRequest('/member/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export const cancellationApi = {
  createRequest: (data) =>
    apiRequest('/cancellations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMyRequests: () => apiRequest('/cancellations/my-requests'),
  withdrawRequest: (id) =>
    apiRequest(`/cancellations/${encodeURIComponent(id)}/withdraw`, {
      method: 'PATCH',
    }),
};

export const staffApi = {
  verifyQrImage: (file) => {
    const formData = new FormData();
    formData.append('qrImage', file);
    return apiRequest('/staff/verify-qr', {
      method: 'POST',
      body: formData,
    });
  },
  verifyQrToken: (qrToken) =>
    apiRequest('/staff/verify-qr', {
      method: 'POST',
      body: JSON.stringify({ qrToken }),
    }),
  getVerifications: (limit = 20) =>
    apiRequest(`/staff/verifications?limit=${encodeURIComponent(limit)}`),
  getCancellations: (status = '') =>
    apiRequest(
      status
        ? `/staff/cancellations?status=${encodeURIComponent(status)}`
        : '/staff/cancellations'
    ),
  approveCancellation: (id, staffNotes = '') =>
    apiRequest(`/staff/cancellations/${encodeURIComponent(id)}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ confirmApproval: true, staffNotes }),
    }),
  rejectCancellation: (id, rejectionReason) =>
    apiRequest(`/staff/cancellations/${encodeURIComponent(id)}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ rejectionReason }),
    }),
};
