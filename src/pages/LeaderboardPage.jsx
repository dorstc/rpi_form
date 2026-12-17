import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  EyeOff,
  Filter,
  GraduationCap,
  Loader2,
  Lock,
  Medal,
  RefreshCw,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { ROLES, useAuth } from '../context/AuthContext';
import {
  fetchLeaderboardApplications,
  getVerifiedCatA,
  sortApplicationsByRpiAndCatA,
} from '../lib/admin';
import {
  DEFAULT_AWARD_SETTINGS,
  fetchAwardSettings,
} from '../lib/applications';
import { fetchDepartments } from '../lib/departments';
import { TRACKS } from '../lib/scoring';

const TABS = [
  { id: 'college_faculty', label: 'College Best Faculty', icon: Trophy },
  { id: 'dept_faculty', label: 'Dept Best Faculty', icon: Award },
  { id: 'dept_scholar', label: 'Dept Best Scholar', icon: GraduationCap },
];

function BenchmarkBadge({ rpi, benchmark }) {
  const meets = (Number(rpi) || 0) >= (Number(benchmark) || 0);
  if (meets) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3 w-3" />
        Meets Benchmark (&ge; {benchmark})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
      <ShieldAlert className="h-3 w-3" />
      Below Benchmark (&lt; {benchmark})
    </span>
  );
}

