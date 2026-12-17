import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  Trophy,
} from 'lucide-react';
import CollegeCrest from '../components/CollegeCrest';
import { getHomeRouteForRole, useAuth } from '../context/AuthContext';
import { CATEGORIES, TRACKS } from '../lib/scoring';
import { isSupabaseConfigured } from '../lib/supabase';

function GoogleMark() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const {
    isAuthenticated,
    role,
    loading,
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
  } = useAuth();

  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!loading && isAuthenticated && role) {
      navigate(getHomeRouteForRole(role), { replace: true });
    }
  }, [isAuthenticated, loading, role, navigate]);

  async function handleGoogleLogin() {
    setErrorMsg('');
    setInfoMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err.message || 'Unable to initiate Google Sign-In.');
      setGoogleLoading(false);
    }
  }

  async function handleEmailSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignUpMode) {
        const res = await signUpWithPassword(email, password);
        if (res?.session) {
          // Auth listener will resolve role & redirect
        } else {
          setInfoMsg(
            'Account created. Please check your inbox to confirm your email before signing in.'
          );
        }
      } else {
        await signInWithPassword(email, password);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf8f4]">
        <Loader2 className="h-8 w-8 animate-spin text-maroon-800 mb-3" />
        <p className="text-sm font-medium text-slate-600">
          Checking session &amp; role routing...
        </p>
      </div>
    );
  }

  const categoryList = Object.values(CATEGORIES);

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f4] text-slate-900">
      {/* Subtle Top Accent Ribbon */}
      <div className="h-1.5 w-full bg-gradient-to-r from-maroon-950 via-maroon-800 to-gold-500" />

      {/* Institutional Header */}
      <header className="border-b border-stone-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <CollegeCrest className="h-12 w-12 shrink-0 drop-shadow-xs" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-600">
                St. Thomas College (Autonomous), Thrissur
              </p>
              <h1 className="font-serif text-xl font-bold tracking-tight text-maroon-950 sm:text-2xl">
                Santhome Research Awards 2025–2026
              </h1>
            </div>
          </div>

          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-2 rounded-lg border border-gold-500/40 bg-gold-100/70 px-4 py-2 text-sm font-semibold text-maroon-900 shadow-2xs transition hover:border-gold-600 hover:bg-gold-100"
          >
            <Trophy className="h-4 w-4 text-gold-600" />
            <span>View Leaderboard</span>
          </Link>
        </div>
      </header>

      {/* Main Hero & Auth Grid */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Academic Mandate, Tracks & RPI Weights */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-maroon-800/15 bg-maroon-50 px-3.5 py-1 text-xs font-semibold text-maroon-900">
                <Calendar className="h-3.5 w-3.5 text-maroon-800" />
                Assessment Period: 1 Dec 2025 – 30 Nov 2026
              </div>

              <h2 className="font-serif text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl">
                Celebrating Excellence in{' '}
                <span className="text-maroon-800">Research &amp; Scholarship</span>
              </h2>

              <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Official portal for submitting, verifying, and ranking annual research
                contributions across all departments using the standardized{' '}
                <span className="font-semibold text-slate-800">
                  Research Performance Index (RPI)
                </span>
                .
              </p>
            </div>

            {/* Two Award Tracks */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-maroon-50 text-maroon-800">
                  <Award className="h-5 w-5" />
                </div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Faculty Track (Unified)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  One submission automatically qualifies for both{' '}
                  <span className="font-medium text-slate-800">
                    Best Research Faculty (Department)
                  </span>{' '}
                  and{' '}
                  <span className="font-medium text-slate-800">
                    Best Research Faculty (College)
                  </span>
                  . Evaluates Categories A–F.
                </p>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gold-100 text-gold-600">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Research Scholar Track
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Dedicated evaluation for full-time and part-time research scholars
                  competing for{' '}
                  <span className="font-medium text-slate-800">
                    Best Research Scholar (Department)
                  </span>
                  . Evaluates Categories A–C &amp; E–G.
                </p>
              </div>
            </div>

            {/* RPI Weight Breakdown Strip */}
            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-maroon-800" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                    RPI Weightage Structure (A–G)
                  </h3>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  Tie-breaker: Verified Category A score
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-4">
                {categoryList.map((cat) => {
                  const facultyOnly =
                    cat.tracks.length === 1 && cat.tracks[0] === TRACKS.FACULTY;
                  const scholarOnly =
                    cat.tracks.length === 1 && cat.tracks[0] === TRACKS.SCHOLAR;
                  return (
                    <div
                      key={cat.code}
                      className="rounded-xl border border-stone-200/80 bg-[#faf8f4] px-3 py-2.5"
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-bold text-maroon-800">
                          Cat. {cat.code}
                        </span>
                        <span className="tabular-nums text-sm font-bold text-slate-900">
                          {cat.weightLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs font-medium text-slate-700">
                        {cat.name}
                      </p>
                      {(facultyOnly || scholarOnly) && (
                        <span className="mt-1 inline-block rounded bg-stone-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {facultyOnly ? 'Faculty Only' : 'Scholar Only'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Sign-In & Quick Actions Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    Portal Access
                  </span>
                  <h3 className="mt-1 font-serif text-2xl font-bold text-slate-900">
                    Sign In to Continue
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Admins, reviewers, and applicants are automatically routed after
                    sign-in.
                  </p>
                </div>
              </div>

              {!isSupabaseConfigured && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-semibold">Supabase placeholders active</p>
                    <p className="mt-0.5 text-amber-800">
                      Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                      <code className="font-mono">.env</code> to enable authentication.
                    </p>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                  <p>{errorMsg}</p>
                </div>
              )}

              {infoMsg && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  {infoMsg}
                </div>
              )}

              {/* One-Click Google Sign-In */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading || submitting}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-maroon-800/40 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-maroon-800" />
                ) : (
                  <GoogleMark />
                )}
                <span>
                  {googleLoading ? 'Redirecting to Google...' : 'Sign in with Google'}
                </span>
              </button>

              {/* Divider + Collapsible Email/Password Fallback */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-stone-200" />
                <button
                  type="button"
                  onClick={() => setShowEmailForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-maroon-800 cursor-pointer"
                >
                  <span>Email &amp; Password fallback</span>
                  {showEmailForm ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                <div className="h-px flex-1 bg-stone-200" />
              </div>

              {showEmailForm && (
                <form onSubmit={handleEmailSubmit} className="mb-6 space-y-3.5">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Institutional or Registered Email
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@stthomas.ac.in"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50/50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-maroon-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="login-password"
                        type="password"
                        autoComplete={isSignUpMode ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50/50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-maroon-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || googleLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {isSignUpMode ? 'Create Account' : 'Sign In with Email'}
                    </span>
                  </button>

                  <p className="text-center text-xs text-slate-500">
                    {isSignUpMode ? 'Already registered?' : 'Need an email login?'}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignUpMode((prev) => !prev);
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="font-semibold text-maroon-800 hover:underline cursor-pointer"
                    >
                      {isSignUpMode ? 'Sign in instead' : 'Register with email'}
                    </button>
                  </p>
                </form>
              )}

              {/* View Leaderboard Button */}
              <div className="border-t border-stone-200 pt-5">
                <Link
                  to="/leaderboard"
                  className="flex w-full items-center justify-between rounded-xl border border-gold-500/40 bg-gold-100/60 px-4 py-3 text-sm font-semibold text-maroon-950 transition hover:border-gold-600 hover:bg-gold-100"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Trophy className="h-4 w-4 text-gold-600" />
                    View Leaderboard
                  </span>
                  <ArrowRight className="h-4 w-4 text-maroon-800" />
                </Link>
                <p className="mt-2.5 text-center text-xs text-slate-500">
                  Public rankings appear once published by the Research Committee.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200/80 bg-white/70 py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            &copy; 2025–2026 St. Thomas College (Autonomous), Thrissur. Santhome
            Research Awards.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/privacy"
              className="transition hover:text-maroon-800 hover:underline"
            >
              Privacy Policy
            </Link>
            <span aria-hidden="true" className="text-stone-300">
              &bull;
            </span>
            <Link
              to="/terms"
              className="transition hover:text-maroon-800 hover:underline"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
