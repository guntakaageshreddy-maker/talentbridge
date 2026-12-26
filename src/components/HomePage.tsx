import { useState } from 'react';
import { ArrowRight, FileUp, Users, CalendarDays, Award } from 'lucide-react';
import { TiltCard3D } from './TiltCard3D';
import type { AuthUser, NavTab, PublicStats } from '../types';

interface HomePageProps {
  stats: PublicStats | null;
  user: AuthUser | null;
  onNavigate: (tab: NavTab) => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
}

const HERO_IMG = '/src/assets/images/hero_talent_studio_1798259899429.jpg';
const BENCH_IMG = '/src/assets/images/card_bench_engineering_1798259899674.jpg';
const INTERVIEW_IMG = '/src/assets/images/card_interview_collab_1798259898950.jpg';
const PLACEMENT_IMG = '/src/assets/images/card_placement_leadership_1798259902248.jpg';

export function HomePage({ stats, user, onNavigate, onOpenAuth }: HomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-14">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1
              className="font-display font-bold text-white tracking-tight leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
            >
              Connecting Talent with Opportunity
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Create your candidate account, upload your resume directly to our recruiting desk,
              and track every submission from screening through technical interviews and final
              placement.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => (user ? onNavigate('submissions') : onOpenAuth('register'))}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050b18]"
              >
                <span>{user ? 'Open Submissions' : 'Submit Your Resume'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('services')}
                className="px-4 py-3 text-sm font-medium text-slate-200 hover:text-white underline underline-offset-4 decoration-slate-600 hover:decoration-white transition-colors whitespace-nowrap shrink-0"
              >
                Explore Services
              </button>
            </div>
            {!user && (
              <p className="mt-5 text-xs text-slate-400">
                Recruiting administrator?{' '}
                <button
                  type="button"
                  onClick={() => onOpenAuth('admin')}
                  className="text-blue-400 hover:text-blue-300 font-medium underline underline-offset-2"
                >
                  Open admin sign in
                </button>
              </p>
            )}
          </div>

          <div className="lg:col-span-6">
            <TiltCard3D maxTilt={4.5} className="h-full min-h-[280px] sm:min-h-[340px]">
              {!heroImgFailed ? (
                <div className="relative w-full h-full">
                  <img
                    src={HERO_IMG}
                    alt="Modern executive staffing and technology consulting studio"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover min-h-[280px] sm:min-h-[360px] lg:h-full"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent"
                  />
                  <p className="card-3d-depth-sm absolute bottom-5 left-5 right-5 text-sm font-medium text-white">
                    Direct resume intake and private administrator review across cloud, data, and
                    software engineering placements.
                  </p>
                </div>
              ) : (
                <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-slate-900 via-blue-950 to-emerald-950 flex items-center justify-center p-8 text-white">
                  <p className="font-display text-xl font-semibold text-center">
                    Connecting Talent with Opportunity
                  </p>
                </div>
              )}
            </TiltCard3D>
          </div>
        </div>

        {/* Full-width 4-column summary strip directly below hero split (Admin only) */}
        {isAdmin && (
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-700/70 divide-y lg:divide-y-0 lg:divide-x divide-slate-700/70 bg-[#0d192b]/85 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => onNavigate('bench')}
              className="text-left px-6 py-5 hover:bg-slate-800/60 transition-colors"
            >
              <p className="text-xs font-medium text-slate-400">Available Bench Talent</p>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                {stats ? stats.availableBench : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {stats ? `${stats.totalBench} total profiles` : 'Loading roster'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('submissions')}
              className="text-left px-6 py-5 hover:bg-slate-800/60 transition-colors border-l border-slate-700/70 lg:border-l-0"
            >
              <p className="text-xs font-medium text-slate-400">Active Submissions</p>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                {stats ? stats.activeSubmissions : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Resumes in review pipeline</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('interviews')}
              className="text-left px-6 py-5 hover:bg-slate-800/60 transition-colors"
            >
              <p className="text-xs font-medium text-slate-400">Upcoming Interviews</p>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                {stats ? stats.upcomingInterviews : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Scheduled client rounds</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('placements')}
              className="text-left px-6 py-5 hover:bg-slate-800/60 transition-colors border-l border-slate-700/70 lg:border-l-0"
            >
              <p className="text-xs font-medium text-slate-400">Total Placements</p>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                {stats ? stats.totalPlacements : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {stats ? `${stats.activeContracts} active or onboarding` : 'Loading placements'}
              </p>
            </button>
          </div>
        )}
      </section>

      {/* 3D Pipeline Showcase Cards (Admin only) */}
      {isAdmin && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              Staffing Workspace Overview
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
              Explore each stage of the hiring cycle through interactive workspace views.
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <TiltCard3D onClick={() => onNavigate('bench')} maxTilt={6}>
            <div className="flex flex-col h-full">
              <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                <img
                  src={BENCH_IMG}
                  alt="Senior software architect reviewing platform diagrams"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex flex-col flex-1">
                <p className="text-xs text-slate-400">01 · Bench Roster</p>
                <h3 className="card-3d-depth-sm mt-1.5 font-display text-lg font-semibold text-white">
                  Bench Candidates
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed flex-1">
                  Inspect pre-vetted cloud, full-stack, data, and security engineers ready for
                  immediate deployment.
                </p>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400">
                  <span>View bench roster</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          </TiltCard3D>

          <TiltCard3D onClick={() => onNavigate('interviews')} maxTilt={6}>
            <div className="flex flex-col h-full">
              <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                <img
                  src={INTERVIEW_IMG}
                  alt="Technical hiring interview inside a daylight meeting room"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex flex-col flex-1">
                <p className="text-xs text-slate-400">02 · Evaluation</p>
                <h3 className="card-3d-depth-sm mt-1.5 font-display text-lg font-semibold text-white">
                  Interviews
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed flex-1">
                  Track upcoming hiring manager conversations, technical panels, and round outcomes
                  in one clear schedule.
                </p>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400">
                  <span>Open interview schedule</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          </TiltCard3D>

          <TiltCard3D onClick={() => onNavigate('placements')} maxTilt={6}>
            <div className="flex flex-col h-full">
              <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                <img
                  src={PLACEMENT_IMG}
                  alt="Technology consultants walking through a modern corporate lobby"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex flex-col flex-1">
                <p className="text-xs text-slate-400">03 · Outcomes</p>
                <h3 className="card-3d-depth-sm mt-1.5 font-display text-lg font-semibold text-white">
                  Placements
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed flex-1">
                  Follow active contracts, onboarding milestones, and completed consulting
                  engagements across partner organizations.
                </p>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400">
                  <span>Explore placements</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          </TiltCard3D>
        </div>
      </section>
      )}

      {/* How It Works for Candidates & Admin */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/85 backdrop-blur-sm p-8 sm:p-10">
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4">
              <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
                How Resume Submission Works
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Every candidate submission is saved privately in SQLite and accessible solely to
                authorized administrators and the submitting candidate.
              </p>
              <button
                type="button"
                onClick={() => (user ? onNavigate('submissions') : onOpenAuth('register'))}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileUp className="w-4 h-4" />
                <span>{user ? 'Submit a Resume' : 'Create Candidate Account'}</span>
              </button>
            </div>

            <div className="lg:col-span-8 grid sm:grid-cols-3 gap-6">
              <div className="border-t border-slate-700/70 pt-4">
                <Users className="w-5 h-5 text-blue-400 mb-3" />
                <h3 className="text-sm font-semibold text-white">01. Create Account</h3>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                  Register with your email and a salted password hash stored securely on the server.
                </p>
              </div>
              <div className="border-t border-slate-700/70 pt-4">
                <CalendarDays className="w-5 h-5 text-blue-400 mb-3" />
                <h3 className="text-sm font-semibold text-white">02. Upload Resume</h3>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                  Attach a PDF, DOC, DOCX, or TXT file with your skills, experience, and
                  availability.
                </p>
              </div>
              <div className="border-t border-slate-700/70 pt-4">
                <Award className="w-5 h-5 text-emerald-400 mb-3" />
                <h3 className="text-sm font-semibold text-white">03. Admin Review</h3>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                  Administrators download resumes, shortlist candidates, schedule interviews, and
                  record placements.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
