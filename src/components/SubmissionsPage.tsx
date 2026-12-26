import { useState, useEffect, useCallback, useMemo } from 'react';
import type { FormEvent, ChangeEvent } from 'react';
import {
  FileUp,
  Download,
  Search,
  LayoutGrid,
  Table2,
  Trash2,
  X,
  Lock,
  Plus,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { TiltCard3D } from './TiltCard3D';
import type { AuthUser, Submission, SubmissionStatus } from '../types';

interface SubmissionsPageProps {
  user: AuthUser | null;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
  onStatsChange: () => void;
}

const STATUS_OPTIONS: SubmissionStatus[] = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interviewing',
  'Offered',
  'Rejected',
];

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function SubmissionsPage({ user, onOpenAuth, onStatsChange }: SubmissionsPageProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Admin filters & view mode
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | SubmissionStatus>('All');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selected, setSelected] = useState<Submission | null>(null);
  const [editStatus, setEditStatus] = useState<SubmissionStatus>('Submitted');
  const [editClient, setEditClient] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Resume submission form
  const [showForm, setShowForm] = useState(false);
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [skills, setSkills] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [location, setLocation] = useState('');
  const [workAuth, setWorkAuth] = useState('US Citizen');
  const [expectedRate, setExpectedRate] = useState('');
  const [availability, setAvailability] = useState('Immediate');
  const [summary, setSummary] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSubmissions = useCallback(async () => {
    if (!user) {
      setSubmissions([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSubmissions();
      setSubmissions(data.submissions);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load submissions.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadSubmissions();
    if (user?.role === 'candidate') {
      setShowForm(true);
    } else {
      setShowForm(false);
    }
  }, [user, loadSubmissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (statusFilter !== 'All' && sub.status !== statusFilter) return false;
      if (!q) return true;
      return (
        sub.candidate_name.toLowerCase().includes(q) ||
        sub.candidate_email.toLowerCase().includes(q) ||
        sub.job_title.toLowerCase().includes(q) ||
        sub.skills.toLowerCase().includes(q) ||
        sub.code.toLowerCase().includes(q) ||
        sub.client_name.toLowerCase().includes(q)
      );
    });
  }, [submissions, search, statusFilter]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setResumeFile(file);
  };

  const handleCreateSubmission = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (user?.role === 'candidate' && !resumeFile) {
      setError('Please attach your resume file (PDF, DOC, DOCX, or TXT).');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (user?.role === 'admin') {
        fd.append('candidateName', candidateName);
        fd.append('candidateEmail', candidateEmail);
        fd.append('clientName', clientName);
      }
      fd.append('phone', phone);
      fd.append('jobTitle', jobTitle);
      fd.append('skills', skills);
      fd.append('experienceYears', experienceYears || '0');
      fd.append('location', location);
      fd.append('workAuth', workAuth);
      fd.append('expectedRate', expectedRate);
      fd.append('availability', availability);
      fd.append('summary', summary);
      if (resumeFile) {
        fd.append('resume', resumeFile);
      }
      await api.createSubmission(fd);
      setNotice('Resume submitted successfully.');
      setCandidateName('');
      setCandidateEmail('');
      setPhone('');
      setJobTitle('');
      setClientName('');
      setSkills('');
      setExperienceYears('');
      setLocation('');
      setExpectedRate('');
      setSummary('');
      setResumeFile(null);
      if (user?.role === 'admin') {
        setShowForm(false);
      }
      await loadSubmissions();
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit resume.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = (sub: Submission) => {
    setSelected(sub);
    setEditStatus(sub.status);
    setEditClient(sub.client_name);
    setEditNotes(sub.admin_notes);
  };

  const handleSaveReview = async () => {
    if (!selected) return;
    setSavingReview(true);
    setError(null);
    try {
      const res = await api.updateSubmission(selected.id, {
        status: editStatus,
        clientName: editClient,
        adminNotes: editNotes,
      });
      setSubmissions((prev) =>
        prev.map((item) => (item.id === res.submission.id ? res.submission : item))
      );
      setSelected(res.submission);
      setNotice(`Updated ${res.submission.code} status to ${res.submission.status}.`);
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update submission.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDelete = async (id: number) => {
    setError(null);
    try {
      await api.deleteSubmission(id);
      setSubmissions((prev) => prev.filter((item) => item.id !== id));
      if (selected?.id === id) setSelected(null);
      setNotice('Submission deleted.');
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete submission.');
    }
  };

  const handleDownload = async (sub: Submission) => {
    setError(null);
    try {
      await api.downloadResume(sub.id, sub.resume_filename || `${sub.code}.pdf`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to download resume.');
    }
  };

  // Unauthenticated gate
  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <TiltCard3D maxTilt={4} className="p-8 sm:p-12 text-center">
          <Lock className="w-8 h-8 text-blue-400 mx-auto mb-4" />
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Resume Submissions Portal
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
            Candidates must sign in or create an account to upload resumes and check submission
            status. Uploaded resumes are private and visible only to the submitting candidate and
            administrators.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Create Candidate Account
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-5 py-2.5 text-sm font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Candidate Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('admin')}
              className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Admin Sign In
            </button>
          </div>
        </TiltCard3D>
      </div>
    );
  }

  const isAdmin = user.role === 'admin';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400">
            {isAdmin ? 'Administrator View · All Candidate Resumes' : 'Candidate View · Private Submissions'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-white tracking-tight">
            Submissions
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            {isAdmin
              ? 'Review incoming candidate resumes, download attachments, and update hiring pipeline stages.'
              : 'Submit your resume for open roles and monitor review progress directly.'}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Close Form' : isAdmin ? 'Add Submission' : 'Submit Resume'}</span>
          </button>
        </div>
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

      {/* Resume Submission Form */}
      {showForm && (
        <form
          onSubmit={handleCreateSubmission}
          className="rounded-xl bg-[#0d192b]/90 backdrop-blur-sm border border-slate-700/70 p-6 sm:p-8 space-y-6"
        >
          <div className="border-b border-slate-800 pb-4">
            <h2 className="font-display text-lg font-semibold text-white">
              {isAdmin ? 'Record Candidate Submission' : 'Upload Your Resume'}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Accepted file formats: PDF, DOC, DOCX, or TXT up to 5 MB.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {isAdmin && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Candidate Name
                  </label>
                  <input
                    required
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Candidate Email
                  </label>
                  <input
                    type="email"
                    required
                    value={candidateEmail}
                    onChange={(e) => setCandidateEmail(e.target.value)}
                    placeholder="candidate@example.com"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Client Organization
                  </label>
                  <input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Optional client name"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Target Role / Job Title
              </label>
              <input
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Senior Cloud Engineer"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Current Location
              </label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, State or Remote"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Years of Experience
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                placeholder="6"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Work Authorization
              </label>
              <select
                value={workAuth}
                onChange={(e) => setWorkAuth(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option>US Citizen</option>
                <option>Green Card</option>
                <option>H1B</option>
                <option>OPT / CPT</option>
                <option>TN / E3</option>
                <option>Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Expected Rate / Salary
              </label>
              <input
                value={expectedRate}
                onChange={(e) => setExpectedRate(e.target.value)}
                placeholder="e.g. $85/hr or $145k/yr"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Availability
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option>Immediate</option>
                <option>1 Week</option>
                <option>2 Weeks</option>
                <option>30 Days</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Key Technical Skills
              </label>
              <input
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="Python, AWS, Kubernetes, React, SQL..."
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Professional Summary
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Briefly highlight recent projects, industries, or certifications."
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Resume upload control */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Resume File {isAdmin ? '(Optional)' : '(Required)'}
            </label>
            <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 rounded-lg border border-dashed border-slate-600 bg-slate-900/70 hover:bg-slate-800/80 cursor-pointer transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <FileUp className="w-5 h-5 text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {resumeFile ? resumeFile.name : 'Choose a PDF, DOC, DOCX, or TXT resume'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {resumeFile ? formatBytes(resumeFile.size) : 'Maximum file size 5 MB'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-blue-400 whitespace-nowrap shrink-0">
                {resumeFile ? 'Replace File' : 'Browse Files'}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 rounded-lg transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Resume'}
            </button>
          </div>
        </form>
      )}

      {/* Search, filter & view toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg">
          {(['All', ...STATUS_OPTIONS] as const).map((status) => (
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

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search role, name, or skill..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="3D card view"
              className={`p-1.5 rounded-md ${
                viewMode === 'cards' ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-md ${
                viewMode === 'table' ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Table2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content states */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 rounded-xl bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/85 px-6 py-14 text-center">
          <p className="text-base font-medium text-white">No submissions found</p>
          <p className="mt-1.5 text-sm text-slate-300">
            {submissions.length === 0
              ? isAdmin
                ? 'Candidate resumes uploaded through the portal will appear here automatically.'
                : 'Use the form above to submit your first resume.'
              : 'Try clearing your search query or switching status filters.'}
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((sub) => (
            <TiltCard3D key={sub.id} maxTilt={6} className="p-6 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs text-slate-400 font-mono">
                  {sub.code} · <span className="text-emerald-400">{sub.status}</span>
                </p>
                <span className="text-xs text-slate-400 tabular-nums shrink-0">
                  {formatDate(sub.created_at)}
                </span>
              </div>
              <h3 className="card-3d-depth-sm mt-2 font-display text-lg font-semibold text-white">
                {sub.job_title}
              </h3>
              <p className="text-sm text-slate-200 mt-1">
                {sub.candidate_name}
                {sub.location ? ` · ${sub.location}` : ''}
              </p>
              {isAdmin && (
                <p className="text-xs text-slate-400 mt-0.5 truncate">{sub.candidate_email}</p>
              )}
              {sub.skills && (
                <p className="mt-3 text-xs text-slate-300 line-clamp-2">{sub.skills}</p>
              )}
              <div className="mt-4 text-xs text-slate-400 tabular-nums">
                {sub.experience_years} yrs exp
                {sub.work_auth ? ` · ${sub.work_auth}` : ''}
                {sub.expected_rate ? ` · ${sub.expected_rate}` : ''}
              </div>
              <div className="mt-auto pt-5 flex items-center justify-between gap-2 border-t border-slate-800">
                {sub.resume_filename ? (
                  <button
                    type="button"
                    onClick={() => handleDownload(sub)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[160px]">Resume</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">No file attached</span>
                )}
                <button
                  type="button"
                  onClick={() => openDetail(sub)}
                  className="text-xs font-medium text-slate-200 hover:text-white underline underline-offset-4"
                >
                  {isAdmin ? 'Review' : 'Details'}
                </button>
              </div>
            </TiltCard3D>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/90 overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/70 text-xs font-medium text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">Code</th>
                <th className="py-3 px-4 whitespace-nowrap">Candidate</th>
                <th className="py-3 px-4 whitespace-nowrap">Role</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Exp</th>
                <th className="py-3 px-4 whitespace-nowrap">Submitted</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Resume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                    {sub.code}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-white">{sub.candidate_name}</div>
                    <div className="text-xs text-slate-400">{sub.candidate_email}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{sub.job_title}</td>
                  <td className="py-3 px-4 text-emerald-400 whitespace-nowrap">{sub.status}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-200 tabular-nums">
                    {sub.experience_years}y
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDate(sub.created_at)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                    {sub.resume_filename && (
                      <button
                        type="button"
                        onClick={() => handleDownload(sub)}
                        className="text-xs font-medium text-blue-400 hover:underline"
                      >
                        Download
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openDetail(sub)}
                      className="text-xs font-medium text-slate-200 hover:underline"
                    >
                      {isAdmin ? 'Review' : 'View'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Submission detail & admin review modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#0d192b] border border-slate-700/80 shadow-2xl p-6 sm:p-7 space-y-5 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-400">
                  {selected.code} · {formatDate(selected.created_at)}
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold text-white">
                  {selected.job_title}
                </h2>
                <p className="text-sm text-slate-300">
                  {selected.candidate_name} · {selected.candidate_email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-400">Location</p>
                <p className="text-white mt-0.5">{selected.location || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Phone</p>
                <p className="text-white mt-0.5">{selected.phone || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Experience</p>
                <p className="text-white mt-0.5 tabular-nums">{selected.experience_years} years</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Work Authorization</p>
                <p className="text-white mt-0.5">{selected.work_auth || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Expected Rate</p>
                <p className="text-white mt-0.5">{selected.expected_rate || 'Open'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Availability</p>
                <p className="text-white mt-0.5">{selected.availability}</p>
              </div>
            </div>

            {selected.skills && (
              <div>
                <p className="text-xs text-slate-400">Skills</p>
                <p className="text-sm text-slate-200 mt-1">{selected.skills}</p>
              </div>
            )}

            {selected.summary && (
              <div>
                <p className="text-xs text-slate-400">Summary</p>
                <p className="text-sm text-slate-300 mt-1 leading-relaxed whitespace-pre-line">
                  {selected.summary}
                </p>
              </div>
            )}

            {selected.resume_filename && (
              <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-slate-900/80 border border-slate-700/80">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {selected.resume_filename}
                  </p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {formatBytes(selected.resume_size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownload(selected)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            )}

            {isAdmin ? (
              <div className="border-t border-slate-800 pt-5 space-y-4">
                <h3 className="text-sm font-semibold text-white">Administrator Review</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as SubmissionStatus)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Client Organization
                    </label>
                    <input
                      value={editClient}
                      onChange={(e) => setEditClient(e.target.value)}
                      placeholder="Assign client"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Internal Notes
                  </label>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Screening notes, client feedback, next step..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500"
                  />
                </div>
                <div className="flex items-center justify-between pt-2">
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
                    disabled={savingReview}
                    onClick={handleSaveReview}
                    className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
                  >
                    {savingReview ? 'Saving...' : 'Save Review'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="border-t border-slate-800 pt-4 text-sm text-slate-300">
                Current Status: <span className="font-medium text-emerald-400">{selected.status}</span>
                {selected.client_name ? ` · Assigned Client: ${selected.client_name}` : ''}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
