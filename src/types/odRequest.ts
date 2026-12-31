import { supabase } from '../supabaseClient.js';

export type OdCategory = 'Sports' | 'Events' | 'Hackathon';

export const OD_CATEGORIES: readonly OdCategory[] = [
  'Sports',
  'Events',
  'Hackathon',
];

export type OdStatus =
  | 'pending_faculty'
  | 'faculty_approved'
  | 'faculty_rejected'
  | 'approved'
  | 'rejected';

export interface StudentSummary {
  id: string;
  full_name: string;
  email: string;
  department: string;
}

export interface OdRequest {
  id: string;
  student_id: string;
  category: OdCategory;
  event_name: string;
  start_date: string;
  end_date: string;
  reason: string;
  proof_file_path: string | null;
  status: OdStatus;
  faculty_reviewer_id?: string | null;
  faculty_remarks?: string | null;
  faculty_decided_at?: string | null;
  management_reviewer_id?: string | null;
  management_remarks?: string | null;
  management_decided_at?: string | null;
  created_at: string;
}

export function isValidCategory(value: string): value is OdCategory {
  return (OD_CATEGORIES as readonly string[]).includes(value);
}

export function getStatusDisplay(status: OdStatus): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'pending_faculty':
      return {
        label: 'Pending Faculty Review',
        textClass: 'text-amber-700',
      };
    case 'faculty_approved':
      return {
        label: 'Faculty Approved / Pending Management Approval',
        textClass: 'text-slate-700',
      };
    case 'faculty_rejected':
      return {
        label: 'Faculty Rejected',
        textClass: 'text-red-700',
      };
    case 'approved':
      return {
        label: 'Approved',
        textClass: 'text-emerald-700',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        textClass: 'text-red-700',
      };
  }
}

export function formatShortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateOnly(value: string): string {
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return value;
  }
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const PROOF_BUCKET = 'od-proofs';
export const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024;
export const SIGNED_URL_EXPIRY_SECONDS = 60;
export const PROOF_ACCEPT_ATTRIBUTE =
  '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

export type AllowedProofExtension = 'pdf' | 'jpg' | 'png';
export type AllowedProofMimeType =
  | 'application/pdf'
  | 'image/jpeg'
  | 'image/png';

const EXTENSION_MAP: Record<
  string,
  { extension: AllowedProofExtension; contentType: AllowedProofMimeType }
> = {
  pdf: { extension: 'pdf', contentType: 'application/pdf' },
  jpg: { extension: 'jpg', contentType: 'image/jpeg' },
  jpeg: { extension: 'jpg', contentType: 'image/jpeg' },
  png: { extension: 'png', contentType: 'image/png' },
};

const MIME_MAP: Record<
  string,
  { extension: AllowedProofExtension; contentType: AllowedProofMimeType }
> = {
  'application/pdf': { extension: 'pdf', contentType: 'application/pdf' },
  'image/jpeg': { extension: 'jpg', contentType: 'image/jpeg' },
  'image/png': { extension: 'png', contentType: 'image/png' },
};

export function validateProofFile(
  file: File
):
  | {
      valid: true;
      extension: AllowedProofExtension;
      contentType: AllowedProofMimeType;
    }
  | { valid: false; error: string } {
  if (file.size === 0) {
    return {
      valid: false,
      error: 'The selected file is empty. Please choose another file.',
    };
  }

  if (file.size > MAX_PROOF_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File size exceeds the 5 MB limit. Please upload a smaller file.',
    };
  }

  const nameParts = file.name.toLowerCase().split('.');
  const rawExt = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
  const extInfo = EXTENSION_MAP[rawExt];
  const mimeInfo = file.type ? MIME_MAP[file.type.toLowerCase()] : undefined;

  if (!extInfo) {
    return {
      valid: false,
      error: 'Only PDF, JPG, JPEG, and PNG files are allowed.',
    };
  }

  if (file.type && !mimeInfo) {
    return {
      valid: false,
      error: 'Only PDF, JPG, JPEG, and PNG files are allowed.',
    };
  }

  if (mimeInfo && mimeInfo.extension !== extInfo.extension) {
    return {
      valid: false,
      error: 'The file extension does not match its file type.',
    };
  }

  return {
    valid: true,
    extension: extInfo.extension,
    contentType: extInfo.contentType,
  };
}

export function buildProofStoragePath(
  studentId: string,
  requestId: string,
  extension: AllowedProofExtension
): string {
  const safeId = crypto.randomUUID();
  return `${studentId}/${requestId}/${safeId}.${extension}`;
}

export function getProofFileKind(filePath: string): 'pdf' | 'image' | 'other' {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png')
  ) {
    return 'image';
  }
  return 'other';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function createProofSignedUrl(
  filePath: string
): Promise<{ signedUrl: string | null; error: string | null }> {
  const { data, error } = await supabase.storage
    .from(PROOF_BUCKET)
    .createSignedUrl(filePath, SIGNED_URL_EXPIRY_SECONDS);

  if (error || !data?.signedUrl) {
    return {
      signedUrl: null,
      error: error?.message || 'Unable to generate a secure document link.',
    };
  }

  if (!isSafeHttpUrl(data.signedUrl)) {
    return {
      signedUrl: null,
      error: 'Received an invalid document link.',
    };
  }

  return { signedUrl: data.signedUrl, error: null };
}

export async function downloadProofFile(
  filePath: string
): Promise<{ error: string | null }> {
  const { data, error } = await supabase.storage
    .from(PROOF_BUCKET)
    .download(filePath);

  if (error || !data) {
    return { error: error?.message || 'Unable to download the document.' };
  }

  const filename = filePath.split('/').pop() || 'supporting-document';
  const objectUrl = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

  return { error: null };
}

