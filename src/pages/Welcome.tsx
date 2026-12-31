import { BookOpen, Building2, GraduationCap } from 'lucide-react';
import type { UserRole } from '../types/profile';

interface WelcomeProps {
  onSelectPortal: (role: UserRole) => void;
}

const PORTALS: Array<{
  role: UserRole;
  title: string;
  description: string;
  href: string;
  buttonLabel: string;
  icon: typeof GraduationCap;
  iconClass: string;
  buttonClass: string;
}> = [
  {
    role: 'student',
    title: 'Student Portal',
    description:
      'Submit On-Duty applications and track your approval status.',
    href: '/student/login',
    buttonLabel: 'Open Student Portal',
    icon: GraduationCap,
    iconClass: 'bg-indigo-50 text-indigo-700',
    buttonClass:
      'bg-indigo-700 hover:bg-indigo-800 focus-visible:ring-indigo-700',
  },
  {
    role: 'faculty',
    title: 'Faculty Portal',
    description:
      'Review pending student requests and record faculty decisions.',
    href: '/faculty/login',
    buttonLabel: 'Open Faculty Portal',
    icon: BookOpen,
    iconClass: 'bg-emerald-50 text-emerald-700',
    buttonClass:
      'bg-emerald-700 hover:bg-emerald-800 focus-visible:ring-emerald-700',
  },
  {
    role: 'management',
    title: 'Management Portal',
    description:
      'Provide final approval on faculty-verified On-Duty requests.',
    href: '/management/login',
    buttonLabel: 'Open Management Portal',
    icon: Building2,
    iconClass: 'bg-slate-100 text-slate-800',
    buttonClass:
      'bg-slate-900 hover:bg-slate-800 focus-visible:ring-slate-900',
  },
];

export default function Welcome({ onSelectPortal }: WelcomeProps) {
  return (
    <main className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-10 sm:mb-12">
          <p className="text-sm font-semibold tracking-tight text-slate-900">
            Campus 360
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 text-balance">
            On-Duty Management System
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 max-w-lg mx-auto">
            Select your portal below to sign in with your institutional account.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PORTALS.map((portal) => {
            const Icon = portal.icon;

            return (
              <div
                key={portal.role}
                className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center ${portal.iconClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="mt-5 text-lg font-semibold tracking-tight text-slate-900">
                    {portal.title}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {portal.description}
                  </p>
                </div>

                <a
                  href={portal.href}
                  onClick={(event) => {
                    event.preventDefault();
                    onSelectPortal(portal.role);
                  }}
                  className={`mt-7 w-full h-11 px-4 text-sm font-medium text-white rounded-lg transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 whitespace-nowrap ${portal.buttonClass}`}
                >
                  {portal.buttonLabel}
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
