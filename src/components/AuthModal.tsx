import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { X, Lock, UserPlus, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api';
import type { AdminAuthStatus, AuthUser } from '../types';

export type AuthModalMode = 'login' | 'register' | 'admin';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [adminStatus, setAdminStatus] = useState<AdminAuthStatus | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    setPassword('');
    api
      .getAdminStatus()
      .then((status) => setAdminStatus(status))
      .catch(() => setAdminStatus(null));
  }, [open, initialMode]);

  if (!open) return null;

  const isAdminSetup = mode === 'admin' && Boolean(adminStatus?.needsSetup);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.registerCandidate({ fullName, email, phone, password });
        onAuthenticated(res.token, res.user);
      } else if (isAdminSetup) {
        const res = await api.setupAdmin({ fullName: fullName || 'Administrator', email, password });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await api.login({
          email,
          password,
          mode: mode === 'admin' ? 'admin' : 'candidate',
        });
        onAuthenticated(res.token, res.user);
      }
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete authentication.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#0d192b] border border-slate-700/80 shadow-2xl p-6 sm:p-7 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold text-white tracking-tight">
              {mode === 'register'
                ? 'Create Candidate Account'
                : isAdminSetup
                ? 'Set Up Admin Account'
                : mode === 'admin'
                ? 'Admin Sign In'
                : 'Candidate Sign In'}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {mode === 'register'
                ? 'Register to submit your resume and follow application updates.'
                : isAdminSetup
                ? 'First-run setup: create the single administrator account for this portal.'
                : mode === 'admin'
                ? 'Review submitted resumes and manage staffing operations.'
                : 'Access your submitted resumes and scheduled interviews.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode selector segmented control */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg mb-5">
          {(
            [
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Register' },
              { id: 'admin', label: 'Admin' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id);
                setError(null);
              }}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === item.id
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {isAdminSetup && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-blue-950/60 border border-blue-800/80 text-xs text-blue-200">
            Once submitted, this setup form locks permanently and stores a salted password hash in SQLite.
          </div>
        )}

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-950/60 border border-red-800/80 text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {(mode === 'register' || isAdminSetup) && (
            <div>
              <label htmlFor="auth-full-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                id="auth-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={isAdminSetup ? 'Recruiting Director' : 'Jordan Rivera'}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'admin' ? 'admin@company.com' : 'you@example.com'}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                Phone Number (Optional)
              </label>
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 234-5678"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' || isAdminSetup ? 8 : 1}
              autoComplete={mode === 'register' || isAdminSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' || isAdminSetup ? 'Minimum 8 characters' : 'Enter your password'}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-400 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d192b]"
          >
            {mode === 'register' ? (
              <UserPlus className="w-4 h-4" />
            ) : mode === 'admin' ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            <span>
              {submitting
                ? 'Please wait...'
                : mode === 'register'
                ? 'Create Account'
                : isAdminSetup
                ? 'Claim Admin Account'
                : mode === 'admin'
                ? 'Sign In as Admin'
                : 'Sign In'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
