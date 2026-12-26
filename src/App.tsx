import { useState, useEffect, useCallback } from 'react';
import { ExternalLink, Phone, Mail, MessageCircle } from 'lucide-react';
import { api, setAuthToken } from './api';
import { Navbar } from './components/Navbar';
import { BrandLogo } from './components/BrandLogo';
import { AuthModal } from './components/AuthModal';
import type { AuthModalMode } from './components/AuthModal';
import { HomePage } from './components/HomePage';
import { SubmissionsPage } from './components/SubmissionsPage';
import { BenchPage } from './components/BenchPage';
import { InterviewsPage } from './components/InterviewsPage';
import { PlacementsPage } from './components/PlacementsPage';
import { ServicesPage } from './components/ServicesPage';
import type { AuthUser, NavTab, PublicStats } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [contactImgFailed, setContactImgFailed] = useState(false);

  const isAdmin = user?.role === 'admin';
  const isCandidate = user?.role === 'candidate';

  const refreshStats = useCallback(async () => {
    try {
      const data = await api.getPublicStats();
      setStats(data);
    } catch {
      // Quiet fallback when offline
    }
  }, []);

  useEffect(() => {
    refreshStats();
  }, [refreshStats]);

  const isTabAllowed = (tab: NavTab, currentUser: AuthUser | null): boolean => {
    if (!currentUser) return tab === 'home' || tab === 'services';
    if (currentUser.role === 'admin') return true;
    return tab === 'home' || tab === 'submissions' || tab === 'interviews' || tab === 'services';
  };

  const handleSelectTab = (tab: NavTab) => {
    if (!isTabAllowed(tab, user)) {
      setActiveTab(user ? 'submissions' : 'home');
      return;
    }
    setActiveTab(tab);
  };

  const handleOpenAuth = (mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (token: string, nextUser: AuthUser) => {
    setAuthToken(token);
    setUser(nextUser);
    refreshStats();
    setActiveTab('submissions');
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless of network failure
    }
    setAuthToken(null);
    setUser(null);
    setActiveTab('home');
    refreshStats();
  };

  const effectiveTab: NavTab = isTabAllowed(activeTab, user)
    ? activeTab
    : user
    ? 'submissions'
    : 'home';

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-100">
      <Navbar
        activeTab={effectiveTab}
        onSelectTab={handleSelectTab}
        user={user}
        onOpenAuth={() => handleOpenAuth('login')}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {effectiveTab === 'home' && (
          <HomePage
            stats={stats}
            user={user}
            onNavigate={handleSelectTab}
            onOpenAuth={handleOpenAuth}
          />
        )}
        {user && effectiveTab === 'submissions' && (
          <SubmissionsPage
            user={user}
            onOpenAuth={handleOpenAuth}
            onStatsChange={refreshStats}
          />
        )}
        {isAdmin && effectiveTab === 'bench' && (
          <BenchPage user={user} onStatsChange={refreshStats} />
        )}
        {(isAdmin || isCandidate) && effectiveTab === 'interviews' && (
          <InterviewsPage
            user={user}
            onOpenAuth={handleOpenAuth}
            onStatsChange={refreshStats}
          />
        )}
        {isAdmin && effectiveTab === 'placements' && (
          <PlacementsPage user={user} onStatsChange={refreshStats} />
        )}
        {effectiveTab === 'services' && <ServicesPage user={user} />}
      </main>

      <footer className="border-t border-slate-700/60 bg-gradient-to-r from-[#071630]/92 via-[#091526]/95 to-[#05221b]/92 backdrop-blur-sm mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Candidate Contact, Photo, Phone, Email, WhatsApp & LinkedIn Strip */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-800">
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              {!contactImgFailed ? (
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-26_at_11.04.43__1__1716e5de.jpeg"
                  alt="Agesh Reddy"
                  referrerPolicy="no-referrer"
                  onError={() => setContactImgFailed(true)}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover object-top border border-slate-700 shrink-0"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-display text-lg font-semibold text-slate-200 shrink-0"
                >
                  AR
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <div>
                  <p className="font-display text-base font-semibold text-white">
                    Agesh Reddy
                  </p>
                  <p className="text-xs text-slate-300">
                    Placement Consultant | Assured Placement | OPT &amp; STEM Extension Support
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-300">
                  <a
                    href="tel:+918328083177"
                    className="inline-flex items-center gap-1.5 hover:text-blue-400 transition-colors font-mono tabular-nums whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>+91 83280 83177</span>
                  </a>
                  <a
                    href="mailto:guntakaageshreddy@gmail.com"
                    className="inline-flex items-center gap-1.5 hover:text-blue-400 transition-colors break-all"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>guntakaageshreddy@gmail.com</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="https://wa.me/918328083177"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href="https://www.linkedin.com/in/agesh-reddy-934b30241/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {!user && (
                <button
                  type="button"
                  onClick={() => handleOpenAuth('login')}
                  className="px-4 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Candidate Login
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" />
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => handleSelectTab('home')}
                className="hover:text-white"
              >
                Home
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('submissions')}
                  className="hover:text-white"
                >
                  Submissions
                </button>
              )}
              {(isAdmin || isCandidate) && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('interviews')}
                  className="hover:text-white"
                >
                  Interviews
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectTab('services')}
                className="hover:text-white"
              >
                Services
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('bench')}
                    className="hover:text-white"
                  >
                    Bench Candidates
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('placements')}
                    className="hover:text-white"
                  >
                    Placements
                  </button>
                </>
              )}
            </div>
            <p>© {new Date().getFullYear()} Connecting Talent Services</p>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
