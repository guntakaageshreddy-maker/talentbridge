import { useState, useEffect, useCallback, useMemo } from 'react';
import type { FormEvent } from 'react';
import {
  Plus,
  Search,
  RotateCw,
  Trash2,
  X,
  Eye,
  EyeOff,
  Pencil,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { TiltCard3D } from './TiltCard3D';
import type { AuthUser, BenchCandidate, BenchStatus } from '../types';

interface BenchPageProps {
  user: AuthUser | null;
  onStatsChange: () => void;
}

const BENCH_STATUSES: Array<'All' | BenchStatus> = [
  'All',
  'Available',
  'Submitted',
  'Interviewing',
  'On Hold',
];

const WORK_AUTH_OPTIONS = [
  'US Citizen',
  'Green Card',
  'GC EAD',
  'H1B',
  'H4 EAD',
  'L2 EAD',
  'OPT / CPT',
  'TN / E3',
  'Other',
];

interface BenchFormState {
  fullName: string;
  workAuth: string;
  targetRate: string;
  email: string;
  phone: string;
  dob: string;
  location: string;
  zipCode: string;
  availability: string;
  willingToRelocate: 'Yes' | 'No';
  linkedinUrl: string;
  education: string;
  usaEntryYear: string;
  ppNumberOld: string;
  ppNumberNew: string;
  currentEmployer: string;
  experienceYears: string;
  usExperienceYears: string;
  ssnLast5: string;
  title: string;
  skills: string;
  workMode: string;
  status: BenchStatus;
  summary: string;
}

const EMPTY_FORM: BenchFormState = {
  fullName: '',
  workAuth: 'US Citizen',
  targetRate: '',
  email: '',
  phone: '',
  dob: '',
  location: '',
  zipCode: '',
  availability: 'Immediate',
  willingToRelocate: 'No',
  linkedinUrl: '',
  education: '',
  usaEntryYear: '',
  ppNumberOld: '',
  ppNumberNew: '',
  currentEmployer: '',
  experienceYears: '',
  usExperienceYears: '',
  ssnLast5: '',
  title: '',
  skills: '',
  workMode: 'Remote',
  status: 'Available',
  summary: '',
};

function candidateToForm(c: BenchCandidate): BenchFormState {
  return {
    fullName: c.full_name || '',
    workAuth: c.work_auth || 'US Citizen',
    targetRate: c.target_rate || '',
    email: c.email || '',
    phone: c.phone || '',
    dob: c.dob || '',
    location: c.location || '',
    zipCode: c.zip_code || '',
    availability: c.availability || 'Immediate',
    willingToRelocate: c.willing_to_relocate === 'Yes' ? 'Yes' : 'No',
    linkedinUrl: c.linkedin_url || '',
    education: c.education || '',
    usaEntryYear: c.usa_entry_year || '',
    ppNumberOld: c.pp_number_old || '',
    ppNumberNew: c.pp_number_new || '',
    currentEmployer: c.current_employer || '',
    experienceYears: c.experience_years ? String(c.experience_years) : '',
    usExperienceYears: c.us_experience_years ? String(c.us_experience_years) : '',
    ssnLast5: c.ssn_last5 || '',
    title: c.title || '',
    skills: c.skills || '',
    workMode: c.work_mode || 'Remote',
    status: c.status || 'Available',
    summary: c.summary || '',
  };
}

function getSafeHref(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

function maskValue(value?: string, visible = false): string {
  if (!value) return '—';
  if (visible) return value;
  return '•'.repeat(Math.min(Math.max(value.length, 5), 10));
}

export function BenchPage({ user, onStatsChange }: BenchPageProps) {
  const [candidates, setCandidates] = useState<BenchCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BenchStatus>('All');
  const [flippedIds, setFlippedIds] = useState<Set<number>>(new Set());

  // Admin form modal (Add / Edit)
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<BenchFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Admin full details modal
  const [selected, setSelected] = useState<BenchCandidate | null>(null);
  const [revealSensitive, setRevealSensitive] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const isAdmin = user?.role === 'admin';

  const loadBench = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getBench();
      setCandidates(data.candidates);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load bench candidates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBench();
  }, [loadBench, user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.skills.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        (c.full_name || '').toLowerCase().includes(q) ||
        (c.current_employer || '').toLowerCase().includes(q)
      );
    });
  }, [candidates, search, statusFilter]);

  const toggleFlip = (id: number) => {
    setFlippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateField = <K extends keyof BenchFormState>(key: K, value: BenchFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openAddForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (candidate: BenchCandidate) => {
    setSelected(null);
    setEditingId(candidate.id);
    setForm(candidateToForm(candidate));
    setFormError(null);
    setShowForm(true);
  };

  const handleSaveForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setError(null);
    setNotice(null);

    if (form.dob && !/^\d{2}\.\d{2}\.\d{2}$/.test(form.dob.trim())) {
      setFormError('DOB must use MM.DD.YY format (for example, 04.18.92).');
      return;
    }
    if (form.usaEntryYear && !/^(19|20)\d{2}$/.test(form.usaEntryYear.trim())) {
      setFormError('USA Entry (Year) must be a 4-digit year (for example, 2018).');
      return;
    }
    if (form.ssnLast5 && !/^\d{5}$/.test(form.ssnLast5.trim())) {
      setFormError('SSN (last 5 digits) must contain exactly 5 numeric digits.');
      return;
    }
    if (form.linkedinUrl && !getSafeHref(form.linkedinUrl.trim())) {
      setFormError('LinkedIn URL must start with https:// or http://.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        dob: form.dob.trim(),
        usaEntryYear: form.usaEntryYear.trim(),
        ssnLast5: form.ssnLast5.trim(),
        linkedinUrl: form.linkedinUrl.trim(),
        experienceYears: Number(form.experienceYears) || 0,
        usExperienceYears: Number(form.usExperienceYears) || 0,
      };
      if (editingId !== null) {
        const res = await api.updateBench(editingId, payload);
        setCandidates((prev) =>
          prev.map((c) => (c.id === editingId ? res.candidate : c))
        );
        setNotice(`Updated bench candidate details for ${res.candidate.full_name || res.candidate.code}.`);
      } else {
        const res = await api.createBench(payload);
        setCandidates((prev) => [res.candidate, ...prev]);
        setNotice(`Saved bench candidate ${res.candidate.full_name || res.candidate.code}.`);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      onStatsChange();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save bench candidate.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, status: BenchStatus) => {
    try {
      const res = await api.updateBench(id, { status });
      setCandidates((prev) => prev.map((c) => (c.id === id ? res.candidate : c)));
      if (selected?.id === id) setSelected(res.candidate);
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update status.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteBench(id);
      setCandidates((prev) => prev.filter((c) => c.id !== id));
      if (selected?.id === id) setSelected(null);
      setNotice('Bench candidate removed.');
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to remove candidate.');
    }
  };

  const handleCopySummary = async (c: BenchCandidate) => {
    const lines = [
      `Full Legal Name: ${c.full_name || '—'}`,
      `Work Authorization: ${c.work_auth || '—'}`,
      `Expected Rate (C2C/W2): ${c.target_rate || '—'}`,
      `Email: ${c.email || '—'}`,
      `Phone: ${c.phone || '—'}`,
      `Current Location (City, State): ${c.location || '—'}`,
      `Zip Code: ${c.zip_code || '—'}`,
      `Availability to Start: ${c.availability || '—'}`,
      `Willing to Relocate: ${c.willing_to_relocate || 'No'}`,
      `LinkedIn URL: ${c.linkedin_url || '—'}`,
      `Education: ${c.education || '—'}`,
      `USA Entry (Year): ${c.usa_entry_year || '—'}`,
      `Current Employer/Client: ${c.current_employer || '—'}`,
      `Total IT Experience (Years): ${c.experience_years ?? 0}`,
      `Total US Experience (Years): ${c.us_experience_years ?? 0}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(c.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setError('Could not copy summary to clipboard.');
    }
  };

  const openDetails = (c: BenchCandidate) => {
    setRevealSensitive(false);
    setSelected(c);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400">Interactive 3D Roster · Click Any Card to Flip</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-white tracking-tight">
            Bench Candidates
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            {isAdmin
              ? 'Manage complete bench candidate details, intake records, rates, and availability status.'
              : 'Explore anonymized profiles of available technology consultants. Sign in as Admin to open the full candidate details form.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Bench Candidate</span>
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/80 text-sm text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg">
          {BENCH_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role, skill, or location..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* 3D Flip + Tilt Bench Cards */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/85 px-6 py-12 text-center">
          <p className="text-base font-medium text-white">No bench candidates match</p>
          <p className="mt-1 text-sm text-slate-300">Adjust your search or status filter.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((candidate) => {
            const flipped = flippedIds.has(candidate.id);
            return (
              <div key={candidate.id} className="card-3d-stage h-[278px]">
                <div className={`card-3d-flip-inner ${flipped ? 'is-flipped' : ''}`}>
                  {/* Front face */}
                  <div
                    className={`card-3d-face absolute inset-0 ${
                      flipped ? 'pointer-events-none' : ''
                    }`}
                  >
                    <TiltCard3D
                      maxTilt={6}
                      onClick={() => toggleFlip(candidate.id)}
                      className="p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="font-mono">{candidate.code}</span>
                          <span className="text-emerald-400">{candidate.status}</span>
                        </div>
                        <h3 className="card-3d-depth-sm mt-2.5 font-display text-lg font-semibold text-white leading-snug">
                          {candidate.title}
                        </h3>
                        {isAdmin && candidate.full_name && (
                          <p className="text-sm font-medium text-blue-400 mt-1">
                            {candidate.full_name}
                          </p>
                        )}
                        <p className="mt-2.5 text-xs text-slate-300 line-clamp-2 leading-relaxed">
                          {candidate.skills}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-slate-800 flex items-end justify-between gap-2">
                        <div className="text-xs text-slate-400 space-y-0.5 tabular-nums">
                          <p>
                            {candidate.experience_years} yrs · {candidate.work_mode} ·{' '}
                            {candidate.availability}
                          </p>
                          <p>
                            {candidate.location}
                            {candidate.work_auth ? ` · ${candidate.work_auth}` : ''}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 shrink-0">
                          <RotateCw className="w-3.5 h-3.5" />
                          Flip
                        </span>
                      </div>
                    </TiltCard3D>
                  </div>

                  {/* Back face */}
                  <div
                    className={`card-3d-face card-3d-face-back absolute inset-0 rounded-xl bg-gradient-to-br from-[#0b1b38] via-[#0a1628] to-[#062a21] text-slate-100 border border-slate-600/70 shadow-xl p-6 flex flex-col justify-between ${
                      flipped ? '' : 'pointer-events-none'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono">{candidate.code}</span>
                        <button
                          type="button"
                          onClick={() => toggleFlip(candidate.id)}
                          className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          Front
                        </button>
                      </div>
                      <h4 className="mt-2.5 font-display text-base font-semibold text-white">
                        {isAdmin && candidate.full_name ? candidate.full_name : candidate.title}
                      </h4>
                      <p className="mt-2 text-xs text-slate-300 leading-relaxed line-clamp-3">
                        {candidate.summary || 'Experienced consultant ready for client submission.'}
                      </p>
                      {isAdmin && (
                        <div className="mt-3 text-xs text-slate-300 space-y-0.5">
                          {candidate.target_rate && (
                            <p className="font-mono text-emerald-300">Rate: {candidate.target_rate}</p>
                          )}
                          {candidate.email && <p className="truncate">{candidate.email}</p>}
                          {candidate.phone && <p>{candidate.phone}</p>}
                        </div>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-700/70">
                        <button
                          type="button"
                          onClick={() => openDetails(candidate)}
                          className="text-xs font-medium text-blue-300 hover:text-white underline underline-offset-4 whitespace-nowrap"
                        >
                          Full Details
                        </button>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label="Update bench status"
                            value={candidate.status}
                            onChange={(e) =>
                              handleStatusChange(candidate.id, e.target.value as BenchStatus)
                            }
                            className="px-2 py-1 text-xs rounded bg-slate-900 border border-slate-700 text-white"
                          >
                            <option value="Available">Available</option>
                            <option value="Submitted">Submitted</option>
                            <option value="Interviewing">Interviewing</option>
                            <option value="On Hold">On Hold</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => openEditForm(candidate)}
                            aria-label="Edit bench candidate details"
                            className="p-1.5 text-slate-300 hover:text-white"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(candidate.id)}
                            aria-label="Delete bench candidate"
                            className="p-1.5 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full 18-Field Bench Candidate Details Modal (Add / Edit) */}
      {showForm && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bench-form-title"
          onClick={() => setShowForm(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#0d192b] border border-slate-700/80 shadow-2xl p-6 sm:p-8 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
              <div>
                <h2
                  id="bench-form-title"
                  className="font-display text-xl font-semibold text-white"
                >
                  {editingId !== null
                    ? 'Edit Bench Candidate Details'
                    : 'Bench Candidate Details Form'}
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  All personal and identification details are stored privately in SQLite and visible
                  only to authenticated administrators.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-5 px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/80 text-sm text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveForm} className="space-y-7">
              {/* Section 1: Personal & Contact */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-2">
                  01. Personal & Contact Information
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="bc-full-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Full Legal Name *
                    </label>
                    <input
                      id="bc-full-name"
                      required
                      value={form.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      placeholder="Full legal name as on passport"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Email
                    </label>
                    <input
                      id="bc-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="candidate@example.com"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Phone
                    </label>
                    <input
                      id="bc-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+1 (555) 234-5678"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-dob" className="block text-xs font-medium text-slate-300 mb-1.5">
                      DOB (MM.DD.YY)
                    </label>
                    <input
                      id="bc-dob"
                      value={form.dob}
                      onChange={(e) => updateField('dob', e.target.value)}
                      placeholder="04.18.92"
                      maxLength={8}
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-linkedin" className="block text-xs font-medium text-slate-300 mb-1.5">
                      LinkedIn URL
                    </label>
                    <input
                      id="bc-linkedin"
                      type="url"
                      value={form.linkedinUrl}
                      onChange={(e) => updateField('linkedinUrl', e.target.value)}
                      placeholder="https://www.linkedin.com/in/username"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-location" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Current Location (City, State) *
                    </label>
                    <input
                      id="bc-location"
                      required
                      value={form.location}
                      onChange={(e) => updateField('location', e.target.value)}
                      placeholder="Dallas, TX"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-zip" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Zip Code
                    </label>
                    <input
                      id="bc-zip"
                      value={form.zipCode}
                      onChange={(e) => updateField('zipCode', e.target.value)}
                      placeholder="75201"
                      maxLength={12}
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Authorization, Rate & Identification */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-2">
                  02. Work Authorization & Identification
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bc-work-auth" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Work Authorization
                    </label>
                    <select
                      id="bc-work-auth"
                      value={form.workAuth}
                      onChange={(e) => updateField('workAuth', e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {WORK_AUTH_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bc-usa-entry" className="block text-xs font-medium text-slate-300 mb-1.5">
                      USA Entry (Year)
                    </label>
                    <input
                      id="bc-usa-entry"
                      value={form.usaEntryYear}
                      onChange={(e) => updateField('usaEntryYear', e.target.value)}
                      placeholder="2018"
                      maxLength={4}
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-pp-old" className="block text-xs font-medium text-slate-300 mb-1.5">
                      PP Number (Old)
                    </label>
                    <input
                      id="bc-pp-old"
                      value={form.ppNumberOld}
                      onChange={(e) => updateField('ppNumberOld', e.target.value)}
                      placeholder="Previous passport number"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-pp-new" className="block text-xs font-medium text-slate-300 mb-1.5">
                      PP Number (New)
                    </label>
                    <input
                      id="bc-pp-new"
                      value={form.ppNumberNew}
                      onChange={(e) => updateField('ppNumberNew', e.target.value)}
                      placeholder="Current passport number"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-ssn" className="block text-xs font-medium text-slate-300 mb-1.5">
                      SSN (last 5 digits)
                    </label>
                    <input
                      id="bc-ssn"
                      value={form.ssnLast5}
                      onChange={(e) =>
                        updateField('ssnLast5', e.target.value.replace(/\D/g, '').slice(0, 5))
                      }
                      placeholder="12345"
                      maxLength={5}
                      inputMode="numeric"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-rate" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Expected Rate (C2C/W2)
                    </label>
                    <input
                      id="bc-rate"
                      value={form.targetRate}
                      onChange={(e) => updateField('targetRate', e.target.value)}
                      placeholder="e.g. $85/hr C2C or $78/hr W2"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Availability, Education & Experience */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-2">
                  03. Availability, Education & Experience
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bc-availability" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Availability to Start
                    </label>
                    <input
                      id="bc-availability"
                      value={form.availability}
                      onChange={(e) => updateField('availability', e.target.value)}
                      placeholder="Immediate / 1 Week / 2 Weeks"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-relocate" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Willing to Relocate (Yes/No)
                    </label>
                    <select
                      id="bc-relocate"
                      value={form.willingToRelocate}
                      onChange={(e) =>
                        updateField('willingToRelocate', e.target.value === 'Yes' ? 'Yes' : 'No')
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="bc-education" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Education (Highest Degree + Year)
                    </label>
                    <input
                      id="bc-education"
                      value={form.education}
                      onChange={(e) => updateField('education', e.target.value)}
                      placeholder="e.g. M.S. Computer Science, 2019"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="bc-employer" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Current Employer/Client
                    </label>
                    <input
                      id="bc-employer"
                      value={form.currentEmployer}
                      onChange={(e) => updateField('currentEmployer', e.target.value)}
                      placeholder="Current employer or client engagement"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-exp-it" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Total IT Experience (Years)
                    </label>
                    <input
                      id="bc-exp-it"
                      type="number"
                      min={0}
                      max={50}
                      step="0.5"
                      value={form.experienceYears}
                      onChange={(e) => updateField('experienceYears', e.target.value)}
                      placeholder="9"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-exp-us" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Total US Experience (Years)
                    </label>
                    <input
                      id="bc-exp-us"
                      type="number"
                      min={0}
                      max={50}
                      step="0.5"
                      value={form.usExperienceYears}
                      onChange={(e) => updateField('usExperienceYears', e.target.value)}
                      placeholder="6"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Roster Card Metadata */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-2">
                  04. Role Profile & Roster Status
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 lg:col-span-1">
                    <label htmlFor="bc-title" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Primary Role Title
                    </label>
                    <input
                      id="bc-title"
                      value={form.title}
                      onChange={(e) => updateField('title', e.target.value)}
                      placeholder="e.g. Senior Java Developer"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="bc-work-mode" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Work Mode
                    </label>
                    <select
                      id="bc-work-mode"
                      value={form.workMode}
                      onChange={(e) => updateField('workMode', e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option>Remote</option>
                      <option>Hybrid</option>
                      <option>Onsite</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bc-status" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Status
                    </label>
                    <select
                      id="bc-status"
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value as BenchStatus)}
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Available">Available</option>
                      <option value="Submitted">Submitted</option>
                      <option value="Interviewing">Interviewing</option>
                      <option value="On Hold">On Hold</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label htmlFor="bc-skills" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Primary Skills
                    </label>
                    <input
                      id="bc-skills"
                      value={form.skills}
                      onChange={(e) => updateField('skills', e.target.value)}
                      placeholder="Java, Spring Boot, AWS, Microservices, SQL"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label htmlFor="bc-summary" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Summary Notes
                    </label>
                    <textarea
                      id="bc-summary"
                      rows={2}
                      value={form.summary}
                      onChange={(e) => updateField('summary', e.target.value)}
                      placeholder="Short technical overview displayed on the roster card"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 rounded-lg transition-colors"
                >
                  {saving
                    ? 'Saving...'
                    : editingId !== null
                    ? 'Update Candidate Details'
                    : 'Save Bench Candidate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Full Candidate Details View Modal */}
      {selected && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#0d192b] border border-slate-700/80 shadow-2xl p-6 sm:p-8 space-y-6 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-400">
                  {selected.code} · <span className="text-emerald-400">{selected.status}</span>
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold text-white">
                  {selected.full_name || selected.title}
                </h2>
                <p className="text-sm text-slate-300">{selected.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 border border-slate-700/80 rounded-lg px-4 py-2.5">
              <p className="text-xs text-slate-300">
                Sensitive ID fields (DOB, Passport, SSN) are masked by default.
              </p>
              <button
                type="button"
                onClick={() => setRevealSensitive((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
              >
                {revealSensitive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{revealSensitive ? 'Hide Sensitive' : 'Reveal Sensitive'}</span>
              </button>
            </div>

            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Full Legal Name</dt>
                <dd className="text-white mt-0.5">{selected.full_name || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Work Authorization</dt>
                <dd className="text-white mt-0.5">{selected.work_auth || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Expected Rate (C2C/W2)</dt>
                <dd className="text-emerald-300 font-mono mt-0.5">{selected.target_rate || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Email</dt>
                <dd className="text-white mt-0.5 break-all">{selected.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Phone</dt>
                <dd className="text-white mt-0.5">{selected.phone || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">DOB (MM.DD.YY)</dt>
                <dd className="text-white font-mono mt-0.5">
                  {maskValue(selected.dob, revealSensitive)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Current Location (City, State)</dt>
                <dd className="text-white mt-0.5">{selected.location || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Zip Code</dt>
                <dd className="text-white font-mono mt-0.5">{selected.zip_code || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Availability to Start</dt>
                <dd className="text-white mt-0.5">{selected.availability || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Willing to Relocate (Yes/No)</dt>
                <dd className="text-white mt-0.5">{selected.willing_to_relocate || 'No'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400">LinkedIn URL</dt>
                <dd className="text-white mt-0.5">
                  {(() => {
                    const href = getSafeHref(selected.linkedin_url);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 hover:underline break-all"
                      >
                        <span>{href}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ) : (
                      '—'
                    );
                  })()}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400">Education (Highest Degree + Year)</dt>
                <dd className="text-white mt-0.5">{selected.education || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">USA Entry (Year)</dt>
                <dd className="text-white font-mono mt-0.5">
                  {selected.usa_entry_year || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Current Employer/Client</dt>
                <dd className="text-white mt-0.5">{selected.current_employer || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">PP Number (Old & New)</dt>
                <dd className="text-white font-mono mt-0.5">
                  Old: {maskValue(selected.pp_number_old, revealSensitive)} · New:{' '}
                  {maskValue(selected.pp_number_new, revealSensitive)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">SSN (last 5 digits)</dt>
                <dd className="text-white font-mono mt-0.5">
                  {maskValue(selected.ssn_last5, revealSensitive)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Total IT Experience (Years)</dt>
                <dd className="text-white font-mono mt-0.5 tabular-nums">
                  {selected.experience_years ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Total US Experience (Years)</dt>
                <dd className="text-white font-mono mt-0.5 tabular-nums">
                  {selected.us_experience_years ?? 0}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => handleCopySummary(selected)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
              >
                {copiedId === selected.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === selected.id ? 'Copied (IDs excluded)' : 'Copy Submission Summary'}</span>
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleDelete(selected.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditForm(selected)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Details</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
