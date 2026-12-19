import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Lock,
  Paperclip,
  RefreshCw,
  Search,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { ROLES, useAuth } from '../context/AuthContext';
import { fetchDepartments } from '../lib/departments';
import {
  computeVerifiedSummary,
  extractDriveFileId,
  fetchReviewApplications,
  getDrivePreviewUrl,
  markApplicationReviewComplete,
  saveAchievementReview,
  updateAchievementMetadata,
} from '../lib/reviews';
import {
  APPLICATION_OPTIONS,
  CATEGORIES,
  SCORING_LOOKUP,
  TRACKS,
  calculateApplicationIncentives,
  calculateRPIGrantBreakdown,
  filterEntriesForAnnualPeriod,
  formatApplicationOptionLabel,
  getActiveCategoriesForTrack,
  getEntryAssessment,
  isDateInAnnualWindow,
  parseApplicationPurpose,
} from '../lib/scoring';

const REJECTION_PRESETS = [
  'Duplicate Scopus / WoS claim',
  'Filed + Granted patent double claim',
  'Proposal submission + sanction double claim',
  'Outside assessment period',
  'Insufficient / unverifiable evidence',
];

function ItemStatusPill({ status }) {
  if (status === 'verified') {
    return (
      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        Verified
      </span>
    );
  }
  if (status === 'adjusted') {
    return (
      <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
        Edited
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
        Rejected
      </span>
    );
  }
  return (
    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
      Pending
    </span>
  );
}

