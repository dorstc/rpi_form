import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  Paperclip,
  Plus,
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
  calculateApplicationIncentives,
  calculateRPIGrantBreakdown,
  getActiveCategoriesForTrack,
  getEntryAssessment,
  getSubcategoriesForTrack,
  isJournalSubcategory,
} from '../lib/scoring';

function formatRuleBadge(category, sub) {
  if (category === 'A') {
    if (isJournalSubcategory(sub.code)) {
      return `Lead: ${sub.P1} pts · Co-author: ${sub.P2} pts · Incentive: ₹${(
        sub.incentive || 0
      ).toLocaleString('en-IN')}`;
    }
    return sub.equalForAllAuthors
      ? `${sub.P1} pts (all authors)`
      : `P1: ${sub.P1} · P2: ${sub.P2}`;
  }
  if (category === 'B') {
    return sub.PI === sub.CO_PI
      ? `${sub.PI} pts`
      : `PI: ${sub.PI} · Co-PI: ${sub.CO_PI}`;
  }
  if (category === 'C') {
    return sub.isFormula ? 'FLOOR(amount / 5000) × 5' : `${sub.points} pts`;
  }
  if (category === 'D' || category === 'G') {
    return `${sub.points} pts`;
  }
  if (category === 'E' || category === 'F') {
    return `${sub.faculty} pts (Faculty only)`;
  }
  return '';
}

