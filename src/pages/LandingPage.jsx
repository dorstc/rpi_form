import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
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

function formatAuthError(err) {
  const msg = String(err?.message || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Please switch to Sign In.';
  }
  if (lower.includes('at least 6 characters') || lower.includes('password should be')) {
    return 'Password must be at least 6 characters.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address via the verification link in your inbox.';
  }
  return msg || 'Authentication failed. Please check your details and try again.';
}

export default function LandingPage() {
  const navigate = useNavigate();
  const {
    isAuthenticated,
    role,
    loading,
    signInWithPassword,
    signUpWithPassword,
    resetPasswordForEmail,
  } = useAuth();

  const [authTab, setAuthTab] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!loading && isAuthenticated && role) {
      navigate(getHomeRouteForRole(role), { replace: true });
    }
  }, [isAuthenticated, loading, role, navigate]);

  function switchTab(nextTab) {
    setAuthTab(nextTab);
    setErrorMsg('');
    setInfoMsg('');
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/\S+@\S+\.\S+/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (authTab === 'signup') {
        const res = await signUpWithPassword(trimmedEmail, password);
        if (res?.user?.identities && res.user.identities.length === 0) {
          setErrorMsg(
            'An account with this email already exists. Please switch to Sign In.'
          );
          return;
        }
        if (res?.session) {
          // Auto-signed in when email confirmation is disabled; role routing effect will redirect.
          return;
        }
        setInfoMsg(
          'Account created! Please check your inbox to confirm your email before signing in.'
        );
      } else {
        await signInWithPassword(trimmedEmail, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    setErrorMsg('');
    setInfoMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/\S+@\S+\.\S+/.test(trimmedEmail)) {
      setErrorMsg(
        'Enter your registered email address above first, then click "Forgot password?".'
      );
      return;
    }

    setSendingReset(true);
    try {
      await resetPasswordForEmail(trimmedEmail);
      setInfoMsg(
        `Password reset link sent to ${trimmedEmail}. Check your inbox to reset your password.`
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSendingReset(false);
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
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold-600">
                  <Sparkles className="h-3.5 w-3.5" />
                  Portal Access
                </span>
                <h3 className="mt-1 font-serif text-2xl font-bold text-slate-900">
                  {authTab === 'signin' ? 'Sign In to Continue' : 'Create Your Account'}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Admins, reviewers, and applicants are automatically routed after
                  sign-in.
                </p>
              </div>

              {/* Sign In / Create Account Tabs */}
              <div
                className="mb-5 grid grid-cols-2 rounded-xl border border-stone-200 bg-[#faf8f4] p-1"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'signin'}
                  onClick={() => switchTab('signin')}
                  className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                    authTab === 'signin'
                      ? 'bg-maroon-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'signup'}
                  onClick={() => switchTab('signup')}
                  className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                    authTab === 'signup'
                      ? 'bg-maroon-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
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
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                  <p>{errorMsg}</p>
                </div>
              )}

              {infoMsg && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <p>{infoMsg}</p>
                </div>
              )}

              <form onSubmit={handleAuthSubmit} noValidate className="mb-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Email address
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
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    {authTab === 'signin' && (
                      <button
                        type="button"
                        disabled={sendingReset || submitting}
                        onClick={handleForgotPassword}
                        className="text-xs font-semibold text-maroon-800 transition hover:underline disabled:opacity-60 cursor-pointer"
                      >
                        {sendingReset ? 'Sending reset link...' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        authTab === 'signup' ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        authTab === 'signup' ? 'Minimum 6 characters' : '••••••••'
                      }
                      className="w-full rounded-xl border border-stone-300 bg-stone-50/50 py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-maroon-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || sendingReset}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-800 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {authTab === 'signup' ? 'Create Account' : 'Sign In'}
                  </span>
                </button>
              </form>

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
