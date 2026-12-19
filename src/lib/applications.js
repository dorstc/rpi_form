import {
  APPLICATION_OPTIONS,
  TRACKS,
  calculateRPIGrantBreakdown,
  filterEntriesForAnnualPeriod,
  parseApplicationPurpose,
} from './scoring';
import { isSupabaseConfigured, supabase } from './supabase';

export const DEFAULT_AWARD_SETTINGS = Object.freeze({
  submissions_open: true,
  leaderboard_public: false,
  assessment_start: '2025-12-01',
  assessment_end: '2026-11-30',
  min_rpi_dept_faculty: 80,
  min_rpi_college_faculty: 80,
  min_rpi_dept_scholar: 40,
  exclude_previous_college_winners: true,
  max_files_per_achievement: 4,
  max_file_size_mb: 8,
});

function getLocalDraftKey(email) {
  return `santhome_rpi_draft_${(email || 'anon').trim().toLowerCase()}`;
}

export function createEmptyApplication(user) {
  const fullNameFromMeta =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    '';

  return {
    id: null,
    user_id: user?.id || null,
    applicant_email: (user?.email || '').trim().toLowerCase(),
    track: '',
    application_option: APPLICATION_OPTIONS.AWARD,
    status: 'draft',
    applicant_name: fullNameFromMeta,
    department: '',
    phone: '',
    orcid_scopus_id: '',
    // Faculty particulars
    designation: 'Assistant Professor',
    employee_id: '',
    is_research_guide: false,
    previous_college_winner: false,
    // Scholar particulars
    scholar_type: 'Full-Time',
    university_reg_no: '',
    guide_name: '',
    admission_year: '',
    // Submission & revert metadata
    declaration_accepted: false,
    submitted_at: null,
    revert_request_status: null,
    revert_request_reason: null,
    revert_requested_at: null,
    revert_reviewed_at: null,
    revert_reviewed_by: null,
    updated_at: null,
  };
}

/**
 * Fetch dynamic award settings from `award_settings` table.
 * Falls back cleanly to CONTEXT_SPEC.md defaults when unconfigured or empty.
 */
export async function fetchAwardSettings() {
  if (!supabase || !isSupabaseConfigured) {
    return { ...DEFAULT_AWARD_SETTINGS };
  }

  try {
    const { data, error } = await supabase
      .from('award_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      if (error) {
        console.warn('Could not fetch award_settings, using defaults:', error.message);
      }
      return { ...DEFAULT_AWARD_SETTINGS };
    }

    return {
      ...DEFAULT_AWARD_SETTINGS,
      ...data,
      max_files_per_achievement:
        Number(data.max_files_per_achievement) || DEFAULT_AWARD_SETTINGS.max_files_per_achievement,
      max_file_size_mb:
        Number(data.max_file_size_mb) || DEFAULT_AWARD_SETTINGS.max_file_size_mb,
    };
  } catch (err) {
    console.warn('award_settings fetch exception, using defaults:', err);
    return { ...DEFAULT_AWARD_SETTINGS };
  }
}

/**
 * Load the current user's draft or submitted application and its achievement entries.
 */
export async function loadMyApplication(user) {
  const empty = createEmptyApplication(user);
  if (!user?.email) {
    return { application: empty, entries: [], source: 'memory' };
  }

  const email = user.email.trim().toLowerCase();

  if (!supabase || !isSupabaseConfigured) {
    try {
      const raw = localStorage.getItem(getLocalDraftKey(email));
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          application: { ...empty, ...(parsed.application || {}) },
          entries: Array.isArray(parsed.entries) ? parsed.entries : [],
          source: 'local',
        };
      }
    } catch {
      // Ignore corrupted local draft
    }
    return { application: empty, entries: [], source: 'local' };
  }

  const { data: appRow, error: appErr } = await supabase
    .from('applications')
    .select('*')
    .ilike('applicant_email', email)
    .maybeSingle();

  if (appErr) {
    throw new Error(`Failed to load application: ${appErr.message}`);
  }

  if (!appRow) {
    return { application: empty, entries: [], source: 'supabase' };
  }

  const { data: achievementRows, error: achErr } = await supabase
    .from('achievements')
    .select('*')
    .eq('application_id', appRow.id)
    .order('created_at', { ascending: true });

  if (achErr) {
    throw new Error(`Failed to load achievement entries: ${achErr.message}`);
  }

  return {
    application: { ...empty, ...appRow },
    entries: Array.isArray(achievementRows) ? achievementRows : [],
    source: 'supabase',
  };
}

