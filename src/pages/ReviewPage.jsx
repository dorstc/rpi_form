import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  FileText,
  Filter,
  GraduationCap,
  Link2,
  Loader2,
  Lock,
  Paperclip,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  XCircle,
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
} from '../lib/reviews';
import {
  CATEGORIES,
  SCORING_LOOKUP,
  TRACKS,
  calculateRPIGrantBreakdown,
  getActiveCategoriesForTrack,
} from '../lib/scoring';

const REJECTION_PRESETS = [
  'Duplicate Scopus / WoS claim',
  'Filed + Granted patent double claim',
  'Proposal submission + sanction double claim',
  'Outside assessment period (Dec 2025 – Nov 2026)',
  'Insufficient / unverifiable evidence',
];

function StatusBadge({ status }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
        <Check className="h-3 w-3" />
        Verified
      </span>
    );
  }
  if (status === 'adjusted') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
        <SlidersHorizontal className="h-3 w-3" />
        Edited
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 ring-1 ring-rose-200">
        <XCircle className="h-3 w-3" />
        Rejected / Duplicate
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
      Pending Decision
    </span>
  );
}

export default function ReviewPage() {
  const { user, role, assignedDepartment } = useAuth();

  const isDepartmentLocked =
    role === ROLES.REVIEWER &&
    Boolean(assignedDepartment) &&
    assignedDepartment.trim().toUpperCase() !== 'ALL';

  const lockedDeptName = isDepartmentLocked ? assignedDepartment.trim() : null;

  const [activeTab, setActiveTab] = useState('submitted'); // 'submitted' | 'completed'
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

  // Split-screen active application & evidence selection
  const [selectedApp, setSelectedApp] = useState(null);
  const [selectedEntryId, setSelectedEntryId] = useState(null);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [showBreakdown, setShowBreakdown] = useState(true);

  // Per-item action UI state ('edit' | 'reject' | null)
  const [itemAction, setItemAction] = useState({
    entryId: null,
    mode: null,
    points: '',
    reason: '',
    error: '',
  });
  const [savingEntryId, setSavingEntryId] = useState(null);
  const [completingReview, setCompletingReview] = useState(false);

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

  // Unique departments available in filter dropdown (from Supabase + applications)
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

  function openApplicationWorkspace(app) {
    setErrorMsg('');
    setSelectedApp(app);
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

  const claimedSummary = useMemo(() => {
    if (!selectedApp) return null;
    return calculateRPIGrantBreakdown(
      selectedApp.achievements || [],
      selectedApp.track,
      { useVerified: false }
    );
  }, [selectedApp]);

  const liveSummary = useMemo(() => {
    if (!selectedApp) return null;
    return computeVerifiedSummary(
      selectedApp.achievements || [],
      selectedApp.track
    );
  }, [selectedApp]);

  const groupedAchievements = useMemo(() => {
    if (!selectedApp) return [];
    const cats = getActiveCategoriesForTrack(selectedApp.track);
    const list = selectedApp.achievements || [];

    return cats
      .map((code) => ({
        code,
        category: CATEGORIES[code],
        entries: list.filter((e) => e.category === code),
      }))
      .filter((group) => group.entries.length > 0);
  }, [selectedApp]);

  async function applyEntryDecision(entry, { review_status, verified_points, review_reason }) {
    setErrorMsg('');
    setSavingEntryId(entry.id);
    try {
      const updatedRow = await saveAchievementReview(entry.id, {
        review_status,
        verified_points,
        review_reason,
        reviewed_by: user?.email,
      });

      setSelectedApp((prev) => {
        if (!prev) return prev;
        const nextAchievements = (prev.achievements || []).map((item) =>
          item.id === entry.id ? { ...item, ...updatedRow } : item
        );
        return { ...prev, achievements: nextAchievements };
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
        error: 'A verification reason is mandatory for overrides and rejections.',
      }));
      return;
    }

    if (itemAction.mode === 'edit') {
      const numericPts = Number(itemAction.points);
      if (!Number.isFinite(numericPts) || numericPts < 0) {
        setItemAction((prev) => ({
          ...prev,
          error: 'Enter a valid non-negative number of points.',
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
    if (!selectedApp || !liveSummary) return;
    setErrorMsg('');

    if (!liveSummary.allReviewed) {
      const remaining = liveSummary.totalCount - liveSummary.reviewedCount;
      setErrorMsg(
        `Please verify, edit, or reject all achievements before completing (${remaining} item${
          remaining === 1 ? '' : 's'
        } remaining).`
      );
      return;
    }

    setCompletingReview(true);
    try {
      await markApplicationReviewComplete(selectedApp.id, {
        verifiedCategoryTotals: liveSummary.categoryTotals,
        verifiedCategoryA: liveSummary.verifiedCategoryA,
        verifiedRpi: liveSummary.rpi,
        reviewedBy: user?.email,
      });

      setSelectedApp(null);
      await loadQueue();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to mark review complete.');
    } finally {
      setCompletingReview(false);
    }
  }

  // ============================================================================
  // SPLIT-SCREEN REVIEW WORKSPACE
  // ============================================================================
  if (selectedApp && liveSummary) {
    return (
      <div className="min-h-screen flex flex-col bg-[#faf8f4] pb-24">
        <Navbar />

        {/* Workspace Sub-Header */}
        <div className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Queue
              </button>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-xl font-bold text-slate-900 sm:text-2xl">
                    {selectedApp.applicant_name || selectedApp.applicant_email}
                  </h1>
                  <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-xs font-bold capitalize text-maroon-900">
                    {selectedApp.track}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {selectedApp.department}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {selectedApp.applicant_email}
                  {selectedApp.designation ? ` · ${selectedApp.designation}` : ''}
                  {selectedApp.university_reg_no
                    ? ` · Reg: ${selectedApp.university_reg_no}`
                    : ''}
                </p>
              </div>
            </div>

            {/* Live KPI Strip */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-stone-200 bg-[#faf8f4] px-3.5 py-2 text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Claimed RPI
                </p>
                <p className="tabular-nums text-base font-bold text-slate-700">
                  {Number(selectedApp.claimed_rpi || 0).toFixed(2)}
                </p>
              </div>

              <div className="rounded-xl border border-gold-400/50 bg-gold-100/70 px-3.5 py-2 text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-maroon-900">
                  Verified Cat. A (Tie-Break)
                </p>
                <p className="tabular-nums text-base font-bold text-maroon-950">
                  {liveSummary.verifiedCategoryA} pts
                </p>
              </div>

              <div className="rounded-xl bg-maroon-900 px-4 py-2 text-right text-white">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gold-200">
                  Live Verified RPI
                </p>
                <p className="tabular-nums text-lg font-bold text-gold-400">
                  {liveSummary.rpi.toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-auto mt-4 w-full max-w-[1600px] px-4 sm:px-6">
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <p>{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Reviewer Scoring Breakdown Report (Categories A–G) */}
        <div className="mx-auto mt-4 w-full max-w-[1600px] px-4 sm:px-6">
          <div className="rounded-2xl border border-stone-200 bg-white shadow-2xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBreakdown((prev) => !prev)}
              className="flex w-full items-center justify-between gap-4 border-b border-stone-200 bg-[#faf8f4] px-5 py-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Table2 className="h-4 w-4 text-maroon-800" />
                <div>
                  <h2 className="font-serif text-base font-bold text-slate-900 sm:text-lg">
                    Scoring Breakdown Report (Categories A–G)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Category-wise claimed items, weightage, claimed vs. verified points,
                    and total RPI score
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800">
                {showBreakdown ? 'Hide Table' : 'Show Table'}
                {showBreakdown ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>

            {showBreakdown && claimedSummary && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80 font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-2.5">Category (A–G)</th>
                      <th className="px-4 py-2.5 text-right">Claimed Items</th>
                      <th className="px-4 py-2.5 text-right">Weightage</th>
                      <th className="px-4 py-2.5 text-right">Claimed Points (Raw)</th>
                      <th className="px-4 py-2.5 text-right">Claimed Weighted</th>
                      <th className="px-4 py-2.5 text-right">Verified Points (Raw)</th>
                      <th className="px-4 py-2.5 text-right">Verified Weighted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {Object.values(CATEGORIES).map((cat) => {
                      const isTrackApplicable = cat.tracks.includes(
                        selectedApp.track === TRACKS.SCHOLAR
                          ? TRACKS.SCHOLAR
                          : TRACKS.FACULTY
                      );
                      const itemsInCat = (selectedApp.achievements || []).filter(
                        (e) => e.category === cat.code
                      ).length;
                      const claimedRaw = claimedSummary.categoryTotals[cat.code] || 0;
                      const claimedWeighted =
                        claimedSummary.weightedTotals[cat.code] || 0;
                      const verifiedRaw = liveSummary.categoryTotals[cat.code] || 0;
                      const verifiedWeighted =
                        liveSummary.weightedTotals[cat.code] || 0;

                      return (
                        <tr
                          key={cat.code}
                          className={
                            isTrackApplicable
                              ? 'hover:bg-stone-50/70'
                              : 'bg-stone-50/60 text-slate-400'
                          }
                        >
                          <td className="px-4 py-2.5 font-medium">
                            <span
                              className={`font-bold ${
                                isTrackApplicable ? 'text-maroon-800' : 'text-slate-400'
                              }`}
                            >
                              {cat.code}.
                            </span>{' '}
                            {cat.name}
                            {!isTrackApplicable && (
                              <span className="ml-2 rounded bg-stone-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                {cat.tracks[0] === TRACKS.FACULTY
                                  ? 'Faculty Only'
                                  : 'Scholar Only'}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {itemsInCat}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {isTrackApplicable ? cat.weightLabel : 'N/A'}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                            {isTrackApplicable ? claimedRaw : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {isTrackApplicable ? claimedWeighted.toFixed(2) : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                            {isTrackApplicable ? verifiedRaw : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-bold text-maroon-900">
                            {isTrackApplicable ? verifiedWeighted.toFixed(2) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-maroon-900/20 bg-maroon-50/60 font-bold text-slate-900">
                      <td className="px-4 py-3 font-serif text-sm text-maroon-950">
                        Total RPI Score
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {(selectedApp.achievements || []).length}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">Weighted</td>
                      <td className="px-4 py-3 text-right text-slate-500">&mdash;</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                        {claimedSummary.rpi.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">&mdash;</td>
                      <td className="px-4 py-3 text-right tabular-nums text-base text-maroon-900">
                        {liveSummary.rpi.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Split-Screen Workspace */}
        <div className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12">
          {/* LEFT PANE: Embedded Drive Preview + File/Link Switcher */}
          <section className="flex flex-col rounded-2xl border border-stone-200 bg-white shadow-2xs lg:sticky lg:top-20 lg:col-span-6 lg:h-[calc(100vh-11.5rem)]">
            <div className="border-b border-stone-200 px-5 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gold-600">
                    Evidence Previewer
                    {selectedEntry ? ` · Cat. ${selectedEntry.category}` : ''}
                  </p>
                  <h2 className="truncate text-sm font-bold text-slate-900">
                    {selectedEntry?.title || 'Select an achievement to inspect evidence'}
                  </h2>
                </div>

                {activePreviewUrl && (
                  <a
                    href={activeFile?.webViewLink || activePreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-maroon-800 hover:bg-maroon-50"
                  >
                    Open Tab
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {/* Multi-File Switcher */}
              {selectedFiles.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedFiles.map((file, idx) => {
                    const isActive = idx === selectedFileIndex;
                    return (
                      <button
                        key={`${file.fileId || file.name}-${idx}`}
                        type="button"
                        onClick={() => setSelectedFileIndex(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                          isActive
                            ? 'bg-maroon-800 text-white'
                            : 'border border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100'
                        }`}
                      >
                        <Paperclip className="h-3 w-3" />
                        <span className="max-w-[140px] truncate">
                          {file.name || `File ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Iframe Container */}
            <div className="relative flex-1 bg-stone-100 min-h-[340px]">
              {activePreviewUrl ? (
                <iframe
                  key={activePreviewUrl}
                  src={activePreviewUrl}
                  title={activeFile?.name || 'Evidence Preview'}
                  className="h-full w-full border-0"
                  allow="autoplay"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                  <FileText className="h-10 w-10 text-stone-400" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No Google Drive file attached to this achievement
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">
                    Use the external hyperlinks or optional EXAT reference below, or
                    click another achievement on the right.
                  </p>
                </div>
              )}
            </div>

            {/* Hyperlinks & Optional EXAT Footer */}
            {selectedEntry && (
              <div className="border-t border-stone-200 bg-[#faf8f4] px-5 py-3 space-y-2">
                {activeFileId && (
                  <p className="text-[11px] text-slate-500">
                    Drive File ID: <code className="font-mono">{activeFileId}</code>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {(selectedEntry.links || []).map((lnk, idx) => (
                    <a
                      key={`${lnk.url}-${idx}`}
                      href={lnk.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-maroon-800 hover:bg-maroon-50"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span className="max-w-[200px] truncate">
                        {lnk.label || lnk.url}
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}

                  {selectedEntry.exat_url && (
                    <a
                      href={selectedEntry.exat_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gold-400/60 bg-gold-100/70 px-2.5 py-1.5 text-xs font-semibold text-maroon-950 hover:bg-gold-100"
                    >
                      EXAT Reference
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}

                  {(selectedEntry.links || []).length === 0 && !selectedEntry.exat_url && (
                    <span className="text-xs text-slate-400">
                      No external hyperlinks or EXAT link attached.
                    </span>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* RIGHT PANE: Achievements Grouped by Category */}
          <section className="space-y-5 lg:col-span-6">
            {groupedAchievements.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No achievements found on this application.
                </p>
              </div>
            ) : (
              groupedAchievements.map((group) => {
                const catClaimed = group.entries.reduce(
                  (sum, e) => sum + (Number(e.claimed_points) || 0),
                  0
                );
                const catVerified = liveSummary.categoryTotals[group.code] || 0;

                return (
                  <div
                    key={group.code}
                    className="rounded-2xl border border-stone-200 bg-white shadow-2xs overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-[#faf8f4] px-5 py-3">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-maroon-800">
                          Category {group.code} ({group.category.weightLabel})
                        </span>
                        <h3 className="font-serif text-lg font-bold text-slate-900">
                          {group.category.name}
                        </h3>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-slate-500">
                          Claimed:{' '}
                          <strong className="tabular-nums text-slate-800">
                            {catClaimed}
                          </strong>
                        </p>
                        <p className="text-maroon-900">
                          Verified:{' '}
                          <strong className="tabular-nums">{catVerified}</strong> pts
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-stone-200">
                      {group.entries.map((entry) => {
                        const isInspecting = selectedEntry?.id === entry.id;
                        const isActionOpen = itemAction.entryId === entry.id;
                        const subLabel =
                          SCORING_LOOKUP[entry.category]?.[entry.subcategory]
                            ?.label || entry.subcategory;
                        const isSavingThis = savingEntryId === entry.id;

                        return (
                          <div
                            key={entry.id}
                            className={`p-4 transition ${
                              isInspecting ? 'bg-maroon-50/35' : 'bg-white'
                            }`}
                          >
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                              <div
                                onClick={() => selectEvidenceEntry(entry)}
                                className="min-w-0 flex-1 cursor-pointer space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                    {subLabel}
                                  </span>
                                  <StatusBadge status={entry.review_status} />
                                  {isInspecting && (
                                    <span className="rounded bg-maroon-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                      Previewing
                                    </span>
                                  )}
                                </div>

                                <p className="text-sm font-semibold text-slate-900">
                                  {entry.title}
                                </p>

                                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                                  {entry.event_date && (
                                    <span>Date: {entry.event_date}</span>
                                  )}
                                  {entry.author_role && (
                                    <span>Author: {entry.author_role}</span>
                                  )}
                                  {entry.project_role && (
                                    <span>Role: {entry.project_role}</span>
                                  )}
                                  {entry.sanctioned_amount && (
                                    <span className="tabular-nums">
                                      ₹
                                      {Number(entry.sanctioned_amount).toLocaleString(
                                        'en-IN'
                                      )}{' '}
                                      / {entry.duration_years} yr
                                    </span>
                                  )}
                                  {entry.amount_received && (
                                    <span className="tabular-nums">
                                      Consultancy: ₹
                                      {Number(entry.amount_received).toLocaleString(
                                        'en-IN'
                                      )}
                                    </span>
                                  )}
                                  <span>
                                    {(entry.files || []).length} file(s) &bull;{' '}
                                    {(entry.links || []).length} link(s)
                                  </span>
                                </div>

                                {entry.review_reason && (
                                  <p className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs text-slate-700">
                                    <strong>Reviewer Note:</strong>{' '}
                                    {entry.review_reason}
                                  </p>
                                )}
                              </div>

                              {/* Claimed vs Verified Score Pill */}
                              <div className="shrink-0 text-right">
                                <p className="text-[11px] text-slate-500">
                                  Claimed:{' '}
                                  <strong className="tabular-nums text-slate-800">
                                    {entry.claimed_points}
                                  </strong>
                                </p>
                                <p className="tabular-nums text-base font-bold text-maroon-900">
                                  Verified:{' '}
                                  {entry.verified_points !== null &&
                                  entry.verified_points !== undefined
                                    ? entry.verified_points
                                    : '—'}
                                </p>
                              </div>
                            </div>

                            {/* Per-Item Controls */}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => selectEvidenceEntry(entry)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:underline cursor-pointer"
                              >
                                <Paperclip className="h-3.5 w-3.5" />
                                Inspect Evidence
                              </button>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isSavingThis}
                                  onClick={() => handleQuickVerify(entry)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                                >
                                  {isSavingThis ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
                                  )}
                                  Verify ({entry.claimed_points})
                                </button>

                                <button
                                  type="button"
                                  disabled={isSavingThis}
                                  onClick={() => openItemAction(entry, 'edit')}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Edit Points
                                </button>

                                <button
                                  type="button"
                                  disabled={isSavingThis}
                                  onClick={() => openItemAction(entry, 'reject')}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 transition hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject / Duplicate
                                </button>
                              </div>
                            </div>

                            {/* Inline Edit Points / Reject Reason Panel */}
                            {isActionOpen && (
                              <div className="mt-3 rounded-xl border border-stone-300 bg-[#faf8f4] p-3.5 space-y-3">
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-bold uppercase tracking-wider text-slate-800">
                                    {itemAction.mode === 'edit'
                                      ? 'Override Verified Points (Reason Required)'
                                      : 'Reject / Mark Duplicate (0 Points · Reason Required)'}
                                  </p>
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
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>

                                {itemAction.error && (
                                  <p className="text-xs font-semibold text-rose-700">
                                    {itemAction.error}
                                  </p>
                                )}

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                  {itemAction.mode === 'edit' && (
                                    <div className="sm:col-span-4">
                                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                        Verified Points
                                      </label>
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
                                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                                      />
                                    </div>
                                  )}

                                  <div
                                    className={
                                      itemAction.mode === 'edit'
                                        ? 'sm:col-span-8'
                                        : 'sm:col-span-12'
                                    }
                                  >
                                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                      Mandatory Reason <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={itemAction.reason}
                                      onChange={(e) =>
                                        setItemAction((prev) => ({
                                          ...prev,
                                          reason: e.target.value,
                                        }))
                                      }
                                      placeholder="Explain override or rejection reason..."
                                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-maroon-800 focus:outline-none"
                                    />
                                  </div>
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
                                        className="rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:border-maroon-800/40 hover:text-maroon-900 cursor-pointer"
                                      >
                                        {preset}
                                      </button>
                                    ))}
                                  </div>
                                )}

                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    disabled={isSavingThis}
                                    onClick={() => submitItemAction(entry)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-white cursor-pointer ${
                                      itemAction.mode === 'edit'
                                        ? 'bg-amber-700 hover:bg-amber-800'
                                        : 'bg-rose-700 hover:bg-rose-800'
                                    }`}
                                  >
                                    {isSavingThis && (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    )}
                                    {itemAction.mode === 'edit'
                                      ? 'Save Point Override'
                                      : 'Confirm Reject (0 pts)'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>

        {/* Sticky Bottom Verification Bar */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-300 bg-white/95 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Review Progress
                </p>
                <p className="tabular-nums text-sm font-bold text-slate-900">
                  {liveSummary.reviewedCount} of {liveSummary.totalCount} items reviewed
                </p>
              </div>

              <div className="hidden h-8 w-px bg-stone-200 sm:block" />

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Verified Cat. A
                </p>
                <p className="tabular-nums text-sm font-bold text-slate-900">
                  {liveSummary.verifiedCategoryA} pts
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Finalized Verified RPI
                </p>
                <p className="tabular-nums text-lg font-bold text-maroon-900">
                  {liveSummary.rpi.toFixed(2)}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={completingReview}
              onClick={handleCompleteReview}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition cursor-pointer ${
                liveSummary.allReviewed
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-maroon-800 hover:bg-maroon-900'
              } disabled:opacity-60`}
            >
              {completingReview ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>
                {selectedApp.status === 'completed'
                  ? 'Update Completed Review'
                  : 'Mark Review Complete'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // REVIEW QUEUE VIEW
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#faf8f4]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-xs font-semibold text-maroon-900">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Reviewer Verification Desk (/review)
            </span>
            <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">
              Submission Verification Queue
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Reviewer: <span className="font-semibold">{user?.email}</span> &bull;{' '}
              Department Scope:{' '}
              <span className="inline-flex items-center gap-1 font-semibold text-maroon-800">
                {isDepartmentLocked && <Lock className="h-3 w-3" />}
                {role === ROLES.ADMIN
                  ? 'ALL (Admin Access)'
                  : assignedDepartment || 'ALL'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadQueue}
            disabled={loadingQueue}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingQueue ? 'animate-spin' : ''}`} />
            Refresh Queue
          </button>
        </div>

        {!supabaseConfigured && (
          <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Supabase environment variables are placeholders</p>
              <p className="mt-0.5">
                Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="font-mono">.env</code> to load submitted applications for
                review.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* Queue Card Container */}
        <div className="rounded-2xl border border-stone-200 bg-white shadow-2xs">
          {/* Tabs & Filters */}
          <div className="flex flex-col gap-4 border-b border-stone-200 p-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Pending / Completed Tabs */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('submitted')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'submitted'
                    ? 'bg-maroon-800 text-white shadow-2xs'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200/70'
                }`}
              >
                Pending Reviews
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('completed')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'completed'
                    ? 'bg-maroon-800 text-white shadow-2xs'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200/70'
                }`}
              >
                Completed Reviews
              </button>
            </div>

            {/* Department, Track, Search Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Filter className="h-3.5 w-3.5" />
                Filters:
              </div>

              {/* Department Filter */}
              <div className="relative">
                <select
                  disabled={isDepartmentLocked}
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="rounded-xl border border-stone-300 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-slate-600 focus:border-maroon-800 focus:outline-none"
                >
                  {!isDepartmentLocked && (
                    <option value="ALL">All Departments</option>
                  )}
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              {/* Track Filter */}
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-maroon-800 focus:outline-none"
              >
                <option value="ALL">All Tracks</option>
                <option value={TRACKS.FACULTY}>Faculty Track</option>
                <option value={TRACKS.SCHOLAR}>Scholar Track</option>
              </select>

              {/* Search */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, email, reg no..."
                  className="w-56 rounded-xl border border-stone-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-maroon-800 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Queue Table */}
          {loadingQueue ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-maroon-800" />
              <p className="mt-2.5 text-xs font-medium text-slate-500">
                Loading {activeTab === 'submitted' ? 'pending' : 'completed'} reviews...
              </p>
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="py-16 text-center px-4">
              <ClipboardCheck className="mx-auto h-9 w-9 text-stone-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                No {activeTab === 'submitted' ? 'pending' : 'completed'} submissions match
                your filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Submitted applications will appear here once applicants lock their forms in{' '}
                <code className="font-mono">/apply</code>.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#faf8f4] text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-5 py-3.5">Applicant</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Track</th>
                    <th className="px-5 py-3.5 text-right">Entries</th>
                    <th className="px-5 py-3.5 text-right">Claimed RPI</th>
                    <th className="px-5 py-3.5 text-right">Verified RPI</th>
                    <th className="px-5 py-3.5">
                      {activeTab === 'completed' ? 'Reviewed By' : 'Submitted'}
                    </th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredApplications.map((app) => {
                    const entryCount = (app.achievements || []).length;
                    return (
                      <tr
                        key={app.id}
                        className="transition hover:bg-stone-50/80"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">
                            {app.applicant_name || 'Unnamed Applicant'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {app.applicant_email}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                          {app.department || '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-maroon-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-maroon-900">
                            {app.track === TRACKS.FACULTY ? (
                              <Award className="h-3 w-3" />
                            ) : (
                              <GraduationCap className="h-3 w-3" />
                            )}
                            {app.track}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-xs font-semibold text-slate-700">
                          {entryCount}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-slate-800">
                          {Number(app.claimed_rpi || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums font-bold text-maroon-900">
                          {app.verified_rpi !== null && app.verified_rpi !== undefined
                            ? Number(app.verified_rpi).toFixed(2)
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {activeTab === 'completed' ? (
                            <div>
                              <p className="font-medium text-slate-700">
                                {app.reviewed_by || 'Reviewer'}
                              </p>
                              <p>
                                {app.reviewed_at
                                  ? new Date(app.reviewed_at).toLocaleDateString()
                                  : ''}
                              </p>
                            </div>
                          ) : app.submitted_at ? (
                            new Date(app.submitted_at).toLocaleDateString()
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openApplicationWorkspace(app)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-800 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-maroon-900 cursor-pointer"
                          >
                            {activeTab === 'completed' ? 'Inspect' : 'Review'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
