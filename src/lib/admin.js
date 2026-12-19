import { DEFAULT_AWARD_SETTINGS } from './applications';
import {
  calculateApplicationIncentives,
  formatApplicationOptionLabel,
  parseApplicationPurpose,
} from './scoring';
import { isSupabaseConfigured, supabase } from './supabase';

/**
 * Safely read Verified Category A score from an application row.
 */
export function getVerifiedCatA(app) {
  if (!app) return 0;
  const raw =
    app.verified_cat_a ??
    app.verified_category_a ??
    app.verified_category_totals?.A ??
    0;
  return Number(raw) || 0;
}

/**
 * Sort applications by verified_rpi descending, tie-broken by verified_cat_a descending.
 */
export function sortApplicationsByRpiAndCatA(applications = []) {
  return [...applications].sort((a, b) => {
    const rpiDiff = (Number(b.verified_rpi) || 0) - (Number(a.verified_rpi) || 0);
    if (rpiDiff !== 0) return rpiDiff;

    const catADiff = getVerifiedCatA(b) - getVerifiedCatA(a);
    if (catADiff !== 0) return catADiff;

    return String(a.applicant_name || '').localeCompare(
      String(b.applicant_name || '')
    );
  });
}

/**
 * Fetch completed applications for /leaderboard.
 */
export async function fetchLeaderboardApplications() {
  if (!supabase || !isSupabaseConfigured) {
    return { applications: [], configured: false };
  }

  const { data, error } = await supabase
    .from('applications')
    .select('*')
    .eq('status', 'completed');

  if (error) {
    throw new Error(`Failed to fetch leaderboard rankings: ${error.message}`);
  }

  return {
    applications: sortApplicationsByRpiAndCatA(data || []),
    configured: true,
  };
}

/**
 * Fetch all applications for Admin overview stats & Master CSV export.
 */
export async function fetchAllApplicationsForAdmin() {
  if (!supabase || !isSupabaseConfigured) {
    return { applications: [], configured: false };
  }

  const { data, error } = await supabase
    .from('applications')
    .select('*, achievements(*)')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load applications: ${error.message}`);
  }

  return { applications: data || [], configured: true };
}

/**
 * Save award_settings row (updates existing row if id exists, or updates/inserts singleton row).
 */
export async function saveAwardSettings(nextSettings) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const payload = {
    submissions_open: Boolean(nextSettings.submissions_open),
    leaderboard_public: Boolean(nextSettings.leaderboard_public),
    exclude_previous_college_winners: Boolean(
      nextSettings.exclude_previous_college_winners
    ),
    assessment_start:
      nextSettings.assessment_start || DEFAULT_AWARD_SETTINGS.assessment_start,
    assessment_end:
      nextSettings.assessment_end || DEFAULT_AWARD_SETTINGS.assessment_end,
    min_rpi_dept_faculty: Number(nextSettings.min_rpi_dept_faculty) || 0,
    min_rpi_college_faculty: Number(nextSettings.min_rpi_college_faculty) || 0,
    min_rpi_dept_scholar: Number(nextSettings.min_rpi_dept_scholar) || 0,
    max_files_per_achievement: Math.max(
      1,
      parseInt(nextSettings.max_files_per_achievement, 10) ||
        DEFAULT_AWARD_SETTINGS.max_files_per_achievement
    ),
    max_file_size_mb: Math.max(
      1,
      parseInt(nextSettings.max_file_size_mb, 10) ||
        DEFAULT_AWARD_SETTINGS.max_file_size_mb
    ),
    updated_at: new Date().toISOString(),
  };

  if (nextSettings.id) {
    const { data, error } = await supabase
      .from('award_settings')
      .update(payload)
      .eq('id', nextSettings.id)
      .select('*')
      .single();

    if (error) throw new Error(`Failed to save award_settings: ${error.message}`);
    return data;
  }

  // Check if a row already exists without id cached
  const { data: existing } = await supabase
    .from('award_settings')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const { data, error } = await supabase
      .from('award_settings')
      .update(payload)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(`Failed to update award_settings: ${error.message}`);
    return data;
  }

  const { data, error } = await supabase
    .from('award_settings')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to insert award_settings: ${error.message}`);
  return data;
}

