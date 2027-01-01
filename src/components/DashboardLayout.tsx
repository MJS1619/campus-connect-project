import type { ReactNode } from 'react';
import {
  formatRoleLabel,
  getValidDepartment,
  type UserProfile,
} from '../types/profile';

interface DashboardLayoutProps {
  title: string;
  subtitle: string;
  profile: UserProfile;
  signingOut: boolean;
  onSignOut: () => void;
  children?: ReactNode;
}

export default function DashboardLayout({
  title,
  subtitle,
  profile,
  signingOut,
  onSignOut,
  children,
}: DashboardLayoutProps) {
  const trimmedName = (profile.full_name ?? '').trim();
  const hasFullName = trimmedName.length > 0;
  const departmentName = getValidDepartment(profile.department);
  const hasDepartment = departmentName.length > 0;
  const roleLabel = formatRoleLabel(profile.role);

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Campus 360
          </span>
          <div className="flex items-center gap-4 min-w-0">
            <span className="hidden sm:inline text-sm font-medium text-slate-700 truncate max-w-[220px]">
              {hasFullName ? trimmedName : roleLabel}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="h-9 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              {signingOut ? 'Signing out...' : 'Log out'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {roleLabel} portal
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              {title}
            </h1>
            <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
          </div>

          <dl className="mt-8 border-t border-slate-200 divide-y divide-slate-100 text-sm">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-slate-500">Name</dt>
              <dd
                className={
                  hasFullName
                    ? 'font-medium text-slate-900 break-words'
                    : 'text-slate-500 break-words'
                }
              >
                {hasFullName ? trimmedName : 'Name not provided'}
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-slate-500">Role</dt>
              <dd className="font-medium text-slate-900">{roleLabel}</dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900 break-words">
                {profile.email}
              </dd>
            </div>
            {profile.role === 'student' && (
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Department</dt>
                <dd
                  className={
                    hasDepartment
                      ? 'font-medium text-slate-900 break-words'
                      : 'text-slate-500 break-words'
                  }
                >
                  {hasDepartment ? departmentName : 'Not provided'}
                </dd>
              </div>
            )}
          </dl>

          {children && (
            <div className="mt-8 pt-6 border-t border-slate-200">
              {children}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
