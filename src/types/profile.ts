export type UserRole = 'student' | 'faculty' | 'management';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  department: string;
  role: UserRole;
  created_at: string;
}

export type DashboardRoute = '/student' | '/faculty' | '/management';

export function isValidRole(value: unknown): value is UserRole {
  return value === 'student' || value === 'faculty' || value === 'management';
}

export function getDashboardRoute(role: UserRole): DashboardRoute {
  switch (role) {
    case 'faculty':
      return '/faculty';
    case 'management':
      return '/management';
    case 'student':
      return '/student';
  }
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'faculty':
      return 'Faculty';
    case 'management':
      return 'Management';
    case 'student':
      return 'Student';
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidValue(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

export function getValidDepartment(value: string | null | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || isUuidValue(trimmed)) {
    return '';
  }
  return trimmed;
}

