import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  REVIEWER: 'reviewer',
  APPLICANT: 'applicant',
});

/**
 * Resolve the destination route for a given role.
 * admin -> /admin | reviewer -> /review | everyone else -> /apply
 */
export function getHomeRouteForRole(role) {
  switch (role) {
    case ROLES.ADMIN:
      return '/admin';
    case ROLES.REVIEWER:
      return '/review';
    default:
      return '/apply';
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [assignedDepartment, setAssignedDepartment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [roleError, setRoleError] = useState(null);

  const resolveRoleForUser = useCallback(async (authUser) => {
    if (!authUser?.email) {
      setRole(null);
      setAssignedDepartment(null);
      setRoleError(null);
      return null;
    }

    if (!supabase || !isSupabaseConfigured) {
      setRole(ROLES.APPLICANT);
      setAssignedDepartment(null);
      return ROLES.APPLICANT;
    }

    const normalizedEmail = authUser.email.trim().toLowerCase();

    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('email, role, assigned_department')
        .ilike('email', normalizedEmail)
        .maybeSingle();

      if (error) {
        console.error('Failed to lookup user_roles:', error.message);
        setRoleError(error.message);
        setRole(ROLES.APPLICANT);
        setAssignedDepartment(null);
        return ROLES.APPLICANT;
      }

      setRoleError(null);
      const resolvedRole =
        data?.role === ROLES.ADMIN
          ? ROLES.ADMIN
          : data?.role === ROLES.REVIEWER
            ? ROLES.REVIEWER
            : ROLES.APPLICANT;

      setRole(resolvedRole);
      setAssignedDepartment(data?.assigned_department || null);
      return resolvedRole;
    } catch (err) {
      console.error('Unexpected role resolution error:', err);
      setRoleError(err.message || 'Unable to verify role');
      setRole(ROLES.APPLICANT);
      setAssignedDepartment(null);
      return ROLES.APPLICANT;
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      if (!supabase) {
        if (isMounted) setLoading(false);
        return;
      }

      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession();

      if (!isMounted) return;

      setSession(initialSession);
      setUser(initialSession?.user ?? null);

      if (initialSession?.user) {
        await resolveRoleForUser(initialSession.user);
      }

      if (isMounted) {
        setLoading(false);
      }
    }

    initAuth();

    if (!supabase) return undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!isMounted) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        setLoading(true);
        await resolveRoleForUser(nextSession.user);
        if (isMounted) setLoading(false);
      } else {
        setRole(null);
        setAssignedDepartment(null);
        setRoleError(null);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [resolveRoleForUser]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) {
      throw new Error(
        'Supabase environment variables are still placeholders. Update .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
      );
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });

    if (error) throw error;
  }, []);

  const signInWithPassword = useCallback(async (email, password) => {
    if (!supabase || !isSupabaseConfigured) {
      throw new Error(
        'Supabase environment variables are still placeholders. Update .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
      );
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) throw error;
    return data;
  }, []);

  const signUpWithPassword = useCallback(async (email, password) => {
    if (!supabase || !isSupabaseConfigured) {
      throw new Error(
        'Supabase environment variables are still placeholders. Update .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setRole(null);
    setAssignedDepartment(null);
  }, []);

  const value = {
    session,
    user,
    role,
    assignedDepartment,
    loading,
    roleError,
    isAuthenticated: Boolean(user),
    homeRoute: getHomeRouteForRole(role),
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
    signOut,
    refreshRole: () => resolveRoleForUser(user),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
