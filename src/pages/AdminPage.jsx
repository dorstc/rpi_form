import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import {
  approveApplicationRevert,
  deleteUserRole,
  exportMasterCsv,
  fetchAllApplicationsForAdmin,
  fetchUserRoles,
  getVerifiedCatA,
  rejectApplicationRevert,
  resetPortalData,
  saveAwardSettings,
  sortApplicationsByRpiAndCatA,
  upsertUserRole,
} from '../lib/admin';
import {
  DEFAULT_AWARD_SETTINGS,
  fetchAwardSettings,
} from '../lib/applications';
import {
  addDepartment,
  fetchDepartments,
  renameDepartment,
  toggleDepartmentActive,
} from '../lib/departments';
import {
  TRACKS,
  formatApplicationOptionLabel,
  parseApplicationPurpose,
} from '../lib/scoring';

const ADMIN_TABS = [
  { id: 'settings', label: 'Award Settings' },
  { id: 'departments', label: 'Departments' },
  { id: 'roles', label: 'Reviewers & Roles' },
  { id: 'applicants', label: 'Applicants' },
  { id: 'summary', label: 'Master Summary' },
];

export default function AdminPage() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('settings');
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [settings, setSettings] = useState({ ...DEFAULT_AWARD_SETTINGS });
  const [roles, setRoles] = useState([]);
  const [applications, setApplications] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [savingSettings, setSavingSettings] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('reviewer');
  const [newDepartment, setNewDepartment] = useState('ALL');
  const [savingRole, setSavingRole] = useState(false);
  const [removingEmail, setRemovingEmail] = useState('');

  const [newDeptName, setNewDeptName] = useState('');
  const [savingDept, setSavingDept] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState(null);
  const [editingDeptName, setEditingDeptName] = useState('');
  const [busyDeptId, setBusyDeptId] = useState(null);

  const [applicantSearch, setApplicantSearch] = useState('');
  const [applicantStatusFilter, setApplicantStatusFilter] = useState('ALL');
  const [applicantDeptFilter, setApplicantDeptFilter] = useState('ALL');
  const [applicantTrackFilter, setApplicantTrackFilter] = useState('ALL');
  const [busyApplicantId, setBusyApplicantId] = useState(null);
  const [confirmRevertId, setConfirmRevertId] = useState(null);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetAckChecked, setResetAckChecked] = useState(false);
  const [resettingPortal, setResettingPortal] = useState(false);
  const [resetDoneNotice, setResetDoneNotice] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [toastText, setToastText] = useState('');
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

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [loadedSettings, rolesRes, appsRes, deptRes] = await Promise.all([
        fetchAwardSettings(),
        fetchUserRoles(),
        fetchAllApplicationsForAdmin(),
        fetchDepartments({ includeInactive: true }),
      ]);
      setSettings(loadedSettings);
      setRoles(rolesRes.roles);
      setApplications(appsRes.applications);
      setDepartments(deptRes.departments || []);
      setConfigured(rolesRes.configured && appsRes.configured);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const stats = useMemo(() => {
    const total = applications.length;
    const draft = applications.filter((a) => a.status === 'draft').length;
    const pendingReview = applications.filter((a) => a.status === 'submitted').length;
    const completed = applications.filter((a) => a.status === 'completed').length;
    const faculty = applications.filter((a) => a.track === TRACKS.FACULTY).length;
    const scholar = applications.filter((a) => a.track === TRACKS.SCHOLAR).length;

    const completedApps = applications.filter((a) => a.status === 'completed');
    const topFaculty = sortApplicationsByRpiAndCatA(
      completedApps.filter(
        (a) =>
          a.track === TRACKS.FACULTY &&
          parseApplicationPurpose(a.application_option, a.track).annual
      )
    )[0];
    const topScholar = sortApplicationsByRpiAndCatA(
      completedApps.filter(
        (a) =>
          a.track === TRACKS.SCHOLAR &&
          parseApplicationPurpose(a.application_option, a.track).annual
      )
    )[0];

    return {
      total,
      draft,
      pendingReview,
      completed,
      faculty,
      scholar,
      topFacultyRpi: topFaculty ? Number(topFaculty.verified_rpi || 0).toFixed(2) : '—',
      topScholarRpi: topScholar ? Number(topScholar.verified_rpi || 0).toFixed(2) : '—',
    };
  }, [applications]);

  const completedSorted = useMemo(
    () =>
      sortApplicationsByRpiAndCatA(
        applications.filter((a) => a.status === 'completed')
      ),
    [applications]
  );

  const activeDepartments = useMemo(
    () => departments.filter((d) => d.is_active),
    [departments]
  );

  const pendingRevertCount = useMemo(
    () =>
      applications.filter((a) => a.revert_request_status === 'pending').length,
    [applications]
  );

  const applicantDeptOptions = useMemo(() => {
    const set = new Set(departments.map((d) => d.name));
    applications.forEach((a) => {
      if (a.department) set.add(a.department);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [departments, applications]);

  const filteredApplicants = useMemo(() => {
    const q = applicantSearch.trim().toLowerCase();
    const list = applications.filter((app) => {
      if (applicantStatusFilter === 'revert_requested') {
        if (app.revert_request_status !== 'pending') return false;
      } else if (
        applicantStatusFilter !== 'ALL' &&
        app.status !== applicantStatusFilter
      ) {
        return false;
      }
      if (
        applicantDeptFilter !== 'ALL' &&
        (app.department || '').toLowerCase() !== applicantDeptFilter.toLowerCase()
      ) {
        return false;
      }
      if (applicantTrackFilter !== 'ALL' && app.track !== applicantTrackFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          app.applicant_name,
          app.applicant_email,
          app.department,
          app.employee_id,
          app.university_reg_no,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const aPend = a.revert_request_status === 'pending' ? 1 : 0;
      const bPend = b.revert_request_status === 'pending' ? 1 : 0;
      if (aPend !== bPend) return bPend - aPend;
      return String(b.updated_at || '').localeCompare(
        String(a.updated_at || '')
      );
    });
  }, [
    applications,
    applicantSearch,
    applicantStatusFilter,
    applicantDeptFilter,
    applicantTrackFilter,
  ]);

  function updateSetting(field, value) {
    setSettings((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setErrorMsg('');

    if (
      settings.assessment_start &&
      settings.assessment_end &&
      settings.assessment_start > settings.assessment_end
    ) {
      setErrorMsg('Assessment start date must be before end date.');
      return;
    }

    setSavingSettings(true);
    try {
      const saved = await saveAwardSettings(settings);
      setSettings(saved);
      showToast('Settings saved');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddRole(e) {
    e.preventDefault();
    setErrorMsg('');
    setSavingRole(true);
    try {
      await upsertUserRole({
        email: newEmail,
        role: newRole,
        assigned_department: newRole === 'admin' ? 'ALL' : newDepartment,
      });
      setNewEmail('');
      const rolesRes = await fetchUserRoles();
      setRoles(rolesRes.roles);
      showToast('Role saved');
    } catch (err) {
      setErrorMsg(err.message || 'Could not save user role.');
    } finally {
      setSavingRole(false);
    }
  }

  async function handleDeleteRole(email) {
    setErrorMsg('');
    if (email.toLowerCase() === (user?.email || '').toLowerCase()) {
      setErrorMsg('Cannot remove your active admin account.');
      return;
    }

    setRemovingEmail(email);
    try {
      await deleteUserRole(email);
      setRoles((prev) =>
        prev.filter((r) => r.email.toLowerCase() !== email.toLowerCase())
      );
      showToast('Role removed');
    } catch (err) {
      setErrorMsg(err.message || 'Could not remove user role.');
    } finally {
      setRemovingEmail('');
    }
  }

  async function handleAddDepartment(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!newDeptName.trim()) {
      setErrorMsg('Enter a department name.');
      return;
    }

    setSavingDept(true);
    try {
      await addDepartment(newDeptName);
      setNewDeptName('');
      const deptRes = await fetchDepartments({ includeInactive: true });
      setDepartments(deptRes.departments || []);
      showToast('Department added');
    } catch (err) {
      setErrorMsg(err.message || 'Could not add department.');
    } finally {
      setSavingDept(false);
    }
  }

  async function handleSaveRenameDepartment(id) {
    setErrorMsg('');
    if (!editingDeptName.trim()) {
      setErrorMsg('Department name cannot be empty.');
      return;
    }

    setBusyDeptId(id);
    try {
      await renameDepartment(id, editingDeptName);
      setEditingDeptId(null);
      setEditingDeptName('');
      const deptRes = await fetchDepartments({ includeInactive: true });
      setDepartments(deptRes.departments || []);
      showToast('Department renamed');
    } catch (err) {
      setErrorMsg(err.message || 'Could not rename department.');
    } finally {
      setBusyDeptId(null);
    }
  }

  async function handleToggleDepartment(dept) {
    setErrorMsg('');
    setBusyDeptId(dept.id);
    try {
      const updated = await toggleDepartmentActive(dept.id, !dept.is_active);
      setDepartments((prev) =>
        prev.map((item) => (item.id === dept.id ? updated : item))
      );
      showToast(
        `${updated.name} marked ${updated.is_active ? 'active' : 'inactive'}`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not update department.');
    } finally {
      setBusyDeptId(null);
    }
  }

  async function handleAcceptRevert(app) {
    setErrorMsg('');
    setBusyApplicantId(app.id);
    try {
      const updated = await approveApplicationRevert(app.id, user?.email);
      setApplications((prev) =>
        prev.map((item) =>
          item.id === app.id
            ? {
                ...item,
                ...updated,
                achievements: (item.achievements || []).map((ach) => ({
                  ...ach,
                  review_status: null,
                  verified_points: null,
                  review_reason: null,
                  reviewed_by: null,
                  reviewed_at: null,
                })),
              }
            : item
        )
      );
      setConfirmRevertId(null);
      showToast('Application reverted to draft');
    } catch (err) {
      setErrorMsg(err.message || 'Could not revert application.');
    } finally {
      setBusyApplicantId(null);
    }
  }

  async function handleDeclineRevert(app) {
    setErrorMsg('');
    setBusyApplicantId(app.id);
    try {
      const updated = await rejectApplicationRevert(app.id, user?.email);
      setApplications((prev) =>
        prev.map((item) =>
          item.id === app.id ? { ...item, ...updated } : item
        )
      );
      showToast('Revert request declined');
    } catch (err) {
      setErrorMsg(err.message || 'Could not decline revert request.');
    } finally {
      setBusyApplicantId(null);
    }
  }

  async function handlePortalReset() {
    if (!resetAckChecked) {
      setErrorMsg('Confirm the acknowledgement checkbox before resetting portal data.');
      return;
    }

    setErrorMsg('');
    setResettingPortal(true);
    try {
      await resetPortalData(user?.email);
      const [rolesRes, appsRes] = await Promise.all([
        fetchUserRoles(),
        fetchAllApplicationsForAdmin(),
      ]);
      setRoles(rolesRes.roles);
      setApplications(appsRes.applications);
      setResetConfirmOpen(false);
      setResetAckChecked(false);
      setResetDoneNotice(true);
      showToast('All applicant records cleared');
    } catch (err) {
      setErrorMsg(
        err.message ||
          'Could not reset portal data. Verify admin DELETE permissions in Supabase.'
      );
    } finally {
      setResettingPortal(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-5 print:hidden">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Portal Administration
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Configure award settings, departments, reviewer roles, and export scores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => exportMasterCsv(applications)}
              disabled={applications.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-navy-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV ({applications.length})
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Sign-Off
            </button>
          </div>
        </div>

        {!configured && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 print:hidden">
            Supabase placeholders active in <code className="font-mono">.env</code>.
          </p>
        )}

        {errorMsg && (
          <p className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 print:hidden">
            {errorMsg}
          </p>
        )}

        {/* Quiet Summary Stats Strip */}
        <section className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-3 lg:grid-cols-6 sm:divide-y-0 sm:divide-x print:hidden">
          {[
            { label: 'Applications', value: stats.total, sub: `${stats.draft} draft` },
            { label: 'Pending Review', value: stats.pendingReview, sub: 'submitted' },
            { label: 'Completed', value: stats.completed, sub: 'verified' },
            {
              label: 'Faculty / Scholar',
              value: `${stats.faculty} / ${stats.scholar}`,
              sub: 'track split',
            },
            { label: 'Top Faculty RPI', value: stats.topFacultyRpi, sub: 'verified' },
            { label: 'Top Scholar RPI', value: stats.topScholarRpi, sub: 'verified' },
          ].map((item) => (
            <div key={item.label} className="px-4 py-3.5">
              <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
              <p className="mt-1 tabular-nums text-lg font-semibold text-slate-900">
                {item.value}
              </p>
              <p className="text-[11px] text-slate-400">{item.sub}</p>
            </div>
          ))}
        </section>

        {/* Section Tabs */}
        <div className="border-b border-slate-200 print:hidden">
          <div className="flex flex-wrap gap-1" role="tablist">
            {ADMIN_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                    active ? 'text-navy-800' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'applicants' && applications.length > 0 && (
                    <span className="ml-1.5 tabular-nums text-[11px] font-medium text-slate-400">
                      ({applications.length})
                    </span>
                  )}
                  {tab.id === 'applicants' && pendingRevertCount > 0 && (
                    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 tabular-nums text-[10px] font-semibold text-amber-800">
                      {pendingRevertCount} revert
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-3 bottom-0 h-0.5 bg-navy-800" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: AWARD SETTINGS */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-3xl rounded-lg border border-slate-200 bg-white p-6 space-y-6 print:hidden"
          >
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Portal Switches
              </h2>
              <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
                {[
                  {
                    field: 'submissions_open',
                    label: 'Submissions Open',
                    desc: 'Allow applicants to edit and submit in /apply.',
                  },
                  {
                    field: 'leaderboard_public',
                    label: 'Leaderboard Public',
                    desc: 'Make /leaderboard visible without signing in.',
                  },
                  {
                    field: 'exclude_previous_college_winners',
                    label: 'Exclude Previous College Winners',
                    desc: 'Exclude past college-level winners from College Best Faculty.',
                  },
                ].map((item) => (
                  <label
                    key={item.field}
                    className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-medium text-slate-900">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[item.field])}
                      onChange={(e) => updateSetting(item.field, e.target.checked)}
                      className="h-4 w-4 rounded accent-navy-800"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Assessment Start Date
                </label>
                <input
                  type="date"
                  value={settings.assessment_start || ''}
                  onChange={(e) => updateSetting('assessment_start', e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Assessment End Date
                </label>
                <input
                  type="date"
                  value={settings.assessment_end || ''}
                  onChange={(e) => updateSetting('assessment_end', e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Min RPI (Dept Faculty)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={settings.min_rpi_dept_faculty}
                  onChange={(e) =>
                    updateSetting('min_rpi_dept_faculty', e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Min RPI (College Faculty)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={settings.min_rpi_college_faculty}
                  onChange={(e) =>
                    updateSetting('min_rpi_college_faculty', e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Min RPI (Dept Scholar)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={settings.min_rpi_dept_scholar}
                  onChange={(e) =>
                    updateSetting('min_rpi_dept_scholar', e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Max Files Per Achievement
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={settings.max_files_per_achievement}
                  onChange={(e) =>
                    updateSetting('max_files_per_achievement', e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Max File Size (MB)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  step="1"
                  value={settings.max_file_size_mb}
                  onChange={(e) => updateSetting('max_file_size_mb', e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-navy-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 rounded-md bg-navy-800 px-4 py-2 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
              >
                {savingSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Award Settings
              </button>
            </div>
          </form>
        )}

        {activeTab === 'settings' && (
          <section className="max-w-3xl rounded-lg border border-rose-200 bg-white p-6 space-y-4 print:hidden">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-rose-900">
                  Reset Portal Data (New Assessment Cycle)
                </h2>
                <p className="text-xs text-slate-600">
                  Permanently clears all applicant applications, submitted achievements,
                  and non-admin roles (reviewers). Only Admin accounts, award settings,
                  and departments remain.
                </p>
              </div>
              {!resetConfirmOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setResetAckChecked(false);
                    setResetConfirmOpen(true);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All Applicants &amp; Reset
                </button>
              )}
            </div>

            {resetConfirmOpen && (
              <div className="rounded-md border border-rose-200 bg-rose-50/70 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-xs text-rose-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Are you sure? This action cannot be undone.
                    </p>
                    <p className="text-rose-800">
                      This will delete all rows in <code className="font-mono">achievements</code>,{' '}
                      <code className="font-mono">applications</code>, and non-admin entries in{' '}
                      <code className="font-mono">user_roles</code>. Export the Master CSV
                      before resetting if you need an archive.
                    </p>
                    <p className="text-rose-800">
                      <strong>Google Drive directory note:</strong> Evidence files and folders
                      already uploaded to Google Drive are <strong>not</strong> deleted
                      automatically by this portal—remember to delete the evidence folder
                      manually from Google Drive.
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetAckChecked}
                    onChange={(e) => setResetAckChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-rose-700"
                  />
                  <span>
                    I confirm clearing all applicant records, achievements, and reviewer
                    roles, keeping only Admin accounts.
                  </span>
                </label>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={resettingPortal}
                    onClick={() => {
                      setResetConfirmOpen(false);
                      setResetAckChecked(false);
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={resettingPortal || !resetAckChecked}
                    onClick={handlePortalReset}
                    className="inline-flex items-center gap-1.5 rounded-md bg-rose-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                  >
                    {resettingPortal && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Confirm Clear &amp; Reset
                  </button>
                </div>
              </div>
            )}

            {resetDoneNotice && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5">
                <p className="font-semibold">
                  Database reset complete — only Admin accounts remain.
                </p>
                <p>
                  <strong>Manual Google Drive step required:</strong> Please open your
                  connected Google Drive account, manually delete (move to Trash and empty
                  Trash) the uploaded evidence directory/folder for the previous cycle so
                  old files do not remain in Drive.
                </p>
                <p className="text-[11px] text-amber-900">
                  Note: Existing login accounts in Supabase Auth remain active as empty
                  applicants if they sign in again (to remove auth logins completely, delete
                  them in Supabase Dashboard → Authentication → Users).
                </p>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: MANAGE DEPARTMENTS */}
        {activeTab === 'departments' && (
          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Manage Departments
                </h2>
                <p className="text-xs text-slate-500">
                  Active departments populate dropdowns across /apply, /review, /admin,
                  and /leaderboard.
                </p>
              </div>

              <form onSubmit={handleAddDepartment} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="New department name…"
                  className="w-52 rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingDept}
                  className="inline-flex items-center gap-1.5 rounded-md bg-navy-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
                >
                  {savingDept && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Add
                </button>
              </form>
            </div>

            {departments.length === 0 ? (
              <p className="px-6 py-10 text-center text-xs text-slate-500">
                No departments found in <code className="font-mono">departments</code>.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-3">Department Name</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {departments.map((dept) => {
                      const isEditing = editingDeptId === dept.id;
                      const isBusy = busyDeptId === dept.id;

                      return (
                        <tr key={dept.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-medium text-slate-900">
                            {isEditing ? (
                              <div className="flex items-center gap-2 max-w-sm">
                                <input
                                  type="text"
                                  value={editingDeptName}
                                  onChange={(e) => setEditingDeptName(e.target.value)}
                                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-navy-800 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSaveRenameDepartment(dept.id)}
                                  className="rounded bg-navy-800 p-1 text-white hover:bg-navy-900 cursor-pointer"
                                  aria-label="Save name"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setEditingDeptId(null);
                                    setEditingDeptName('');
                                  }}
                                  className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  aria-label="Cancel"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              dept.name
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                                dept.is_active
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {dept.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>

                          <td className="px-5 py-3 text-right space-x-3">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingDeptId(dept.id);
                                setEditingDeptName(dept.name);
                              }}
                              className="font-medium text-navy-800 hover:underline cursor-pointer"
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleDepartment(dept)}
                              className="font-medium text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                            >
                              {dept.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: REVIEWERS & ROLES */}
        {activeTab === 'roles' && (
          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden print:hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Reviewers &amp; Administrative Roles
              </h2>
              <form
                onSubmit={handleAddRole}
                className="mt-3 flex flex-wrap items-center gap-2.5"
              >
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="reviewer@stthomas.ac.in"
                  className="w-64 rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                  required
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                >
                  <option value="reviewer">Reviewer</option>
                  <option value="admin">Admin</option>
                </select>
                <select
                  disabled={newRole === 'admin'}
                  value={newRole === 'admin' ? 'ALL' : newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-100 focus:border-navy-800 focus:outline-none"
                >
                  <option value="ALL">ALL (Committee / Principal)</option>
                  {activeDepartments.map((dept) => (
                    <option key={dept.id || dept.name} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="inline-flex items-center gap-1.5 rounded-md bg-navy-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
                >
                  {savingRole && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Role
                </button>
              </form>
            </div>

            {roles.length === 0 ? (
              <p className="px-6 py-10 text-center text-xs text-slate-500">
                No entries in <code className="font-mono">user_roles</code>.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Assigned Department</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {roles.map((r) => {
                      const isSelf =
                        r.email.toLowerCase() === (user?.email || '').toLowerCase();
                      return (
                        <tr key={r.id || r.email} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-medium text-slate-900">
                            {r.email}
                          </td>
                          <td className="px-4 py-3 capitalize text-slate-700">
                            {r.role}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {r.assigned_department || 'ALL'}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              disabled={isSelf || removingEmail === r.email}
                              onClick={() => handleDeleteRole(r.email)}
                              className="font-medium text-rose-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-300 cursor-pointer"
                            >
                              {removingEmail === r.email ? 'Removing…' : 'Remove'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: APPLICANTS & REVERT REQUESTS */}
        {activeTab === 'applicants' && (
          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden print:hidden">
            <div className="border-b border-slate-200 px-5 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Registered Applicants ({filteredApplicants.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    View all applicant submissions and approve or decline edit-revert
                    requests.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {pendingRevertCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setApplicantStatusFilter((prev) =>
                          prev === 'revert_requested' ? 'ALL' : 'revert_requested'
                        )
                      }
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                        applicantStatusFilter === 'revert_requested'
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {pendingRevertCount} Revert{' '}
                      {pendingRevertCount === 1 ? 'Request' : 'Requests'} Pending
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('settings');
                      setResetAckChecked(false);
                      setResetConfirmOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear All &amp; Reset…
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 max-w-xs">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={applicantSearch}
                    onChange={(e) => setApplicantSearch(e.target.value)}
                    placeholder="Search name, email, or ID…"
                    className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                  />
                </div>

                <select
                  value={applicantStatusFilter}
                  onChange={(e) => setApplicantStatusFilter(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="revert_requested">Revert Requested</option>
                  <option value="draft">Draft</option>
                  <option value="submitted">Submitted</option>
                  <option value="completed">Completed</option>
                </select>

                <select
                  value={applicantDeptFilter}
                  onChange={(e) => setApplicantDeptFilter(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                >
                  <option value="ALL">All Departments</option>
                  {applicantDeptOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>

                <select
                  value={applicantTrackFilter}
                  onChange={(e) => setApplicantTrackFilter(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-navy-800 focus:outline-none"
                >
                  <option value="ALL">All Tracks</option>
                  <option value={TRACKS.FACULTY}>Faculty</option>
                  <option value={TRACKS.SCHOLAR}>Research Scholar</option>
                </select>
              </div>
            </div>

            {filteredApplicants.length === 0 ? (
              <p className="px-6 py-10 text-center text-xs text-slate-500">
                No matching applications found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-3">Applicant</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Track &amp; Option</th>
                      <th className="px-3 py-3 text-right">Entries</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredApplicants.map((app) => {
                      const isBusy = busyApplicantId === app.id;
                      const isPendingRevert =
                        app.revert_request_status === 'pending';
                      const canRevert =
                        app.status === 'submitted' ||
                        app.status === 'completed' ||
                        app.status === 'reviewed';
                      const statusLabel =
                        app.status === 'completed'
                          ? 'Completed'
                          : app.status === 'submitted'
                          ? 'Submitted'
                          : 'Draft';
                      const statusClass =
                        app.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : app.status === 'submitted'
                          ? 'bg-navy-50 text-navy-800'
                          : 'bg-slate-100 text-slate-600';

                      return (
                        <tr
                          key={app.id}
                          className={
                            isPendingRevert
                              ? 'bg-amber-50/40 hover:bg-amber-50/70'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="px-5 py-3 align-top">
                            <p className="font-medium text-slate-900">
                              {app.applicant_name || 'Unnamed Applicant'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {app.applicant_email}
                            </p>
                            {(app.employee_id || app.university_reg_no) && (
                              <p className="text-[11px] text-slate-400">
                                {app.track === TRACKS.FACULTY
                                  ? `ID: ${app.employee_id}`
                                  : `Reg: ${app.university_reg_no}`}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3 align-top text-slate-700">
                            {app.department || '—'}
                          </td>

                          <td className="px-4 py-3 align-top">
                            <p className="capitalize text-slate-800">
                              {app.track || 'faculty'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatApplicationOptionLabel(
                                app.application_option,
                                app.track
                              )}
                            </p>
                          </td>

                          <td className="px-3 py-3 align-top text-right tabular-nums text-slate-700">
                            {(app.achievements || []).length}
                          </td>

                          <td className="px-4 py-3 align-top space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusClass}`}
                              >
                                {statusLabel}
                              </span>
                              {isPendingRevert && (
                                <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                  Revert Requested
                                </span>
                              )}
                            </div>
                            {isPendingRevert && app.revert_request_reason && (
                              <p className="max-w-xs text-[11px] text-amber-900">
                                Reason: {app.revert_request_reason}
                              </p>
                            )}
                            {app.revert_request_status === 'approved' &&
                              app.status === 'draft' && (
                                <p className="text-[11px] text-emerald-700">
                                  Reverted for edits
                                </p>
                              )}
                          </td>

                          <td className="px-4 py-3 align-top tabular-nums text-[11px] text-slate-500">
                            {app.submitted_at
                              ? `Submitted ${new Date(
                                  app.submitted_at
                                ).toLocaleDateString()}`
                              : app.updated_at
                              ? new Date(app.updated_at).toLocaleDateString()
                              : '—'}
                          </td>

                          <td className="px-5 py-3 align-top text-right">
                            {isPendingRevert ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleAcceptRevert(app)}
                                  className="inline-flex items-center gap-1 rounded bg-navy-800 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-navy-900 disabled:opacity-50 cursor-pointer"
                                >
                                  {isBusy && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  Accept Revert
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeclineRevert(app)}
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            ) : canRevert ? (
                              confirmRevertId === app.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleAcceptRevert(app)}
                                    className="rounded bg-navy-800 px-2 py-1 text-[11px] font-medium text-white hover:bg-navy-900 disabled:opacity-50 cursor-pointer"
                                  >
                                    {isBusy ? 'Reverting…' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmRevertId(null)}
                                    className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRevertId(app.id)}
                                  className="font-medium text-navy-800 hover:underline disabled:opacity-50 cursor-pointer"
                                >
                                  Revert to Draft
                                </button>
                              )
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 5 (AND ALWAYS PRINTABLE): MASTER SUMMARY & SIGN-OFF */}
        <section
          className={`rounded-lg border border-slate-200 bg-white overflow-hidden ${
            activeTab === 'summary' ? 'block' : 'hidden print:block'
          }`}
        >
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Santhome Research Awards 2025–2026 — Master Sign-Off Summary
            </h2>
            <p className="text-xs text-slate-500">
              Period: {settings.assessment_start} to {settings.assessment_end} ·{' '}
              {completedSorted.length} verified submissions
            </p>
          </div>

          {completedSorted.length === 0 ? (
            <p className="px-6 py-10 text-center text-xs text-slate-500">
              No completed reviews yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3 text-right">Claimed RPI</th>
                    <th className="px-4 py-3 text-right">Verified Cat. A</th>
                    <th className="px-4 py-3 text-right">Verified RPI</th>
                    <th className="px-4 py-3">Reviewed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {completedSorted.map((app, idx) => (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {app.applicant_name || app.applicant_email}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {app.applicant_email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {app.department || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <span className="capitalize">{app.track}</span>
                        <span className="block text-[11px] text-slate-500">
                          {formatApplicationOptionLabel(
                            app.application_option,
                            app.track
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">
                        {Number(app.claimed_rpi || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                        {getVerifiedCatA(app)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-navy-800">
                        {Number(app.verified_rpi || 0).toFixed(2)}
                        {app.verified_category_totals?._lifetime?.rpi !== undefined && (
                          <span className="block text-[10px] font-normal text-slate-500">
                            Lifetime:{' '}
                            {Number(
                              app.verified_category_totals._lifetime.rpi || 0
                            ).toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {app.reviewed_by || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Print-Only Signature Footer */}
          <div className="mt-12 hidden grid-cols-3 gap-8 border-t border-slate-300 px-6 py-8 text-xs text-slate-700 print:grid">
            <div>
              <p className="font-semibold">Research Coordinator</p>
              <p className="mt-8 border-t border-slate-400 pt-1">Signature &amp; Date</p>
            </div>
            <div>
              <p className="font-semibold">IQAC Coordinator</p>
              <p className="mt-8 border-t border-slate-400 pt-1">Signature &amp; Date</p>
            </div>
            <div>
              <p className="font-semibold">Principal, St. Thomas College (Autonomous)</p>
              <p className="mt-8 border-t border-slate-400 pt-1">Signature &amp; Seal</p>
            </div>
          </div>
        </section>
      </main>

      {toastText && (
        <div
          role="status"
          className="fixed bottom-5 right-6 z-40 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 print:hidden"
        >
          <Check className="h-3.5 w-3.5 text-emerald-700" />
          <span>{toastText}</span>
        </div>
      )}
    </div>
  );
}
