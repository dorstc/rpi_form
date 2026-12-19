import { calculateRPIGrantBreakdown } from './scoring';
import { isSupabaseConfigured, supabase } from './supabase';

/**
 * Extract a Google Drive fileId from a stored file object or Drive URL.
 */
export function extractDriveFileId(file) {
  if (!file) return '';
  if (file.fileId) return String(file.fileId).trim();

  const url = String(file.previewUrl || file.webViewLink || file.url || '');
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) return match[1];

  const idParam = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return idParam?.[1] || '';
}

/**
 * Build canonical Google Drive preview iframe URL.
 */
export function getDrivePreviewUrl(file) {
  const fileId = extractDriveFileId(file);
  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/preview`;
  }
  return file?.previewUrl || file?.webViewLink || '';
}

/**
 * Compute live verified category totals, Verified Category A, and Verified RPI.
 * Unreviewed entries (verified_points == null) contribute 0 until explicitly verified/adjusted.
 */
export function computeVerifiedSummary(entries = [], track = 'faculty') {
  const normalizedEntries = entries.map((entry) => ({
    ...entry,
    verified_points:
      entry.verified_points !== null && entry.verified_points !== undefined
        ? Number(entry.verified_points)
        : 0,
  }));

  const breakdown = calculateRPIGrantBreakdown(normalizedEntries, track, {
    useVerified: true,
  });

  const reviewedCount = entries.filter(
    (e) =>
      e.review_status === 'verified' ||
      e.review_status === 'adjusted' ||
      e.review_status === 'rejected' ||
      (e.verified_points !== null && e.verified_points !== undefined)
  ).length;

  return {
    ...breakdown,
    verifiedCategoryA: breakdown.categoryTotals.A || 0,
    reviewedCount,
    totalCount: entries.length,
    allReviewed: reviewedCount === entries.length,
  };
}

/**
 * Fetch applications and their achievements for the Reviewer Queue.
 */
export async function fetchReviewApplications({
  status = 'submitted',
  lockedDepartment = null,
}) {
  if (!supabase || !isSupabaseConfigured) {
    return { applications: [], configured: false };
  }

  let query = supabase
    .from('applications')
    .select('*, achievements(*)')
    .eq('status', status)
    .order(status === 'completed' ? 'reviewed_at' : 'submitted_at', {
      ascending: false,
    });

  if (lockedDepartment && lockedDepartment.toUpperCase() !== 'ALL') {
    query = query.eq('department', lockedDepartment);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to load review queue: ${error.message}`);
  }

  const normalized = (data || []).map((app) => ({
    ...app,
    achievements: Array.isArray(app.achievements)
      ? [...app.achievements].sort((a, b) =>
          String(a.created_at || '').localeCompare(String(b.created_at || ''))
        )
      : [],
  }));

  return { applications: normalized, configured: true };
}

/**
 * Persist verification decision for a single achievement entry.
 */
export async function saveAchievementReview(
  achievementId,
  { review_status, verified_points, review_reason = '', reviewed_by }
) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const payload = {
    review_status,
    verified_points: Number(verified_points) || 0,
    review_reason: review_reason?.trim() || null,
    reviewed_by: reviewed_by || null,
    reviewed_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('achievements')
    .update(payload)
    .eq('id', achievementId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to save item review: ${error.message}`);
  }

  return data;
}

/**
 * Update metadata on an achievement entry (e.g., reviewer adjusting 3+ author co-author split).
 */
export async function updateAchievementMetadata(achievementId, metadata) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const { data, error } = await supabase
    .from('achievements')
    .update({
      metadata,
      updated_at: new Date().toISOString(),
    })
    .eq('id', achievementId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to update item metadata: ${error.message}`);
  }

  return data;
}

/**
 * Finalize application review: saves status = 'completed', reviewed_by, reviewed_at,
 * verified_category_totals, verified_category_a, and verified_rpi.
 */
export async function markApplicationReviewComplete(
  applicationId,
  {
    verifiedCategoryTotals,
    verifiedCategoryA,
    verifiedRpi,
    lifetimeSummary = null,
    incentiveSummary = null,
    reviewedBy,
  }
) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const now = new Date().toISOString();
  const totalsWithMeta = { ...verifiedCategoryTotals };
  if (lifetimeSummary) {
    totalsWithMeta._lifetime = {
      categoryTotals: lifetimeSummary.categoryTotals,
      catA: lifetimeSummary.verifiedCategoryA,
      rpi: lifetimeSummary.rpi,
    };
  }
  if (incentiveSummary) {
    totalsWithMeta._incentive = {
      claimedTotal: incentiveSummary.claimedTotal,
      verifiedTotal: incentiveSummary.verifiedTotal,
    };
  }

  const payload = {
    status: 'completed',
    reviewed_by: reviewedBy,
    reviewed_at: now,
    verified_category_totals: totalsWithMeta,
    verified_cat_a: Number(verifiedCategoryA) || 0,
    verified_rpi: Number(verifiedRpi) || 0,
    updated_at: now,
  };

  const { data, error } = await supabase
    .from('applications')
    .update(payload)
    .eq('id', applicationId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to mark review complete: ${error.message}`);
  }

  return data;
}
