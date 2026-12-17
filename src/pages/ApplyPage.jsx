import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Info,
  Link2,
  Loader2,
  Lock,
  Paperclip,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import AddEntryDrawer from '../components/AddEntryDrawer';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import {
  DEFAULT_AWARD_SETTINGS,
  createEmptyApplication,
  fetchAwardSettings,
  loadMyApplication,
  saveApplicationDraft,
} from '../lib/applications';
import { fetchDepartments } from '../lib/departments';
import {
  CATEGORIES,
  SCORING_LOOKUP,
  TRACKS,
  calculateRPIGrantBreakdown,
  getActiveCategoriesForTrack,
  getSubcategoriesForTrack,
} from '../lib/scoring';

const STEPS = [
  { id: 1, title: 'Track & Particulars', subtitle: 'Role & department details' },
  { id: 2, title: 'Category Evidence', subtitle: 'Achievements & uploads' },
  { id: 3, title: 'Summary & Submit', subtitle: 'Review RPI & lock' },
];

function formatRuleBadge(category, sub) {
  if (category === 'A') {
    return sub.equalForAllAuthors
      ? `All authors: ${sub.P1} pts`
      : `P1: ${sub.P1} | P2: ${sub.P2}`;
  }
  if (category === 'B') {
    return sub.PI === sub.CO_PI
      ? `${sub.PI} pts`
      : `PI: ${sub.PI} | Co-PI: ${sub.CO_PI}`;
  }
  if (category === 'C') {
    return sub.isFormula ? 'FLOOR(amt / 5000) * 5' : `${sub.points} pts`;
  }
  if (category === 'D' || category === 'G') {
    return `${sub.points} pts`;
  }
  if (category === 'E' || category === 'F') {
    return `Faculty: ${sub.faculty ?? 'N/A'} | Scholar: ${sub.scholar ?? 'N/A'}`;
  }
  return '';
}