/**
 * Persist draft application + achievement entries to Supabase (or localStorage if unconfigured).
 */
export async function saveApplicationDraft(user, application, entries, status = 'draft') {
  const email = (user?.email || application?.applicant_email || '').trim().toLowerCase();
  const purpose = parseApplicationPurpose(
    application.application_option,
    application.track
  );
  const annualEligibleEntries = purpose.incentiveOnly
    ? filterEntriesForAnnualPeriod(entries).filter(
        (e) => String(e.category || '').toUpperCase() === 'A'
      )
    : filterEntriesForAnnualPeriod(entries);
  const primaryEntries =
    purpose.annual || purpose.incentiveOnly ? annualEligibleEntries : entries;
  const breakdown = calculateRPIGrantBreakdown(primaryEntries, application.track);
  const lifetimeBreakdown = purpose.lifetime
    ? calculateRPIGrantBreakdown(entries, application.track)
    : null;
  const claimedTotalsToSave = lifetimeBreakdown
    ? {
        ...breakdown.categoryTotals,
        _lifetime: {
          categoryTotals: lifetimeBreakdown.categoryTotals,
          rpi: lifetimeBreakdown.rpi,
        },
      }
    : breakdown.categoryTotals;
  const now = new Date().toISOString();

  const applicationPayload = {
    user_id: user?.id || application.user_id,
    applicant_email: email,
    track: application.track,
    application_option: application.application_option || APPLICATION_OPTIONS.AWARD,
    status,
    applicant_name: application.applicant_name?.trim() || '',
    department: application.department || '',
    phone: application.phone?.trim() || '',
    orcid_scopus_id: application.orcid_scopus_id?.trim() || '',
    designation: application.designation || '',
    employee_id: application.employee_id?.trim() || '',
    is_research_guide: Boolean(application.is_research_guide),
    previous_college_winner: Boolean(application.previous_college_winner),
    scholar_type: application.scholar_type || 'Full-Time',
    university_reg_no: application.university_reg_no?.trim() || '',
    guide_name: application.guide_name?.trim() || '',
    admission_year: application.admission_year?.trim() || '',
    claimed_category_totals: claimedTotalsToSave,
    claimed_rpi: breakdown.rpi,
    declaration_accepted: Boolean(application.declaration_accepted),
    submitted_at: status === 'submitted' ? application.submitted_at || now : null,
    ...(status === 'submitted'
      ? {
          revert_request_status: null,
          revert_request_reason: null,
          revert_requested_at: null,
          revert_reviewed_at: null,
          revert_reviewed_by: null,
        }
      : {}),
    updated_at: now,
  };

  if (!supabase || !isSupabaseConfigured) {
    const localState = {
      application: { ...application, ...applicationPayload, id: application.id || 'local-draft' },
      entries,
    };
    localStorage.setItem(getLocalDraftKey(email), JSON.stringify(localState));
    return {
      application: localState.application,
      entries,
      source: 'local',
    };
  }

  let savedApp;
  const writeApplication = async (payloadToWrite) => {
    if (application.id) {
      return supabase
        .from('applications')
        .update(payloadToWrite)
        .eq('id', application.id)
        .select('*')
        .single();
    }
    return supabase
      .from('applications')
      .upsert(payloadToWrite, { onConflict: 'applicant_email' })
      .select('*')
      .single();
  };

  let { data: appWriteData, error: appWriteError } = await writeApplication(
    applicationPayload
  );

  // Graceful fallback if DB hasn't added `application_option` or `revert_*` columns yet
  if (appWriteError) {
    const msg = String(appWriteError.message || '');
    const cleaned = { ...applicationPayload };
    let retried = false;
    if (msg.includes('application_option')) {
      delete cleaned.application_option;
      retried = true;
    }
    if (msg.includes('revert_')) {
      delete cleaned.revert_request_status;
      delete cleaned.revert_request_reason;
      delete cleaned.revert_requested_at;
      delete cleaned.revert_reviewed_at;
      delete cleaned.revert_reviewed_by;
      retried = true;
    }
    if (retried) {
      ({ data: appWriteData, error: appWriteError } = await writeApplication(cleaned));
    }
  }

  if (appWriteError) {
    throw new Error(
      `${application.id ? 'Draft save failed' : 'Draft creation failed'}: ${
        appWriteError.message
      }`
    );
  }
  savedApp = appWriteData;

  // Sync achievements for this application
  const { data: existingRows, error: fetchErr } = await supabase
    .from('achievements')
    .select('id')
    .eq('application_id', savedApp.id);

  if (fetchErr) {
    throw new Error(`Could not sync achievements: ${fetchErr.message}`);
  }

  const currentIds = new Set(entries.map((e) => e.id).filter(Boolean));
  const idsToDelete = (existingRows || [])
    .map((r) => r.id)
    .filter((id) => !currentIds.has(id));

  if (idsToDelete.length > 0) {
    const { error: delErr } = await supabase
      .from('achievements')
      .delete()
      .in('id', idsToDelete);
    if (delErr) throw new Error(`Failed deleting removed entries: ${delErr.message}`);
  }

  const syncedEntries = [];
  for (const entry of entries) {
    const rowPayload = {
      application_id: savedApp.id,
      category: entry.category,
      subcategory: entry.subcategory,
      title: entry.title,
      event_date: entry.event_date || null,
      author_role: entry.author_role || null,
      project_role: entry.project_role || null,
      sanctioned_amount:
        entry.sanctioned_amount !== undefined && entry.sanctioned_amount !== ''
          ? Number(entry.sanctioned_amount)
          : null,
      duration_years:
        entry.duration_years !== undefined && entry.duration_years !== ''
          ? Number(entry.duration_years)
          : null,
      amount_received:
        entry.amount_received !== undefined && entry.amount_received !== ''
          ? Number(entry.amount_received)
          : null,
      claimed_points: Number(entry.claimed_points) || 0,
      metadata: entry.metadata || {},
      files: entry.files || [],
      links: entry.links || [],
      exat_url: entry.exat_url || null,
      updated_at: now,
    };

    if (entry.id && !String(entry.id).startsWith('temp-')) {
      const { data, error } = await supabase
        .from('achievements')
        .update(rowPayload)
        .eq('id', entry.id)
        .select('*')
        .single();
      if (error) throw new Error(`Failed updating entry: ${error.message}`);
      syncedEntries.push(data);
    } else {
      const { data, error } = await supabase
        .from('achievements')
        .insert(rowPayload)
        .select('*')
        .single();
      if (error) throw new Error(`Failed saving entry: ${error.message}`);
      syncedEntries.push(data);
    }
  }

  return {
    application: { ...application, ...savedApp },
    entries: syncedEntries,
    source: 'supabase',
  };
}

