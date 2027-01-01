/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabaseClient.js';
import Welcome from './pages/Welcome';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import ManagementDashboard from './pages/ManagementDashboard';
import {
  formatRoleLabel,
  getDashboardRoute,
  isValidRole,
  type UserProfile,
  type UserRole,
} from './types/profile';

type AppRoute =
  | '/'
  | '/student/login'
  | '/faculty/login'
  | '/management/login'
  | '/signin'
  | '/signup'
  | '/student'
  | '/faculty'
  | '/management';

function getRouteFromPath(pathname: string): AppRoute {
  switch (pathname) {
    case '/student/login':
    case '/faculty/login':
    case '/management/login':
    case '/signin':
    case '/signup':
    case '/student':
    case '/faculty':
    case '/management':
      return pathname;
    default:
      return '/';
  }
}

function getLoginRouteForRole(role: UserRole): AppRoute {
  switch (role) {
    case 'faculty':
      return '/faculty/login';
    case 'management':
      return '/management/login';
    case 'student':
      return '/student/login';
  }
}

function getPortalRoleFromRoute(route: AppRoute): UserRole | null {
  switch (route) {
    case '/student/login':
      return 'student';
    case '/faculty/login':
      return 'faculty';
    case '/management/login':
      return 'management';
    default:
      return null;
  }
}

function isProtectedDashboardRoute(route: AppRoute): boolean {
  return route === '/student' || route === '/faculty' || route === '/management';
}

interface AuthCallbackState {
  isEmailVerification: boolean;
  errorMessage: string;
}

