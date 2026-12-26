import { useState, useEffect, useCallback } from 'react';
import type { FormEvent } from 'react';
import {
  FileCheck2,
  MailCheck,
  Briefcase,
  ShieldCheck,
  FileSpreadsheet,
  PhoneCall,
  Trash2,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { TiltCard3D } from './TiltCard3D';
import type { AuthUser, ServiceInquiry } from '../types';

interface ServicesPageProps {
  user: AuthUser | null;
}

const SERVICE_OFFERINGS = [
  {
    number: '01',
    title: 'Offer Letter (W2)',
    description:
      'Coordination and review of W2 offer letters aligned with client engagement terms and onboarding timelines.',
    icon: FileCheck2,
  },
  {
    number: '02',
    title: 'Relieving Letter',
    description:
      'Support coordinating official relieving records with prior employers for smooth transition verification.',
    icon: Briefcase,
  },
  {
    number: '03',
    title: 'Experience Letter',
    description:
      'Employment history and role-duration letter coordination to satisfy enterprise background screening standards.',
    icon: FileSpreadsheet,
  },
  {
    number: '04',
    title: 'Pay Stubs & Payroll Records',
    description:
      'Guidance organizing payroll records and verification responses for employment background checks.',
    icon: ShieldCheck,
  },
  {
    number: '05',
    title: 'Email & Phone Verification Support',
    description:
      'Dedicated HR verification point-of-contact coordination across email and phone reference checks.',
    icon: MailCheck,
  },
  {
    number: '06',
    title: 'Visa & Employment Documentation',
    description:
      'End-to-end documentation readiness for OPT, H4 EAD, GC EAD, and H1B stamping or transfer packages.',
    icon: PhoneCall,
  },
];

const SERVICE_SELECT_OPTIONS = [
  'Background Verification (BGV) – USA',
  'Full-Time / W2 Marketing Support (OPT / H4 EAD / GC EAD)',
  'H1B Stamping Documentation (MSA, PO & Vendor Letter)',
  'H1B Transfer Documentation Assistance',
  'Employment Verification Support',
  'General Documentation Consultation',
];

export function ServicesPage({ user }: ServicesPageProps) {
  const isAdmin = user?.role === 'admin';

  // Public inquiry form
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [visaStatus, setVisaStatus] = useState('OPT / CPT');
  const [serviceType, setServiceType] = useState(SERVICE_SELECT_OPTIONS[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin inquiries inbox
  const [inquiries, setInquiries] = useState<ServiceInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);

  const loadInquiries = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingInquiries(true);
    try {
      const data = await api.getServiceInquiries();
      setInquiries(data.inquiries);
    } catch {
      // Handled silently if session expires
    } finally {
      setLoadingInquiries(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitSuccess(false);
    setSubmitting(true);
    try {
      await api.submitServiceInquiry({
        fullName,
        email,
        phone,
        visaStatus,
        serviceType,
        message,
      });
      setSubmitSuccess(true);
      setFullName('');
      setEmail('');
      setPhone('');
      setMessage('');
      if (isAdmin) {
        await loadInquiries();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteInquiry = async (id: number) => {
    try {
      await api.deleteServiceInquiry(id);
      setInquiries((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove inquiry.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      {/* Header Hero */}
      <section className="grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium text-emerald-400">
            USA & India · Employment Verification & H1B Documentation
          </p>
          <h1
            className="mt-2 font-display font-bold text-white tracking-tight leading-[1.1]"
            style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', textWrap: 'balance' }}
          >
            Background Verification & Employment Documentation Services
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-2xl">
            We specialize in employment background verification coordination for USA engagements,
            full-time and W2 marketing support for OPT, H4 EAD, and GC EAD candidates, and
            complete H1B documentation assistance including MSA, PO, and vendor letters.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a
              href="#service-inquiry-form"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Request Assistance</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-5">
          <TiltCard3D variant="dark" maxTilt={5} className="p-6 sm:p-7">
            <h2 className="font-display text-lg font-semibold text-white">
              H1B Selected? Stamping or Transfer Support
            </h2>
            <p className="mt-2 text-sm text-slate-200 leading-relaxed">
              Need authentic client and vendor documentation readiness for H1B stamping or H1B
              transfer filings? Our compliance desk coordinates:
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-100 border-t border-slate-700/80 pt-4">
              <li>Master Service Agreement (MSA) coordination</li>
              <li>Purchase Order (PO) documentation review</li>
              <li>Client & Vendor Letter readiness packages</li>
              <li>Employment verification contact support</li>
            </ul>
          </TiltCard3D>
        </div>
      </section>

      {/* Highlights strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-700/70 divide-y lg:divide-y-0 lg:divide-x divide-slate-700/70 bg-[#0d192b]/85 backdrop-blur-sm">
        <div className="px-6 py-5">
          <p className="text-xs text-slate-400">Completed in 2026</p>
          <p className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
            8,900+
          </p>
          <p className="mt-1 text-xs text-slate-400">Background verifications completed</p>
        </div>
        <div className="px-6 py-5 border-l border-slate-700/70 lg:border-l-0">
          <p className="text-xs text-slate-400">Success Record</p>
          <p className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-emerald-400 tabular-nums">
            100%
          </p>
          <p className="mt-1 text-xs text-slate-400">Proven verification assistance</p>
        </div>
        <div className="px-6 py-5">
          <p className="text-xs text-slate-400">Regional Coverage</p>
          <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-white">
            USA & India
          </p>
          <p className="mt-1 text-xs text-slate-400">Trusted by candidates across India</p>
        </div>
        <div className="px-6 py-5 border-l border-slate-700/70 lg:border-l-0">
          <p className="text-xs text-slate-400">Availability</p>
          <p className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-blue-400 tabular-nums">
            24×7
          </p>
          <p className="mt-1 text-xs text-slate-400">Fast, confidential candidate support</p>
        </div>
      </section>

      {/* 6 Interactive 3D Service Cards */}
      <section>
        <div className="mb-8">
          <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
            What We Provide
          </h2>
          <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
            Structured documentation support and verification coordination tailored for OPT, H4 EAD,
            GC EAD, and H1B professionals.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SERVICE_OFFERINGS.map((item) => {
            const Icon = item.icon;
            return (
              <TiltCard3D key={item.number} maxTilt={6} className="p-6 flex flex-col">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-slate-400">{item.number}</span>
                  <Icon className="w-5 h-5 text-blue-400" />
                </div>
                <h3 className="card-3d-depth-sm mt-4 font-display text-lg font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed flex-1">
                  {item.description}
                </p>
              </TiltCard3D>
            );
          })}
        </div>
      </section>

      {/* Why Choose Us & Contact Inquiry Form */}
      <section
        id="service-inquiry-form"
        className="grid lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-5 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
            Why Choose Us
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Your trusted partner for employment verification and H1B documentation readiness.
          </p>
          <dl className="divide-y divide-slate-700/70 border-y border-slate-700/70 text-sm">
            <div className="py-3.5">
              <dt className="font-medium text-white">OPT / H4 EAD / GC EAD Marketing Support</dt>
              <dd className="text-slate-300 mt-0.5">
                Dedicated marketing assistance for full-time and W2 opportunities across the USA.
              </dd>
            </div>
            <div className="py-3.5">
              <dt className="font-medium text-white">Fast, Confidential & Reliable</dt>
              <dd className="text-slate-300 mt-0.5">
                Every verification request and document review stays strictly private.
              </dd>
            </div>
            <div className="py-3.5">
              <dt className="font-medium text-white">Trusted Across India & USA</dt>
              <dd className="text-slate-300 mt-0.5">
                Consistent 24×7 customer support across US and India time zones.
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-[#0d192b]/90 backdrop-blur-sm border border-slate-700/70 p-6 sm:p-8 space-y-5"
          >
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Contact Us for Assistance
              </h3>
              <p className="text-sm text-slate-300 mt-1">
                Submit your inquiry and our verification support team will respond promptly.
              </p>
            </div>

            {error && (
              <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/80 text-sm text-red-200">
                {error}
              </div>
            )}
            {submitSuccess && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-sm text-emerald-200">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Your inquiry has been received. Our team will reach out shortly.</span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="svc-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="svc-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="svc-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  id="svc-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="svc-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Phone / WhatsApp
                </label>
                <input
                  id="svc-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 234-5678"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="svc-visa" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Current Status
                </label>
                <select
                  id="svc-visa"
                  value={visaStatus}
                  onChange={(e) => setVisaStatus(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option>OPT / CPT</option>
                  <option>H4 EAD</option>
                  <option>GC EAD</option>
                  <option>H1B</option>
                  <option>Green Card</option>
                  <option>US Citizen</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="svc-type" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Service Needed *
                </label>
                <select
                  id="svc-type"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {SERVICE_SELECT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="svc-msg" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Details
                </label>
                <textarea
                  id="svc-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your timeline and verification or documentation requirements."
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 rounded-lg transition-colors"
              >
                {submitting ? 'Sending...' : 'Submit Inquiry'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Admin-only inquiries table */}
      {isAdmin && (
        <section className="space-y-4 pt-4 border-t border-slate-700/70">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">
              Submitted Service Inquiries (Admin Only)
            </h2>
            <p className="text-sm text-slate-300">
              Incoming BGV, marketing support, and H1B documentation requests saved in SQLite.
            </p>
          </div>
          {loadingInquiries ? (
            <div className="h-24 rounded-xl bg-slate-800/70 animate-pulse" />
          ) : inquiries.length === 0 ? (
            <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/85 px-6 py-8 text-center text-sm text-slate-300">
              No service inquiries yet.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-700/70 bg-[#0d192b]/90 overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-700/70 text-xs font-medium text-slate-400">
                    <th className="py-3 px-4 whitespace-nowrap">Name</th>
                    <th className="py-3 px-4 whitespace-nowrap">Contact</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 whitespace-nowrap">Service</th>
                    <th className="py-3 px-4">Message</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {inquiries.map((inq) => (
                    <tr key={inq.id} className="hover:bg-slate-800/50">
                      <td className="py-3 px-4 font-medium text-white whitespace-nowrap">
                        {inq.full_name}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                        <div>{inq.email}</div>
                        {inq.phone && <div>{inq.phone}</div>}
                      </td>
                      <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                        {inq.visa_status || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                        {inq.service_type}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300 max-w-xs truncate">
                        {inq.message || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteInquiry(inq.id)}
                          aria-label="Delete inquiry"
                          className="p-1.5 text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
