import { useState, useEffect, useCallback } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../api';
import { TiltCard3D } from './TiltCard3D';
import type { AuthUser, Placement, PlacementStatus } from '../types';

interface PlacementsPageProps {
  user: AuthUser | null;
  onStatsChange: () => void;
}

const PLACEMENT_STATUSES: Array<'All' | PlacementStatus> = [
  'All',
  'Active',
  'Onboarding',
  'Completed',
];

export function PlacementsPage({ user, onStatsChange }: PlacementsPageProps) {
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | PlacementStatus>('All');

  // Admin add form
  const [showAdd, setShowAdd] = useState(false);
  const [candidateName, setCandidateName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [location, setLocation] = useState('');
  const [contractType, setContractType] = useState('Contract');
  const [startDate, setStartDate] = useState('2027-01-12');
  const [endDate, setEndDate] = useState('2027-07-12');
  const [billingRate, setBillingRate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === 'admin';

  const loadPlacements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPlacements();
      setPlacements(data.placements);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load placements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlacements();
  }, [loadPlacements, user]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createPlacement({
        candidateName,
        roleTitle,
        clientName,
        location,
        contractType,
        startDate,
        endDate,
        billingRate,
        notes,
        status: 'Onboarding',
      });
      setShowAdd(false);
      setCandidateName('');
      setRoleTitle('');
      setClientName('');
      setLocation('');
      setBillingRate('');
      setNotes('');
      await loadPlacements();
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to record placement.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, status: PlacementStatus) => {
    try {
      await api.updatePlacement(id, { status });
      setPlacements((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update placement.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deletePlacement(id);
      setPlacements((prev) => prev.filter((p) => p.id !== id));
      onStatsChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete placement.');
    }
  };

  const activeCount = placements.filter((p) => p.status === 'Active').length;
  const onboardingCount = placements.filter((p) => p.status === 'Onboarding').length;
  const completedCount = placements.filter((p) => p.status === 'Completed').length;

  const visible = filter === 'All' ? placements : placements.filter((p) => p.status === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400">Confirmed Engagements & Onboarding</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-white tracking-tight">
            Placements
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Track active consultant assignments, contract timelines, and completed deliveries.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0"
          >
            {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAdd ? 'Cancel' : 'Record Placement'}</span>
          </button>
        )}
      </div>

      {/* Quantified summary bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-700/70 divide-y lg:divide-y-0 lg:divide-x divide-slate-700/70 bg-[#0d192b]/85 backdrop-blur-sm">
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Total Placements</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {placements.length}
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-700/70 lg:border-l-0">
          <p className="text-xs text-slate-400">Active Contracts</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Onboarding</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-blue-400 tabular-nums">
            {onboardingCount}
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-700/70 lg:border-l-0">
          <p className="text-xs text-slate-400">Completed</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-200 tabular-nums">
            {completedCount}
          </p>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/80 text-sm text-red-200">
          {error}
        </div>
      )}

      {showAdd && isAdmin && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl bg-[#0d192b]/90 backdrop-blur-sm border border-slate-700/70 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-white">Record New Placement</h2>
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
              placeholder="Client organization"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location / Work mode"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={contractType}
              onChange={(e) => setContractType(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option>Contract</option>
              <option>Contract-to-Hire</option>
              <option>Full-Time</option>
            </select>
            <input
              value={billingRate}
              onChange={(e) => setBillingRate(e.target.value)}
              placeholder="Rate / salary (e.g. $115/hr)"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              required
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              placeholder="End date or Permanent"
              className="px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Onboarding notes or contract milestones"
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Placement'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg w-fit">
        {PLACEMENT_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === status
                ? 'bg-blue-700 text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-48 rounded-xl bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((item) => (
            <TiltCard3D key={item.id} maxTilt={6} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono">{item.code}</span>
                  <span className="text-emerald-400">{item.status}</span>
                </div>
                <h3 className="card-3d-depth-sm mt-2 font-display text-lg font-semibold text-white">
                  {item.role_title}
                </h3>
                <p className="text-sm text-slate-200 mt-1">
                  {item.client_name} · {item.location}
                </p>
                {isAdmin && item.candidate_name && (
                  <p className="text-sm font-medium text-blue-400 mt-1.5">
                    {item.candidate_name}
                    {item.billing_rate ? ` · ${item.billing_rate}` : ''}
                  </p>
                )}
                <p className="mt-3 text-xs text-slate-400 tabular-nums">
                  {item.contract_type} · {item.start_date} to {item.end_date}
                </p>
                {isAdmin && item.notes && (
                  <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{item.notes}</p>
                )}
              </div>

              {isAdmin && (
                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
                  <select
                    aria-label="Update placement status"
                    value={item.status}
                    onChange={(e) =>
                      handleStatusChange(item.id, e.target.value as PlacementStatus)
                    }
                    className="px-2.5 py-1 text-xs rounded-lg border border-slate-700 bg-slate-900 text-slate-100"
                  >
                    <option value="Onboarding">Onboarding</option>
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete placement"
                    className="p-1.5 text-slate-400 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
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