function ScoringBreakdownCard({
  title,
  track,
  applicationOption,
  entries = [],
  claimedSummary,
  verifiedSummary,
  reviewedCount,
  totalCount,
}) {
  const activeCats = getActiveCategoriesForTrack(track, applicationOption);

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          {title}
        </h2>
        <span className="tabular-nums text-[11px] text-slate-500">
          {reviewedCount} / {totalCount} items reviewed
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
              <th className="px-4 py-2.5">Category</th>
              <th className="px-3 py-2.5 text-right">Items</th>
              <th className="px-3 py-2.5 text-right">Weight</th>
              <th className="px-3 py-2.5 text-right">Claimed</th>
              <th className="px-4 py-2.5 text-right">Verified</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {Object.values(CATEGORIES).map((cat) => {
              const applicable = activeCats.includes(cat.code);
              const count = entries.filter((e) => e.category === cat.code).length;
              const claimedRaw = claimedSummary.categoryTotals[cat.code] || 0;
              const claimedW = claimedSummary.weightedTotals[cat.code] || 0;
              const verifiedRaw = verifiedSummary.categoryTotals[cat.code] || 0;
              const verifiedW = verifiedSummary.weightedTotals[cat.code] || 0;

              return (
                <tr
                  key={cat.code}
                  className={applicable ? '' : 'text-slate-400 bg-slate-50/50'}
                >
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    <span className={applicable ? 'text-navy-800' : 'text-slate-400'}>
                      {cat.code}.
                    </span>{' '}
                    {cat.name}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{count}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {applicable ? cat.weightLabel : 'N/A'}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                    {applicable ? `${claimedRaw} (${claimedW.toFixed(2)})` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                    {applicable ? `${verifiedRaw} (${verifiedW.toFixed(2)})` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 bg-slate-50/80 font-semibold text-slate-900">
              <td className="px-4 py-3">Total RPI Score</td>
              <td className="px-3 py-3 text-right tabular-nums">{entries.length}</td>
              <td className="px-3 py-3 text-right text-slate-400">—</td>
              <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                {claimedSummary.rpi.toFixed(2)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-sm text-navy-800">
                {verifiedSummary.rpi.toFixed(2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function NotOptedEvaluationCard({ title, message }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">{message}</p>
      </div>
      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
        Not opted
      </span>
    </div>
  );
}

function FinancialIncentiveCard({
  title,
  incentiveSummary,
  annualCatACount,
  annualCatAClaimed,
  annualCatAVerified,
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            {title}
          </h2>
          {annualCatACount !== undefined && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              Category A (2025–26): {annualCatACount} item(s) · Claimed{' '}
              <span className="tabular-nums font-medium">{annualCatAClaimed}</span> pts ·
              Verified{' '}
              <span className="tabular-nums font-medium text-slate-900">
                {annualCatAVerified}
              </span>{' '}
              pts
            </p>
          )}
        </div>
        <span className="tabular-nums text-[11px] text-slate-500">
          {incentiveSummary?.items.length || 0} Q1–Q4 journal paper(s)
        </span>
      </div>

      {!incentiveSummary || incentiveSummary.items.length === 0 ? (
        <p className="px-4 py-5 text-xs text-slate-500">
          No Q1–Q4 journal publications within 01-12-2025 to 30-11-2026 eligible for
          monetary incentive.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="px-4 py-2.5">Journal Paper</th>
                <th className="px-3 py-2.5">Reasoning</th>
                <th className="px-3 py-2.5 text-right">Claimed</th>
                <th className="px-4 py-2.5 text-right">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {incentiveSummary.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5 align-top">
                    <p className="font-medium text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.subcategory.replace('_JOURNAL', '')} · {item.totalAuthors}{' '}
                      author(s)
                    </p>
                  </td>
                  <td className="px-3 py-2.5 align-top text-[11px] text-slate-600">
                    {item.review_status === 'rejected'
                      ? item.verifiedReason
                      : item.claimedReason}
                  </td>
                  <td className="px-3 py-2.5 align-top text-right tabular-nums text-slate-600">
                    ₹{item.claimedAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 align-top text-right tabular-nums font-semibold text-slate-900">
                    {item.review_status
                      ? `₹${item.verifiedAmount.toLocaleString('en-IN')}`
                      : 'Pending'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-300 bg-slate-50/80 font-semibold text-slate-900">
                <td colSpan={2} className="px-4 py-3">
                  Total Paper Publications Incentive Result
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                  ₹{incentiveSummary.claimedTotal.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-sm text-navy-800">
                  ₹{incentiveSummary.verifiedTotal.toLocaleString('en-IN')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ReviewPage() {
  const { user, role, assignedDepartment } = useAuth();

  const isDepartmentLocked =
    role === ROLES.REVIEWER &&
    Boolean(assignedDepartment) &&
    assignedDepartment.trim().toUpperCase() !== 'ALL';

  const lockedDeptName = isDepartmentLocked ? assignedDepartment.trim() : null;

  const [activeTab, setActiveTab] = useState('submitted');
  const [departmentFilter, setDepartmentFilter] = useState(
    lockedDeptName || 'ALL'
  );
  const [trackFilter, setTrackFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [applications, setApplications] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastText, setToastText] = useState('');

  const [selectedAppId, setSelectedAppId] = useState(null);
  const [selectedEntryId, setSelectedEntryId] = useState(null);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);

  const [itemAction, setItemAction] = useState({
    entryId: null,
    mode: null,
    points: '',
    reason: '',
    error: '',
  });
  const [savingEntryId, setSavingEntryId] = useState(null);
  const [completingReview, setCompletingReview] = useState(false);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastText(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastText(''), 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (lockedDeptName) {
      setDepartmentFilter(lockedDeptName);
    }
  }, [lockedDeptName]);

  const loadQueue = useCallback(async () => {
    setLoadingQueue(true);
    setErrorMsg('');
    try {
      const [res, deptRes] = await Promise.all([
        fetchReviewApplications({
          status: activeTab,
          lockedDepartment: lockedDeptName,
        }),
        fetchDepartments({ includeInactive: false }),
      ]);
      setApplications(res.applications);
      setDepartments(deptRes.departments || []);
      setSupabaseConfigured(res.configured);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load review queue.');
    } finally {
      setLoadingQueue(false);
    }
  }, [activeTab, lockedDeptName]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const departmentOptions = useMemo(() => {
    const set = new Set(departments.map((d) => d.name));
    applications.forEach((app) => {
      if (app.department) set.add(app.department);
    });
    if (lockedDeptName) set.add(lockedDeptName);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [departments, applications, lockedDeptName]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (
        departmentFilter !== 'ALL' &&
        (app.department || '').toLowerCase() !== departmentFilter.toLowerCase()
      ) {
        return false;
      }
      if (trackFilter !== 'ALL' && app.track !== trackFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          app.applicant_name,
          app.applicant_email,
          app.department,
          app.university_reg_no,
          app.employee_id,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [applications, departmentFilter, trackFilter, searchQuery]);

  // Auto-select first filtered application if current selection disappears
  useEffect(() => {
    if (filteredApplications.length === 0) {
      setSelectedAppId(null);
      setSelectedEntryId(null);
      return;
    }
    const stillVisible = filteredApplications.some((a) => a.id === selectedAppId);
    if (!stillVisible) {
      const first = filteredApplications[0];
      setSelectedAppId(first.id);
      const list = first.achievements || [];
      const withEvidence =
        list.find((item) => (item.files || []).length > 0 || (item.links || []).length > 0) ||
        list[0] ||
        null;
      setSelectedEntryId(withEvidence?.id || null);
      setSelectedFileIndex(0);
    }
  }, [filteredApplications, selectedAppId]);

  const selectedApp = useMemo(
    () => filteredApplications.find((a) => a.id === selectedAppId) || null,
    [filteredApplications, selectedAppId]
  );

  function selectApplication(app) {
    setErrorMsg('');
    setSelectedAppId(app.id);
    setItemAction({ entryId: null, mode: null, points: '', reason: '', error: '' });
    const list = app.achievements || [];
    const firstWithEvidence =
      list.find((item) => (item.files || []).length > 0 || (item.links || []).length > 0) ||
      list[0] ||
      null;
    setSelectedEntryId(firstWithEvidence?.id || null);
    setSelectedFileIndex(0);
  }

  function selectEvidenceEntry(entry) {
    setSelectedEntryId(entry.id);
    setSelectedFileIndex(0);
  }

  const selectedEntry = useMemo(() => {
    if (!selectedApp) return null;
    const list = selectedApp.achievements || [];
    return list.find((e) => e.id === selectedEntryId) || list[0] || null;
  }, [selectedApp, selectedEntryId]);

  const selectedFiles = useMemo(
    () => (Array.isArray(selectedEntry?.files) ? selectedEntry.files : []),
    [selectedEntry]
  );

  const activeFile = selectedFiles[selectedFileIndex] || selectedFiles[0] || null;
  const activePreviewUrl = getDrivePreviewUrl(activeFile);
  const activeFileId = extractDriveFileId(activeFile);

  const reviewPurpose = useMemo(() => {
    if (!selectedApp) {
      return { incentive: false, incentiveOnly: false, annual: true, lifetime: false };
    }
    return parseApplicationPurpose(
      selectedApp.application_option,
      selectedApp.track
    );
  }, [selectedApp]);

  const annualEntries = useMemo(() => {
    if (!selectedApp) return [];
    const raw = filterEntriesForAnnualPeriod(selectedApp.achievements || []);
    return reviewPurpose.incentiveOnly
      ? raw.filter((e) => String(e.category || '').toUpperCase() === 'A')
      : raw;
  }, [selectedApp, reviewPurpose.incentiveOnly]);

  const annualClaimedSummary = useMemo(() => {
    if (!selectedApp) return null;
    return calculateRPIGrantBreakdown(annualEntries, selectedApp.track, {
      useVerified: false,
    });
  }, [selectedApp, annualEntries]);

  const annualVerifiedSummary = useMemo(() => {
    if (!selectedApp) return null;
    return computeVerifiedSummary(annualEntries, selectedApp.track);
  }, [selectedApp, annualEntries]);

  const lifetimeClaimedSummary = useMemo(() => {
    if (!selectedApp) return null;
    return calculateRPIGrantBreakdown(
      selectedApp.achievements || [],
      selectedApp.track,
      { useVerified: false }
    );
  }, [selectedApp]);

  const lifetimeVerifiedSummary = useMemo(() => {
    if (!selectedApp) return null;
    return computeVerifiedSummary(
      selectedApp.achievements || [],
      selectedApp.track
    );
  }, [selectedApp]);

  // Primary summary stored in verified_rpi / verified_cat_a (Annual unless Lifetime-only)
  const claimedSummary =
    reviewPurpose.lifetime && !reviewPurpose.annual
      ? lifetimeClaimedSummary
      : annualClaimedSummary;

  const liveSummary =
    reviewPurpose.lifetime && !reviewPurpose.annual
      ? lifetimeVerifiedSummary
      : annualVerifiedSummary;

  const incentiveSummary = useMemo(() => {
    if (!selectedApp) return null;
    return calculateApplicationIncentives(selectedApp.achievements || [], {
      annualOnly: true,
    });
  }, [selectedApp]);

  const groupedAchievements = useMemo(() => {
    if (!selectedApp) return [];
    const cats = getActiveCategoriesForTrack(
      selectedApp.track,
      selectedApp.application_option
    );
    const list = selectedApp.achievements || [];

    return cats
      .map((code) => ({
        code,
        category: CATEGORIES[code],
        entries: list.filter((e) => e.category === code),
      }))
      .filter((group) => group.entries.length > 0);
  }, [selectedApp]);

  async function applyEntryDecision(
    entry,
    { review_status, verified_points, review_reason }
  ) {
    setErrorMsg('');
    setSavingEntryId(entry.id);
    try {
      const updatedRow = await saveAchievementReview(entry.id, {
        review_status,
        verified_points,
        review_reason,
        reviewed_by: user?.email,
      });

      setApplications((prev) =>
        prev.map((app) => {
          if (app.id !== selectedApp?.id) return app;
          return {
            ...app,
            achievements: (app.achievements || []).map((item) =>
              item.id === entry.id ? { ...item, ...updatedRow } : item
            ),
          };
        })
      );

      setItemAction({ entryId: null, mode: null, points: '', reason: '', error: '' });
      showToast('Item decision saved');
    } catch (err) {
      setErrorMsg(err.message || 'Could not update item verification.');
    } finally {
      setSavingEntryId(null);
    }
  }

  function handleQuickVerify(entry) {
    applyEntryDecision(entry, {
      review_status: 'verified',
      verified_points: Number(entry.claimed_points) || 0,
      review_reason: '',
    });
  }

  async function handleToggleSameFirstCorresponding(entry) {
    setErrorMsg('');
    setSavingEntryId(entry.id);
    try {
      const nextSame = !Boolean(entry.metadata?.first_and_corresponding_same);
      const nextMeta = {
        ...(entry.metadata || {}),
        first_and_corresponding_same: nextSame,
      };
      const updatedRow = await updateAchievementMetadata(entry.id, nextMeta);
      setApplications((prev) =>
        prev.map((app) => {
          if (app.id !== selectedApp?.id) return app;
          return {
            ...app,
            achievements: (app.achievements || []).map((item) =>
              item.id === entry.id ? { ...item, ...updatedRow } : item
            ),
          };
        })
      );
      showToast('Co-author incentive split updated');
    } catch (err) {
      setErrorMsg(err.message || 'Could not update co-author split.');
    } finally {
      setSavingEntryId(null);
    }
  }

  function openItemAction(entry, mode) {
    setItemAction({
      entryId: entry.id,
      mode,
      points:
        mode === 'edit'
          ? String(
              entry.verified_points !== null && entry.verified_points !== undefined
                ? entry.verified_points
                : entry.claimed_points ?? 0
            )
          : '0',
      reason: entry.review_reason || '',
      error: '',
    });
  }

  function submitItemAction(entry) {
    const trimmedReason = itemAction.reason.trim();
    if (!trimmedReason) {
      setItemAction((prev) => ({
        ...prev,
        error: 'A reason is required for overrides and rejections.',
      }));
      return;
    }

    if (itemAction.mode === 'edit') {
      const numericPts = Number(itemAction.points);
      if (!Number.isFinite(numericPts) || numericPts < 0) {
        setItemAction((prev) => ({
          ...prev,
          error: 'Enter a non-negative score.',
        }));
        return;
      }
      applyEntryDecision(entry, {
        review_status: 'adjusted',
        verified_points: numericPts,
        review_reason: trimmedReason,
      });
      return;
    }

    if (itemAction.mode === 'reject') {
      applyEntryDecision(entry, {
        review_status: 'rejected',
        verified_points: 0,
        review_reason: trimmedReason,
      });
    }
  }

  async function handleCompleteReview() {
    if (!selectedApp || !liveSummary || !lifetimeVerifiedSummary) return;
    setErrorMsg('');

    if (!lifetimeVerifiedSummary.allReviewed) {
      const remaining =
        lifetimeVerifiedSummary.totalCount - lifetimeVerifiedSummary.reviewedCount;
      setErrorMsg(
        `Review all remaining achievements before completing (${remaining} pending).`
      );
      return;
    }

    setCompletingReview(true);
    try {
      await markApplicationReviewComplete(selectedApp.id, {
        verifiedCategoryTotals: liveSummary.categoryTotals,
        verifiedCategoryA: liveSummary.verifiedCategoryA,
        verifiedRpi: liveSummary.rpi,
        lifetimeSummary: reviewPurpose.lifetime ? lifetimeVerifiedSummary : null,
        incentiveSummary:
          reviewPurpose.incentive || selectedApp.track === TRACKS.SCHOLAR
            ? incentiveSummary
            : null,
        reviewedBy: user?.email,
      });

      showToast('Review marked complete');
      await loadQueue();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to mark review complete.');
    } finally {
      setCompletingReview(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />

      {/* Top Filter Toolbar */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex border-b border-transparent">
              <button
                type="button"
                onClick={() => setActiveTab('submitted')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                  activeTab === 'submitted'
                    ? 'bg-navy-800 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Pending Reviews
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('completed')}
                className={`ml-1 px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                  activeTab === 'completed'
                    ? 'bg-navy-800 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Completed Reviews
              </button>
            </div>

            <span className="hidden text-xs text-slate-500 sm:inline-flex items-center gap-1">
              {isDepartmentLocked && <Lock className="h-3 w-3" />}
              Scope:{' '}
              <strong className="font-medium text-slate-700">
                {role === ROLES.ADMIN ? 'ALL' : assignedDepartment || 'ALL'}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              disabled={isDepartmentLocked}
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 disabled:bg-slate-100 focus:border-navy-800 focus:outline-none"
            >
              {!isDepartmentLocked && <option value="ALL">All Departments</option>}
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-navy-800 focus:outline-none"
            >
              <option value="ALL">All Tracks</option>
              <option value={TRACKS.FACULTY}>Faculty</option>
              <option value={TRACKS.SCHOLAR}>Scholar</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search applicant…"
                className="w-48 rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-navy-800 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={loadQueue}
              disabled={loadingQueue}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingQueue ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {!supabaseConfigured && (
        <div className="mx-auto mt-4 w-full max-w-[1600px] px-4 sm:px-6">
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Supabase placeholders active in <code className="font-mono">.env</code>.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="mx-auto mt-4 w-full max-w-[1600px] px-4 sm:px-6">
          <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {errorMsg}
          </p>
        </div>
      )}

      {/* Main Workspace: Left Compact Applicant List + Right Split View */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 lg:grid-cols-12">
        {/* LEFT PANE: Compact Applicant List */}
        <aside className="border-b border-slate-200 bg-white lg:col-span-3 lg:border-b-0 lg:border-r lg:min-h-[calc(100vh-7rem)]">
          <div className="border-b border-slate-200 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Applicants ({filteredApplications.length})
          </div>

          {loadingQueue ? (
            <div className="flex items-center justify-center py-12 text-xs text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-navy-800" />
              Loading…
            </div>
          ) : filteredApplications.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-slate-500">
              No {activeTab === 'submitted' ? 'pending' : 'completed'} submissions.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 max-h-[340px] overflow-y-auto lg:max-h-[calc(100vh-10rem)]">
              {filteredApplications.map((app) => {
                const selected = app.id === selectedApp?.id;
                const isCompleted = app.status === 'completed';
                return (
                  <li key={app.id}>
                    <button
                      type="button"
                      onClick={() => selectApplication(app)}
                      className={`w-full px-4 py-3 text-left transition cursor-pointer ${
                        selected
                          ? 'bg-navy-50 border-l-2 border-l-navy-800'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {app.applicant_name || app.applicant_email}
                        </p>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            isCompleted
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isCompleted ? 'Completed' : 'Pending'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">
                          {app.department || '—'} ·{' '}
                          <span className="capitalize">{app.track}</span>
                        </span>
                        <span className="tabular-nums shrink-0 font-medium text-slate-700">
                          {isCompleted
                            ? Number(app.verified_rpi || 0).toFixed(2)
                            : Number(app.claimed_rpi || 0).toFixed(2)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* MAIN AREA: Scoring Breakdown + Items beside Embedded Evidence Preview */}
        <main className="lg:col-span-9 p-4 sm:p-6">
          {!selectedApp || !liveSummary || !claimedSummary ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-500">
              Select an applicant from the list to begin verification.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Applicant Header & Finalize Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-semibold text-slate-900">
                      {selectedApp.applicant_name || selectedApp.applicant_email}
                    </h1>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        reviewPurpose.incentiveOnly
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-navy-50 text-navy-800'
                      }`}
                    >
                      {formatApplicationOptionLabel(
                        selectedApp.application_option,
                        selectedApp.track
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedApp.applicant_email} · {selectedApp.department} ·{' '}
                    <span className="capitalize">{selectedApp.track}</span>
                    {selectedApp.designation ? ` · ${selectedApp.designation}` : ''}
                    {selectedApp.university_reg_no
                      ? ` · Reg: ${selectedApp.university_reg_no}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5">
                  {selectedApp.track === TRACKS.FACULTY ? (
                    <>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">1. Paper Incentive</p>
                        <p
                          className={`tabular-nums text-base font-semibold ${
                            reviewPurpose.incentive ? 'text-navy-800' : 'text-slate-400'
                          }`}
                        >
                          {reviewPurpose.incentive
                            ? `₹${(incentiveSummary?.verifiedTotal || 0).toLocaleString(
                                'en-IN'
                              )}`
                            : 'Not opted'}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">2. Annual Award RPI</p>
                        <p
                          className={`tabular-nums text-base font-semibold ${
                            reviewPurpose.annual ? 'text-navy-800' : 'text-slate-400'
                          }`}
                        >
                          {reviewPurpose.annual
                            ? annualVerifiedSummary.rpi.toFixed(2)
                            : 'Not opted'}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">3. Lifetime Award RPI</p>
                        <p
                          className={`tabular-nums text-base font-semibold ${
                            reviewPurpose.lifetime ? 'text-navy-800' : 'text-slate-400'
                          }`}
                        >
                          {reviewPurpose.lifetime
                            ? lifetimeVerifiedSummary.rpi.toFixed(2)
                            : 'Not opted'}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">Claimed RPI</p>
                        <p className="tabular-nums font-semibold text-slate-700">
                          {claimedSummary.rpi.toFixed(2)}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">Verified Cat. A</p>
                        <p className="tabular-nums font-semibold text-slate-900">
                          {liveSummary.verifiedCategoryA} pts
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">Verified RPI</p>
                        <p className="tabular-nums text-base font-semibold text-navy-800">
                          {liveSummary.rpi.toFixed(2)}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">Verified Incentive</p>
                        <p className="tabular-nums text-base font-semibold text-slate-900">
                          ₹{(incentiveSummary?.verifiedTotal || 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={completingReview}
                    onClick={handleCompleteReview}
                    className="inline-flex items-center gap-1.5 rounded-md bg-navy-800 px-4 py-2 text-xs font-medium text-white transition hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
                  >
                    {completingReview && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>
                      {selectedApp.status === 'completed'
                        ? 'Update Review'
                        : 'Mark Review Complete'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Split View: Left = Scoring Breakdown Table + Items | Right = PDF/Evidence Preview */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                {/* Left Column: Breakdown Table(s) & Verification Items */}
                <div className="space-y-6 xl:col-span-7">
                  {selectedApp.track === TRACKS.FACULTY ? (
                    <>
                      {reviewPurpose.incentive ? (
                        <FinancialIncentiveCard
                          title="1. Paper Publications Incentive (Category A · 01-12-2025 to 30-11-2026)"
                          incentiveSummary={incentiveSummary}
                          annualCatACount={
                            annualEntries.filter((e) => e.category === 'A').length
                          }
                          annualCatAClaimed={annualClaimedSummary.categoryTotals.A || 0}
                          annualCatAVerified={annualVerifiedSummary.verifiedCategoryA || 0}
                        />
                      ) : (
                        <NotOptedEvaluationCard
                          title="1. Paper Publications Incentive (01-12-2025 to 30-11-2026)"
                          message="Applicant did not opt for Paper publications incentive."
                        />
                      )}

                      {reviewPurpose.annual ? (
                        <ScoringBreakdownCard
                          title="2. Best Researcher Award — Annual (Categories A–F · 01-12-2025 to 30-11-2026)"
                          track={selectedApp.track}
                          applicationOption={selectedApp.application_option}
                          entries={annualEntries}
                          claimedSummary={annualClaimedSummary}
                          verifiedSummary={annualVerifiedSummary}
                          reviewedCount={lifetimeVerifiedSummary.reviewedCount}
                          totalCount={lifetimeVerifiedSummary.totalCount}
                        />
                      ) : (
                        <NotOptedEvaluationCard
                          title="2. Best Researcher Award — Annual (01-12-2025 to 30-11-2026)"
                          message="Applicant did not opt for Best Researcher Award (Annual)."
                        />
                      )}

                      {reviewPurpose.lifetime ? (
                        <ScoringBreakdownCard
                          title="3. Best Researcher Award — Lifetime (Categories A–F · All Dates)"
                          track={selectedApp.track}
                          applicationOption={selectedApp.application_option}
                          entries={selectedApp.achievements || []}
                          claimedSummary={lifetimeClaimedSummary}
                          verifiedSummary={lifetimeVerifiedSummary}
                          reviewedCount={lifetimeVerifiedSummary.reviewedCount}
                          totalCount={lifetimeVerifiedSummary.totalCount}
                        />
                      ) : (
                        <NotOptedEvaluationCard
                          title="3. Best Researcher Award — Lifetime (All Dates)"
                          message="Applicant did not opt for Best Researcher Award (Lifetime)."
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <ScoringBreakdownCard
                        title={
                          reviewPurpose.incentiveOnly
                            ? '1. Category A Assessment (01-12-2025 to 30-11-2026)'
                            : '1. Best Research Scholar Award (01-12-2025 to 30-11-2026)'
                        }
                        track={selectedApp.track}
                        applicationOption={selectedApp.application_option}
                        entries={annualEntries}
                        claimedSummary={annualClaimedSummary}
                        verifiedSummary={annualVerifiedSummary}
                        reviewedCount={lifetimeVerifiedSummary.reviewedCount}
                        totalCount={lifetimeVerifiedSummary.totalCount}
                      />

                      <FinancialIncentiveCard
                        title="2. Financial Incentive Assessment (Q1–Q4 Journals · 01-12-2025 to 30-11-2026)"
                        incentiveSummary={incentiveSummary}
                      />
                    </>
                  )}

                  {/* Grouped Achievements */}
                  {groupedAchievements.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 bg-white px-6 py-8 text-center text-xs text-slate-500">
                      No achievement entries submitted on this application.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {groupedAchievements.map((group) => (
                        <div
                          key={group.code}
                          className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                        >
                          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs">
                            <span className="font-semibold text-slate-900">
                              {group.code}. {group.category.name}
                            </span>
                            <span className="tabular-nums text-slate-500">
                              {reviewPurpose.annual && reviewPurpose.lifetime ? (
                                <>
                                  Annual:{' '}
                                  <strong className="text-slate-800">
                                    {annualVerifiedSummary.categoryTotals[group.code] || 0}
                                  </strong>{' '}
                                  · Lifetime:{' '}
                                  <strong className="text-slate-800">
                                    {lifetimeVerifiedSummary.categoryTotals[group.code] ||
                                      0}
                                  </strong>{' '}
                                  pts
                                </>
                              ) : (
                                <>
                                  Verified:{' '}
                                  <strong className="text-slate-800">
                                    {liveSummary.categoryTotals[group.code] || 0}
                                  </strong>{' '}
                                  pts
                                </>
                              )}
                            </span>
                          </div>

                          <div className="divide-y divide-slate-200">
                            {group.entries.map((entry) => {
                              const isInspecting = selectedEntry?.id === entry.id;
                              const isActionOpen = itemAction.entryId === entry.id;
                              const subLabel =
                                SCORING_LOOKUP[entry.category]?.[entry.subcategory]
                                  ?.label || entry.subcategory;
                              const isSavingThis = savingEntryId === entry.id;
                              const entryAssessment = getEntryAssessment(entry);

                              return (
                                <div
                                  key={entry.id}
                                  className={`p-4 ${
                                    isInspecting ? 'bg-navy-50/40' : 'bg-white'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-4">
                                    <div
                                      onClick={() => selectEvidenceEntry(entry)}
                                      className="min-w-0 flex-1 cursor-pointer space-y-1"
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-medium text-slate-500">
                                          {subLabel}
                                        </span>
                                        <ItemStatusPill status={entry.review_status} />
                                        {(() => {
                                          const inAnnual =
                                            entry.subcategory === 'PHD_AWARDED' &&
                                            Array.isArray(entry.metadata?.phd_scholars) &&
                                            entry.metadata.phd_scholars.length > 0
                                              ? entry.metadata.phd_scholars.some((s) =>
                                                  isDateInAnnualWindow(s?.defence_date)
                                                )
                                              : isDateInAnnualWindow(entry.event_date);
                                          if (
                                            reviewPurpose.lifetime &&
                                            (reviewPurpose.annual || reviewPurpose.incentive)
                                          ) {
                                            const scopes = [];
                                            if (
                                              inAnnual &&
                                              reviewPurpose.incentive &&
                                              entry.category === 'A'
                                            ) {
                                              scopes.push('Incentive');
                                            }
                                            if (inAnnual && reviewPurpose.annual) {
                                              scopes.push('Annual');
                                            }
                                            scopes.push('Lifetime');
                                            return (
                                              <span
                                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                                  inAnnual
                                                    ? 'bg-navy-50 text-navy-800'
                                                    : 'bg-slate-100 text-slate-600'
                                                }`}
                                              >
                                                {scopes.length === 1
                                                  ? 'Lifetime Only'
                                                  : scopes.join(' + ')}
                                              </span>
                                            );
                                          }
                                          if (
                                            !reviewPurpose.lifetime &&
                                            !inAnnual
                                          ) {
                                            return (
                                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                                Outside 2025–2026 Window
                                              </span>
                                            );
                                          }
                                          return null;
                                        })()}
                                      </div>

                                      <p className="text-sm font-medium text-slate-900">
                                        {entry.title}
                                      </p>

                                      <p className="text-[11px] text-slate-500">
                                        {[
                                          Array.isArray(entry.metadata?.phd_scholars) &&
                                          entry.metadata.phd_scholars.length > 0
                                            ? entry.metadata.phd_scholars
                                                .map(
                                                  (s, i) =>
                                                    `Ph.D. #${i + 1}: ${
                                                      s.scholar_name || 'Unnamed'
                                                    }${
                                                      s.defence_date
                                                        ? ` (${s.defence_date})`
                                                        : ''
                                                    }`
                                                )
                                                .join(' · ')
                                            : entry.event_date,
                                          !entry.metadata?.phd_scholars?.length &&
                                          entry.metadata?.chapter_title
                                            ? `Chapter: ${entry.metadata.chapter_title}`
                                            : null,
                                          entry.metadata?.publisher
                                            ? `Publisher: ${entry.metadata.publisher}`
                                            : null,
                                          entry.metadata?.isbn_no
                                            ? `ISBN: ${entry.metadata.isbn_no}`
                                            : null,
                                          entry.metadata?.page_no
                                            ? `pp. ${entry.metadata.page_no}`
                                            : null,
                                          entry.metadata?.client_name
                                            ? `Client: ${entry.metadata.client_name}`
                                            : null,
                                          entry.metadata?.awarded_by
                                            ? `Awarded by: ${entry.metadata.awarded_by}`
                                            : null,
                                          entry.metadata?.editorial_role
                                            ? `Role: ${entry.metadata.editorial_role}`
                                            : null,
                                          entry.metadata?.collaboration_type
                                            ? `Type: ${entry.metadata.collaboration_type}`
                                            : null,
                                          entry.metadata?.platform_hoisted
                                            ? `Platform: ${entry.metadata.platform_hoisted}`
                                            : null,
                                          entry.metadata?.funded_by
                                            ? `Funded by: ${entry.metadata.funded_by}`
                                            : null,
                                          entry.metadata?.infra_amount
                                            ? `₹${Number(
                                                entry.metadata.infra_amount
                                              ).toLocaleString('en-IN')}`
                                            : null,
                                          entry.metadata?.event_type
                                            ? entry.metadata.event_type
                                            : null,
                                          entry.metadata?.event_role
                                            ? `Role: ${entry.metadata.event_role}`
                                            : null,
                                          entry.metadata?.grant_purpose
                                            ? `Purpose: ${entry.metadata.grant_purpose}`
                                            : null,
                                          entry.metadata?.organized_by
                                            ? `Organized by: ${entry.metadata.organized_by}`
                                            : null,
                                          entry.metadata?.submitted_agency
                                            ? `Agency: ${entry.metadata.submitted_agency}`
                                            : null,
                                          entry.metadata?.q1_q2_count !== undefined
                                            ? `Q1/Q2 Publications: ${entry.metadata.q1_q2_count}`
                                            : null,
                                          entry.metadata?.presentations_count !== undefined
                                            ? `Presentations: ${entry.metadata.presentations_count}`
                                            : null,
                                          !entry.metadata?.phd_scholars?.length &&
                                          entry.metadata?.quantity > 1
                                            ? `n = ${entry.metadata.quantity}`
                                            : null,
                                          !entry.metadata?.phd_scholars?.length &&
                                          entry.metadata?.scholar_name
                                            ? `Scholar: ${entry.metadata.scholar_name}`
                                            : null,
                                          entry.metadata?.fill_percent !== undefined
                                            ? `${entry.metadata.total_vacancies ?? ''}/${
                                                entry.metadata.filled_vacancies ?? ''
                                              } (${entry.metadata.fill_percent}% filled)`
                                            : null,
                                          entry.metadata?.total_authors
                                            ? `${entry.metadata.total_authors} author(s)`
                                            : [
                                                'INTL_BOOK',
                                                'NATL_BOOK',
                                                'INTL_CHAPTER',
                                                'NATL_CHAPTER',
                                              ].includes(entry.subcategory)
                                            ? null
                                            : entry.author_role,
                                          entry.project_role,
                                          entry.sanctioned_amount
                                            ? `₹${Number(
                                                entry.sanctioned_amount
                                              ).toLocaleString('en-IN')} / ${
                                                entry.duration_years
                                              } yr`
                                            : null,
                                          entry.amount_received
                                            ? `₹${Number(
                                                entry.amount_received
                                              ).toLocaleString('en-IN')}`
                                            : null,
                                          entry.metadata?.detail,
                                          `${(entry.files || []).length} file(s)`,
                                          `${(entry.links || []).length} link(s)`,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </p>

                                      {entryAssessment.isJournal && (
                                        <div className="space-y-0.5 text-[11px] text-slate-600">
                                          <p>
                                            <strong className="font-medium text-slate-700">
                                              Award Reasoning:
                                            </strong>{' '}
                                            {entryAssessment.awardReason}
                                          </p>
                                          <p>
                                            <strong className="font-medium text-slate-700">
                                              Incentive Reasoning:
                                            </strong>{' '}
                                            {entry.review_status === 'rejected'
                                              ? `Rejected (₹0)${
                                                  entry.review_reason
                                                    ? ` — ${entry.review_reason}`
                                                    : ''
                                                }`
                                              : entryAssessment.incentiveReason}
                                          </p>
                                          {Number(entry.metadata?.total_authors) >= 3 &&
                                            entry.metadata?.is_co_author &&
                                            !entry.metadata?.is_first_author &&
                                            !entry.metadata?.is_corresponding_author && (
                                              <label
                                                onClick={(e) => e.stopPropagation()}
                                                className="inline-flex items-center gap-1.5 pt-1 text-[11px] text-slate-700 cursor-pointer"
                                              >
                                                <input
                                                  type="checkbox"
                                                  disabled={isSavingThis}
                                                  checked={Boolean(
                                                    entry.metadata
                                                      ?.first_and_corresponding_same
                                                  )}
                                                  onChange={() =>
                                                    handleToggleSameFirstCorresponding(
                                                      entry
                                                    )
                                                  }
                                                  className="h-3.5 w-3.5 rounded accent-navy-800"
                                                />
                                                <span>
                                                  First &amp; Corresponding Author are
                                                  same person (30% shared among{' '}
                                                  {Math.max(
                                                    1,
                                                    Number(
                                                      entry.metadata.total_authors
                                                    ) - 1
                                                  )}{' '}
                                                  co-authors)
                                                </span>
                                              </label>
                                            )}
                                        </div>
                                      )}

                                      {entry.review_reason && (
                                        <p className="text-xs text-slate-600">
                                          Note: {entry.review_reason}
                                        </p>
                                      )}
                                    </div>

                                    <div className="shrink-0 text-right text-xs tabular-nums">
                                      <p className="text-slate-500">
                                        Claimed: {entry.claimed_points}
                                      </p>
                                      <p className="font-semibold text-navy-800">
                                        Verified:{' '}
                                        {entry.verified_points !== null &&
                                        entry.verified_points !== undefined
                                          ? entry.verified_points
                                          : '—'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <button
                                      type="button"
                                      onClick={() => selectEvidenceEntry(entry)}
                                      className="font-medium text-navy-800 hover:underline cursor-pointer"
                                    >
                                      Preview evidence
                                    </button>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => handleQuickVerify(entry)}
                                        className="rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                                      >
                                        Verify ({entry.claimed_points})
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => openItemAction(entry, 'edit')}
                                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                      >
                                        Edit Points
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => openItemAction(entry, 'reject')}
                                        className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                                      >
                                        Reject (0)
                                      </button>
                                    </div>
                                  </div>

                                  {isActionOpen && (
                                    <div className="mt-3 border-t border-slate-200 pt-3 space-y-2.5">
                                      {itemAction.error && (
                                        <p className="text-xs text-rose-700">
                                          {itemAction.error}
                                        </p>
                                      )}

                                      <div className="flex flex-wrap gap-2">
                                        {itemAction.mode === 'edit' && (
                                          <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={itemAction.points}
                                            onChange={(e) =>
                                              setItemAction((prev) => ({
                                                ...prev,
                                                points: e.target.value,
                                              }))
                                            }
                                            placeholder="Points"
                                            className="w-24 rounded-md border border-slate-300 px-2.5 py-1 text-xs tabular-nums focus:border-navy-800 focus:outline-none"
                                          />
                                        )}
                                        <input
                                          type="text"
                                          value={itemAction.reason}
                                          onChange={(e) =>
                                            setItemAction((prev) => ({
                                              ...prev,
                                              reason: e.target.value,
                                            }))
                                          }
                                          placeholder="Mandatory reason…"
                                          className="min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-navy-800 focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          disabled={isSavingThis}
                                          onClick={() => submitItemAction(entry)}
                                          className="rounded-md bg-navy-800 px-3 py-1 text-xs font-medium text-white hover:bg-navy-900 cursor-pointer"
                                        >
                                          Save
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setItemAction({
                                              entryId: null,
                                              mode: null,
                                              points: '',
                                              reason: '',
                                              error: '',
                                            })
                                          }
                                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>

                                      {itemAction.mode === 'reject' && (
                                        <div className="flex flex-wrap gap-1.5">
                                          {REJECTION_PRESETS.map((preset) => (
                                            <button
                                              key={preset}
                                              type="button"
                                              onClick={() =>
                                                setItemAction((prev) => ({
                                                  ...prev,
                                                  reason: preset,
                                                }))
                                              }
                                              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 hover:border-navy-800 cursor-pointer"
                                            >
                                              {preset}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right Column: Clean Embedded PDF / Evidence Preview */}
                <section className="flex flex-col rounded-lg border border-slate-200 bg-white xl:sticky xl:top-20 xl:col-span-5 xl:h-[calc(100vh-11rem)]">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Evidence Preview
                        </p>
                        <p className="truncate text-xs font-medium text-slate-900">
                          {selectedEntry?.title || 'Select an achievement'}
                        </p>
                      </div>

                      {activePreviewUrl && (
                        <a
                          href={activeFile?.webViewLink || activePreviewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-navy-800 hover:underline"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {selectedFiles.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {selectedFiles.map((file, idx) => (
                          <button
                            key={`${file.fileId || file.name}-${idx}`}
                            type="button"
                            onClick={() => setSelectedFileIndex(idx)}
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                              idx === selectedFileIndex
                                ? 'bg-navy-800 text-white'
                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Paperclip className="h-3 w-3" />
                            <span className="max-w-[160px] truncate">
                              {file.scholarLabel
                                ? `${file.scholarLabel}: ${file.name || `File ${idx + 1}`}`
                                : file.name || `File ${idx + 1}`}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative flex-1 bg-slate-50 min-h-[340px]">
                    {activePreviewUrl ? (
                      <iframe
                        key={activePreviewUrl}
                        src={activePreviewUrl}
                        title={activeFile?.name || 'Evidence Preview'}
                        className="h-full w-full border-0"
                        allow="autoplay"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-slate-500">
                        <FileText className="mb-2 h-8 w-8 text-slate-300" />
                        No Drive file attached to this entry.
                      </div>
                    )}
                  </div>

                  {selectedEntry && (
                    <div className="border-t border-slate-200 px-4 py-2.5 text-xs space-y-1.5">
                      {activeFileId && (
                        <p className="text-[11px] text-slate-400">
                          File ID: <code className="font-mono">{activeFileId}</code>
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3">
                        {(selectedEntry.links || []).map((lnk, idx) => (
                          <a
                            key={`${lnk.url}-${idx}`}
                            href={lnk.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-navy-800 hover:underline"
                          >
                            <Link2 className="h-3 w-3" />
                            <span className="max-w-[180px] truncate">
                              {lnk.label || lnk.url}
                            </span>
                          </a>
                        ))}
                        {selectedEntry.exat_url && (
                          <a
                            href={selectedEntry.exat_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-slate-700 hover:underline"
                          >
                            EXAT <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {(selectedEntry.links || []).length === 0 &&
                          !selectedEntry.exat_url && (
                            <span className="text-[11px] text-slate-400">
                              No external links attached.
                            </span>
                          )}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {toastText && (
        <div
          role="status"
          className="fixed bottom-5 right-6 z-40 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <Check className="h-3.5 w-3.5 text-emerald-700" />
          <span>{toastText}</span>
        </div>
      )}
    </div>
  );
}