/**
 * Submit an applicant's request to revert a locked submission back to draft.
 * The application remains locked (`submitted` / `completed`) until an admin accepts it.
 */
export async function requestApplicationRevert(user, application, reason) {
  const trimmedReason = String(reason || '').trim();
  if (!trimmedReason) {
    throw new Error('Please provide a brief reason for requesting a revert.');
  }

  const now = new Date().toISOString();
  const email = (user?.email || application?.applicant_email || '').trim().toLowerCase();

  if (!supabase || !isSupabaseConfigured) {
    const updatedApp = {
      ...application,
      revert_request_status: 'pending',
      revert_request_reason: trimmedReason,
      revert_requested_at: now,
      revert_reviewed_at: null,
      revert_reviewed_by: null,
      updated_at: now,
    };
    const raw = localStorage.getItem(getLocalDraftKey(email));
    const parsed = raw ? JSON.parse(raw) : { entries: [] };
    localStorage.setItem(
      getLocalDraftKey(email),
      JSON.stringify({ ...parsed, application: updatedApp })
    );
    return updatedApp;
  }

  if (!application?.id) {
    throw new Error('Application record not found.');
  }

  const { data, error } = await supabase
    .from('applications')
    .update({
      revert_request_status: 'pending',
      revert_request_reason: trimmedReason,
      revert_requested_at: now,
      revert_reviewed_at: null,
      revert_reviewed_by: null,
      updated_at: now,
    })
    .eq('id', application.id)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Could not submit revert request: ${error.message}`);
  }

  return data;
}