export default function ApplyPage() {
  const { user } = useAuth();
  const userId = user?.id || '';
  const userEmail = (user?.email || '').trim().toLowerCase();
  const sectionStorageKey = userEmail
    ? `santhome_apply_section_${userEmail}`
    : 'santhome_apply_section_anon';

  const [loadingPage, setLoadingPage] = useState(true);
  const [settings, setSettings] = useState({ ...DEFAULT_AWARD_SETTINGS });
  const [departments, setDepartments] = useState([]);
  const [application, setApplication] = useState(() => createEmptyApplication(user));
  const [entries, setEntries] = useState([]);

  // Active section in the left rail: 'profile' | 'A'..'G' | 'review'
  const [activeSection, setActiveSection] = useState(() => {
    try {
      return sessionStorage.getItem(sectionStorageKey) || 'profile';
    } catch {
      return 'profile';
    }
  });

  const [drawerState, setDrawerState] = useState({
    isOpen: false,
    category: 'A',
    subcategory: 'Q1_JOURNAL',
    initialEntry: null,
  });

  const [saveState, setSaveState] = useState({
    status: 'idle',
    message: '',
  });
  const [toastText, setToastText] = useState('');
  const [pageError, setPageError] = useState('');
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submittingFinal, setSubmittingFinal] = useState(false);

  const hasHydratedRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const autoSaveTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const savingInFlightRef = useRef(false);
  const queuedSaveRef = useRef(null);
  const tempIdMapRef = useRef(new Map());
  const applicationRef = useRef(application);
  const entriesRef = useRef(entries);
  applicationRef.current = application;
  entriesRef.current = entries;

  useEffect(() => {
    try {
      sessionStorage.setItem(sectionStorageKey, activeSection);
    } catch {
      // Ignore storage errors
    }
  }, [sectionStorageKey, activeSection]);

  const isSubmitted =
    application.status === 'submitted' ||
    application.status === 'reviewed' ||
    application.status === 'completed';
  const submissionsClosed = settings.submissions_open === false && !isSubmitted;
  const isReadOnly = isSubmitted || submissionsClosed;

  const showQuietToast = useCallback((msg) => {
    setToastText(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastText(''), 2200);
  }, []);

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
            loadedApp.source === 'local' ? 'Saved locally' : 'Draft synced',
        });

        if (
          loadedApp.application.status === 'submitted' ||
          loadedApp.application.status === 'reviewed' ||
          loadedApp.application.status === 'completed'
        ) {
          setActiveSection('review');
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
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [userId, userEmail]);

  const activeCategories = useMemo(
    () => getActiveCategoriesForTrack(application.track),
    [application.track]
  );

  // Ordered sections for left rail & Next/Previous bar
  const sectionOrder = useMemo(
    () => ['profile', ...activeCategories, 'review'],
    [activeCategories]
  );

  useEffect(() => {
    if (!sectionOrder.includes(activeSection)) {
      setActiveSection('profile');
    }
  }, [sectionOrder, activeSection]);

  const rpiBreakdown = useMemo(
    () => calculateRPIGrantBreakdown(entries, application.track),
    [entries, application.track]
  );

  const incentiveSummary = useMemo(
    () => calculateApplicationIncentives(entries),
    [entries]
  );

  const incompatibleEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (!activeCategories.includes(entry.category)) return true;
      const spec = SCORING_LOOKUP[entry.category]?.[entry.subcategory];
      return spec ? !spec.tracks.includes(application.track) : false;
    });
  }, [entries, activeCategories, application.track]);

  const resolveMappedId = useCallback((id) => {
    let cur = id;
    while (cur && tempIdMapRef.current.has(cur)) {
      const next = tempIdMapRef.current.get(cur);
      if (!next || next === cur) break;
      cur = next;
    }
    return cur;
  }, []);

  const performSaveDraft = useCallback(
    async (appSnapshot, entriesSnapshot) => {
      if (
        appSnapshot.status === 'submitted' ||
        appSnapshot.status === 'reviewed' ||
        appSnapshot.status === 'completed'
      ) {
        return;
      }

      if (savingInFlightRef.current) {
        queuedSaveRef.current = { appSnapshot, entriesSnapshot };
        return true;
      }

      savingInFlightRef.current = true;
      setSaveState({ status: 'saving', message: 'Saving…' });

      try {
        // Resolve any temp-* IDs that have since received DB UUIDs
        const normalizedEntries = entriesSnapshot.map((item) => ({
          ...item,
          id: resolveMappedId(item.id),
        }));

        const result = await saveApplicationDraft(
          user,
          appSnapshot,
          normalizedEntries,
          'draft'
        );

        // Record temp -> DB UUID mappings so still-open drawers never duplicate rows
        normalizedEntries.forEach((orig, idx) => {
          const savedRow = result.entries[idx];
          if (orig?.id && savedRow?.id && orig.id !== savedRow.id) {
            tempIdMapRef.current.set(orig.id, savedRow.id);
          }
        });

        setApplication((prev) => ({
          ...prev,
          id: result.application.id,
          updated_at: result.application.updated_at,
        }));

        setEntries((prevEntries) => {
          let changed = false;
          const next = prevEntries.map((item) => {
            const mappedId = resolveMappedId(item.id);
            if (mappedId !== item.id) {
              changed = true;
              return { ...item, id: mappedId };
            }
            return item;
          });
          if (changed) {
            skipNextAutoSaveRef.current = true;
            return next;
          }
          return prevEntries;
        });

        setSaveState({
          status: 'saved',
          message: result.source === 'local' ? 'Saved locally' : 'Draft saved',
        });
        showQuietToast('Draft saved');
        return true;
      } catch (err) {
        setSaveState({
          status: 'error',
          message: err.message || 'Save failed',
        });
        throw err;
      } finally {
        savingInFlightRef.current = false;
        if (queuedSaveRef.current) {
          const next = queuedSaveRef.current;
          queuedSaveRef.current = null;
          await performSaveDraft(
            {
              ...next.appSnapshot,
              id: applicationRef.current?.id || next.appSnapshot.id,
            },
            next.entriesSnapshot
          );
        }
      }
    },
    [user, showQuietToast, resolveMappedId]
  );

  useEffect(() => {
    if (loadingPage || isReadOnly) return undefined;

    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      return undefined;
    }

    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return undefined;
    }

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    setSaveState({ status: 'saving', message: 'Saving…' });
    autoSaveTimerRef.current = setTimeout(() => {
      performSaveDraft(application, entries).catch(() => {});
    }, 1000);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [application, entries, loadingPage, isReadOnly, performSaveDraft]);

  function updateField(field, value) {
    if (isReadOnly) return;
    setApplication((prev) => ({ ...prev, [field]: value }));
  }

  async function upsertEntryAndSaveNow(entryPayload) {
    if (isReadOnly) return;
    const resolvedId = resolveMappedId(entryPayload.id);
    const normalizedPayload = { ...entryPayload, id: resolvedId };

    const prevList = entriesRef.current;
    const idx = prevList.findIndex(
      (item) => resolveMappedId(item.id) === resolvedId
    );
    const nextList =
      idx >= 0
        ? prevList.map((item, i) => (i === idx ? normalizedPayload : item))
        : [...prevList, normalizedPayload];

    skipNextAutoSaveRef.current = true;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    setEntries(nextList);
    await performSaveDraft(applicationRef.current, nextList);
  }

  async function handleSaveEntry(entryPayload) {
    await upsertEntryAndSaveNow(entryPayload);
  }

  async function handleAutoSaveEvidence(entryPayload) {
    await upsertEntryAndSaveNow(entryPayload);
  }

  async function handleDeleteEntry(entryId) {
    if (isReadOnly) return;
    const resolvedId = resolveMappedId(entryId);
    const nextList = entriesRef.current.filter(
      (item) => resolveMappedId(item.id) !== resolvedId
    );
    skipNextAutoSaveRef.current = true;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    setEntries(nextList);
    try {
      await performSaveDraft(applicationRef.current, nextList);
    } catch (err) {
      setPageError(err.message || 'Could not delete entry.');
    }
  }

  function validateBeforeSubmit() {
    if (!application.applicant_name?.trim()) {
      return 'Profile: Full Name is required.';
    }
    if (!application.department?.trim()) {
      return 'Profile: Department is required.';
    }
    if (application.track === TRACKS.FACULTY && !application.designation?.trim()) {
      return 'Profile: Faculty Designation is required.';
    }
    if (application.track === TRACKS.SCHOLAR) {
      if (!application.university_reg_no?.trim()) {
        return 'Profile: University Registration Number is required.';
      }
      if (!application.guide_name?.trim()) {
        return 'Profile: Research Guide Name is required.';
      }
    }
    if (!application.declaration_accepted) {
      return 'Accept the declaration checkbox before submitting.';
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

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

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
      setSaveState({ status: 'saved', message: 'Submitted & locked' });
      showQuietToast('Application submitted');
    } catch (err) {
      setPageError(err.message || 'Final submission failed.');
    } finally {
      setSubmittingFinal(false);
    }
  }

  if (loadingPage) {
    return (
      <div className="min-h-screen bg-[#FAFAFA]">
        <Navbar />
        <div className="flex flex-col items-center justify-center py-28 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-navy-800" />
          <p className="mt-2.5 text-xs font-medium">Loading application…</p>
        </div>
      </div>
    );
  }

  const applicableBenchmark =
    application.track === TRACKS.FACULTY
      ? settings.min_rpi_dept_faculty
      : settings.min_rpi_dept_scholar;

  const currentIdx = sectionOrder.indexOf(activeSection);
  const prevSection = currentIdx > 0 ? sectionOrder[currentIdx - 1] : null;
  const nextSection =
    currentIdx >= 0 && currentIdx < sectionOrder.length - 1
      ? sectionOrder[currentIdx + 1]
      : null;

  return (
    <div className="min-h-screen bg-[#FAFAFA] pb-20">
      <Navbar />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Santhome Research Awards Application
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Assessment window: {settings.assessment_start} to {settings.assessment_end} ·
              All achievement sections (A–G) are optional.
            </p>
          </div>

          {isSubmitted && (
            <span className="inline-flex items-center gap-1.5 rounded bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
              <Lock className="h-3.5 w-3.5" />
              Submitted &amp; Locked
              {application.submitted_at
                ? ` · ${new Date(application.submitted_at).toLocaleDateString()}`
                : ''}
            </span>
          )}
        </div>

        {submissionsClosed && (
          <p className="mb-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Submissions are currently closed by the Research Committee. Your draft is
            view-only.
          </p>
        )}

        {pageError && (
          <p className="mb-6 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            {pageError}
          </p>
        )}

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          {/* Left Category Rail */}
          <aside className="w-full shrink-0 lg:sticky lg:top-20 lg:w-64">
            <nav
              aria-label="Application sections"
              className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0"
            >
              <button
                type="button"
                onClick={() => setActiveSection('profile')}
                className={`flex shrink-0 items-center justify-between rounded-md px-3 py-2 text-left text-xs transition cursor-pointer ${
                  activeSection === 'profile'
                    ? 'bg-navy-800 font-semibold text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>Profile &amp; Track</span>
                <span
                  className={`text-[11px] capitalize ${
                    activeSection === 'profile' ? 'text-slate-200' : 'text-slate-400'
                  }`}
                >
                  {application.track}
                </span>
              </button>

              <div className="hidden lg:my-2 lg:border-t lg:border-slate-200 lg:block" />

              {activeCategories.map((code) => {
                const cat = CATEGORIES[code];
                const count = entries.filter((e) => e.category === code).length;
                const rawPts = rpiBreakdown.categoryTotals[code] || 0;
                const active = activeSection === code;

                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setActiveSection(code)}
                    className={`flex shrink-0 items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-xs transition cursor-pointer ${
                      active
                        ? 'bg-navy-800 font-semibold text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-semibold">{code}.</span> {cat.name}
                    </span>
                    <span
                      className={`tabular-nums shrink-0 text-[11px] ${
                        active ? 'text-gold-400' : 'text-slate-400'
                      }`}
                    >
                      {count > 0 ? `${rawPts} pts` : '0'}
                    </span>
                  </button>
                );
              })}

              <div className="hidden lg:my-2 lg:border-t lg:border-slate-200 lg:block" />

              <button
                type="button"
                onClick={() => setActiveSection('review')}
                className={`flex shrink-0 items-center justify-between rounded-md px-3 py-2 text-left text-xs transition cursor-pointer ${
                  activeSection === 'review'
                    ? 'bg-navy-800 font-semibold text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>Review &amp; Submit</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    activeSection === 'review' ? 'text-gold-400' : 'text-slate-500'
                  }`}
                >
                  {rpiBreakdown.rpi.toFixed(2)}
                </span>
              </button>
            </nav>
          </aside>

          {/* Main Single-Column Reading Area */}
          <div className="min-w-0 flex-1 max-w-3xl">
            {/* SECTION: PROFILE & TRACK */}
            {activeSection === 'profile' && (
              <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Profile &amp; Award Track
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Select your track and complete your institutional particulars.
                  </p>
                </div>

                {/* Track Toggle */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      id: TRACKS.FACULTY,
                      title: 'Faculty Track',
                      note: 'Unified dept & college award · Categories A–F',
                    },
                    {
                      id: TRACKS.SCHOLAR,
                      title: 'Research Scholar Track',
                      note: 'Department scholar award · Categories A–C & G',
                    },
                  ].map((item) => {
                    const selected = application.track === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateField('track', item.id)}
                        className={`rounded-md border px-4 py-3 text-left transition cursor-pointer disabled:cursor-not-allowed ${
                          selected
                            ? 'border-navy-800 bg-navy-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <p className="text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{item.note}</p>
                      </button>
                    );
                  })}
                </div>

                {incompatibleEntries.length > 0 && (
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {incompatibleEntries.length} entry(s) belong to the other track and
                    are excluded from your {application.track} RPI calculation.
                  </p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Full Name (with Title) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={application.applicant_name}
                      onChange={(e) => updateField('applicant_name', e.target.value)}
                      placeholder="Dr. / Mr. / Ms. Full Name"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Department <span className="text-rose-600">*</span>
                    </label>
                    <select
                      disabled={isReadOnly}
                      value={application.department}
                      onChange={(e) => updateField('department', e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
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
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Email
                    </label>
                    <input
                      type="email"
                      disabled
                      value={application.applicant_email || user?.email || ''}
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      disabled={isReadOnly}
                      value={application.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+91 98..."
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      ORCID / Scopus / Google Scholar URL{' '}
                      <span className="text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={application.orcid_scopus_id}
                      onChange={(e) => updateField('orcid_scopus_id', e.target.value)}
                      placeholder="https://orcid.org/0000-..."
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    />
                  </div>
                </div>

                {/* Conditional Track Particulars */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {application.track === TRACKS.FACULTY
                      ? 'Faculty Particulars'
                      : 'Research Scholar Particulars'}
                  </h3>

                  {application.track === TRACKS.FACULTY ? (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700">
                            Designation <span className="text-rose-600">*</span>
                          </label>
                          <select
                            disabled={isReadOnly}
                            value={application.designation}
                            onChange={(e) => updateField('designation', e.target.value)}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none"
                          >
                            <option value="Assistant Professor">
                              Assistant Professor
                            </option>
                            <option value="Associate Professor">
                              Associate Professor
                            </option>
                            <option value="Professor">Professor</option>
                            <option value="Adjunct / Guest Faculty">
                              Adjunct / Guest Faculty
                            </option>
                            <option value="Other">Other</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700">
                            Employee Code
                          </label>
                          <input
                            type="text"
                            disabled={isReadOnly}
                            value={application.employee_id}
                            onChange={(e) => updateField('employee_id', e.target.value)}
                            placeholder="Optional"
                            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-6">
                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isReadOnly}
                            checked={Boolean(application.is_research_guide)}
                            onChange={(e) =>
                              updateField('is_research_guide', e.target.checked)
                            }
                            className="h-4 w-4 rounded accent-navy-800"
                          />
                          Recognized Ph.D. Research Guide
                        </label>

                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isReadOnly}
                            checked={Boolean(application.previous_college_winner)}
                            onChange={(e) =>
                              updateField('previous_college_winner', e.target.checked)
                            }
                            className="h-4 w-4 rounded accent-navy-800"
                          />
                          Previous College Best Faculty Winner
                        </label>
                      </div>
                    </>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700">
                          Registration Mode <span className="text-rose-600">*</span>
                        </label>
                        <select
                          disabled={isReadOnly}
                          value={application.scholar_type}
                          onChange={(e) => updateField('scholar_type', e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none"
                        >
                          <option value="Full-Time">Full-Time</option>
                          <option value="Part-Time">Part-Time</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700">
                          University Reg. No. <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={application.university_reg_no}
                          onChange={(e) =>
                            updateField('university_reg_no', e.target.value)
                          }
                          placeholder="Ph.D. Reg. Number"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700">
                          Research Guide Name <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={application.guide_name}
                          onChange={(e) => updateField('guide_name', e.target.value)}
                          placeholder="Supervisor name"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700">
                          Year of Registration
                        </label>
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={application.admission_year}
                          onChange={(e) => updateField('admission_year', e.target.value)}
                          placeholder="e.g., 2023"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 focus:border-navy-800 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* SECTION: ACTIVE CATEGORY A–G */}
            {activeCategories.includes(activeSection) && (
              <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Category {activeSection}: {CATEGORIES[activeSection]?.name}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {CATEGORIES[activeSection]?.overlapNote}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <span className="text-slate-500">
                      Weight {CATEGORIES[activeSection]?.weightLabel} ·{' '}
                    </span>
                    <span className="tabular-nums font-semibold text-navy-800">
                      {rpiBreakdown.categoryTotals[activeSection] || 0} raw pts
                    </span>
                  </div>
                </div>

                {entries.filter((e) => e.category === activeSection).length === 0 && (
                  <p className="text-xs italic text-slate-500">
                    Optional — no entries added in Category {activeSection}.
                  </p>
                )}

                <div className="divide-y divide-slate-200">
                  {getSubcategoriesForTrack(activeSection, application.track).map(
                    (sub) => {
                      const subEntries = entries.filter(
                        (e) =>
                          e.category === activeSection && e.subcategory === sub.code
                      );
                      const subPoints = subEntries.reduce(
                        (sum, item) => sum + (Number(item.claimed_points) || 0),
                        0
                      );

                      return (
                        <div key={sub.code} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="text-sm font-medium text-slate-900">
                                {sub.label}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                                {formatRuleBadge(activeSection, sub)}
                                {subEntries.length > 0
                                  ? ` · ${subEntries.length} ${
                                      subEntries.length === 1 ? 'entry' : 'entries'
                                    } (${subPoints} pts)`
                                  : ' · Optional — no entries added'}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={isReadOnly}
                              onClick={() =>
                                setDrawerState({
                                  isOpen: true,
                                  category: activeSection,
                                  subcategory: sub.code,
                                  initialEntry: null,
                                })
                              }
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-navy-800 hover:text-navy-800 disabled:opacity-50 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add
                            </button>
                          </div>

                          {subEntries.length > 0 && (
                            <ul className="mt-3 space-y-2 border-l-2 border-slate-200 pl-3.5">
                              {subEntries.map((entry) => {
                                const entryAssessment = getEntryAssessment(entry);
                                return (
                                <li
                                  key={entry.id}
                                  className="flex items-start justify-between gap-4 py-1 text-xs"
                                >
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <p className="font-medium text-slate-900">
                                      {entry.title}
                                      <span className="ml-2 tabular-nums font-semibold text-navy-800">
                                        {entry.claimed_points} pts
                                      </span>
                                      {entryAssessment.isJournal && (
                                        <span className="ml-2 tabular-nums text-[11px] font-medium text-slate-600">
                                          · Incentive: ₹
                                          {entryAssessment.incentiveAmount.toLocaleString(
                                            'en-IN'
                                          )}
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {[
                                        entry.event_date,
                                        entry.metadata?.total_authors
                                          ? `${entry.metadata.total_authors} author(s)`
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
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>

                                    <div className="flex flex-wrap items-center gap-3 text-[11px]">
                                      {(entry.files || []).map((file, fIdx) => (
                                        <a
                                          key={`${file.fileId || file.name}-${fIdx}`}
                                          href={
                                            file.previewUrl || file.webViewLink || '#'
                                          }
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 text-navy-800 hover:underline"
                                        >
                                          <Paperclip className="h-3 w-3" />
                                          <span className="max-w-[140px] truncate">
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
                                          className="inline-flex items-center gap-1 text-navy-800 hover:underline"
                                        >
                                          <Link2 className="h-3 w-3" />
                                          <span className="max-w-[140px] truncate">
                                            {lnk.label || lnk.url}
                                          </span>
                                        </a>
                                      ))}
                                      {entry.exat_url && (
                                        <a
                                          href={entry.exat_url}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 text-slate-600 hover:underline"
                                        >
                                          EXAT <ExternalLink className="h-2.5 w-2.5" />
                                        </a>
                                      )}
                                    </div>
                                  </div>

                                  {!isReadOnly && (
                                    <div className="flex shrink-0 items-center gap-2 text-[11px]">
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
                                        className="font-medium text-slate-600 hover:text-navy-800 cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteEntry(entry.id)}
                                        className="font-medium text-slate-400 hover:text-rose-700 cursor-pointer"
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  )}
                                </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </section>
            )}

            {/* SECTION: REVIEW & SUBMIT */}
            {activeSection === 'review' && (
              <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Summary &amp; Submission
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {application.applicant_name || 'Applicant'} ·{' '}
                      {application.department || 'No department'} ·{' '}
                      <span className="capitalize">{application.track}</span> track
                    </p>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => setActiveSection('profile')}
                      className="text-xs font-medium text-navy-800 hover:underline cursor-pointer"
                    >
                      Edit profile
                    </button>
                  )}
                </div>

                {/* Consolidated Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 pr-4">Category</th>
                        <th className="py-2.5 px-3 text-right">Entries</th>
                        <th className="py-2.5 px-3 text-right">Raw</th>
                        <th className="py-2.5 px-3 text-right">Weight</th>
                        <th className="py-2.5 pl-3 text-right">Weighted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeCategories.map((code) => {
                        const cat = CATEGORIES[code];
                        const count = entries.filter((e) => e.category === code).length;
                        const rawPts = rpiBreakdown.categoryTotals[code] || 0;
                        const weightedPts = rpiBreakdown.weightedTotals[code] || 0;

                        return (
                          <tr key={code}>
                            <td className="py-3 pr-4 font-medium text-slate-900">
                              {code}. {cat.name}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                              {count}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                              {rawPts}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-slate-500">
                              {cat.weightLabel}
                            </td>
                            <td className="py-3 pl-3 text-right tabular-nums font-medium text-slate-900">
                              {weightedPts.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-300 font-semibold text-slate-900">
                        <td className="py-3 pr-4">Total Claimed RPI</td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {entries.length}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-400">—</td>
                        <td className="py-3 px-3 text-right text-slate-400">—</td>
                        <td className="py-3 pl-3 text-right tabular-nums text-base text-navy-800">
                          {rpiBreakdown.rpi.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <p className="text-xs text-slate-500 tabular-nums">
                  Qualification benchmark ({application.track}):{' '}
                  <strong className="text-slate-700">{applicableBenchmark} RPI</strong> ·{' '}
                  {rpiBreakdown.rpi >= applicableBenchmark
                    ? 'Meets benchmark'
                    : 'Below benchmark'}
                </p>

                {entries.length === 0 && (
                  <p className="text-xs italic text-slate-500">
                    Optional — no achievement entries added. Claimed RPI will be
                    submitted as 0.00.
                  </p>
                )}

                {/* Monetary Incentives Summary (Q1–Q4 Journals) */}
                {incentiveSummary.items.length > 0 && (
                  <div className="border-t border-slate-200 pt-5 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Publication Monetary Incentives (Q1–Q4 Journals)
                      </h3>
                      <span className="tabular-nums text-xs font-semibold text-slate-900">
                        Total: ₹{incentiveSummary.claimedTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                            <th className="py-2 pr-3">Journal Paper</th>
                            <th className="py-2 px-3">Basis &amp; Reasoning</th>
                            <th className="py-2 pl-3 text-right">Claimed (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {incentiveSummary.items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2.5 pr-3 font-medium text-slate-900">
                                {item.title}
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-600">
                                {item.claimedReason}
                              </td>
                              <td className="py-2.5 pl-3 text-right tabular-nums font-medium text-slate-900">
                                ₹{item.claimedAmount.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Declaration */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isReadOnly}
                      checked={Boolean(application.declaration_accepted)}
                      onChange={(e) =>
                        updateField('declaration_accepted', e.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 rounded accent-navy-800"
                    />
                    <span>
                      I declare that all submitted details belong to the assessment
                      period ({settings.assessment_start} to {settings.assessment_end}),
                      follow non-duplication rules, and are accurate to the best of my
                      knowledge.
                    </span>
                  </label>

                  {!isSubmitted && (
                    <div className="flex items-center justify-end gap-3 pt-1">
                      {submitConfirmOpen ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xs text-slate-600">
                            Lock application and submit?
                          </span>
                          <button
                            type="button"
                            disabled={submittingFinal}
                            onClick={() => setSubmitConfirmOpen(false)}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={submittingFinal}
                            onClick={handleFinalSubmit}
                            className="inline-flex items-center gap-1.5 rounded-md bg-navy-800 px-4 py-1.5 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
                          >
                            {submittingFinal && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            Confirm Submit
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
                          className="rounded-md bg-navy-800 px-5 py-2 text-xs font-medium text-white transition hover:bg-navy-900 disabled:opacity-50 cursor-pointer"
                        >
                          Submit Application
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Quiet Toast */}
      {toastText && (
        <div
          role="status"
          className="fixed bottom-16 right-6 z-40 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <Check className="h-3.5 w-3.5 text-emerald-700" />
          <span>{toastText}</span>
        </div>
      )}

      {/* Quiet Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-500">
              {saveState.status === 'saving' && 'Saving…'}
              {saveState.status === 'saved' && saveState.message}
              {saveState.status === 'error' && (
                <span className="text-rose-700">{saveState.message}</span>
              )}
            </span>
            <span className="h-4 w-px bg-slate-200" />
            <span className="tabular-nums text-slate-700">
              Live RPI:{' '}
              <strong className="font-semibold text-navy-800">
                {rpiBreakdown.rpi.toFixed(2)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {prevSection && (
              <button
                type="button"
                onClick={() => setActiveSection(prevSection)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Previous
              </button>
            )}
            {nextSection && (
              <button
                type="button"
                onClick={() => setActiveSection(nextSection)}
                className="rounded-md bg-navy-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-navy-900 cursor-pointer"
              >
                {nextSection === 'review' ? 'Review & Submit' : `Next (${nextSection})`}
              </button>
            )}
          </div>
        </div>
      </div>

      <AddEntryDrawer
        isOpen={drawerState.isOpen}
        onClose={() => setDrawerState((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveEntry}
        onAutoSave={handleAutoSaveEvidence}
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
