import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import CollegeCrest from '../components/CollegeCrest';
import { getHomeRouteForRole, useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { role, refreshRole } = useAuth();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let mounted = true;

    async function checkRecovery() {
      if (!supabase || !isSupabaseConfigured) {
        if (mounted) {
          setCheckingSession(false);
          setHasRecoverySession(false);
        }
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (mounted) {
        setHasRecoverySession(Boolean(session));
        setCheckingSession(false);
      }
    }

    checkRecovery();

    if (!supabase) return undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setHasRecoverySession(Boolean(session));
        setCheckingSession(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleUpdatePassword(e) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg('Supabase is not configured in .env.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      const resolvedRole = await refreshRole();
      setSuccessMsg('Password updated. Redirecting…');

      setTimeout(() => {
        navigate(getHomeRouteForRole(resolvedRole || role), { replace: true });
      }, 1000);
    } catch (err) {
      setErrorMsg(
        err.message || 'Unable to update password. The reset link may have expired.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F172A]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <CollegeCrest className="h-8 w-8 shrink-0" />
            <span className="truncate text-sm font-semibold text-slate-900">
              Santhome Research Awards
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12 sm:px-6">
        <div className="w-full rounded-lg border border-slate-200 bg-white p-6 sm:p-7">
          <h1 className="text-xl font-semibold text-slate-900">Set New Password</h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter a new password of at least 6 characters.
          </p>

          {checkingSession ? (
            <div className="flex flex-col items-center justify-center py-8 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-navy-800" />
              <p className="mt-2 text-xs">Verifying recovery session…</p>
            </div>
          ) : !hasRecoverySession ? (
            <div className="mt-5 space-y-4">
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                No active recovery session found. Request a new password reset link
                from the sign-in page.
              </p>
              <Link
                to="/"
                className="flex w-full items-center justify-center rounded-md bg-navy-800 px-4 py-2 text-xs font-medium text-white hover:bg-navy-900"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleUpdatePassword} className="mt-5 space-y-4">
              {errorMsg && (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {errorMsg}
                </p>
              )}

              {successMsg && (
                <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  {successMsg}
                </p>
              )}

              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  New password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-md border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-md border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm focus:border-navy-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-navy-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-navy-900 disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Update Password</span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