function RankedTable({ rows, benchmark, showDepartment = true }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-slate-500">
        No verified submissions available for this ranking view yet.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-2xs">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-stone-200 bg-[#faf8f4] text-xs font-bold uppercase tracking-wider text-slate-600">
            <th className="px-5 py-3.5 w-20">Rank</th>
            <th className="px-5 py-3.5">Researcher</th>
            {showDepartment && <th className="px-5 py-3.5">Department</th>}
            <th className="px-5 py-3.5 text-right">Verified Cat. A</th>
            <th className="px-5 py-3.5 text-right">Verified RPI</th>
            <th className="px-5 py-3.5 text-right">Benchmark Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200">
          {rows.map((app, index) => {
            const rank = index + 1;
            const rpi = Number(app.verified_rpi) || 0;
            const catA = getVerifiedCatA(app);
            const meets = rpi >= (Number(benchmark) || 0);

            const prevSameRpi =
              index > 0 && (Number(rows[index - 1].verified_rpi) || 0) === rpi;
            const nextSameRpi =
              index < rows.length - 1 &&
              (Number(rows[index + 1].verified_rpi) || 0) === rpi;
            const isTiedOnRpi = prevSameRpi || nextSameRpi;

            return (
              <tr
                key={app.id}
                className={`transition hover:bg-stone-50/80 ${
                  rank === 1 && meets ? 'bg-gold-100/35' : ''
                }`}
              >
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-1.5">
                    {rank === 1 && meets ? (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gold-500 text-xs font-bold text-white shadow-2xs">
                        1
                      </span>
                    ) : rank <= 3 ? (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-maroon-100 text-xs font-bold text-maroon-900">
                        {rank}
                      </span>
                    ) : (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-slate-600">
                        {rank}
                      </span>
                    )}
                  </div>
                </td>

                <td className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">
                      {app.applicant_name || app.applicant_email}
                    </p>
                    {rank === 1 && meets && (
                      <span className="inline-flex items-center gap-1 rounded bg-gold-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-maroon-950">
                        <Medal className="h-3 w-3 text-gold-600" />
                        Top Ranked
                      </span>
                    )}
                    {isTiedOnRpi && (
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        Tie-broken by Cat. A
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {app.track === TRACKS.FACULTY
                      ? app.designation || 'Faculty'
                      : `${app.scholar_type || 'Research'} Scholar`}
                  </p>
                </td>

                {showDepartment && (
                  <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                    {app.department || '—'}
                  </td>
                )}

                <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-slate-700">
                  {catA} pts
                </td>

                <td className="px-5 py-3.5 text-right tabular-nums text-base font-bold text-maroon-900">
                  {rpi.toFixed(2)}
                </td>

                <td className="px-5 py-3.5 text-right">
                  <BenchmarkBadge rpi={rpi} benchmark={benchmark} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function LeaderboardPage() {
  const { role } = useAuth();
  const isPrivileged = role === ROLES.ADMIN || role === ROLES.REVIEWER;

  const [activeTab, setActiveTab] = useState('college_faculty');
  const [selectedDepartment, setSelectedDepartment] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ ...DEFAULT_AWARD_SETTINGS });
  const [applications, setApplications] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [configured, setConfigured] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [loadedSettings, deptRes] = await Promise.all([
        fetchAwardSettings(),
        fetchDepartments({ includeInactive: false }),
      ]);
      setSettings(loadedSettings);
      setDepartments(deptRes.departments || []);

      if (loadedSettings.leaderboard_public || isPrivileged) {
        const res = await fetchLeaderboardApplications();
        setApplications(res.applications);
        setConfigured(res.configured);
      } else {
        setApplications([]);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [isPrivileged]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canView = settings.leaderboard_public || isPrivileged;

  const collegeFacultyRows = useMemo(() => {
    const filtered = applications.filter((app) => {
      if (app.track !== TRACKS.FACULTY) return false;
      if (settings.exclude_previous_college_winners && app.previous_college_winner) {
        return false;
      }
      return true;
    });
    return sortApplicationsByRpiAndCatA(filtered);
  }, [applications, settings.exclude_previous_college_winners]);

  const departmentOptions = useMemo(() => {
    const set = new Set(departments.map((d) => d.name));
    applications.forEach((app) => {
      if (app.department) set.add(app.department);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [departments, applications]);

  const deptGroupedRows = useMemo(() => {
    const targetTrack =
      activeTab === 'dept_scholar' ? TRACKS.SCHOLAR : TRACKS.FACULTY;
    const trackRows = applications.filter((app) => {
      if (app.track !== targetTrack) return false;
      if (
        selectedDepartment !== 'ALL' &&
        (app.department || '').toLowerCase() !== selectedDepartment.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    const groups = new Map();
    for (const app of trackRows) {
      const dept = app.department || 'Unspecified';
      if (!groups.has(dept)) groups.set(dept, []);
      groups.get(dept).push(app);
    }

    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([department, rows]) => ({
        department,
        rows: sortApplicationsByRpiAndCatA(rows),
      }));
  }, [applications, activeTab, selectedDepartment]);

  const excludedWinnersCount = useMemo(() => {
    if (!settings.exclude_previous_college_winners) return 0;
    return applications.filter(
      (app) => app.track === TRACKS.FACULTY && app.previous_college_winner
    ).length;
  }, [applications, settings.exclude_previous_college_winners]);

  return (
    <div className="min-h-screen bg-[#faf8f4]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-maroon-900">
              <Trophy className="h-3.5 w-3.5 text-gold-600" />
              Official Rankings (/leaderboard)
            </span>
            <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">
              Santhome Research Awards Leaderboard 2025–2026
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Auto-sorted by Verified RPI descending, tie-broken by Verified Category A
              score.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white py-20">
            <Loader2 className="h-8 w-8 animate-spin text-maroon-800" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Loading rankings &amp; publication settings...
            </p>
          </div>
        ) : !canView ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-2xs">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-slate-500">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-slate-900">
              Leaderboard Pending Publication
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Public rankings are currently hidden (<code className="font-mono text-xs">leaderboard_public = false</code>).
              Results will appear here once published by the Research Committee. Admins
              and reviewers can sign in to preview standings.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {isPrivileged && !settings.leaderboard_public && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  <strong>Committee Preview Mode:</strong>{' '}
                  <code className="font-mono">leaderboard_public</code> is currently{' '}
                  <strong>OFF</strong>. Only admins and reviewers can view these rankings
                  until enabled in <code className="font-mono">/admin</code>.
                </p>
              </div>
            )}

            {!configured && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  Supabase placeholders are active in <code className="font-mono">.env</code>.
                  Connect your Supabase project to display verified rankings.
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                <p>{errorMsg}</p>
              </div>
            )}

            {/* Tabs & Department Filter Bar */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap gap-2">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-maroon-800 text-white shadow-xs'
                          : 'border border-stone-200 bg-white text-slate-700 hover:bg-stone-50'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {(activeTab === 'dept_faculty' || activeTab === 'dept_scholar') && (
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-slate-500" />
                  <select
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 focus:border-maroon-800 focus:outline-none"
                  >
                    <option value="ALL">All Departments</option>
                    {departmentOptions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Tab 1: College Best Faculty */}
            {activeTab === 'college_faculty' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-slate-600">
                  <span>
                    College Benchmark:{' '}
                    <strong className="tabular-nums text-slate-900">
                      {settings.min_rpi_college_faculty} RPI
                    </strong>
                  </span>
                  <span>
                    {settings.exclude_previous_college_winners
                      ? `Previous college-level winners excluded (${excludedWinnersCount} hidden)`
                      : 'Previous college-level winners included'}
                  </span>
                </div>

                <RankedTable
                  rows={collegeFacultyRows}
                  benchmark={settings.min_rpi_college_faculty}
                  showDepartment
                />
              </div>
            )}

            {/* Tab 2 & 3: Dept Best Faculty / Dept Best Scholar */}
            {(activeTab === 'dept_faculty' || activeTab === 'dept_scholar') && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-slate-600">
                  <span>
                    Department Benchmark (
                    {activeTab === 'dept_faculty' ? 'Faculty' : 'Scholar'}):{' '}
                    <strong className="tabular-nums text-slate-900">
                      {activeTab === 'dept_faculty'
                        ? settings.min_rpi_dept_faculty
                        : settings.min_rpi_dept_scholar}{' '}
                      RPI
                    </strong>
                  </span>
                  <span>
                    Showing {deptGroupedRows.length}{' '}
                    {deptGroupedRows.length === 1 ? 'department' : 'departments'}
                  </span>
                </div>

                {deptGroupedRows.length === 0 ? (
                  <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-slate-500">
                    No verified{' '}
                    {activeTab === 'dept_faculty' ? 'faculty' : 'scholar'}{' '}
                    submissions found for the selected department filter.
                  </div>
                ) : (
                  deptGroupedRows.map((group) => (
                    <div key={group.department} className="space-y-2.5">
                      <div className="flex items-center justify-between px-1">
                        <h2 className="font-serif text-xl font-bold text-maroon-950">
                          Department of {group.department}
                        </h2>
                        <span className="text-xs font-semibold text-slate-500">
                          {group.rows.length} ranked
                        </span>
                      </div>
                      <RankedTable
                        rows={group.rows}
                        benchmark={
                          activeTab === 'dept_faculty'
                            ? settings.min_rpi_dept_faculty
                            : settings.min_rpi_dept_scholar
                        }
                        showDepartment={false}
                      />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