function captureAuthCallback(): AuthCallbackState {
  if (typeof window === 'undefined') {
    return { isEmailVerification: false, errorMessage: '' };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  const errorCode =
    searchParams.get('error_code') || hashParams.get('error_code') || '';
  const errorParam =
    searchParams.get('error') || hashParams.get('error') || '';
  const errorDescription =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    '';

  const authType = searchParams.get('type') || hashParams.get('type') || '';
  const hasVerifiedFlag = searchParams.get('verified') === '1';
  const hasAuthCode = searchParams.has('code');

  if (errorParam || errorDescription || errorCode) {
    const normalizedDescription = errorDescription.replace(/\+/g, ' ').trim();
    const message =
      errorCode === 'otp_expired' ||
      /expired|invalid/i.test(normalizedDescription)
        ? 'This confirmation link has expired or has already been used. If your email is already verified, you can sign in below.'
        : normalizedDescription ||
          'Unable to verify your email link. Please try signing in or request a new confirmation email.';
    return {
      isEmailVerification: false,
      errorMessage: message,
    };
  }

  const isEmailVerification =
    hasVerifiedFlag ||
    authType === 'signup' ||
    (hasAuthCode && window.location.pathname === '/student/login');

  return {
    isEmailVerification,
    errorMessage: '',
  };
}

const initialAuthCallback = captureAuthCallback();
let emailVerificationFinished =
  !initialAuthCallback.isEmailVerification && !initialAuthCallback.errorMessage;
let verificationCompletionPromise: Promise<boolean> | null = null;

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    getRouteFromPath(window.location.pathname)
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [portalMismatchError, setPortalMismatchError] = useState('');
  const [authSuccessMessage, setAuthSuccessMessage] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const loadedUserIdRef = useRef<string | null>(null);
  const inFlightUserIdRef = useRef<string | null>(null);
  const fetchRequestIdRef = useRef(0);
  const expectedPortalRef = useRef<UserRole | null>(null);
  const handlingVerificationRef = useRef(
    initialAuthCallback.isEmailVerification && !emailVerificationFinished
  );

  const navigate = useCallback(
    (nextRoute: AppRoute, replace = false, clearMismatch = true) => {
      if (clearMismatch) {
        setPortalMismatchError('');
        setAuthSuccessMessage('');
      }
      if (window.location.pathname !== nextRoute) {
        if (replace) {
          window.history.replaceState({}, '', nextRoute);
        } else {
          window.history.pushState({}, '', nextRoute);
        }
      }
      setRoute(nextRoute);
    },
    []
  );

  const fetchUserProfile = useCallback(
    async (userId: string) => {
      const requestId = ++fetchRequestIdRef.current;
      inFlightUserIdRef.current = userId;
      setLoadingProfile(true);
      setProfileError('');

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, email, department, role, created_at')
          .eq('id', userId)
          .single();

        if (requestId !== fetchRequestIdRef.current) return;

        if (error || !data) {
          loadedUserIdRef.current = null;
          expectedPortalRef.current = null;
          setProfile(null);
          setProfileError(
            error?.message ||
              'Your account profile could not be found. Please contact the administrator.'
          );
          return;
        }

        if (!isValidRole(data.role)) {
          loadedUserIdRef.current = null;
          expectedPortalRef.current = null;
          setProfile(null);
          setProfileError(
            'Your account does not have a valid role assigned. Please contact the administrator.'
          );
          return;
        }

        const expectedPortal = expectedPortalRef.current;
        expectedPortalRef.current = null;

        if (expectedPortal && data.role !== expectedPortal) {
          const mismatchRoute = getLoginRouteForRole(expectedPortal);
          const actualRoleLabel = formatRoleLabel(data.role);
          const expectedPortalLabel = formatRoleLabel(expectedPortal);

          fetchRequestIdRef.current += 1;
          loadedUserIdRef.current = null;
          inFlightUserIdRef.current = null;

          await supabase.auth.signOut();

          setSession(null);
          setProfile(null);
          setProfileError('');
          setLoadingProfile(false);
          setPortalMismatchError(
            `This account is registered as ${actualRoleLabel} and cannot sign in through the ${expectedPortalLabel} Portal. Please use the ${actualRoleLabel} Portal.`
          );
          navigate(mismatchRoute, true, false);
          return;
        }

        const nextProfile: UserProfile = {
          id: data.id,
          full_name: data.full_name ?? '',
          email: data.email ?? '',
          department: data.department ?? '',
          role: data.role,
          created_at: data.created_at ?? '',
        };

        loadedUserIdRef.current = userId;
        setProfile(nextProfile);
        setProfileError('');
        setPortalMismatchError('');
      } catch {
        if (requestId !== fetchRequestIdRef.current) return;
        loadedUserIdRef.current = null;
        expectedPortalRef.current = null;
        setProfile(null);
        setProfileError(
          'Unable to load your account profile. Please check your connection and try again.'
        );
      } finally {
        if (requestId === fetchRequestIdRef.current) {
          inFlightUserIdRef.current = null;
          setLoadingProfile(false);
        }
      }
    },
    [navigate]
  );

  useEffect(() => {
    const handlePopState = () => {
      setPortalMismatchError('');
      setRoute(getRouteFromPath(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;

    const finalizeCallback = async () => {
      try {
        if (!emailVerificationFinished && initialAuthCallback.errorMessage) {
          emailVerificationFinished = true;
          window.history.replaceState({}, '', '/student/login');
          if (!active) return;
          setSession(null);
          setProfile(null);
          setPortalMismatchError(initialAuthCallback.errorMessage);
          setRoute('/student/login');
          return;
        }

        if (!emailVerificationFinished && initialAuthCallback.isEmailVerification) {
          handlingVerificationRef.current = true;

          if (!verificationCompletionPromise) {
            verificationCompletionPromise = (async () => {
              const { data } = await supabase.auth.getSession();
              if (data.session) {
                await supabase.auth.signOut({ scope: 'local' });
              }
              window.history.replaceState({}, '', '/student/login');
              emailVerificationFinished = true;
              return true;
            })().catch(() => {
              window.history.replaceState({}, '', '/student/login');
              emailVerificationFinished = true;
              return true;
            });
          }

          await verificationCompletionPromise;
          handlingVerificationRef.current = false;

          if (!active) return;
          fetchRequestIdRef.current += 1;
          loadedUserIdRef.current = null;
          inFlightUserIdRef.current = null;
          expectedPortalRef.current = null;
          setSession(null);
          setProfile(null);
          setProfileError('');
          setPortalMismatchError('');
          setAuthSuccessMessage(
            'Email verified successfully. You can now sign in.'
          );
          setRoute('/student/login');
          return;
        }

        const { data } = await supabase.auth.getSession();
        if (!active) return;
        const initialSession = data.session;
        setSession(initialSession);
        if (initialSession) {
          void fetchUserProfile(initialSession.user.id);
        }
      } catch {
        if (!active) return;
        setSession(null);
      } finally {
        if (active) setCheckingSession(false);
      }
    };

    void finalizeCallback();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      if (handlingVerificationRef.current) {
        return;
      }

      if (event === 'SIGNED_OUT' || !nextSession) {
        fetchRequestIdRef.current += 1;
        loadedUserIdRef.current = null;
        inFlightUserIdRef.current = null;
        setSession(null);
        setProfile(null);
        setProfileError('');
        setLoadingProfile(false);
        return;
      }

      setSession(nextSession);

      if (
        loadedUserIdRef.current !== nextSession.user.id &&
        inFlightUserIdRef.current !== nextSession.user.id
      ) {
        void fetchUserProfile(nextSession.user.id);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  useEffect(() => {
    if (checkingSession) return;

    if (!session) {
      if (isProtectedDashboardRoute(route) || route === '/signin') {
        navigate('/', true, false);
      }
      return;
    }

    if (profile) {
      const allowedRoute = getDashboardRoute(profile.role);
      if (route !== allowedRoute) {
        navigate(allowedRoute, true);
      }
    }
  }, [checkingSession, session, profile, route, navigate]);

  const handleSignInStart = useCallback((portalRole: UserRole) => {
    handlingVerificationRef.current = false;
    expectedPortalRef.current = portalRole;
    setPortalMismatchError('');
    setAuthSuccessMessage('');
  }, []);

  const handleAuthSuccess = useCallback(
    (nextSession: Session, portalRole: UserRole) => {
      setSession(nextSession);
      if (loadedUserIdRef.current === nextSession.user.id) {
        return;
      }
      if (inFlightUserIdRef.current !== nextSession.user.id) {
        expectedPortalRef.current = portalRole;
        void fetchUserProfile(nextSession.user.id);
      }
    },
    [fetchUserProfile]
  );

  const handleSignUpAuthSuccess = useCallback(
    (nextSession: Session) => {
      expectedPortalRef.current = 'student';
      setSession(nextSession);
      if (
        loadedUserIdRef.current !== nextSession.user.id &&
        inFlightUserIdRef.current !== nextSession.user.id
      ) {
        void fetchUserProfile(nextSession.user.id);
      }
    },
    [fetchUserProfile]
  );

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      fetchRequestIdRef.current += 1;
      loadedUserIdRef.current = null;
      inFlightUserIdRef.current = null;
      expectedPortalRef.current = null;
      setSession(null);
      setProfile(null);
      setProfileError('');
      navigate('/', true);
    } finally {
      setSigningOut(false);
    }
  }, [navigate]);

  if (checkingSession || (session && loadingProfile)) {
    return (
      <main className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4">
        <p className="text-sm text-slate-600">Loading your workspace...</p>
      </main>
    );
  }

  if (session && profileError) {
    return (
      <main className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px] bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Unable to load profile
          </h1>
          <p className="mt-2 text-sm text-red-700" role="alert">
            {profileError}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void fetchUserProfile(session.user.id)}
              className="w-full h-11 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="w-full h-11 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
            >
              {signingOut ? 'Signing out...' : 'Log out'}
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (session && profile) {
    const allowedRoute = getDashboardRoute(profile.role);

    if (route === allowedRoute) {
      if (profile.role === 'student') {
        return (
          <StudentDashboard
            profile={profile}
            signingOut={signingOut}
            onSignOut={() => void handleSignOut()}
          />
        );
      }

      if (profile.role === 'faculty') {
        return (
          <FacultyDashboard
            profile={profile}
            signingOut={signingOut}
            onSignOut={() => void handleSignOut()}
          />
        );
      }

      return (
        <ManagementDashboard
          profile={profile}
          signingOut={signingOut}
          onSignOut={() => void handleSignOut()}
        />
      );
    }

    return (
      <main className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4">
        <p className="text-sm text-slate-600">Redirecting to your dashboard...</p>
      </main>
    );
  }

  if (session) {
    return (
      <main className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4">
        <p className="text-sm text-slate-600">Loading your workspace...</p>
      </main>
    );
  }

  if (route === '/signup') {
    return (
      <SignUp
        onNavigateToSignIn={() => navigate('/student/login')}
        onAuthSuccess={handleSignUpAuthSuccess}
      />
    );
  }

  const portalRole = getPortalRoleFromRoute(route);
  if (portalRole) {
    return (
      <SignIn
        portalRole={portalRole}
        externalError={portalMismatchError}
        onClearExternalError={() => setPortalMismatchError('')}
        externalMessage={portalRole === 'student' ? authSuccessMessage : ''}
        onClearExternalMessage={() => setAuthSuccessMessage('')}
        onSignInStart={handleSignInStart}
        onNavigateToSignUp={() => navigate('/signup')}
        onBackToPortals={() => navigate('/')}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <Welcome
      onSelectPortal={(selectedRole) =>
        navigate(getLoginRouteForRole(selectedRole))
      }
    />
  );
}
