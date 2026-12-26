export type UserRole = 'candidate' | 'admin';

export type NavTab = 'home' | 'submissions' | 'bench' | 'interviews' | 'placements' | 'services';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface AdminAuthStatus {
  envConfigured: boolean;
  needsSetup: boolean;
  adminEmailHint: string | null;
}

export interface PublicStats {
  availableBench: number;
  totalBench: number;
  activeSubmissions: number;
  upcomingInterviews: number;
  totalPlacements: number;
  activeContracts: number;
}

export type SubmissionStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interviewing'
  | 'Offered'
  | 'Rejected';

export interface Submission {
  id: number;
  code: string;
  user_id: number | null;
  candidate_name: string;
  candidate_email: string;
  phone: string;
  job_title: string;
  client_name: string;
  skills: string;
  experience_years: number;
  location: string;
  work_auth: string;
  expected_rate: string;
  availability: string;
  summary: string;
  resume_filename: string;
  resume_stored_name: string;
  resume_mime: string;
  resume_size: number;
  status: SubmissionStatus;
  admin_notes: string;
  created_at: string;
  updated_at: string;
}

export type BenchStatus = 'Available' | 'Submitted' | 'Interviewing' | 'On Hold';

export interface BenchCandidate {
  id: number;
  code: string;
  full_name?: string;
  title: string;
  skills: string;
  experience_years: number;
  us_experience_years?: number;
  location: string;
  zip_code?: string;
  work_mode: string;
  work_auth: string;
  availability: string;
  willing_to_relocate?: string;
  target_rate?: string;
  status: BenchStatus;
  summary: string;
  email?: string;
  phone?: string;
  dob?: string;
  linkedin_url?: string;
  education?: string;
  usa_entry_year?: string;
  pp_number_old?: string;
  pp_number_new?: string;
  current_employer?: string;
  ssn_last5?: string;
  created_at: string;
}

export type InterviewStatus = 'Scheduled' | 'Completed' | 'Passed' | 'Rescheduled' | 'Cancelled';

export interface Interview {
  id: number;
  submission_id: number | null;
  candidate_user_id: number | null;
  candidate_name: string;
  role_title: string;
  client_name: string;
  round_name: string;
  interview_date: string;
  interview_time: string;
  format: string;
  interviewer: string;
  status: InterviewStatus;
  notes: string;
  created_at: string;
}

export type PlacementStatus = 'Active' | 'Onboarding' | 'Completed';

export interface Placement {
  id: number;
  code: string;
  candidate_name?: string;
  role_title: string;
  client_name: string;
  location: string;
  contract_type: string;
  start_date: string;
  end_date: string;
  billing_rate?: string;
  status: PlacementStatus;
  notes?: string;
  created_at?: string;
}

export interface ServiceInquiry {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  visa_status: string;
  service_type: string;
  message: string;
  created_at: string;
}
