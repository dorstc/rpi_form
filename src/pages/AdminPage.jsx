import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import {
  deleteUserRole,
  exportMasterCsv,
  fetchAllApplicationsForAdmin,
  fetchUserRoles,
  getVerifiedCatA,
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
import { TRACKS } from '../lib/scoring';

function ToggleField({ label, description, checked, onChange }) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 bg-[#faf8f4] p-3.5 cursor-pointer">
      <div>
        <p className="text-xs font-bold text-slate-900">{label}</p>
        <p className="mt-0.5 text-[11px] text-slate-500">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 rounded accent-maroon-800"
      />
    </label>
  );
}

export default function AdminPage() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [settings, setSettings] = useState({ ...DEFAULT_AWARD_SETTINGS });
  const [roles, setRoles] = useState([]);
  const [applications, setApplications] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState({ type: '', text: '' });

  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('reviewer');
  const [newDepartment, setNewDepartment] = useState('ALL');
  const [savingRole, setSavingRole] = useState(false);
  const [roleNotice, setRoleNotice] = useState({ type: '', text: '' });
  const [removingEmail, setRemovingEmail] = useState('');

  // Manage Departments state
  const [newDeptName, setNewDeptName] = useState('');
  const [savingDept, setSavingDept] = useState(false);
  const [deptNotice, setDeptNotice] = useState({ type: '', text: '' });
  const [editingDeptId, setEditingDeptId] = useState(null);
  const [editingDeptName, setEditingDeptName] = useState('');
  const [busyDeptId, setBusyDeptId] = useState(null);

  const [errorMsg, setErrorMsg] = useState('');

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
      setErrorMsg(err.message || 'Failed to load admin console data.');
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
      completedApps.filter((a) => a.track === TRACKS.FACULTY)
    )[0];
    const topScholar = sortApplicationsByRpiAndCatA(
      completedApps.filter((a) => a.track === TRACKS.SCHOLAR)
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

  function updateSetting(field, value) {
    setSettings((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSettingsNotice({ type: '', text: '' });

    if (
      settings.assessment_start &&
      settings.assessment_end &&
      settings.assessment_start > settings.assessment_end
    ) {
      setSettingsNotice({
        type: 'error',
        text: 'Assessment start date must be before end date.',
      });
      return;
    }

    setSavingSettings(true);
    try {
      const saved = await saveAwardSettings(settings);
      setSettings(saved);
      setSettingsNotice({
        type: 'success',
        text: 'Award settings saved to Supabase.',
      });
    } catch (err) {
      setSettingsNotice({
        type: 'error',
        text: err.message || 'Failed to save settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddRole(e) {
    e.preventDefault();
    setRoleNotice({ type: '', text: '' });
    setSavingRole(true);
    try {
      await upsertUserRole({
        email: newEmail,
        role: newRole,
        assigned_department: newRole === 'admin' ? 'ALL' : newDepartment,
      });
      setNewEmail('');
      setRoleNotice({
        type: 'success',
        text: 'User role saved successfully.',
      });
      const rolesRes = await fetchUserRoles();
      setRoles(rolesRes.roles);
    } catch (err) {
      setRoleNotice({
        type: 'error',
        text: err.message || 'Could not save user role.',
      });
    } finally {
      setSavingRole(false);
    }
  }

  async function handleDeleteRole(email) {
    setRoleNotice({ type: '', text: '' });
    if (email.toLowerCase() === (user?.email || '').toLowerCase()) {
      setRoleNotice({
        type: 'error',
        text: 'You cannot remove your own currently signed-in admin account.',
      });
      return;
    }

    setRemovingEmail(email);
    try {
      await deleteUserRole(email);
      setRoles((prev) =>
        prev.filter((r) => r.email.toLowerCase() !== email.toLowerCase())
      );
      setRoleNotice({
        type: 'success',
        text: `Removed ${email} from user_roles.`,
      });
    } catch (err) {
      setRoleNotice({
        type: 'error',
        text: err.message || 'Could not remove user role.',
      });
    } finally {
      setRemovingEmail('');
    }
  }

  const activeDepartments = useMemo(
    () => departments.filter((d) => d.is_active),
    [departments]
  );

  async function handleAddDepartment(e) {
    e.preventDefault();
    setDeptNotice({ type: '', text: '' });
    if (!newDeptName.trim()) {
      setDeptNotice({ type: 'error', text: 'Enter a department name.' });
      return;
    }

    setSavingDept(true);
    try {
      await addDepartment(newDeptName);
      setNewDeptName('');
      const deptRes = await fetchDepartments({ includeInactive: true });
      setDepartments(deptRes.departments || []);
      setDeptNotice({ type: 'success', text: 'Department added.' });
    } catch (err) {
      setDeptNotice({
        type: 'error',
        text: err.message || 'Could not add department.',
      });
    } finally {
      setSavingDept(false);
    }
  }

  async function handleSaveRenameDepartment(id) {
    setDeptNotice({ type: '', text: '' });
    if (!editingDeptName.trim()) {
      setDeptNotice({ type: 'error', text: 'Department name cannot be empty.' });
      return;
    }

    setBusyDeptId(id);
    try {
      await renameDepartment(id, editingDeptName);
      setEditingDeptId(null);
      setEditingDeptName('');
      const deptRes = await fetchDepartments({ includeInactive: true });
      setDepartments(deptRes.departments || []);
      setDeptNotice({ type: 'success', text: 'Department renamed.' });
    } catch (err) {
      setDeptNotice({
        type: 'error',
        text: err.message || 'Could not rename department.',
      });
    } finally {
      setBusyDeptId(null);
    }
  }

  async function handleToggleDepartment(dept) {
    setDeptNotice({ type: '', text: '' });
    setBusyDeptId(dept.id);
    try {
      const updated = await toggleDepartmentActive(dept.id, !dept.is_active);
      setDepartments((prev) =>
        prev.map((item) => (item.id === dept.id ? updated : item))
      );
      setDeptNotice({
        type: 'success',
        text: `${updated.name} marked ${updated.is_active ? 'active' : 'inactive'}.`,
      });
    } catch (err) {
      setDeptNotice({
        type: 'error',
        text: err.message || 'Could not toggle department status.',
      });
    } finally {
      setBusyDeptId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf8f4]">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Primary Admin Actions */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-xs font-semibold text-maroon-900">
              <ShieldCheck className="h-3.5 w-3.5" />
              Administrator Console (/admin)
            </span>
            <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">
              Santhome Research Awards Administration
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Signed in as <span className="font-semibold text-slate-800">{user?.email}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => exportMasterCsv(applications)}
              disabled={applications.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-800 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-maroon-900 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Master CSV ({applications.length})
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Sign-Off Sheet
            </button>
            <Link
              to="/review"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-maroon-800" />
              Reviewer Desk
            </Link>
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/40 bg-gold-100/70 px-3.5 py-2 text-xs font-semibold text-maroon-950 hover:bg-gold-100"
            >
              <Trophy className="h-3.5 w-3.5 text-gold-600" />
              Leaderboard
            </Link>
          </div>
        </div>

        {!configured && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 print:hidden">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              Supabase placeholders are active in <code className="font-mono">.env</code>.
              Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to persist
              settings, roles, and export live applications.
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 print:hidden">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* Overview Summary Stats */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6 print:hidden">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Applications
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
              {stats.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {stats.draft} draft(s)
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pending Reviews
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-amber-700">
              {stats.pendingReview}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Awaiting HOD/Panel</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Completed Reviews
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-emerald-700">
              {stats.completed}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Verified RPI locked</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Faculty / Scholar
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
              {stats.faculty} / {stats.scholar}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Track split</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-maroon-800">
              <Award className="h-3.5 w-3.5" />
              Top Faculty RPI
            </div>
            <p className="mt-1 tabular-nums text-2xl font-bold text-maroon-900">
              {stats.topFacultyRpi}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Verified max</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-gold-600">
              <GraduationCap className="h-3.5 w-3.5" />
              Top Scholar RPI
            </div>
            <p className="mt-1 tabular-nums text-2xl font-bold text-maroon-900">
              {stats.topScholarRpi}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Verified max</p>
          </div>
        </section>

        {/* Main 2-Column Admin Controls: Award Settings + User Roles */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print:hidden">
          {/* Award Settings Form */}
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs lg:col-span-7 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <Settings className="h-5 w-5 text-maroon-800" />
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900">
                    Dynamic Award Settings (<code className="font-mono text-sm">award_settings</code>)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Controls portal toggles, dates, benchmarks, and Drive upload caps.
                  </p>
                </div>
              </div>
            </div>

            {settingsNotice.text && (
              <div
                className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                  settingsNotice.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {settingsNotice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{settingsNotice.text}</span>
              </div>
            )}

            {/* Toggles */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ToggleField
                label="Submissions Open"
                description="Allow applicants to edit & submit in /apply"
                checked={settings.submissions_open}
                onChange={(val) => updateSetting('submissions_open', val)}
              />
              <ToggleField
                label="Leaderboard Public"
                description="Expose /leaderboard publicly"
                checked={settings.leaderboard_public}
                onChange={(val) => updateSetting('leaderboard_public', val)}
              />
              <ToggleField
                label="Exclude Prev. College Winners"
                description="Filter previous winners from College Best Faculty"
                checked={settings.exclude_previous_college_winners}
                onChange={(val) =>
                  updateSetting('exclude_previous_college_winners', val)
                }
              />
            </div>

            {/* Assessment Window */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Assessment Start Date
                </label>
                <input
                  type="date"
                  value={settings.assessment_start || ''}
                  onChange={(e) => updateSetting('assessment_start', e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-maroon-800 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Assessment End Date
                </label>
                <input
                  type="date"
                  value={settings.assessment_end || ''}
                  onChange={(e) => updateSetting('assessment_end', e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-maroon-800 focus:outline-none"
                />
              </div>
            </div>

            {/* RPI Benchmarks */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                />
              </div>
            </div>

            {/* Upload Caps */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Max File Size (MB)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  step="1"
                  value={settings.max_file_size_mb}
                  onChange={(e) => updateSetting('max_file_size_mb', e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-stone-200 pt-4">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-maroon-900 disabled:opacity-60 cursor-pointer"
              >
                {savingSettings ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Award Settings
              </button>
            </div>
          </form>

          {/* User Roles Management */}
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs lg:col-span-5 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-stone-200 pb-3">
              <Users className="h-5 w-5 text-gold-600" />
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Reviewers &amp; Roles (<code className="font-mono text-sm">user_roles</code>)
                </h2>
                <p className="text-xs text-slate-500">
                  Assign HODs to a department or Research Committee members to{' '}
                  <code className="font-mono">ALL</code>.
                </p>
              </div>
            </div>

            {roleNotice.text && (
              <div
                className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                  roleNotice.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {roleNotice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{roleNotice.text}</span>
              </div>
            )}

            <form onSubmit={handleAddRole} className="space-y-3 rounded-xl border border-stone-200 bg-[#faf8f4] p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="hod.physics@stthomas.ac.in"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-maroon-800 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-maroon-800 focus:outline-none"
                  >
                    <option value="reviewer">Reviewer (HOD / Committee)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Assigned Department
                  </label>
                  <select
                    disabled={newRole === 'admin'}
                    value={newRole === 'admin' ? 'ALL' : newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs disabled:bg-stone-100 focus:border-maroon-800 focus:outline-none"
                  >
                    <option value="ALL">ALL (Committee / Principal)</option>
                    {activeDepartments.map((dept) => (
                      <option key={dept.id || dept.name} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingRole}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-maroon-800 px-4 py-2 text-xs font-semibold text-white transition hover:bg-maroon-900 disabled:opacity-60 cursor-pointer"
              >
                {savingRole ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add / Update Role
              </button>
            </form>

            {/* Roles List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-stone-200 rounded-xl border border-stone-200">
              {roles.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  No entries loaded from <code className="font-mono">user_roles</code>.
                </p>
              ) : (
                roles.map((r) => {
                  const isSelf =
                    r.email.toLowerCase() === (user?.email || '').toLowerCase();
                  return (
                    <div
                      key={r.id || r.email}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {r.email}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-bold uppercase text-maroon-800">
                            {r.role}
                          </span>{' '}
                          &bull; Scope:{' '}
                          <span className="font-medium text-slate-700">
                            {r.assigned_department || 'ALL'}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isSelf || removingEmail === r.email}
                        onClick={() => handleDeleteRole(r.email)}
                        title={
                          isSelf
                            ? 'Cannot delete active admin session'
                            : 'Remove role'
                        }
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        {removingEmail === r.email ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Manage Departments (Supabase `departments` table) */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-5 print:hidden">
          <div className="flex flex-col justify-between gap-3 border-b border-stone-200 pb-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-maroon-800" />
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Manage Departments (<code className="font-mono text-sm">departments</code>)
                </h2>
                <p className="text-xs text-slate-500">
                  Add, rename, or toggle active/inactive status. Active departments
                  populate dropdowns across <code className="font-mono">/apply</code>,{' '}
                  <code className="font-mono">/review</code>,{' '}
                  <code className="font-mono">/admin</code>, and{' '}
                  <code className="font-mono">/leaderboard</code>.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddDepartment}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="New department name..."
                className="w-56 rounded-xl border border-stone-300 bg-[#faf8f4] px-3 py-2 text-xs text-slate-900 focus:border-maroon-800 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingDept}
                className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-maroon-900 disabled:opacity-60 cursor-pointer"
              >
                {savingDept ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add Department
              </button>
            </form>
          </div>

          {deptNotice.text && (
            <div
              className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                deptNotice.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {deptNotice.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{deptNotice.text}</span>
            </div>
          )}

          {departments.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No departments found in <code className="font-mono">departments</code>.
              Add a department above or run the seed SQL snippet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((dept) => {
                const isEditing = editingDeptId === dept.id;
                const isBusy = busyDeptId === dept.id;

                return (
                  <div
                    key={dept.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                      dept.is_active
                        ? 'border-stone-200 bg-[#faf8f4]'
                        : 'border-stone-200/70 bg-stone-100/80 opacity-75'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          value={editingDeptName}
                          onChange={(e) => setEditingDeptName(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs focus:border-maroon-800 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveRenameDepartment(dept.id)}
                          aria-label="Save department name"
                          className="rounded-lg bg-emerald-700 p-1.5 text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingDeptId(null);
                            setEditingDeptName('');
                          }}
                          aria-label="Cancel rename"
                          className="rounded-lg border border-stone-300 bg-white p-1.5 text-slate-600 hover:bg-stone-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-slate-900">
                            {dept.name}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleDepartment(dept)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                              dept.is_active
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-stone-200 text-slate-600 hover:bg-stone-300'
                            }`}
                          >
                            {dept.is_active ? 'Active' : 'Inactive'}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setEditingDeptId(dept.id);
                              setEditingDeptName(dept.name);
                            }}
                            title="Rename department"
                            aria-label={`Rename ${dept.name}`}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-maroon-800 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* All Applications & Printable Sign-Off Summary */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-maroon-800 print:hidden" />
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Santhome Research Awards 2025–2026 &mdash; Master Summary &amp; Sign-Off
                </h2>
                <p className="text-xs text-slate-500">
                  Assessment Period: {settings.assessment_start} to{' '}
                  {settings.assessment_end} &bull; Showing {completedSorted.length}{' '}
                  verified submissions (all {applications.length} rows included in CSV
                  export)
                </p>
              </div>
            </div>
          </div>

          {completedSorted.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No completed reviews yet. Verified submissions will appear here and on the
              printable sign-off sheet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#faf8f4] font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Applicant</th>
                    <th className="px-3 py-2.5">Department</th>
                    <th className="px-3 py-2.5">Track</th>
                    <th className="px-3 py-2.5 text-right">Claimed RPI</th>
                    <th className="px-3 py-2.5 text-right">Verified Cat. A</th>
                    <th className="px-3 py-2.5 text-right">Verified RPI</th>
                    <th className="px-3 py-2.5">Reviewed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {completedSorted.map((app, idx) => (
                    <tr key={app.id}>
                      <td className="px-3 py-2.5 tabular-nums font-semibold text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">
                          {app.applicant_name || app.applicant_email}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {app.applicant_email}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {app.department || '—'}
                      </td>
                      <td className="px-3 py-2.5 capitalize font-medium text-slate-700">
                        {app.track}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                        {Number(app.claimed_rpi || 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-slate-700">
                        {getVerifiedCatA(app)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-bold text-maroon-900">
                        {Number(app.verified_rpi || 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {app.reviewed_by || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Print-Only Institutional Signature Footer */}
          <div className="mt-12 hidden grid-cols-3 gap-8 border-t border-stone-300 pt-8 text-xs text-slate-700 print:grid">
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
    </div>
  );
}
