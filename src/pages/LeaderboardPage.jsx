import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Lock, RefreshCw } from 'lucide-react';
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
import {
  TRACKS,
  parseApplicationPurpose,
} from '../lib/scoring';

const TABS = [
  { id: 'college_faculty', label: 'College Best Faculty' },
  { id: 'dept_faculty', label: 'Dept Best Faculty' },
  { id: 'dept_scholar', label: 'Dept Best Scholar' },
  { id: 'lifetime_faculty', label: 'Best Researcher (Lifetime)' },
];

function RankedTable({ rows, benchmark, showDepartment = true }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-6 py-10 text-center text-xs text-slate-500">
        No verified submissions available for this view.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <th className="px-4 py-3 w-16">Rank</th>
            <th className="px-4 py-3">Researcher</th>
            {showDepartment && <th className="px-4 py-3">Department</th>}
            <th className="px-4 py-3 text-right">Verified Cat. A</th>
            <th className="px-4 py-3 text-right">Verified RPI</th>
            <th className="px-4 py-3 text-right">Benchmark</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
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
                className={
                  rank === 1 && meets ? 'bg-gold-100/40' : 'hover:bg-slate-50/70'
                }
              >
                <td className="px-4 py-3.5 tabular-nums font-semibold text-slate-900">
                  {rank === 1 && meets ? (
                    <span className="text-gold-600">#1</span>
                  ) : (
                    `#${rank}`
                  )}
                </td>

                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {app.applicant_name || app.applicant_email}
                    </span>
                    {isTiedOnRpi && (
                      <span className="text-[11px] text-slate-500">
                        (tie-broken by Cat. A)
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {app.track === TRACKS.FACULTY
                      ? app.designation || 'Faculty'
                      : `${app.scholar_type || 'Research'} Scholar`}
                  </p>
                </td>

                {showDepartment && (
                  <td className="px-4 py-3.5 text-slate-700">
                    {app.department || '—'}
                  </td>
                )}

                <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                  {catA} pts
                </td>

                <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-navy-800">
                  {rpi.toFixed(2)}
                </td>

                <td className="px-4 py-3.5 text-right">
                  {meets ? (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      Qualifies (&ge; {benchmark})
                    </span>
                  ) : (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      Below ({benchmark})
                    </span>
                  )}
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
      const purpose = parseApplicationPurpose(app.application_option, app.track);
      if (!purpose.annual) return false;
      if (settings.exclude_previous_college_winners && app.previous_college_winner) {
        return false;
      }
      return true;
    });
    return sortApplicationsByRpiAndCatA(filtered);
  }, [applications, settings.exclude_previous_college_winners]);

  const lifetimeFacultyRows = useMemo(() => {
    const filtered = applications
      .filter((app) => {
        if (app.track !== TRACKS.FACULTY) return false;
        return parseApplicationPurpose(app.application_option, app.track).lifetime;
      })
      .map((app) => {
        const lt = app.verified_category_totals?._lifetime;
        return {
          ...app,
          verified_rpi: lt?.rpi ?? app.verified_rpi ?? 0,
          verified_cat_a: lt?.catA ?? getVerifiedCatA(app),
        };
      });
    return sortApplicationsByRpiAndCatA(filtered);
  }, [applications]);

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
      const purpose = parseApplicationPurpose(app.application_option, app.track);
      if (!purpose.annual) return false;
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
    <div className="min-h-screen bg-[#FAFAFA]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Santhome Research Awards Leaderboard 2025–2026
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Ranked by Verified RPI descending, tie-broken by Verified Category A.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-xs text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-navy-800" />
            Loading rankings…
          </div>
        ) : !canView ? (
          <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
            <Lock className="mx-auto mb-3 h-6 w-6 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">
              Leaderboard Pending Publication
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              Public rankings are currently hidden until published by the Research
              Committee.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {isPrivileged && !settings.leaderboard_public && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                Preview mode: <code className="font-mono">leaderboard_public</code> is
                currently off for public visitors.
              </p>
            )}

            {!configured && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                Supabase placeholders active in <code className="font-mono">.env</code>.
              </p>
            )}

            {errorMsg && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
                {errorMsg}
              </p>
            )}

            {/* Tabs & Department Filter */}
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 sm:flex-row sm:items-center">
              <div className="flex gap-1" role="tablist">
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'text-navy-800'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <span className="absolute inset-x-3 bottom-0 h-0.5 bg-navy-800" />
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'lifetime_faculty' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Career-wide verified credentials across Categories A–F (all dates).
                  </span>
                  <span>{lifetimeFacultyRows.length} ranked</span>
                </div>

                <RankedTable
                  rows={lifetimeFacultyRows}
                  benchmark={0}
                  showDepartment
                />
              </div>
            )}

            {(activeTab === 'dept_faculty' || activeTab === 'dept_scholar') && (
                <div className="pb-2 sm:pb-1">
                  <select
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-navy-800 focus:outline-none"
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

            {activeTab === 'college_faculty' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Benchmark:{' '}
                    <strong className="tabular-nums text-slate-700">
                      {settings.min_rpi_college_faculty} RPI
                    </strong>
                  </span>
                  <span>
                    {settings.exclude_previous_college_winners
                      ? `Previous college winners excluded (${excludedWinnersCount} hidden)`
                      : 'Previous college winners included'}
                  </span>
                </div>

                <RankedTable
                  rows={collegeFacultyRows}
                  benchmark={settings.min_rpi_college_faculty}
                  showDepartment
                />
              </div>
            )}

            {activeTab === 'lifetime_faculty' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Career-wide verified credentials across Categories A–F (all dates).
                  </span>
                  <span>{lifetimeFacultyRows.length} ranked</span>
                </div>

                <RankedTable
                  rows={lifetimeFacultyRows}
                  benchmark={0}
                  showDepartment
                />
              </div>
            )}

            {(activeTab === 'dept_faculty' || activeTab === 'dept_scholar') && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Department benchmark:{' '}
                    <strong className="tabular-nums text-slate-700">
                      {activeTab === 'dept_faculty'
                        ? settings.min_rpi_dept_faculty
                        : settings.min_rpi_dept_scholar}{' '}
                      RPI
                    </strong>
                  </span>
                  <span>
                    {deptGroupedRows.length}{' '}
                    {deptGroupedRows.length === 1 ? 'department' : 'departments'}
                  </span>
                </div>

                {deptGroupedRows.length === 0 ? (
                  <div className="rounded-lg border border-slate-200 bg-white px-6 py-10 text-center text-xs text-slate-500">
                    No verified{' '}
                    {activeTab === 'dept_faculty' ? 'faculty' : 'scholar'}{' '}
                    submissions for this filter.
                  </div>
                ) : (
                  deptGroupedRows.map((group) => (
                    <div key={group.department} className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Department of {group.department}
                        </h2>
                        <span className="tabular-nums text-[11px] text-slate-500">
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
