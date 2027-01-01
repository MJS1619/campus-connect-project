import { useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowLeft, BookOpen, Building2, GraduationCap } from 'lucide-react';
import { supabase } from '../supabaseClient.js';
import type { UserRole } from '../types/profile';

interface SignInProps {
  portalRole: UserRole;
  externalError?: string;
  onClearExternalError?: () => void;
  externalMessage?: string;
  onClearExternalMessage?: () => void;
  onSignInStart: (portalRole: UserRole) => void;
  onNavigateToSignUp: () => void;
  onBackToPortals: () => void;
  onAuthSuccess: (session: Session, portalRole: UserRole) => void;
}

const PORTAL_CONFIG: Record<
  UserRole,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    placeholderEmail: string;
    buttonLabel: string;
    icon: typeof GraduationCap;
    iconClass: string;
    buttonClass: string;
    inputFocusClass: string;
    adminNote?: string;
  }
> = {
  student: {
    eyebrow: 'Student Portal',
    title: 'Student Sign In',
    subtitle: 'Sign in to apply for On-Duty and track your requests.',
    placeholderEmail: 'student@college.edu',
    buttonLabel: 'Sign in',
    icon: GraduationCap,
    iconClass: 'bg-indigo-50 text-indigo-700',
    buttonClass:
      'bg-indigo-700 hover:bg-indigo-800 focus-visible:ring-indigo-700',
    inputFocusClass: 'focus:border-indigo-700 focus:ring-indigo-700/15',
  },
  faculty: {
    eyebrow: 'Faculty Portal',
    title: 'Faculty Sign In',
    subtitle: 'Sign in to review and approve student On-Duty requests.',
    placeholderEmail: 'faculty@college.edu',
    buttonLabel: 'Sign in',
    icon: BookOpen,
    iconClass: 'bg-emerald-50 text-emerald-700',
    buttonClass:
      'bg-emerald-700 hover:bg-emerald-800 focus-visible:ring-emerald-700',
    inputFocusClass: 'focus:border-emerald-700 focus:ring-emerald-700/15',
    adminNote:
      'Faculty accounts are assigned by your institution administrator.',
  },
  management: {
    eyebrow: 'Management Portal',
    title: 'Management Sign In',
    subtitle: 'Sign in to make final decisions on faculty-approved requests.',
    placeholderEmail: 'management@college.edu',
    buttonLabel: 'Sign in',
    icon: Building2,
    iconClass: 'bg-slate-100 text-slate-800',
    buttonClass: 'bg-slate-900 hover:bg-slate-800 focus-visible:ring-slate-900',
    inputFocusClass: 'focus:border-slate-900 focus:ring-slate-900/10',
    adminNote:
      'Management accounts are assigned by your institution administrator.',
  },
};

export default function SignIn({
  portalRole,
  externalError = '',
  onClearExternalError,
  externalMessage = '',
  onClearExternalMessage,
  onSignInStart,
  onNavigateToSignUp,
  onBackToPortals,
  onAuthSuccess,
}: SignInProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const config = PORTAL_CONFIG[portalRole];
  const Icon = config.icon;
  const displayedError = error || externalError;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    onClearExternalError?.();
    onClearExternalMessage?.();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setLoading(true);
    onSignInStart(portalRole);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (data.session) {
        onAuthSuccess(data.session, portalRole);
      }
    } catch {
      setError('Unable to reach the authentication server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px] bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onBackToPortals();
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 rounded-sm whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Portals
        </a>

        <div className="mt-6 mb-8">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${config.iconClass}`}
            aria-hidden="true"
          >
            <Icon className="w-5 h-5" />
          </div>
          <p className="mt-4 text-xs font-medium text-slate-500">
            Campus 360 · {config.eyebrow}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            {config.title}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{config.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label
              htmlFor="signin-email"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Email
            </label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (externalError) onClearExternalError?.();
                if (externalMessage) onClearExternalMessage?.();
              }}
              placeholder={config.placeholderEmail}
              className={`w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg transition-colors focus:outline-none focus:ring-2 ${config.inputFocusClass}`}
            />
          </div>

          <div>
            <label
              htmlFor="signin-password"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Password
            </label>
            <input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (externalError) onClearExternalError?.();
              }}
              placeholder="Enter your password"
              className={`w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg transition-colors focus:outline-none focus:ring-2 ${config.inputFocusClass}`}
            />
          </div>

          {displayedError && (
            <p className="text-sm text-red-700" role="alert">
              {displayedError}
            </p>
          )}

          {!displayedError && externalMessage && (
            <p className="text-sm text-emerald-700" role="status">
              {externalMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full h-11 px-4 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap ${config.buttonClass}`}
          >
            {loading ? 'Signing in...' : config.buttonLabel}
          </button>
        </form>

        {portalRole === 'student' ? (
          <p className="mt-6 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <a
              href="/signup"
              onClick={(event) => {
                event.preventDefault();
                onNavigateToSignUp();
              }}
              className="font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 rounded-sm whitespace-nowrap"
            >
              Sign up
            </a>
          </p>
        ) : (
          <p className="mt-6 text-center text-xs text-slate-500">
            {config.adminNote}
          </p>
        )}
      </div>
    </main>
  );
}