/**
 * Fetch all entries from user_roles table.
 */
export async function fetchUserRoles() {
  if (!supabase || !isSupabaseConfigured) {
    return { roles: [], configured: false };
  }

  const { data, error } = await supabase
    .from('user_roles')
    .select('*')
    .order('role', { ascending: true })
    .order('email', { ascending: true });

  if (error) {
    throw new Error(`Failed to load user_roles: ${error.message}`);
  }

  return { roles: data || [], configured: true };
}

/**
 * Add or update a reviewer/admin in user_roles by email.
 */
export async function upsertUserRole({
  email,
  role = 'reviewer',
  assigned_department = 'ALL',
}) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  const payload = {
    email: normalizedEmail,
    role,
    assigned_department:
      role === 'admin' ? 'ALL' : assigned_department || 'ALL',
  };

  const { data, error } = await supabase
    .from('user_roles')
    .upsert(payload, { onConflict: 'email' })
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to save user role: ${error.message}`);
  }

  return data;
}

/**
 * Delete a user_roles entry by email.
 */
export async function deleteUserRole(email) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const { error } = await supabase
    .from('user_roles')
    .delete()
    .ilike('email', email.trim().toLowerCase());

  if (error) {
    throw new Error(`Failed to remove user role: ${error.message}`);
  }
}

/**
 * Approve an applicant's revert request (or proactively revert a submitted application)
 * back to `draft` so the applicant can make edits and re-submit.
 */
export async function approveApplicationRevert(applicationId, adminEmail) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }
  if (!applicationId) {
    throw new Error('Application ID is required.');
  }

  const now = new Date().toISOString();
  const payload = {
    status: 'draft',
    submitted_at: null,
    declaration_accepted: false,
    revert_request_status: 'approved',
    revert_reviewed_at: now,
    revert_reviewed_by: adminEmail ? adminEmail.trim().toLowerCase() : null,
    reviewed_by: null,
    reviewed_at: null,
    verified_category_totals: null,
    verified_cat_a: null,
    verified_rpi: null,
    updated_at: now,
  };

  let { data, error } = await supabase
    .from('applications')
    .update(payload)
    .eq('id', applicationId)
    .select('*')
    .single();

  // Graceful fallback if revert_* columns are not yet present during proactive revert
  if (error && String(error.message || '').includes('revert_')) {
    const {
      revert_request_status: _a,
      revert_reviewed_at: _b,
      revert_reviewed_by: _c,
      ...fallbackPayload
    } = payload;
    ({ data, error } = await supabase
      .from('applications')
      .update(fallbackPayload)
      .eq('id', applicationId)
      .select('*')
      .single());
  }

  if (error) {
    throw new Error(`Failed to revert application to draft: ${error.message}`);
  }

  // Clear previous item-level review decisions so re-submission enters review cleanly
  await supabase
    .from('achievements')
    .update({
      review_status: null,
      verified_points: null,
      review_reason: null,
      reviewed_by: null,
      reviewed_at: null,
    })
    .eq('application_id', applicationId);

  return data;
}

/**
 * Decline an applicant's revert request while keeping their submission locked.
 */
export async function rejectApplicationRevert(applicationId, adminEmail) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }
  if (!applicationId) {
    throw new Error('Application ID is required.');
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('applications')
    .update({
      revert_request_status: 'rejected',
      revert_reviewed_at: now,
      revert_reviewed_by: adminEmail ? adminEmail.trim().toLowerCase() : null,
      updated_at: now,
    })
    .eq('id', applicationId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to decline revert request: ${error.message}`);
  }

  return data;
}

/**
 * Reset portal cycle data: deletes all achievements, applications, and non-admin
 * user_roles entries so only Admin accounts (plus award_settings and departments) remain.
 * Google Drive directories/files must be deleted manually in Google Drive.
 */
