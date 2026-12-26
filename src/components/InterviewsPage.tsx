import { useState, useEffect, useCallback } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, Plus, Trash2, Lock, X } from 'lucide-react';
import { api, ApiError } from '../api';
import { TiltCard3D } from './TiltCard3D';
import type { AuthUser, Interview, InterviewStatus } from '../types';

interface InterviewsPageProps {
  user: AuthUser | null;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
  onStatsChange: () => void;
}

const INTERVIEW_STATUSES: InterviewStatus[] = [
  'Scheduled',
  'Completed',
  'Passed',
  'Rescheduled',
  'Cancelled',
];

export function InterviewsPage({ user, onOpenAuth, onStatsChange }: InterviewsPageProps) {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'All' | InterviewStatus>('All');

  // Admin scheduling form
  const [showAdd, setShowAdd] = useState(false);
  const [candidateName, setCandidateName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [roundName, setRoundName] = useState('Technical Panel');
  const [interviewDate, setInterviewDate] = useState('2027-01-05');
  const [interviewTime, setInterviewTime] = useState('10:00 AM EST');
  const [format, setFormat] = useState('Video');
  const [interviewer, setInterviewer] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === 'admin';

  const loadInterviews = useCallback(async () => {
    if (!user) {
      setInterviews([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getInterviews();
      setInterviews(data.interviews);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load interviews.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  const handleSchedule = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createInterview({
        candidateName,
        roleTitle,
        clientName,
        roundName,
        interviewDate,
        interviewTime,
        format,
        interviewer,
        notes,
      });
      setShowAdd(false);
      setCandidateName('');
      setRoleTitle('');
      setClientName('');
      setInterviewer('');
      setNotes('');
      await loadInterviews();
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to schedule interview.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, status: InterviewStatus) => {
    try {
      await api.updateInterview(id, { status });
      setInterviews((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update interview.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteInterview(id);
      setInterviews((prev) => prev.filter((i) => i.id !== id));
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete interview.');
    }
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <TiltCard3D maxTilt={4} className="p-8 sm:p-12 text-center">
          <Lock className="w-8 h-8 text-blue-400 mx-auto mb-4" />
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Interview Schedule
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
            Sign in with your candidate account to view your scheduled rounds, or sign in as an
            administrator to coordinate client interviews and record outcomes.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
            >
              Candidate Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('admin')}
              className="px-5 py-2.5 text-sm font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg"
            >
              Admin Sign In
            </button>
          </div>
        </TiltCard3D>
      </div>
    );
  }

  const visible =
    filterStatus === 'All' ? interviews : interviews.filter((i) => i.status === filterStatus);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400">
            {isAdmin ? 'All Scheduled Client Rounds' : 'Your Scheduled Interviews'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-white tracking-tight">
            Interviews
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Coordinate technical screenings, panel discussions, and hiring manager evaluations.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0"
          >
            {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAdd ? 'Cancel' : 'Schedule Interview'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/80 text-sm text-red-200">
          {error}
        </div>
      )}

      {showAdd && isAdmin && (
        <form
          onSubmit={handleSchedule}
          className="rounded-xl bg-[#0d192b]/90 backdrop-blur-sm border border-slate-700/70 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-white">Schedule New Round</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              required
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="Candidate name"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Role title"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Client name"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              value={roundName}
              onChange={(e) => setRoundName(e.target.value)}
              placeholder="Round name"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              type="date"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              value={interviewTime}
              onChange={(e) => setInterviewTime(e.target.value)}
              placeholder="10:30 AM EST"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option>Video</option>
              <option>Technical Panel</option>
              <option>Phone Screen</option>
              <option>Onsite</option>
            </select>
            <input
              value={interviewer}
              onChange={(e) => setInterviewer(e.target.value)}
              placeholder="Interviewer / panel lead"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:col-span-2"
            />
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Focus areas or preparation notes"
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
            >
              {saving ? 'Scheduling...' : 'Save Interview'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg w-fit">
        {(['All', ...INTERVIEW_STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilterStatus(status)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterStatus === status
                ? 'bg-blue-700 text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-6">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-xl bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/85 px-6 py-12 text-center">
          <CalendarDays className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
          <p className="text-base font-medium text-white">No interviews listed</p>
          <p className="mt-1 text-sm text-slate-300">
            {isAdmin
              ? 'Schedule a client interview round using the button above.'
              : 'Once an administrator schedules an interview for your submission, it will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {visible.map((item) => (
            <TiltCard3D key={item.id} maxTilt={5} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono tabular-nums">
                    {item.interview_date} · {item.interview_time}
                  </span>
                  <span className="text-emerald-400">{item.status}</span>
                </div>
                <h3 className="card-3d-depth-sm mt-2 font-display text-lg font-semibold text-white">
                  {item.role_title}
                </h3>
                <p className="text-sm text-slate-200 mt-1">
                  {item.candidate_name} · {item.client_name}
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  {item.round_name} · {item.format}
                  {item.interviewer ? ` · ${item.interviewer}` : ''}
                </p>
                {item.notes && (
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">{item.notes}</p>
                )}
              </div>

              {isAdmin && (
                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <select
                    aria-label="Update interview status"
                    value={item.status}
                    onChange={(e) =>
                      handleStatusChange(item.id, e.target.value as InterviewStatus)
                    }
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-slate-100"
                  >
                    {INTERVIEW_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete interview"
                    className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              )}
            </TiltCard3D>
          ))}
        </div>
      )}
    </div>
  );
}
