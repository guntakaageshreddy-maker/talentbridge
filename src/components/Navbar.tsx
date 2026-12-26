import { useState } from 'react';
import { Menu, X, LogOut, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { AuthUser, NavTab } from '../types';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

const GUEST_NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
];

const CANDIDATE_NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'submissions', label: 'Submissions' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'services', label: 'Services' },
];

const ADMIN_NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'submissions', label: 'Submissions' },
  { id: 'bench', label: 'Bench Candidates' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'placements', label: 'Placements' },
  { id: 'services', label: 'Services' },
];

export function Navbar({ activeTab, onSelectTab, user, onOpenAuth, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const navItems = !user
    ? GUEST_NAV_ITEMS
    : user.role === 'admin'
    ? ADMIN_NAV_ITEMS
    : CANDIDATE_NAV_ITEMS;

  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-[#071630]/92 via-[#091526]/95 to-[#05221b]/92 backdrop-blur-md border-b border-slate-700/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand emblem + single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="Connecting Talent Services — Home"
          className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg py-1"
        >
          <BrandLogo size="md" />
        </button>

        {/* Zone 2: Role-aware single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-4 lg:gap-6">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded ${
                  active ? 'text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[2px] bg-blue-500 transition-transform origin-left duration-200 ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0 relative">
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-100 bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[200px]"
              >
                <User className="w-4 h-4 shrink-0 text-blue-400" />
                <span className="truncate">{user.fullName}</span>
              </button>
              {accountOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 rounded-xl bg-[#0d192b] border border-slate-700/80 shadow-2xl p-3 z-50"
                  onMouseLeave={() => setAccountOpen(false)}
                >
                  <div className="px-2 pb-2.5 border-b border-slate-800">
                    <p className="text-sm font-medium text-white truncate">{user.fullName}</p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {user.email} · {user.role === 'admin' ? 'Admin' : 'Candidate'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onLogout();
                    }}
                    className="w-full mt-2 inline-flex items-center gap-2 px-2.5 py-2 text-sm text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071630]"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-700/70 bg-[#091526]/98 px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg ${
                activeTab === item.id
                  ? 'bg-slate-800 text-blue-400'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 mt-2 border-t border-slate-800">
            {user ? (
              <div className="flex items-center justify-between px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{user.fullName}</p>
                  <p className="text-xs text-slate-400">
                    {user.role === 'admin' ? 'Admin' : 'Candidate'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
