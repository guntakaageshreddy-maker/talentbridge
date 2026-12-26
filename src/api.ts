import type {
  AdminAuthStatus,
  AuthUser,
  BenchCandidate,
  Interview,
  Placement,
  PublicStats,
  ServiceInquiry,
  Submission,
} from './types';

// Keep auth token strictly in JS memory rather than localStorage/sessionStorage
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...init, headers });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export const api = {
  getPublicStats: () => request<PublicStats>('/api/stats/public'),

  getAdminStatus: () => request<AdminAuthStatus>('/api/auth/admin/status'),

  getMe: () => request<{ user: AuthUser | null }>('/api/auth/me'),

  registerCandidate: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    request<{ token: string; expiresAt: number; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  setupAdmin: (payload: { fullName: string; email: string; password: string }) =>
    request<{ token: string; expiresAt: number; user: AuthUser }>('/api/auth/admin/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string; mode: 'candidate' | 'admin' }) =>
    request<{ token: string; expiresAt: number; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Submissions & Resumes
  getSubmissions: () => request<{ submissions: Submission[] }>('/api/submissions'),

  createSubmission: (formData: FormData) =>
    request<{ submission: Submission }>('/api/submissions', {
      method: 'POST',
      body: formData,
    }),

  updateSubmission: (
    id: number,
    payload: { status?: string; clientName?: string; adminNotes?: string }
  ) =>
    request<{ submission: Submission }>(`/api/submissions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteSubmission: (id: number) =>
    request<{ ok: boolean }>(`/api/submissions/${id}`, { method: 'DELETE' }),

  downloadResume: async (submissionId: number, fallbackName: string): Promise<void> => {
    const headers = new Headers();
    if (authToken) {
      headers.set('Authorization', `Bearer ${authToken}`);
    }
    const res = await fetch(`/api/submissions/${submissionId}/resume`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new ApiError(errData?.error || 'Could not download resume.', res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackName || 'resume';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },

  // Bench Candidates
  getBench: () => request<{ candidates: BenchCandidate[] }>('/api/bench'),

  createBench: (payload: Record<string, unknown>) =>
    request<{ candidate: BenchCandidate }>('/api/bench', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBench: (id: number, payload: Record<string, unknown>) =>
    request<{ candidate: BenchCandidate }>(`/api/bench/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteBench: (id: number) =>
    request<{ ok: boolean }>(`/api/bench/${id}`, { method: 'DELETE' }),

  // Interviews
  getInterviews: () => request<{ interviews: Interview[] }>('/api/interviews'),

  createInterview: (payload: Record<string, unknown>) =>
    request<{ interview: Interview }>('/api/interviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInterview: (id: number, payload: { status?: string; notes?: string }) =>
    request<{ interview: Interview }>(`/api/interviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteInterview: (id: number) =>
    request<{ ok: boolean }>(`/api/interviews/${id}`, { method: 'DELETE' }),

  // Placements
  getPlacements: () => request<{ placements: Placement[] }>('/api/placements'),

  createPlacement: (payload: Record<string, unknown>) =>
    request<{ placement: Placement }>('/api/placements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePlacement: (id: number, payload: { status?: string; notes?: string }) =>
    request<{ placement: Placement }>(`/api/placements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deletePlacement: (id: number) =>
    request<{ ok: boolean }>(`/api/placements/${id}`, { method: 'DELETE' }),

  // Services Inquiries
  submitServiceInquiry: (payload: {
    fullName: string;
    email: string;
    phone: string;
    visaStatus: string;
    serviceType: string;
    message: string;
  }) =>
    request<{ inquiry: ServiceInquiry }>('/api/services/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getServiceInquiries: () =>
    request<{ inquiries: ServiceInquiry[] }>('/api/services/inquiries'),

  deleteServiceInquiry: (id: number) =>
    request<{ ok: boolean }>(`/api/services/inquiries/${id}`, { method: 'DELETE' }),
};
