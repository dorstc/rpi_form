import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import CollegeCrest from '../components/CollegeCrest';
import { getHomeRouteForRole, useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

function formatAuthError(err) {
  const msg = String(err?.message || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Switch to Sign In.';
  }
  if (lower.includes('at least 6 characters') || lower.includes('password should be')) {
    return 'Password must be at least 6 characters.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email address via the verification link in your inbox.';
  }
  return msg || 'Unable to sign in. Check your details and try again.';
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

  const [authTab, setAuthTab] = useState('signin');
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
      setErrorMsg('Enter a valid email address.');
      return;
    }

    if (!password) {
      setErrorMsg('Enter your password.');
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
          setErrorMsg('An account with this email already exists. Switch to Sign In.');
          return;
        }
        if (res?.session) {
          return;
        }
        setInfoMsg('Account created. Check your inbox to confirm your email.');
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
      setErrorMsg('Enter your email address above first.');
      return;
    }

    setSendingReset(true);
    try {
      await resetPasswordForEmail(trimmedEmail);
      setInfoMsg(`Password reset link sent to ${trimmedEmail}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSendingReset(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFAFA] text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-navy-800 mb-2.5" />
        <p className="text-xs font-medium">Loading portal…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F172A]">
      {/* Minimal Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <CollegeCrest className="h-8 w-8 shrink-0" />
            <span className="truncate text-xs font-semibold tracking-wide text-slate-700">
              St. Thomas College (Autonomous), Thrissur
            </span>
          </div>

          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-800 hover:underline"
          >
            <span>Public Leaderboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Calm, Centered Portal Entry */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="mb-7 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Santhome Research Awards 2025–2026
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Research Performance Index submission &amp; evaluation portal.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-7">
          {/* Sign In / Create Account Tabs */}
          <div
            className="mb-6 flex border-b border-slate-200"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'signin'}
              onClick={() => switchTab('signin')}
              className={`flex-1 pb-2.5 text-xs font-semibold transition cursor-pointer ${
                authTab === 'signin'
                  ? 'border-b-2 border-navy-800 text-navy-800'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'signup'}
              onClick={() => switchTab('signup')}
              className={`flex-1 pb-2.5 text-xs font-semibold transition cursor-pointer ${
                authTab === 'signup'
                  ? 'border-b-2 border-navy-800 text-navy-800'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Create Account
            </button>
          </div>

          {!isSupabaseConfigured && (
            <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Supabase placeholders active in <code className="font-mono">.env</code>.
            </p>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {errorMsg}
            </p>
          )}

          {infoMsg && (
            <p className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {infoMsg}
            </p>
          )}

          <form onSubmit={handleAuthSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@stthomas.ac.in"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                required
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                {authTab === 'signin' && (
                  <button
                    type="button"
                    disabled={sendingReset || submitting}
                    onClick={handleForgotPassword}
                    className="text-xs font-medium text-navy-800 hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {sendingReset ? 'Sending…' : 'Forgot password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    authTab === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authTab === 'signup' ? 'At least 6 characters' : '••••••••'}
                  className="w-full rounded-md border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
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
              className="flex w-full items-center justify-center gap-2 rounded-md bg-navy-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{authTab === 'signup' ? 'Create Account' : 'Sign In'}</span>
            </button>
          </form>

          <div className="mt-5 border-t border-slate-200 pt-4 text-center">
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800 hover:underline"
            >
              <span>View Public Leaderboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>&copy; 2025–2026 St. Thomas College (Autonomous), Thrissur</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-slate-900 hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-slate-900 hover:underline">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