export async function resetPortalData(currentAdminEmail = '') {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  // Best-effort clear of legacy achievement_evidence table if present
  try {
    await supabase
      .from('achievement_evidence')
      .delete()
      .not('id', 'is', null);
  } catch {
    // Ignore if legacy table does not exist
  }

  const { error: achErr } = await supabase
    .from('achievements')
    .delete()
    .not('id', 'is', null);

  if (achErr) {
    throw new Error(`Failed to clear achievements: ${achErr.message}`);
  }

  const { error: appErr } = await supabase
    .from('applications')
    .delete()
    .not('id', 'is', null);

  if (appErr) {
    throw new Error(`Failed to clear applications: ${appErr.message}`);
  }

  const normalizedAdmin = String(currentAdminEmail || '').trim().toLowerCase();
  let roleDeleteQuery = supabase
    .from('user_roles')
    .delete()
    .or('role.neq.admin,role.is.null');

  if (normalizedAdmin) {
    roleDeleteQuery = roleDeleteQuery.not('email', 'ilike', normalizedAdmin);
  }

  const { error: roleErr } = await roleDeleteQuery;
  if (roleErr) {
    throw new Error(`Failed to clear non-admin roles: ${roleErr.message}`);
  }

  try {
    if (typeof localStorage !== 'undefined') {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('santhome_rpi_draft_'))
        .forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    // Ignore storage access errors
  }

  return { resetAt: new Date().toISOString() };
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generate and download Master CSV of all applications and category scores (A–G).
 */
export function exportMasterCsv(applications = []) {
  const headers = [
    'Application ID',
    'Applicant Name',
    'Email',
    'Department',
    'Track',
    'Application Option',
    'Status',
    'Designation / Mode',
    'Employee / Reg No',
    'Previous College Winner',
    'Claimed Cat A',
    'Claimed Cat B',
    'Claimed Cat C',
    'Claimed Cat D',
    'Claimed Cat E',
    'Claimed Cat F',
    'Claimed Cat G',
    'Claimed RPI',
    'Verified Cat A',
    'Verified Cat B',
    'Verified Cat C',
    'Verified Cat D',
    'Verified Cat E',
    'Verified Cat F',
    'Verified Cat G',
    'Verified RPI',
    'Lifetime Verified RPI',
    'Claimed Incentive (INR)',
    'Verified Incentive (INR)',
    'Reviewed By',
    'Submitted At',
    'Reviewed At',
  ];

  const rows = applications.map((app) => {
    const c = app.claimed_category_totals || {};
    const v = app.verified_category_totals || {};
    const verifiedCatA = getVerifiedCatA(app);
    const incentives = calculateApplicationIncentives(app.achievements || [], {
      annualOnly: true,
    });
    const purpose = parseApplicationPurpose(app.application_option, app.track);
    const includeIncentive = purpose.incentive || app.track === 'scholar';
    const lifetimeRpi =
      app.status === 'completed' && purpose.lifetime
        ? v._lifetime?.rpi ?? app.verified_rpi ?? 0
        : '';

    return [
      app.id || '',
      app.applicant_name || '',
      app.applicant_email || '',
      app.department || '',
      app.track || '',
      formatApplicationOptionLabel(app.application_option, app.track),
      app.status || '',
      app.track === 'faculty' ? app.designation || '' : app.scholar_type || '',
      app.track === 'faculty'
        ? app.employee_id || ''
        : app.university_reg_no || '',
      app.previous_college_winner ? 'Yes' : 'No',
      c.A ?? 0,
      c.B ?? 0,
      c.C ?? 0,
      c.D ?? 0,
      c.E ?? 0,
      c.F ?? 0,
      c.G ?? 0,
      app.claimed_rpi ?? 0,
      app.status === 'completed' ? verifiedCatA : '',
      app.status === 'completed' ? v.B ?? 0 : '',
      app.status === 'completed' ? v.C ?? 0 : '',
      app.status === 'completed' ? v.D ?? 0 : '',
      app.status === 'completed' ? v.E ?? 0 : '',
      app.status === 'completed' ? v.F ?? 0 : '',
      app.status === 'completed' ? v.G ?? 0 : '',
      app.status === 'completed' ? app.verified_rpi ?? 0 : '',
      lifetimeRpi,
      includeIncentive ? incentives.claimedTotal : '',
      app.status === 'completed' && includeIncentive
        ? incentives.verifiedTotal
        : '',
      app.reviewed_by || '',
      app.submitted_at || '',
      app.reviewed_at || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `santhome-research-awards-master-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
