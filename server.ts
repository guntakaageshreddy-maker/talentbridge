import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Directories for SQLite persistence and resume uploads
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.resolve(process.cwd(), 'data'));
const UPLOAD_DIR = path.resolve(DATA_DIR, 'resumes');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_PATH = path.resolve(DATA_DIR, 'talent.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Initialize SQLite schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL CHECK (role IN ('candidate', 'admin')),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('candidate', 'admin')),
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    candidate_name TEXT NOT NULL,
    candidate_email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    job_title TEXT NOT NULL,
    client_name TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '',
    experience_years REAL NOT NULL DEFAULT 0,
    location TEXT NOT NULL DEFAULT '',
    work_auth TEXT NOT NULL DEFAULT '',
    expected_rate TEXT NOT NULL DEFAULT '',
    availability TEXT NOT NULL DEFAULT 'Immediate',
    summary TEXT NOT NULL DEFAULT '',
    resume_filename TEXT NOT NULL DEFAULT '',
    resume_stored_name TEXT NOT NULL DEFAULT '',
    resume_mime TEXT NOT NULL DEFAULT '',
    resume_size INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Submitted'
      CHECK (status IN ('Submitted', 'Under Review', 'Shortlisted', 'Interviewing', 'Offered', 'Rejected')),
    admin_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bench_candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    title TEXT NOT NULL,
    skills TEXT NOT NULL,
    experience_years REAL NOT NULL DEFAULT 0,
    location TEXT NOT NULL,
    work_mode TEXT NOT NULL DEFAULT 'Hybrid',
    work_auth TEXT NOT NULL DEFAULT 'US Citizen',
    availability TEXT NOT NULL DEFAULT 'Immediate',
    target_rate TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Available'
      CHECK (status IN ('Available', 'Submitted', 'Interviewing', 'On Hold')),
    summary TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    dob TEXT NOT NULL DEFAULT '',
    zip_code TEXT NOT NULL DEFAULT '',
    willing_to_relocate TEXT NOT NULL DEFAULT 'No',
    linkedin_url TEXT NOT NULL DEFAULT '',
    education TEXT NOT NULL DEFAULT '',
    usa_entry_year TEXT NOT NULL DEFAULT '',
    pp_number_old TEXT NOT NULL DEFAULT '',
    pp_number_new TEXT NOT NULL DEFAULT '',
    current_employer TEXT NOT NULL DEFAULT '',
    us_experience_years REAL NOT NULL DEFAULT 0,
    ssn_last5 TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS interviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER REFERENCES submissions(id) ON DELETE SET NULL,
    candidate_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    candidate_name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    client_name TEXT NOT NULL,
    round_name TEXT NOT NULL,
    interview_date TEXT NOT NULL,
    interview_time TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'Video',
    interviewer TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Scheduled'
      CHECK (status IN ('Scheduled', 'Completed', 'Passed', 'Rescheduled', 'Cancelled')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS placements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    candidate_name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    client_name TEXT NOT NULL,
    location TEXT NOT NULL,
    contract_type TEXT NOT NULL DEFAULT 'Contract',
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL DEFAULT 'Ongoing',
    billing_rate TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Active'
      CHECK (status IN ('Active', 'Onboarding', 'Completed')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS service_inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    visa_status TEXT NOT NULL DEFAULT '',
    service_type TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

// Idempotent migration so existing SQLite databases gain new bench candidate detail columns
function ensureBenchColumns() {
  const existingCols = new Set(
    (db.prepare('PRAGMA table_info(bench_candidates)').all() as Array<{ name: string }>).map(
      (col) => col.name
    )
  );
  const additions: Array<[string, string]> = [
    ['dob', "TEXT NOT NULL DEFAULT ''"],
    ['zip_code', "TEXT NOT NULL DEFAULT ''"],
    ['willing_to_relocate', "TEXT NOT NULL DEFAULT 'No'"],
    ['linkedin_url', "TEXT NOT NULL DEFAULT ''"],
    ['education', "TEXT NOT NULL DEFAULT ''"],
    ['usa_entry_year', "TEXT NOT NULL DEFAULT ''"],
    ['pp_number_old', "TEXT NOT NULL DEFAULT ''"],
    ['pp_number_new', "TEXT NOT NULL DEFAULT ''"],
    ['current_employer', "TEXT NOT NULL DEFAULT ''"],
    ['us_experience_years', 'REAL NOT NULL DEFAULT 0'],
    ['ssn_last5', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [col, def] of additions) {
    if (!existingCols.has(col)) {
      db.exec(`ALTER TABLE bench_candidates ADD COLUMN ${col} ${def};`);
    }
  }
}

ensureBenchColumns();

// Seed non-secret reference pipeline records so Bench, Interviews, and Placements look populated on first boot.
// No default user or admin passwords are ever seeded.
function seedReferenceRecords() {
  const now = new Date().toISOString();
  const benchCount = (db.prepare('SELECT COUNT(*) AS c FROM bench_candidates').get() as { c: number }).c;
  if (benchCount === 0) {
    const insertBench = db.prepare(`
      INSERT INTO bench_candidates
      (code, full_name, title, skills, experience_years, location, work_mode, work_auth, availability, target_rate, status, summary, email, phone, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const benchSeed = [
      ['BC-201', 'Ananya Rao', 'Senior Cloud Platform Engineer', 'AWS, Kubernetes, Terraform, Python, Go', 9, 'Austin, TX', 'Remote', 'H1B', 'Immediate', '$95/hr', 'Available', 'Led multi-region EKS platform migrations for financial services workloads and built zero-downtime CI/CD foundations.', 'ananya.rao@talentbridge-example.local', '+1 (512) 555-0142', now],
      ['BC-202', 'David Kowalski', 'Full-Stack TypeScript Architect', 'React, Node.js, PostgreSQL, GraphQL, Docker', 11, 'Chicago, IL', 'Hybrid', 'US Citizen', 'Immediate', '$105/hr', 'Submitted', 'Designed high-throughput B2B SaaS portals and led cross-functional frontend architecture teams across healthcare clients.', 'david.k@talentbridge-example.local', '+1 (312) 555-0188', now],
      ['BC-203', 'Priya Nair', 'Principal Data Engineer', 'Snowflake, dbt, Apache Spark, Python, Airflow', 8, 'Seattle, WA', 'Remote', 'Green Card', '1 Week', '$92/hr', 'Available', 'Built petabyte-scale lakehouse pipelines and governance tooling supporting real-time executive analytics.', 'priya.n@talentbridge-example.local', '+1 (206) 555-0163', now],
      ['BC-204', 'Marcus Holloway', 'Lead Cybersecurity Consultant', 'IAM, Zero Trust, AWS Security, SOC2, SIEM', 10, 'Reston, VA', 'Onsite / Hybrid', 'US Citizen', '2 Weeks', '$115/hr', 'Interviewing', 'Guided enterprise cloud security transformations and automated continuous compliance verification pipelines.', 'marcus.h@talentbridge-example.local', '+1 (703) 555-0194', now],
      ['BC-205', 'Elena Morales', 'Staff Machine Learning Engineer', 'PyTorch, MLOps, FastAPI, Azure ML, SQL', 7, 'New York, NY', 'Hybrid', 'US Citizen', 'Immediate', '$110/hr', 'Available', 'Deployed production ranking and document-extraction models with automated drift monitoring and cost controls.', 'elena.m@talentbridge-example.local', '+1 (212) 555-0127', now],
      ['BC-206', 'Rohan Kulkarni', 'Salesforce Solutions Architect', 'Apex, LWC, Integration, Data Cloud, CPQ', 9, 'Dallas, TX', 'Remote', 'Green Card', 'Immediate', '$98/hr', 'On Hold', 'Delivered enterprise Quote-to-Cash transformations across telecom and manufacturing organizations.', 'rohan.k@talentbridge-example.local', '+1 (214) 555-0175', now],
    ];
    for (const row of benchSeed) {
      insertBench.run(...row);
    }
  }

  const interviewCount = (db.prepare('SELECT COUNT(*) AS c FROM interviews').get() as { c: number }).c;
  if (interviewCount === 0) {
    const insertInterview = db.prepare(`
      INSERT INTO interviews
      (submission_id, candidate_user_id, candidate_name, role_title, client_name, round_name, interview_date, interview_time, format, interviewer, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const interviewSeed = [
      [null, null, 'Marcus Holloway', 'Lead Cybersecurity Consultant', 'Northstar Financial', 'Technical Architecture Panel', '2026-12-29', '10:30 AM EST', 'Technical Panel', 'VP Security Engineering', 'Scheduled', 'Focus on zero-trust federation and SOC2 automation.', now],
      [null, null, 'David Kowalski', 'Full-Stack TypeScript Architect', 'Harbor Health Systems', 'Hiring Manager Review', '2026-12-30', '02:00 PM EST', 'Video', 'Director of Engineering', 'Scheduled', 'System design walkthrough for patient scheduling portal.', now],
      [null, null, 'Ananya Rao', 'Senior Cloud Platform Engineer', 'Crestline Logistics', 'Initial Technical Screen', '2026-12-22', '11:00 AM EST', 'Phone Screen', 'Staff SRE Lead', 'Passed', 'Strong Terraform and EKS disaster recovery depth.', now],
      [null, null, 'Priya Nair', 'Principal Data Engineer', 'Meridian Retail Group', 'Live SQL & dbt Session', '2026-12-20', '03:30 PM EST', 'Video', 'Head of Data Platform', 'Completed', 'Feedback pending from analytics stakeholder.', now],
    ];
    for (const row of interviewSeed) {
      insertInterview.run(...row);
    }
  }

  const placementCount = (db.prepare('SELECT COUNT(*) AS c FROM placements').get() as { c: number }).c;
  if (placementCount === 0) {
    const insertPlacement = db.prepare(`
      INSERT INTO placements
      (code, candidate_name, role_title, client_name, location, contract_type, start_date, end_date, billing_rate, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const placementSeed = [
      ['PL-401', 'Hannah Abbott', 'DevOps Reliability Lead', 'Summit Cloud Corp', 'Denver, CO (Remote)', 'Contract', '2026-10-05', '2027-04-05', '$118/hr', 'Active', 'Extended after successful Kubernetes cost optimization milestone.', now],
      ['PL-402', 'Vikram Sethi', 'SAP S/4HANA Functional Lead', 'Atlas Manufacturing', 'Detroit, MI (Hybrid)', 'Contract-to-Hire', '2026-09-14', '2027-03-14', '$132/hr', 'Active', 'Leading plant rollout phase two across three Midwest sites.', now],
      ['PL-403', 'Claire Bennett', 'Senior Product Designer', 'Beacon FinTech', 'Boston, MA (Hybrid)', 'Full-Time', '2026-11-02', 'Permanent', '$165k/yr', 'Active', '90-day retention checkpoint scheduled.', now],
      ['PL-404', 'Omar Farooq', 'Java Microservices Engineer', 'Riverfront Bank', 'Charlotte, NC (Onsite)', 'Contract', '2027-01-04', '2027-07-04', '$102/hr', 'Onboarding', 'Background verification cleared; equipment dispatched.', now],
      ['PL-405', 'Sophia Lin', 'QA Automation Architect', 'Redwood BioLabs', 'San Diego, CA (Remote)', 'Contract', '2026-03-01', '2026-11-30', '$96/hr', 'Completed', 'Completed Playwright regression framework delivery ahead of schedule.', now],
    ];
    for (const row of placementSeed) {
      insertPlacement.run(...row);
    }
  }
}

seedReferenceRecords();

// Password hashing helpers (scrypt + random salt + timingSafeEqual)
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function safeStringEqual(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createSession(userId: number, role: 'candidate' | 'admin', email: string, fullName: string): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const now = Date.now();
  const expiresAt = now + 24 * 60 * 60 * 1000;
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, role, email, full_name, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(tokenHash, userId, role, email, fullName, expiresAt, new Date(now).toISOString());
  return { token, expiresAt };
}

interface AuthUser {
  id: number;
  role: 'candidate' | 'admin';
  email: string;
  fullName: string;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function getBearerUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const rawToken = header.slice('Bearer '.length).trim();
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare('SELECT user_id, role, email, full_name, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: number; role: 'candidate' | 'admin'; email: string; full_name: string; expires_at: number } | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    id: row.user_id,
    role: row.role,
    email: row.email,
    fullName: row.full_name,
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = getBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = getBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  req.user = user;
  next();
}

function getAdminEnvConfig(): { configured: boolean; email: string; password: string } {
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  const email = (process.env.ADMIN_EMAIL || 'admin@talentbridge.local').trim().toLowerCase();
  return { configured: password.length > 0, email, password };
}

function hasClaimedAdminInDb(): boolean {
  const row = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  return Boolean(row);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200;
}

function cleanText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeDownloadFilename(name: string): string {
  const base = path.basename(name || 'resume.pdf').replace(/[^\w.\- ()]/g, '_');
  return base.slice(0, 120) || 'resume.pdf';
}

function generateCode(prefix: 'SUB' | 'BC' | 'PL'): string {
  const row =
    prefix === 'SUB'
      ? (db.prepare('SELECT MAX(id) AS maxId FROM submissions').get() as { maxId: number | null })
      : prefix === 'BC'
      ? (db.prepare('SELECT MAX(id) AS maxId FROM bench_candidates').get() as { maxId: number | null })
      : (db.prepare('SELECT MAX(id) AS maxId FROM placements').get() as { maxId: number | null });
  const offset = prefix === 'SUB' ? 1001 : prefix === 'BC' ? 201 : 401;
  const nextNum = (row.maxId || 0) + offset;
  return `${prefix}-${nextNum}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

// Validate resume buffer signature to block spoofed executable/script uploads
const ALLOWED_EXTENSIONS = new Map<string, string>([
  ['.pdf', 'application/pdf'],
  ['.doc', 'application/msword'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.txt', 'text/plain'],
]);

function validateResumeSignature(ext: string, buf: Buffer): boolean {
  if (buf.length === 0) return false;
  if (ext === '.pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  }
  if (ext === '.doc') {
    return (
      buf.length >= 4 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0
    );
  }
  if (ext === '.txt') {
    // Reject binary null bytes
    return !buf.subarray(0, Math.min(buf.length, 4096)).includes(0x00);
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 1,
  },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public aggregate stats for Home page (no PII leaked)
app.get('/api/stats/public', (_req, res) => {
  const benchCount = (db.prepare("SELECT COUNT(*) AS c FROM bench_candidates WHERE status = 'Available'").get() as { c: number }).c;
  const totalBench = (db.prepare('SELECT COUNT(*) AS c FROM bench_candidates').get() as { c: number }).c;
  const activeSubmissions = (db.prepare("SELECT COUNT(*) AS c FROM submissions WHERE status IN ('Submitted', 'Under Review', 'Shortlisted', 'Interviewing', 'Offered')").get() as { c: number }).c;
  const upcomingInterviews = (db.prepare("SELECT COUNT(*) AS c FROM interviews WHERE status = 'Scheduled'").get() as { c: number }).c;
  const totalPlacements = (db.prepare('SELECT COUNT(*) AS c FROM placements').get() as { c: number }).c;
  const activeContracts = (db.prepare("SELECT COUNT(*) AS c FROM placements WHERE status IN ('Active', 'Onboarding')").get() as { c: number }).c;
  res.json({
    availableBench: benchCount,
    totalBench,
    activeSubmissions,
    upcomingInterviews,
    totalPlacements,
    activeContracts,
  });
});

// --- AUTH ROUTES ---

app.get('/api/auth/admin/status', (_req, res) => {
  const envCfg = getAdminEnvConfig();
  const dbAdmin = hasClaimedAdminInDb();
  res.json({
    envConfigured: envCfg.configured,
    needsSetup: !envCfg.configured && !dbAdmin,
    adminEmailHint: envCfg.configured ? envCfg.email : null,
  });
});

app.get('/api/auth/me', (req: AuthedRequest, res) => {
  const user = getBearerUser(req);
  if (!user) {
    res.json({ user: null });
    return;
  }
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const rawToken = header.slice('Bearer '.length).trim();
    if (rawToken) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
    }
  }
  res.json({ ok: true });
});

// Candidate registration
app.post('/api/auth/register', (req, res) => {
  const fullName = cleanText(req.body?.fullName, 120);
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const phone = cleanText(req.body?.phone, 40);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const envCfg = getAdminEnvConfig();
  if (envCfg.configured && email === envCfg.email) {
    res.status(409).json({ error: 'This email address is already reserved.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO users (full_name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, 'candidate', ?, ?)"
    )
    .run(fullName, email, phone, passwordHash, now);

  const userId = Number(info.lastInsertRowid);
  const { token, expiresAt } = createSession(userId, 'candidate', email, fullName);
  res.status(201).json({
    token,
    expiresAt,
    user: { id: userId, fullName, email, role: 'candidate' },
  });
});

// One-time first-run admin setup (locks once claimed or when ADMIN_PASSWORD env var is set)
app.post('/api/auth/admin/setup', (req, res) => {
  const envCfg = getAdminEnvConfig();
  if (envCfg.configured) {
    res.status(409).json({ error: 'Admin credentials are managed by server environment configuration.' });
    return;
  }
  if (hasClaimedAdminInDb()) {
    res.status(409).json({ error: 'An admin account has already been set up. Please sign in.' });
    return;
  }

  const fullName = cleanText(req.body?.fullName, 120) || 'Admin';
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid admin email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'That email is already registered as a candidate account. Please use a separate admin email.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO users (full_name, email, phone, role, password_hash, created_at) VALUES (?, ?, '', 'admin', ?, ?)"
    )
    .run(fullName, email, passwordHash, now);

  const userId = Number(info.lastInsertRowid);
  const { token, expiresAt } = createSession(userId, 'admin', email, fullName);
  res.status(201).json({
    token,
    expiresAt,
    user: { id: userId, fullName, email, role: 'admin' },
  });
});

// Unified login (candidate or admin)
app.post('/api/auth/login', (req, res) => {
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const requestedMode = req.body?.mode === 'admin' ? 'admin' : 'candidate';

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const envCfg = getAdminEnvConfig();

  // Environment-configured admin always takes precedence
  if (envCfg.configured && email === envCfg.email) {
    if (!safeStringEqual(password, envCfg.password)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const { token, expiresAt } = createSession(0, 'admin', envCfg.email, 'Administrator');
    res.json({
      token,
      expiresAt,
      user: { id: 0, fullName: 'Administrator', email: envCfg.email, role: 'admin' },
    });
    return;
  }

  const user = db
    .prepare('SELECT id, full_name, email, role, password_hash FROM users WHERE email = ?')
    .get(email) as { id: number; full_name: string; email: string; role: 'candidate' | 'admin'; password_hash: string } | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (requestedMode === 'admin' && user.role !== 'admin') {
    res.status(403).json({ error: 'This account does not have administrator privileges.' });
    return;
  }

  // If ADMIN_PASSWORD env var is set, disallow DB fallback admin login
  if (envCfg.configured && user.role === 'admin') {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const { token, expiresAt } = createSession(user.id, user.role, user.email, user.full_name);
  res.json({
    token,
    expiresAt,
    user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role },
  });
});

// --- SUBMISSIONS & RESUME ROUTES ---

app.get('/api/submissions', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.role === 'admin') {
    const rows = db
      .prepare('SELECT * FROM submissions ORDER BY datetime(created_at) DESC, id DESC')
      .all();
    res.json({ submissions: rows });
    return;
  }
  const rows = db
    .prepare(
      `SELECT id, code, user_id, candidate_name, candidate_email, phone, job_title, client_name,
              skills, experience_years, location, work_auth, expected_rate, availability, summary,
              resume_filename, resume_stored_name, resume_mime, resume_size, status,
              '' AS admin_notes, created_at, updated_at
       FROM submissions
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC, id DESC`
    )
    .all(user.id);
  res.json({ submissions: rows });
});

app.post('/api/submissions', requireAuth, (req: AuthedRequest, res) => {
  upload.single('resume')(req, res, (uploadErr: unknown) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Resume file must be 5 MB or smaller.' });
        return;
      }
      res.status(400).json({ error: 'Failed to process uploaded resume.' });
      return;
    }

    const user = req.user!;
    const isAdmin = user.role === 'admin';

    const candidateName = isAdmin
      ? cleanText(req.body?.candidateName, 120)
      : user.fullName;
    const candidateEmail = isAdmin
      ? cleanText(req.body?.candidateEmail, 200).toLowerCase()
      : user.email;
    const phone = cleanText(req.body?.phone, 40);
    const jobTitle = cleanText(req.body?.jobTitle, 140);
    const clientName = isAdmin ? cleanText(req.body?.clientName, 140) : '';
    const skills = cleanText(req.body?.skills, 400);
    const experienceYears = Math.max(0, Math.min(50, Number(req.body?.experienceYears) || 0));
    const location = cleanText(req.body?.location, 120);
    const workAuth = cleanText(req.body?.workAuth, 80);
    const expectedRate = cleanText(req.body?.expectedRate, 60);
    const availability = cleanText(req.body?.availability, 60) || 'Immediate';
    const summary = cleanText(req.body?.summary, 1500);
    const allowedStatuses = new Set(['Submitted', 'Under Review', 'Shortlisted', 'Interviewing', 'Offered', 'Rejected']);
    const rawStatus = cleanText(req.body?.status, 40);
    const status = isAdmin && allowedStatuses.has(rawStatus) ? rawStatus : 'Submitted';
    const adminNotes = isAdmin ? cleanText(req.body?.adminNotes, 1000) : '';

    if (!candidateName || !jobTitle) {
      res.status(400).json({ error: 'Candidate name and target role are required.' });
      return;
    }
    if (!isValidEmail(candidateEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    let resumeFilename = '';
    let resumeStoredName = '';
    let resumeMime = '';
    let resumeSize = 0;

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      const canonicalMime = ALLOWED_EXTENSIONS.get(ext);
      if (!canonicalMime) {
        res.status(400).json({ error: 'Only PDF, DOC, DOCX, or TXT resume files are accepted.' });
        return;
      }
      if (!validateResumeSignature(ext, req.file.buffer)) {
        res.status(400).json({ error: 'The uploaded file content does not match its extension.' });
        return;
      }
      resumeStoredName = `${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, resumeStoredName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      fs.writeFileSync(targetPath, req.file.buffer);
      resumeFilename = sanitizeDownloadFilename(req.file.originalname);
      resumeMime = canonicalMime;
      resumeSize = req.file.size;
    } else if (!isAdmin) {
      res.status(400).json({ error: 'Please attach your resume file (PDF, DOC, DOCX, or TXT).' });
      return;
    }

    const code = generateCode('SUB');
    const now = new Date().toISOString();
    const ownerUserId = isAdmin ? null : user.id;

    const info = db
      .prepare(`
        INSERT INTO submissions
        (code, user_id, candidate_name, candidate_email, phone, job_title, client_name, skills, experience_years, location, work_auth, expected_rate, availability, summary, resume_filename, resume_stored_name, resume_mime, resume_size, status, admin_notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        code,
        ownerUserId,
        candidateName,
        candidateEmail,
        phone,
        jobTitle,
        clientName,
        skills,
        experienceYears,
        location,
        workAuth,
        expectedRate,
        availability,
        summary,
        resumeFilename,
        resumeStoredName,
        resumeMime,
        resumeSize,
        status,
        adminNotes,
        now,
        now
      );

    const created = db.prepare('SELECT * FROM submissions WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json({ submission: created });
  });
});

// Secure authenticated resume download (admin or owning candidate only)
app.get('/api/submissions/:id/resume', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid submission ID.' });
    return;
  }
  const row = db
    .prepare('SELECT user_id, resume_filename, resume_stored_name, resume_mime FROM submissions WHERE id = ?')
    .get(id) as { user_id: number | null; resume_filename: string; resume_stored_name: string; resume_mime: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && row.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You do not have permission to access this resume.' });
    return;
  }
  if (!row.resume_stored_name) {
    res.status(404).json({ error: 'No resume file attached to this submission.' });
    return;
  }

  const safeStored = path.basename(row.resume_stored_name);
  const filePath = path.resolve(UPLOAD_DIR, safeStored);
  if (!filePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Resume file is unavailable.' });
    return;
  }

  const downloadName = sanitizeDownloadFilename(row.resume_filename || safeStored);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', row.resume_mime || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
  fs.createReadStream(filePath).pipe(res);
});

app.patch('/api/submissions/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid submission ID.' });
    return;
  }
  const existing = db.prepare('SELECT id, status, client_name, admin_notes FROM submissions WHERE id = ?').get(id) as
    | { id: number; status: string; client_name: string; admin_notes: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }

  const allowedStatuses = new Set(['Submitted', 'Under Review', 'Shortlisted', 'Interviewing', 'Offered', 'Rejected']);
  const nextStatus = typeof req.body?.status === 'string' && allowedStatuses.has(req.body.status) ? req.body.status : existing.status;
  const nextClient = req.body?.clientName !== undefined ? cleanText(req.body.clientName, 140) : existing.client_name;
  const nextNotes = req.body?.adminNotes !== undefined ? cleanText(req.body.adminNotes, 1000) : existing.admin_notes;

  db.prepare('UPDATE submissions SET status = ?, client_name = ?, admin_notes = ?, updated_at = ? WHERE id = ?').run(
    nextStatus,
    nextClient,
    nextNotes,
    new Date().toISOString(),
    id
  );

  const updated = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
  res.json({ submission: updated });
});

app.delete('/api/submissions/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid submission ID.' });
    return;
  }
  const row = db.prepare('SELECT resume_stored_name FROM submissions WHERE id = ?').get(id) as
    | { resume_stored_name: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  if (row.resume_stored_name) {
    const filePath = path.resolve(UPLOAD_DIR, path.basename(row.resume_stored_name));
    if (filePath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  db.prepare('DELETE FROM submissions WHERE id = ?').run(id);
  res.json({ ok: true });
});

// --- BENCH CANDIDATES ROUTES ---

app.get('/api/bench', (req, res) => {
  const user = getBearerUser(req);
  const isAdmin = user?.role === 'admin';
  const rows = db
    .prepare('SELECT * FROM bench_candidates ORDER BY id DESC')
    .all() as Array<Record<string, unknown>>;

  const result = rows.map((row) =>
    isAdmin
      ? row
      : {
          id: row.id,
          code: row.code,
          title: row.title,
          skills: row.skills,
          experience_years: row.experience_years,
          location: row.location,
          work_mode: row.work_mode,
          work_auth: row.work_auth,
          availability: row.availability,
          status: row.status,
          summary: row.summary,
          created_at: row.created_at,
        }
  );
  res.json({ candidates: result });
});

function isSafeHttpUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateBenchPayload(body: Record<string, unknown>, isCreate: boolean): { error?: string; values?: Record<string, string | number> } {
  const fullName = cleanText(body?.fullName, 140);
  const title = cleanText(body?.title, 140);
  const skills = cleanText(body?.skills, 400);
  const location = cleanText(body?.location, 120);
  const workMode = cleanText(body?.workMode, 40) || 'Hybrid';
  const workAuth = cleanText(body?.workAuth, 80) || 'US Citizen';
  const availability = cleanText(body?.availability, 60) || 'Immediate';
  const targetRate = cleanText(body?.targetRate, 80);
  const allowedStatus = new Set(['Available', 'Submitted', 'Interviewing', 'On Hold']);
  const status = typeof body?.status === 'string' && allowedStatus.has(body.status) ? body.status : 'Available';
  const summary = cleanText(body?.summary, 1200);
  const email = cleanText(body?.email, 200).toLowerCase();
  const phone = cleanText(body?.phone, 40);
  const dob = cleanText(body?.dob, 20);
  const zipCode = cleanText(body?.zipCode, 20);
  const willingToRelocate = body?.willingToRelocate === 'Yes' ? 'Yes' : 'No';
  const linkedinUrl = cleanText(body?.linkedinUrl, 300);
  const education = cleanText(body?.education, 200);
  const usaEntryYear = cleanText(body?.usaEntryYear, 10);
  const ppNumberOld = cleanText(body?.ppNumberOld, 60);
  const ppNumberNew = cleanText(body?.ppNumberNew, 60);
  const currentEmployer = cleanText(body?.currentEmployer, 160);
  const experienceYears = Math.max(0, Math.min(50, Number(body?.experienceYears) || 0));
  const usExperienceYears = Math.max(0, Math.min(50, Number(body?.usExperienceYears) || 0));
  const ssnLast5 = cleanText(body?.ssnLast5, 10);

  if (isCreate && !fullName) {
    return { error: 'Full Legal Name is required.' };
  }
  if (isCreate && !location) {
    return { error: 'Current Location (City, State) is required.' };
  }
  if (email && !isValidEmail(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (dob && !/^\d{2}\.\d{2}\.\d{2}$/.test(dob)) {
    return { error: 'DOB must follow MM.DD.YY format (for example, 04.18.92).' };
  }
  if (linkedinUrl && !isSafeHttpUrl(linkedinUrl)) {
    return { error: 'LinkedIn URL must start with https:// or http://.' };
  }
  if (usaEntryYear && !/^(19|20)\d{2}$/.test(usaEntryYear)) {
    return { error: 'USA Entry Year must be a 4-digit year (for example, 2018).' };
  }
  if (ssnLast5 && !/^\d{5}$/.test(ssnLast5)) {
    return { error: 'SSN (last 5 digits) must contain exactly 5 digits.' };
  }

  return {
    values: {
      full_name: fullName,
      title: title || 'IT Consultant',
      skills: skills || 'General IT',
      experience_years: experienceYears,
      location,
      work_mode: workMode,
      work_auth: workAuth,
      availability,
      target_rate: targetRate,
      status,
      summary,
      email,
      phone,
      dob,
      zip_code: zipCode,
      willing_to_relocate: willingToRelocate,
      linkedin_url: linkedinUrl,
      education,
      usa_entry_year: usaEntryYear,
      pp_number_old: ppNumberOld,
      pp_number_new: ppNumberNew,
      current_employer: currentEmployer,
      us_experience_years: usExperienceYears,
      ssn_last5: ssnLast5,
    },
  };
}

app.post('/api/bench', requireAdmin, (req, res) => {
  const parsed = validateBenchPayload((req.body || {}) as Record<string, unknown>, true);
  if (parsed.error || !parsed.values) {
    res.status(400).json({ error: parsed.error || 'Invalid candidate details.' });
    return;
  }
  const v = parsed.values;
  const code = generateCode('BC');
  const info = db
    .prepare(`
      INSERT INTO bench_candidates
      (code, full_name, title, skills, experience_years, location, work_mode, work_auth, availability, target_rate, status, summary, email, phone, dob, zip_code, willing_to_relocate, linkedin_url, education, usa_entry_year, pp_number_old, pp_number_new, current_employer, us_experience_years, ssn_last5, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      code,
      v.full_name,
      v.title,
      v.skills,
      v.experience_years,
      v.location,
      v.work_mode,
      v.work_auth,
      v.availability,
      v.target_rate,
      v.status,
      v.summary,
      v.email,
      v.phone,
      v.dob,
      v.zip_code,
      v.willing_to_relocate,
      v.linkedin_url,
      v.education,
      v.usa_entry_year,
      v.pp_number_old,
      v.pp_number_new,
      v.current_employer,
      v.us_experience_years,
      v.ssn_last5,
      new Date().toISOString()
    );

  const candidate = db.prepare('SELECT * FROM bench_candidates WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ candidate });
});

app.patch('/api/bench/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid candidate ID.' });
    return;
  }
  const existing = db.prepare('SELECT * FROM bench_candidates WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Bench candidate not found.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  // Merge quick status updates or full 18-field edits safely
  const mergedInput: Record<string, unknown> = {
    fullName: body.fullName !== undefined ? body.fullName : existing.full_name,
    title: body.title !== undefined ? body.title : existing.title,
    skills: body.skills !== undefined ? body.skills : existing.skills,
    experienceYears: body.experienceYears !== undefined ? body.experienceYears : existing.experience_years,
    location: body.location !== undefined ? body.location : existing.location,
    workMode: body.workMode !== undefined ? body.workMode : existing.work_mode,
    workAuth: body.workAuth !== undefined ? body.workAuth : existing.work_auth,
    availability: body.availability !== undefined ? body.availability : existing.availability,
    targetRate: body.targetRate !== undefined ? body.targetRate : existing.target_rate,
    status: body.status !== undefined ? body.status : existing.status,
    summary: body.summary !== undefined ? body.summary : existing.summary,
    email: body.email !== undefined ? body.email : existing.email,
    phone: body.phone !== undefined ? body.phone : existing.phone,
    dob: body.dob !== undefined ? body.dob : existing.dob,
    zipCode: body.zipCode !== undefined ? body.zipCode : existing.zip_code,
    willingToRelocate: body.willingToRelocate !== undefined ? body.willingToRelocate : existing.willing_to_relocate,
    linkedinUrl: body.linkedinUrl !== undefined ? body.linkedinUrl : existing.linkedin_url,
    education: body.education !== undefined ? body.education : existing.education,
    usaEntryYear: body.usaEntryYear !== undefined ? body.usaEntryYear : existing.usa_entry_year,
    ppNumberOld: body.ppNumberOld !== undefined ? body.ppNumberOld : existing.pp_number_old,
    ppNumberNew: body.ppNumberNew !== undefined ? body.ppNumberNew : existing.pp_number_new,
    currentEmployer: body.currentEmployer !== undefined ? body.currentEmployer : existing.current_employer,
    usExperienceYears: body.usExperienceYears !== undefined ? body.usExperienceYears : existing.us_experience_years,
    ssnLast5: body.ssnLast5 !== undefined ? body.ssnLast5 : existing.ssn_last5,
  };

  const parsed = validateBenchPayload(mergedInput, false);
  if (parsed.error || !parsed.values) {
    res.status(400).json({ error: parsed.error || 'Invalid candidate details.' });
    return;
  }
  const v = parsed.values;

  db.prepare(`
    UPDATE bench_candidates
    SET full_name = ?, title = ?, skills = ?, experience_years = ?, location = ?, work_mode = ?, work_auth = ?, availability = ?, target_rate = ?, status = ?, summary = ?, email = ?, phone = ?, dob = ?, zip_code = ?, willing_to_relocate = ?, linkedin_url = ?, education = ?, usa_entry_year = ?, pp_number_old = ?, pp_number_new = ?, current_employer = ?, us_experience_years = ?, ssn_last5 = ?
    WHERE id = ?
  `).run(
    v.full_name,
    v.title,
    v.skills,
    v.experience_years,
    v.location,
    v.work_mode,
    v.work_auth,
    v.availability,
    v.target_rate,
    v.status,
    v.summary,
    v.email,
    v.phone,
    v.dob,
    v.zip_code,
    v.willing_to_relocate,
    v.linkedin_url,
    v.education,
    v.usa_entry_year,
    v.pp_number_old,
    v.pp_number_new,
    v.current_employer,
    v.us_experience_years,
    v.ssn_last5,
    id
  );
  const candidate = db.prepare('SELECT * FROM bench_candidates WHERE id = ?').get(id);
  res.json({ candidate });
});

app.delete('/api/bench/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM bench_candidates WHERE id = ?').run(id);
  res.json({ ok: true });
});

// --- INTERVIEWS ROUTES ---

app.get('/api/interviews', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.role === 'admin') {
    const rows = db.prepare('SELECT * FROM interviews ORDER BY interview_date DESC, id DESC').all();
    res.json({ interviews: rows });
    return;
  }
  const rows = db
    .prepare('SELECT * FROM interviews WHERE candidate_user_id = ? ORDER BY interview_date DESC, id DESC')
    .all(user.id);
  res.json({ interviews: rows });
});

app.post('/api/interviews', requireAdmin, (req, res) => {
  const submissionIdRaw = req.body?.submissionId ? Number(req.body.submissionId) : null;
  let candidateUserId: number | null = null;
  if (submissionIdRaw && Number.isInteger(submissionIdRaw)) {
    const sub = db.prepare('SELECT user_id FROM submissions WHERE id = ?').get(submissionIdRaw) as { user_id: number | null } | undefined;
    if (sub?.user_id) candidateUserId = sub.user_id;
  }

  const candidateName = cleanText(req.body?.candidateName, 120);
  const roleTitle = cleanText(req.body?.roleTitle, 140);
  const clientName = cleanText(req.body?.clientName, 140);
  const roundName = cleanText(req.body?.roundName, 100);
  const interviewDate = cleanText(req.body?.interviewDate, 30);
  const interviewTime = cleanText(req.body?.interviewTime, 40);
  const format = cleanText(req.body?.format, 60) || 'Video';
  const interviewer = cleanText(req.body?.interviewer, 120);
  const allowedStatus = new Set(['Scheduled', 'Completed', 'Passed', 'Rescheduled', 'Cancelled']);
  const status = allowedStatus.has(req.body?.status) ? req.body.status : 'Scheduled';
  const notes = cleanText(req.body?.notes, 1000);

  if (!candidateName || !roleTitle || !clientName || !roundName || !interviewDate || !interviewTime) {
    res.status(400).json({ error: 'Candidate, role, client, round, date, and time are required.' });
    return;
  }

  const info = db
    .prepare(`
      INSERT INTO interviews
      (submission_id, candidate_user_id, candidate_name, role_title, client_name, round_name, interview_date, interview_time, format, interviewer, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(submissionIdRaw, candidateUserId, candidateName, roleTitle, clientName, roundName, interviewDate, interviewTime, format, interviewer, status, notes, new Date().toISOString());

  const interview = db.prepare('SELECT * FROM interviews WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ interview });
});

app.patch('/api/interviews/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM interviews WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Interview not found.' });
    return;
  }
  const allowedStatus = new Set(['Scheduled', 'Completed', 'Passed', 'Rescheduled', 'Cancelled']);
  const nextStatus = allowedStatus.has(req.body?.status) ? req.body.status : String(existing.status);
  const nextNotes = req.body?.notes !== undefined ? cleanText(req.body.notes, 1000) : String(existing.notes);

  db.prepare('UPDATE interviews SET status = ?, notes = ? WHERE id = ?').run(nextStatus, nextNotes, id);
  const interview = db.prepare('SELECT * FROM interviews WHERE id = ?').get(id);
  res.json({ interview });
});

app.delete('/api/interviews/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM interviews WHERE id = ?').run(id);
  res.json({ ok: true });
});

// --- PLACEMENTS ROUTES ---

app.get('/api/placements', (req, res) => {
  const user = getBearerUser(req);
  const isAdmin = user?.role === 'admin';
  const rows = db.prepare('SELECT * FROM placements ORDER BY start_date DESC, id DESC').all() as Array<Record<string, unknown>>;

  const result = rows.map((row) =>
    isAdmin
      ? row
      : {
          id: row.id,
          code: row.code,
          role_title: row.role_title,
          client_name: row.client_name,
          location: row.location,
          contract_type: row.contract_type,
          start_date: row.start_date,
          end_date: row.end_date,
          status: row.status,
        }
  );
  res.json({ placements: result });
});

app.post('/api/placements', requireAdmin, (req, res) => {
  const candidateName = cleanText(req.body?.candidateName, 120);
  const roleTitle = cleanText(req.body?.roleTitle, 140);
  const clientName = cleanText(req.body?.clientName, 140);
  const location = cleanText(req.body?.location, 120);
  const contractType = cleanText(req.body?.contractType, 60) || 'Contract';
  const startDate = cleanText(req.body?.startDate, 30);
  const endDate = cleanText(req.body?.endDate, 30) || 'Ongoing';
  const billingRate = cleanText(req.body?.billingRate, 60);
  const allowedStatus = new Set(['Active', 'Onboarding', 'Completed']);
  const status = allowedStatus.has(req.body?.status) ? req.body.status : 'Onboarding';
  const notes = cleanText(req.body?.notes, 1000);

  if (!candidateName || !roleTitle || !clientName || !location || !startDate) {
    res.status(400).json({ error: 'Candidate, role, client, location, and start date are required.' });
    return;
  }

  const code = generateCode('PL');
  const info = db
    .prepare(`
      INSERT INTO placements
      (code, candidate_name, role_title, client_name, location, contract_type, start_date, end_date, billing_rate, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(code, candidateName, roleTitle, clientName, location, contractType, startDate, endDate, billingRate, status, notes, new Date().toISOString());

  const placement = db.prepare('SELECT * FROM placements WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ placement });
});

app.patch('/api/placements/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM placements WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Placement not found.' });
    return;
  }
  const allowedStatus = new Set(['Active', 'Onboarding', 'Completed']);
  const nextStatus = allowedStatus.has(req.body?.status) ? req.body.status : String(existing.status);
  const nextNotes = req.body?.notes !== undefined ? cleanText(req.body.notes, 1000) : String(existing.notes);

  db.prepare('UPDATE placements SET status = ?, notes = ? WHERE id = ?').run(nextStatus, nextNotes, id);
  const placement = db.prepare('SELECT * FROM placements WHERE id = ?').get(id);
  res.json({ placement });
});

app.delete('/api/placements/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM placements WHERE id = ?').run(id);
  res.json({ ok: true });
});

// --- SERVICES INQUIRIES ROUTES ---

app.post('/api/services/inquiries', (req, res) => {
  const fullName = cleanText(req.body?.fullName, 120);
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const phone = cleanText(req.body?.phone, 40);
  const visaStatus = cleanText(req.body?.visaStatus, 60);
  const serviceType = cleanText(req.body?.serviceType, 120);
  const message = cleanText(req.body?.message, 1200);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!serviceType) {
    res.status(400).json({ error: 'Please select a service.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO service_inquiries (full_name, email, phone, visa_status, service_type, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(fullName, email, phone, visaStatus, serviceType, message, new Date().toISOString());

  const inquiry = db.prepare('SELECT * FROM service_inquiries WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ inquiry });
});

app.get('/api/services/inquiries', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM service_inquiries ORDER BY datetime(created_at) DESC, id DESC').all();
  res.json({ inquiries: rows });
});

app.delete('/api/services/inquiries/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM service_inquiries WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Unknown API route handler
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

// Mount Vite middleware in development or static dist in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