export default function ApplyPage() {
  const { user } = useAuth();

  const [loadingPage, setLoadingPage] = useState(true);
  const [settings, setSettings] = useState({ ...DEFAULT_AWARD_SETTINGS });
  const [departments, setDepartments] = useState([]);
  const [application, setApplication] = useState(() => createEmptyApplication(user));
  const [entries, setEntries] = useState([]);
  const [currentStep, setCurrentStep] = useState(1);
  const [activeCategory, setActiveCategory] = useState('A');

  const [drawerState, setDrawerState] = useState({
    isOpen: false,
    category: 'A',
    subcategory: 'Q1_JOURNAL',
    initialEntry: null,
  });

  const [saveState, setSaveState] = useState({
    status: 'idle', // idle | saving | saved | error
    message: '',
    source: 'supabase',
  });
  const [pageError, setPageError] = useState('');
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submittingFinal, setSubmittingFinal] = useState(false);

  const hasHydratedRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const autoSaveTimerRef = useRef(null);

  const isSubmitted =
    application.status === 'submitted' ||
    application.status === 'reviewed' ||
    application.status === 'completed';
  const submissionsClosed = settings.submissions_open === false && !isSubmitted;
  const isReadOnly = isSubmitted || submissionsClosed;

  // Hydrate settings & draft on mount
  useEffect(() => {
    let mounted = true;

    async function init() {
      setLoadingPage(true);
      setPageError('');
      try {
        const [loadedSettings, loadedApp, loadedDepts] = await Promise.all([
          fetchAwardSettings(),
          loadMyApplication(user),
          fetchDepartments({ includeInactive: false }),
        ]);

        if (!mounted) return;
        setSettings(loadedSettings);
        setDepartments(loadedDepts.departments || []);
        setApplication(loadedApp.application);
        setEntries(loadedApp.entries);
        setSaveState({
          status: 'saved',
          message:
            loadedApp.source === 'local'
              ? 'Draft stored locally (Supabase placeholders active)'
              : 'Draft synced with Supabase',
          source: loadedApp.source,
        });

        if (
          loadedApp.application.status === 'submitted' ||
          loadedApp.application.status === 'reviewed' ||
          loadedApp.application.status === 'completed'
        ) {
          setCurrentStep(3);
        }
      } catch (err) {
        if (mounted) {
          setPageError(err.message || 'Unable to load application data.');
        }
      } finally {
        if (mounted) {
          setLoadingPage(false);
        }
      }
    }

    init();
    return () => {
      mounted = false;
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [user]);

  const activeCategories = useMemo(
    () => getActiveCategoriesForTrack(application.track),
    [application.track]
  );

  // Keep activeCategory valid when toggling track
  useEffect(() => {
    if (!activeCategories.includes(activeCategory)) {
      setActiveCategory('A');
    }
  }, [activeCategories, activeCategory]);

  const rpiBreakdown = useMemo(
    () => calculateRPIGrantBreakdown(entries, application.track),
    [entries, application.track]
  );

  // Detect any entries incompatible with current track
  const incompatibleEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (!activeCategories.includes(entry.category)) return true;
      const spec = SCORING_LOOKUP[entry.category]?.[entry.subcategory];
      return spec ? !spec.tracks.includes(application.track) : false;
    });
  }, [entries, activeCategories, application.track]);

  const performSaveDraft = useCallback(
    async (appSnapshot, entriesSnapshot) => {
      if (appSnapshot.status === 'submitted' || appSnapshot.status === 'reviewed') {
        return;
      }

      setSaveState((prev) => ({
        ...prev,
        status: 'saving',
        message: 'Auto-saving draft...',
      }));

      try {
        const result = await saveApplicationDraft(
          user,
          appSnapshot,
          entriesSnapshot,
          'draft'
        );

        setApplication((prev) => ({
          ...prev,
          id: result.application.id,
          updated_at: result.application.updated_at,
        }));

        // Sync database-generated IDs onto entries without re-triggering auto-save
        setEntries((prevEntries) => {
          if (prevEntries.length !== result.entries.length) return prevEntries;
          const needsIdSync = prevEntries.some(
            (item, idx) => item.id !== result.entries[idx]?.id
          );
          if (needsIdSync) {
            skipNextAutoSaveRef.current = true;
            return result.entries;
          }
          return prevEntries;
        });

        setSaveState({
          status: 'saved',
          message:
            result.source === 'local'
              ? 'Saved locally (Supabase unconfigured)'
              : 'All changes auto-saved',
          source: result.source,
        });
      } catch (err) {
        setSaveState({
          status: 'error',
          message: err.message || 'Auto-save failed',
          source: 'supabase',
        });
      }
    },
    [user]
  );

  // Debounced auto-save whenever application or entries change in draft mode
  useEffect(() => {
    if (loadingPage || isReadOnly) {
      return undefined;
    }

    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      return undefined;
    }

    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return undefined;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    setSaveState((prev) => ({
      ...prev,
      status: 'saving',
      message: 'Unsaved changes...',
    }));

    autoSaveTimerRef.current = setTimeout(() => {
      performSaveDraft(application, entries);
    }, 1000);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [application, entries, loadingPage, isReadOnly, performSaveDraft]);

  function updateField(field, value) {
    if (isReadOnly) return;
    setApplication((prev) => ({ ...prev, [field]: value }));
  }

  function handleSaveEntry(entryPayload) {
    if (isReadOnly) return;
    setEntries((prev) => {
      const idx = prev.findIndex((item) => item.id === entryPayload.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = entryPayload;
        return next;
      }
      return [...prev, entryPayload];
    });
  }

  function handleDeleteEntry(entryId) {
    if (isReadOnly) return;
    setEntries((prev) => prev.filter((item) => item.id !== entryId));
  }

  function validateBeforeSubmit() {
    if (!application.applicant_name?.trim()) {
      return 'Step 1: Full Name is required.';
    }
    if (!application.department?.trim()) {
      return 'Step 1: Department is required.';
    }
    if (application.track === TRACKS.FACULTY && !application.designation?.trim()) {
      return 'Step 1: Faculty Designation is required.';
    }
    if (application.track === TRACKS.SCHOLAR) {
      if (!application.university_reg_no?.trim()) {
        return 'Step 1: University Registration Number is required for Scholars.';
      }
      if (!application.guide_name?.trim()) {
        return 'Step 1: Research Supervisor / Guide Name is required for Scholars.';
      }
    }
    if (!application.declaration_accepted) {
      return 'Step 3: Please accept the declaration checkbox before submitting.';
    }
    return null;
  }

  async function handleFinalSubmit() {
    setPageError('');
    const validationErr = validateBeforeSubmit();
    if (validationErr) {
      setPageError(validationErr);
      setSubmitConfirmOpen(false);
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    setSubmittingFinal(true);
    try {
      const result = await saveApplicationDraft(
        user,
        { ...application, declaration_accepted: true },
        entries,
        'submitted'
      );
      setApplication(result.application);
      setEntries(result.entries);
      setSubmitConfirmOpen(false);
      setSaveState({
        status: 'saved',
        message: 'Application submitted & locked',
        source: result.source,
      });
    } catch (err) {
      setPageError(err.message || 'Final submission failed. Please try again.');
    } finally {
      setSubmittingFinal(false);
    }
  }

  if (loadingPage) {
    return (
      <div className="min-h-screen bg-[#faf8f4]">
        <Navbar />
        <div className="flex flex-col items-center justify-center py-28">
          <Loader2 className="h-8 w-8 animate-spin text-maroon-800" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Loading your application draft &amp; award settings...
          </p>
        </div>
      </div>
    );
  }

  const applicableBenchmark =
    application.track === TRACKS.FACULTY
      ? settings.min_rpi_dept_faculty
      : settings.min_rpi_dept_scholar;

  return (
    <div className="min-h-screen bg-[#faf8f4] pb-28">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* Top Banner & Status */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gold-600">
              Assessment Window: {settings.assessment_start} to {settings.assessment_end}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
              Santhome Research Awards Application
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {isSubmitted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-900">
                <Lock className="h-3.5 w-3.5" />
                Submitted &amp; Locked
                {application.submitted_at
                  ? ` · ${new Date(application.submitted_at).toLocaleDateString()}`
                  : ''}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => performSaveDraft(application, entries)}
                disabled={isReadOnly || saveState.status === 'saving'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-stone-50 disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5 text-maroon-800" />
                Save Draft Now
              </button>
            )}
          </div>
        </div>

        {/* Submissions Closed / Submitted Alerts */}
        {submissionsClosed && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Submissions are currently closed</p>
              <p className="mt-0.5 text-xs text-amber-900">
                The Research Committee has closed new submissions in Award Settings. Your
                draft is view-only.
              </p>
            </div>
          </div>
        )}

        {isSubmitted && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-bold">Application Submitted &amp; Locked</p>
              <p className="mt-0.5 text-xs text-emerald-900">
                Your submission is locked for verification by your Department HOD and the
                Research Committee. Claimed RPI:{' '}
                <strong className="tabular-nums">{rpiBreakdown.rpi.toFixed(2)}</strong>.
              </p>
            </div>
          </div>
        )}

        {pageError && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            <p>{pageError}</p>
          </div>
        )}

        {/* 3-Step Stepper */}
        <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STEPS.map((step) => {
            const active = currentStep === step.id;
            const completed = currentStep > step.id || isSubmitted;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStep(step.id)}
                className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  active
                    ? 'border-maroon-800 bg-white shadow-xs ring-1 ring-maroon-800'
                    : 'border-stone-200 bg-white/75 hover:bg-white'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                    active
                      ? 'bg-maroon-800 text-white'
                      : completed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  {completed && !active ? <Check className="h-4 w-4" /> : step.id}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{step.title}</p>
                  <p className="text-xs text-slate-500">{step.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* STEP 1: Track & Particulars */}
        {currentStep === 1 && (
          <section className="space-y-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs sm:p-8">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">
                1. Select Award Track &amp; Applicant Particulars
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose your track below. Particulars and category forms update
                automatically.
              </p>
            </div>

            {/* Track Selection Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => updateField('track', TRACKS.FACULTY)}
                className={`flex items-start gap-4 rounded-2xl border p-5 text-left transition cursor-pointer disabled:cursor-not-allowed ${
                  application.track === TRACKS.FACULTY
                    ? 'border-maroon-800 bg-maroon-50/40 ring-2 ring-maroon-800/20'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    application.track === TRACKS.FACULTY
                      ? 'bg-maroon-800 text-white'
                      : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-serif text-xl font-bold text-slate-900">
                    Faculty Track (Unified)
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Automatically qualifies for both Best Research Faculty (Department)
                    and Best Research Faculty (College). Categories A–F.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => updateField('track', TRACKS.SCHOLAR)}
                className={`flex items-start gap-4 rounded-2xl border p-5 text-left transition cursor-pointer disabled:cursor-not-allowed ${
                  application.track === TRACKS.SCHOLAR
                    ? 'border-maroon-800 bg-maroon-50/40 ring-2 ring-maroon-800/20'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    application.track === TRACKS.SCHOLAR
                      ? 'bg-maroon-800 text-white'
                      : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-serif text-xl font-bold text-slate-900">
                    Research Scholar Track
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Evaluates full-time and part-time Ph.D. scholars for Best Research
                    Scholar (Department). Categories A–C &amp; E–G.
                  </p>
                </div>
              </button>
            </div>

            {incompatibleEntries.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  You have <strong>{incompatibleEntries.length}</strong> achievement entry
                  (e.g., Category {incompatibleEntries.map((e) => e.category).join(', ')})
                  that only applies to the other track. Those entries are excluded from
                  your {application.track} RPI calculation.
                </p>
              </div>
            )}

            {/* Common Particulars */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name (with Title) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={application.applicant_name}
                  onChange={(e) => updateField('applicant_name', e.target.value)}
                  placeholder="Dr. / Mr. / Ms. Full Name"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm disabled:bg-stone-50 focus:border-maroon-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Department <span className="text-rose-600">*</span>
                </label>
                <select
                  disabled={isReadOnly}
                  value={application.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-50 focus:border-maroon-800 focus:outline-none"
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => (
                    <option key={dept.id || dept.name} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                  {application.department &&
                    application.department !== 'Other' &&
                    !departments.some((d) => d.name === application.department) && (
                      <option value={application.department}>
                        {application.department}
                      </option>
                    )}
                  <option value="Other">Other / Interdisciplinary</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Registered Email
                </label>
                <input
                  type="email"
                  disabled
                  value={application.applicant_email || user?.email || ''}
                  className="w-full rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-sm text-slate-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  disabled={isReadOnly}
                  value={application.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+91 98..."
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm disabled:bg-stone-50 focus:border-maroon-800 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ORCID / Scopus Author ID / Google Scholar Profile URL (Optional)
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={application.orcid_scopus_id}
                  onChange={(e) => updateField('orcid_scopus_id', e.target.value)}
                  placeholder="https://orcid.org/0000-..."
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm disabled:bg-stone-50 focus:border-maroon-800 focus:outline-none"
                />
              </div>
            </div>

            {/* Conditional Faculty Particulars */}
            {application.track === TRACKS.FACULTY ? (
              <div className="rounded-2xl border border-stone-200 bg-[#faf8f4] p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-maroon-900">
                  Faculty-Specific Particulars
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Designation <span className="text-rose-600">*</span>
                    </label>
                    <select
                      disabled={isReadOnly}
                      value={application.designation}
                      onChange={(e) => updateField('designation', e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                    >
                      <option value="Assistant Professor">Assistant Professor</option>
                      <option value="Associate Professor">Associate Professor</option>
                      <option value="Professor">Professor</option>
                      <option value="Adjunct / Guest Faculty">
                        Adjunct / Guest Faculty
                      </option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Faculty / Employee ID
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={application.employee_id}
                      onChange={(e) => updateField('employee_id', e.target.value)}
                      placeholder="Optional institutional code"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isReadOnly}
                      checked={Boolean(application.is_research_guide)}
                      onChange={(e) =>
                        updateField('is_research_guide', e.target.checked)
                      }
                      className="h-4 w-4 rounded accent-maroon-800"
                    />
                    Recognized Ph.D. Research Guide
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isReadOnly}
                      checked={Boolean(application.previous_college_winner)}
                      onChange={(e) =>
                        updateField('previous_college_winner', e.target.checked)
                      }
                      className="h-4 w-4 rounded accent-maroon-800"
                    />
                    Previous College-level Best Research Faculty winner
                    {settings.exclude_previous_college_winners && (
                      <span className="text-[11px] font-normal text-slate-500">
                        (excluded from College Award per settings)
                      </span>
                    )}
                  </label>
                </div>
              </div>
            ) : (
              /* Conditional Scholar Particulars */
              <div className="rounded-2xl border border-stone-200 bg-[#faf8f4] p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-maroon-900">
                  Research Scholar Particulars
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Registration Mode <span className="text-rose-600">*</span>
                    </label>
                    <select
                      disabled={isReadOnly}
                      value={application.scholar_type}
                      onChange={(e) => updateField('scholar_type', e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                    >
                      <option value="Full-Time">Full-Time</option>
                      <option value="Part-Time">Part-Time</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      University Reg. No. <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={application.university_reg_no}
                      onChange={(e) => updateField('university_reg_no', e.target.value)}
                      placeholder="Ph.D. Reg. Number"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Research Guide Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={application.guide_name}
                      onChange={(e) => updateField('guide_name', e.target.value)}
                      placeholder="Dr. Supervisor Name"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Year of Registration
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={application.admission_year}
                      onChange={(e) => updateField('admission_year', e.target.value)}
                      placeholder="e.g., 2023"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* STEP 2: Category-by-Category Evidence */}
        {currentStep === 2 && (
          <section className="space-y-6">
            {/* Category Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {activeCategories.map((code) => {
                const cat = CATEGORIES[code];
                const catEntriesCount = entries.filter(
                  (e) => e.category === code
                ).length;
                const catRawPoints = rpiBreakdown.categoryTotals[code] || 0;
                const active = activeCategory === code;

                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setActiveCategory(code)}
                    className={`flex min-w-[165px] flex-col rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                      active
                        ? 'border-maroon-800 bg-maroon-900 text-white shadow-sm'
                        : 'border-stone-200 bg-white text-slate-800 hover:border-maroon-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          active ? 'text-gold-200' : 'text-maroon-800'
                        }`}
                      >
                        Cat. {code} ({cat.weightLabel})
                      </span>
                      <span
                        className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          active
                            ? 'bg-white/15 text-white'
                            : 'bg-stone-100 text-slate-700'
                        }`}
                      >
                        {catEntriesCount}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs font-semibold">
                      {cat.name}
                    </p>
                    <p
                      className={`mt-1 tabular-nums text-xs ${
                        active ? 'text-stone-200' : 'text-slate-500'
                      }`}
                    >
                      Raw: <strong>{catRawPoints}</strong> pts
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Category Workspace */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-col justify-between gap-3 border-b border-stone-200 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-slate-900">
                    Category {activeCategory}: {CATEGORIES[activeCategory]?.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Weightage: <strong>{CATEGORIES[activeCategory]?.weightLabel}</strong>{' '}
                    &bull; Raw Points:{' '}
                    <strong className="tabular-nums text-maroon-800">
                      {rpiBreakdown.categoryTotals[activeCategory] || 0}
                    </strong>{' '}
                    &bull; Weighted Contribution:{' '}
                    <strong className="tabular-nums text-maroon-800">
                      {(rpiBreakdown.weightedTotals[activeCategory] || 0).toFixed(2)}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Overlap Rule Tooltip Banner */}
              {CATEGORIES[activeCategory]?.overlapNote && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <p>{CATEGORIES[activeCategory].overlapNote}</p>
                </div>
              )}

              {/* Subcategories List */}
              <div className="mt-5 space-y-4">
                {getSubcategoriesForTrack(activeCategory, application.track).map(
                  (sub) => {
                    const subEntries = entries.filter(
                      (e) =>
                        e.category === activeCategory && e.subcategory === sub.code
                    );
                    const subPoints = subEntries.reduce(
                      (sum, item) => sum + (Number(item.claimed_points) || 0),
                      0
                    );

                    return (
                      <div
                        key={sub.code}
                        className="rounded-xl border border-stone-200 bg-[#faf8f4] p-4"
                      >
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">
                                {sub.label}
                              </h3>
                              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-maroon-800 ring-1 ring-stone-200">
                                {formatRuleBadge(activeCategory, sub)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              <span className="tabular-nums font-semibold text-slate-700">
                                {subEntries.length}{' '}
                                {subEntries.length === 1 ? 'entry' : 'entries'}
                              </span>{' '}
                              &bull; Subtotal:{' '}
                              <span className="tabular-nums font-semibold text-slate-800">
                                {subPoints} pts
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={isReadOnly}
                            onClick={() =>
                              setDrawerState({
                                isOpen: true,
                                category: activeCategory,
                                subcategory: sub.code,
                                initialEntry: null,
                              })
                            }
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-maroon-800 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Entry
                          </button>
                        </div>

                        {/* Added Entries under this Subcategory */}
                        {subEntries.length > 0 && (
                          <div className="mt-3 space-y-2.5 border-t border-stone-200/80 pt-3">
                            {subEntries.map((entry) => (
                              <div
                                key={entry.id}
                                className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3.5 sm:flex-row sm:items-start"
                              >
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-slate-900">
                                      {entry.title}
                                    </p>
                                    <span className="tabular-nums rounded-full bg-maroon-50 px-2.5 py-0.5 text-xs font-bold text-maroon-900">
                                      {entry.claimed_points} pts
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                                    {entry.event_date && (
                                      <span>Date: {entry.event_date}</span>
                                    )}
                                    {entry.author_role && (
                                      <span>Author Role: {entry.author_role}</span>
                                    )}
                                    {entry.project_role && (
                                      <span>Project Role: {entry.project_role}</span>
                                    )}
                                    {entry.sanctioned_amount && (
                                      <span className="tabular-nums">
                                        Sanctioned: ₹
                                        {Number(entry.sanctioned_amount).toLocaleString(
                                          'en-IN'
                                        )}{' '}
                                        ({entry.duration_years} yr)
                                      </span>
                                    )}
                                    {entry.amount_received && (
                                      <span className="tabular-nums">
                                        Received: ₹
                                        {Number(entry.amount_received).toLocaleString(
                                          'en-IN'
                                        )}
                                      </span>
                                    )}
                                    {entry.metadata?.detail && (
                                      <span>{entry.metadata.detail}</span>
                                    )}
                                  </div>

                                  {/* Files, Links & Optional EXAT */}
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    {(entry.files || []).map((file, fIdx) => (
                                      <a
                                        key={`${file.fileId || file.name}-${fIdx}`}
                                        href={file.previewUrl || file.webViewLink || '#'}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-maroon-800 hover:bg-maroon-50"
                                      >
                                        <Paperclip className="h-3 w-3" />
                                        <span className="max-w-[150px] truncate">
                                          {file.name}
                                        </span>
                                      </a>
                                    ))}
                                    {(entry.links || []).map((lnk, lIdx) => (
                                      <a
                                        key={`${lnk.url}-${lIdx}`}
                                        href={lnk.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:text-maroon-800"
                                      >
                                        <Link2 className="h-3 w-3" />
                                        <span className="max-w-[160px] truncate">
                                          {lnk.label || lnk.url}
                                        </span>
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    ))}
                                    {entry.exat_url && (
                                      <a
                                        href={entry.exat_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-maroon-800"
                                      >
                                        EXAT Ref
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    )}
                                  </div>
                                </div>

                                {!isReadOnly && (
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDrawerState({
                                          isOpen: true,
                                          category: entry.category,
                                          subcategory: entry.subcategory,
                                          initialEntry: entry,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEntry(entry.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Remove
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          </section>
        )}

        {/* STEP 3: Consolidated Summary & Submit */}
        {currentStep === 3 && (
          <section className="space-y-6">
            {/* Consolidated RPI Table */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-col justify-between gap-3 border-b border-stone-200 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-slate-900">
                    3. Consolidated RPI Summary &amp; Declaration
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Applicant:{' '}
                    <strong>
                      {application.applicant_name || 'Not specified'}
                    </strong>{' '}
                    &bull; Dept:{' '}
                    <strong>{application.department || 'Not specified'}</strong> &bull;
                    Track:{' '}
                    <strong className="capitalize">{application.track}</strong>
                  </p>
                </div>

                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Particulars
                  </button>
                )}
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-[#faf8f4] text-xs font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Entries</th>
                      <th className="px-4 py-3 text-right">Raw Points</th>
                      <th className="px-4 py-3 text-right">Weight</th>
                      <th className="px-4 py-3 text-right">Weighted Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {activeCategories.map((code) => {
                      const cat = CATEGORIES[code];
                      const count = entries.filter((e) => e.category === code).length;
                      const rawPts = rpiBreakdown.categoryTotals[code] || 0;
                      const weightedPts = rpiBreakdown.weightedTotals[code] || 0;

                      return (
                        <tr key={code} className="hover:bg-stone-50/70">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <span className="font-bold text-maroon-800">
                              {code}.
                            </span>{' '}
                            {cat.name}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                            {count}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-800">
                            {rawPts}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                            {cat.weightLabel}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold text-maroon-900">
                            {weightedPts.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-maroon-900/20 bg-maroon-50/60">
                      <td className="px-4 py-3.5 font-serif text-lg font-bold text-maroon-950">
                        Total Claimed RPI
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-slate-700">
                        {entries.length}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-slate-500">
                        &mdash;
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-slate-500">
                        Formula
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-xl font-bold text-maroon-900">
                        {rpiBreakdown.rpi.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-[#faf8f4] px-4 py-2.5 text-xs text-slate-600">
                <span>
                  Award Qualification Benchmark ({application.track}):{' '}
                  <strong className="tabular-nums text-slate-900">
                    {applicableBenchmark} RPI
                  </strong>
                </span>
                <span
                  className={`font-semibold ${
                    rpiBreakdown.rpi >= applicableBenchmark
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {rpiBreakdown.rpi >= applicableBenchmark
                    ? 'Meets minimum benchmark'
                    : `Currently below ${applicableBenchmark} benchmark`}
                </span>
              </div>
            </div>

            {/* Complete Evidence List */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-maroon-800" />
                  <h3 className="font-serif text-xl font-bold text-slate-900">
                    Submitted Evidence Inventory ({entries.length})
                  </h3>
                </div>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="text-xs font-semibold text-maroon-800 hover:underline cursor-pointer"
                  >
                    Modify Entries
                  </button>
                )}
              </div>

              {entries.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No achievement entries added. All sections (A–G) are optional—any
                  empty section scores 0, and your Claimed RPI will be submitted as{' '}
                  <strong className="tabular-nums text-slate-700">0.00</strong>.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-stone-200">
                  {entries.map((entry, idx) => (
                    <div
                      key={entry.id || idx}
                      className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-slate-900">
                          <span className="mr-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs font-bold text-maroon-800">
                            {entry.category} &bull; {entry.subcategory}
                          </span>
                          {entry.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{(entry.files || []).length} file(s)</span>
                          <span>&bull;</span>
                          <span>{(entry.links || []).length} link(s)</span>
                          {entry.exat_url && (
                            <>
                              <span>&bull;</span>
                              <a
                                href={entry.exat_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-maroon-800 hover:underline"
                              >
                                EXAT URL
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 text-sm font-bold text-maroon-900">
                        {entry.claimed_points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Declaration & Final Submit */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 text-maroon-900">
                <FileCheck2 className="h-5 w-5" />
                <h3 className="font-serif text-xl font-bold">
                  Applicant Declaration &amp; Final Submission
                </h3>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-stone-200 bg-[#faf8f4] p-4 text-xs leading-relaxed text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isReadOnly}
                  checked={Boolean(application.declaration_accepted)}
                  onChange={(e) =>
                    updateField('declaration_accepted', e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-maroon-800"
                />
                <span>
                  I solemnly declare that all research achievements, funding figures,
                  and supporting evidence submitted for the{' '}
                  <strong>Santhome Research Awards 2025–2026</strong> belong to the
                  specified assessment period ({settings.assessment_start} to{' '}
                  {settings.assessment_end}), comply with all non-duplication rules
                  (no duplicate Scopus/WoS claims, no Filed + Granted double claims,
                  and no Proposal Submission + Sanction double claims), and are true to
                  the best of my knowledge.
                </span>
              </label>

              {!isSubmitted && (
                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  {submitConfirmOpen ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-maroon-800/25 bg-maroon-50 px-4 py-3">
                      <span className="text-xs font-semibold text-maroon-950">
                        Submitting will lock your application against further edits.
                        Proceed?
                      </span>
                      <button
                        type="button"
                        disabled={submittingFinal}
                        onClick={() => setSubmitConfirmOpen(false)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={submittingFinal}
                        onClick={handleFinalSubmit}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-maroon-900 disabled:opacity-60 cursor-pointer"
                      >
                        {submittingFinal ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Confirm &amp; Lock Submission
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        setPageError('');
                        const err = validateBeforeSubmit();
                        if (err) {
                          setPageError(err);
                          return;
                        }
                        setSubmitConfirmOpen(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      Submit Application
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Sticky Bottom Live Claimed RPI Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-300 bg-white/95 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-maroon-900 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-gold-200">
                {application.track}
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Live Claimed RPI
                </p>
                <p className="tabular-nums text-xl font-bold leading-none text-maroon-900">
                  {rpiBreakdown.rpi.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-1.5 lg:flex">
              {activeCategories.map((code) => (
                <span
                  key={code}
                  className="tabular-nums rounded-md border border-stone-200 bg-[#faf8f4] px-2 py-1 text-[11px] font-semibold text-slate-700"
                >
                  {code}: {rpiBreakdown.categoryTotals[code] || 0}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 sm:inline-flex">
              {saveState.status === 'saving' && (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-maroon-800" />
                  <span>{saveState.message}</span>
                </>
              )}
              {saveState.status === 'saved' && (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{saveState.message}</span>
                </>
              )}
              {saveState.status === 'error' && (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                  <span className="text-rose-700">{saveState.message}</span>
                </>
              )}
            </span>

            <div className="flex items-center gap-2">
              {currentStep > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              )}
              {currentStep < 3 && (
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => Math.min(3, s + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-maroon-800 px-4 py-2 text-xs font-semibold text-white hover:bg-maroon-900 cursor-pointer"
                >
                  Next Step
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Entry Slide-Over Drawer */}
      <AddEntryDrawer
        isOpen={drawerState.isOpen}
        onClose={() => setDrawerState((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveEntry}
        category={drawerState.category}
        subcategory={drawerState.subcategory}
        track={application.track}
        application={application}
        settings={settings}
        initialEntry={drawerState.initialEntry}
        existingEntries={entries}
      />
    </div>
  );
}
