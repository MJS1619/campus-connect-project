import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { supabase } from '../supabaseClient.js';
import DashboardLayout from '../components/DashboardLayout';
import ProofDocumentViewer from '../components/ProofDocumentViewer';
import {
  getValidDepartment,
  isUuidValue,
  type UserProfile,
} from '../types/profile';
import {
  buildProofStoragePath,
  formatDateOnly,
  formatFileSize,
  formatShortDate,
  getStatusDisplay,
  isValidCategory,
  OD_CATEGORIES,
  PROOF_ACCEPT_ATTRIBUTE,
  PROOF_BUCKET,
  validateProofFile,
  type OdCategory,
  type OdRequest,
} from '../types/odRequest';

interface StudentDashboardProps {
  profile: UserProfile;
  signingOut: boolean;
  onSignOut: () => void;
}

interface StudentProfileSummary {
  full_name: string;
  department: string;
}

interface OdFormFieldErrors {
  category?: string;
  eventName?: string;
  startDate?: string;
  endDate?: string;
  reason?: string;
  proofFile?: string;
}

const HAS_ALPHANUMERIC = /[a-zA-Z0-9]/;

function sanitizeProfileName(value: string | null | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || isUuidValue(trimmed)) {
    return '';
  }
  return trimmed;
}

export default function StudentDashboard({
  profile,
  signingOut,
  onSignOut,
}: StudentDashboardProps) {
  const [requests, setRequests] = useState<OdRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [studentDetails, setStudentDetails] = useState<StudentProfileSummary>({
    full_name: profile.full_name ?? '',
    department: profile.department ?? '',
  });
  const [loadingStudentDetails, setLoadingStudentDetails] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<OdCategory | ''>('');
  const [eventName, setEventName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<OdFormFieldErrors>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [uploadWarning, setUploadWarning] = useState('');

  useEffect(() => {
    setStudentDetails({
      full_name: profile.full_name ?? '',
      department: profile.department ?? '',
    });
  }, [profile.full_name, profile.department]);

  const loadStudentDetails = useCallback(async () => {
    setLoadingStudentDetails(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, department')
        .eq('id', user.id)
        .single();

      if (error || !data) {
        return;
      }

      setStudentDetails({
        full_name: data.full_name ?? '',
        department: data.department ?? '',
      });
    } catch {
      // Keep the already loaded profile details if refresh fails.
    } finally {
      setLoadingStudentDetails(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setLoadingRequests(true);
    setLoadError('');

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setLoadError('Unable to verify your session. Please sign in again.');
        setRequests([]);
        return;
      }

      const { data, error } = await supabase
        .from('od_requests')
        .select(
          'id, student_id, category, event_name, start_date, end_date, reason, proof_file_path, status, created_at'
        )
        .eq('student_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        setLoadError(error.message);
        return;
      }

      setRequests((data ?? []) as OdRequest[]);
    } catch {
      setLoadError('Unable to load your OD requests. Please try again.');
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const clearFieldError = (field: keyof OdFormFieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    clearFieldError('proofFile');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const resetForm = () => {
    setCategory('');
    setEventName('');
    setStartDate('');
    setEndDate('');
    setReason('');
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setFieldErrors({});
    setFormError('');
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFormError('');

    const file = event.target.files?.[0] ?? null;
    if (!file) {
      return;
    }

    const validation = validateProofFile(file);
    if (!validation.valid) {
      setSelectedFile(null);
      setFieldErrors((prev) => ({ ...prev, proofFile: validation.error }));
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    clearFieldError('proofFile');
    setSelectedFile(file);
  };

  const handleOpenForm = () => {
    setSuccessMessage('');
    setUploadWarning('');
    setFormError('');
    setFieldErrors({});
    setShowForm(true);
    void loadStudentDetails();
  };

  const handleCancelForm = () => {
    resetForm();
    setShowForm(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const trimmedEventName = eventName.trim();
    const trimmedReason = reason.trim();
    const nextErrors: OdFormFieldErrors = {};

    if (!category || !isValidCategory(category)) {
      nextErrors.category = 'Please select an OD category.';
    }

    if (!trimmedEventName) {
      nextErrors.eventName = 'Please enter the event name.';
    } else if (
      trimmedEventName.length < 3 ||
      !HAS_ALPHANUMERIC.test(trimmedEventName)
    ) {
      nextErrors.eventName =
        'Please enter a valid event name (at least 3 characters).';
    }

    if (!startDate) {
      nextErrors.startDate = 'Please select a start date.';
    }

    if (!endDate) {
      nextErrors.endDate = 'Please select an end date.';
    } else if (startDate && endDate < startDate) {
      nextErrors.endDate = 'End date cannot be earlier than the start date.';
    }

    if (!trimmedReason) {
      nextErrors.reason = 'Please provide a reason for requesting On-Duty.';
    } else if (trimmedReason.length < 5 || !HAS_ALPHANUMERIC.test(trimmedReason)) {
      nextErrors.reason =
        'Please provide a clear reason (at least 5 characters).';
    }

    let validatedFile: {
      extension: 'pdf' | 'jpg' | 'png';
      contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
    } | null = null;

    if (!selectedFile) {
      nextErrors.proofFile =
        'Please upload a supporting document (PDF, JPG, JPEG, or PNG).';
    } else {
      const fileValidation = validateProofFile(selectedFile);
      if (!fileValidation.valid) {
        nextErrors.proofFile = fileValidation.error;
      } else {
        validatedFile = {
          extension: fileValidation.extension,
          contentType: fileValidation.contentType,
        };
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Please complete all required fields before submitting.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setFormError('Your session has expired. Please sign in again.');
        return;
      }

      if (!selectedFile || !validatedFile || !isValidCategory(category)) {
        setFormError('Please complete all required fields before submitting.');
        return;
      }

      const { data: insertedRequest, error: insertError } = await supabase
        .from('od_requests')
        .insert({
          student_id: user.id,
          category,
          event_name: trimmedEventName,
          start_date: startDate,
          end_date: endDate,
          reason: trimmedReason,
        })
        .select('id')
        .single();

      if (insertError || !insertedRequest) {
        setFormError(
          insertError?.message || 'Unable to create your OD request.'
        );
        return;
      }

      const storagePath = buildProofStoragePath(
        user.id,
        insertedRequest.id,
        validatedFile.extension
      );

      const { error: uploadError } = await supabase.storage
        .from(PROOF_BUCKET)
        .upload(storagePath, selectedFile, {
          contentType: validatedFile.contentType,
          upsert: false,
        });

      if (uploadError) {
        resetForm();
        setShowForm(false);
        setUploadWarning(
          `Your OD request was saved, but uploading the supporting document failed: ${uploadError.message}. Please avoid submitting a duplicate request.`
        );
        await loadRequests();
        return;
      }

      const { error: updatePathError } = await supabase
        .from('od_requests')
        .update({ proof_file_path: storagePath })
        .eq('id', insertedRequest.id)
        .eq('status', 'pending_faculty');

      if (updatePathError) {
        resetForm();
        setShowForm(false);
        setUploadWarning(
          `Your OD request was saved and the document was uploaded, but saving the document link failed: ${updatePathError.message}. Please avoid submitting a duplicate request.`
        );
        await loadRequests();
        return;
      }

      resetForm();
      setShowForm(false);
      setSuccessMessage(
        'Your On-Duty request and supporting document have been submitted for faculty review.'
      );
      await loadRequests();
    } catch {
      setFormError('Unable to submit your OD request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = sanitizeProfileName(studentDetails.full_name);
  const displayDepartment = getValidDepartment(studentDetails.department);

  const getInputClasses = (hasError: boolean) =>
    `w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border rounded-lg transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 disabled:bg-slate-50 ${
      hasError
        ? 'border-red-500 focus:border-red-600 focus:ring-red-600/15'
        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
    }`;

  return (
    <DashboardLayout
      title="Student Dashboard"
      subtitle="Submit and track your college On-Duty (OD) requests from this workspace."
      profile={profile}
      signingOut={signingOut}
      onSignOut={onSignOut}
    >
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              On-Duty Requests
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Apply for a new OD or check the status of your previous submissions.
            </p>
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={handleOpenForm}
              className="h-11 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Apply for On-Duty
            </button>
          )}
        </div>

        {successMessage && (
          <p className="text-sm font-medium text-emerald-700" role="status">
            {successMessage}
          </p>
        )}

        {uploadWarning && (
          <p className="text-sm font-medium text-red-700" role="alert">
            {uploadWarning}
          </p>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="pt-6 border-t border-slate-200 space-y-8"
            noValidate
          >
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                New On-Duty Application
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Your request will be sent to faculty for review. Fields marked
                with{' '}
                <span className="text-red-700 font-medium" aria-hidden="true">
                  *
                </span>{' '}
                are required.
              </p>
            </div>

            <section aria-labelledby="od-student-info-heading" className="space-y-3">
              <div>
                <h4
                  id="od-student-info-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  Student Information
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Loaded automatically from your profile (read-only).
                </p>
              </div>
              <dl className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Full Name
                  </dt>
                  <dd
                    className={`mt-1 break-words ${
                      displayName
                        ? 'font-medium text-slate-900'
                        : 'text-slate-500'
                    }`}
                  >
                    {loadingStudentDetails && !displayName
                      ? 'Loading...'
                      : displayName || 'Name not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Department
                  </dt>
                  <dd
                    className={`mt-1 break-words ${
                      displayDepartment
                        ? 'font-medium text-slate-900'
                        : 'text-slate-500'
                    }`}
                  >
                    {loadingStudentDetails && !displayDepartment
                      ? 'Loading...'
                      : displayDepartment || 'Not provided'}
                  </dd>
                </div>
              </dl>
            </section>

            <section
              aria-labelledby="od-details-heading"
              className="pt-6 border-t border-slate-200 space-y-5"
            >
              <div>
                <h4
                  id="od-details-heading"
                  className="text-sm font-semibold text-slate-900"
                >
                  OD Details
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Provide accurate event dates and the reason for your On-Duty
                  request.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="od-category"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    OD Category{' '}
                    <span className="text-red-700" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id="od-category"
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value as OdCategory | '');
                      clearFieldError('category');
                      setFormError('');
                    }}
                    required
                    disabled={submitting}
                    aria-invalid={Boolean(fieldErrors.category)}
                    aria-describedby={
                      fieldErrors.category ? 'od-category-error' : undefined
                    }
                    className={getInputClasses(Boolean(fieldErrors.category))}
                  >
                    <option value="">Select a category</option>
                    {OD_CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category && (
                    <p
                      id="od-category-error"
                      className="mt-1.5 text-xs text-red-700"
                      role="alert"
                    >
                      {fieldErrors.category}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="od-event-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Event Name{' '}
                    <span className="text-red-700" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="od-event-name"
                    type="text"
                    required
                    disabled={submitting}
                    value={eventName}
                    onChange={(event) => {
                      setEventName(event.target.value);
                      clearFieldError('eventName');
                      setFormError('');
                    }}
                    placeholder="Enter event name"
                    aria-invalid={Boolean(fieldErrors.eventName)}
                    aria-describedby={
                      fieldErrors.eventName ? 'od-event-name-error' : undefined
                    }
                    className={getInputClasses(Boolean(fieldErrors.eventName))}
                  />
                  {fieldErrors.eventName && (
                    <p
                      id="od-event-name-error"
                      className="mt-1.5 text-xs text-red-700"
                      role="alert"
                    >
                      {fieldErrors.eventName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="od-start-date"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Start Date{' '}
                    <span className="text-red-700" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="od-start-date"
                    type="date"
                    required
                    disabled={submitting}
                    value={startDate}
                    onChange={(event) => {
                      const nextStart = event.target.value;
                      setStartDate(nextStart);
                      clearFieldError('startDate');
                      if (endDate && nextStart && endDate >= nextStart) {
                        clearFieldError('endDate');
                      }
                      setFormError('');
                    }}
                    aria-invalid={Boolean(fieldErrors.startDate)}
                    aria-describedby={
                      fieldErrors.startDate ? 'od-start-date-error' : undefined
                    }
                    className={`${getInputClasses(Boolean(fieldErrors.startDate))} tabular-nums`}
                  />
                  {fieldErrors.startDate && (
                    <p
                      id="od-start-date-error"
                      className="mt-1.5 text-xs text-red-700"
                      role="alert"
                    >
                      {fieldErrors.startDate}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="od-end-date"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    End Date{' '}
                    <span className="text-red-700" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="od-end-date"
                    type="date"
                    required
                    disabled={submitting}
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(event) => {
                      setEndDate(event.target.value);
                      clearFieldError('endDate');
                      setFormError('');
                    }}
                    aria-invalid={Boolean(fieldErrors.endDate)}
                    aria-describedby={
                      fieldErrors.endDate ? 'od-end-date-error' : undefined
                    }
                    className={`${getInputClasses(Boolean(fieldErrors.endDate))} tabular-nums`}
                  />
                  {fieldErrors.endDate && (
                    <p
                      id="od-end-date-error"
                      className="mt-1.5 text-xs text-red-700"
                      role="alert"
                    >
                      {fieldErrors.endDate}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="od-reason"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Reason for requesting OD{' '}
                  <span className="text-red-700" aria-hidden="true">
                    *
                  </span>
                </label>
                <textarea
                  id="od-reason"
                  rows={3}
                  required
                  disabled={submitting}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    clearFieldError('reason');
                    setFormError('');
                  }}
                  placeholder="Briefly explain why you are requesting On-Duty"
                  aria-invalid={Boolean(fieldErrors.reason)}
                  aria-describedby={
                    fieldErrors.reason ? 'od-reason-error' : undefined
                  }
                  className={`w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border rounded-lg transition-colors focus:outline-none focus:ring-2 resize-y disabled:opacity-60 disabled:bg-slate-50 ${
                    fieldErrors.reason
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-600/15'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                  }`}
                />
                {fieldErrors.reason && (
                  <p
                    id="od-reason-error"
                    className="mt-1.5 text-xs text-red-700"
                    role="alert"
                  >
                    {fieldErrors.reason}
                  </p>
                )}
              </div>
            </section>

            <section
              aria-labelledby="od-document-heading"
              className="pt-6 border-t border-slate-200 space-y-3"
            >
              <div>
                <label
                  id="od-document-heading"
                  htmlFor="od-proof-file"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Supporting Document{' '}
                  <span className="text-red-700" aria-hidden="true">
                    *
                  </span>
                </label>
                <p
                  id="od-proof-file-hint"
                  className="mt-0.5 text-xs text-slate-500"
                >
                  Required. Upload proof such as an invitation letter or
                  registration receipt (PDF, JPG, JPEG, or PNG, max 5 MB).
                </p>
              </div>

              <input
                ref={fileInputRef}
                id="od-proof-file"
                type="file"
                required
                accept={PROOF_ACCEPT_ATTRIBUTE}
                onChange={handleFileChange}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.proofFile)}
                aria-describedby={
                  fieldErrors.proofFile
                    ? 'od-proof-file-hint od-proof-file-error'
                    : 'od-proof-file-hint'
                }
                className="sr-only"
              />

              {selectedFile ? (
                <div
                  className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-slate-50 border rounded-lg ${
                    fieldErrors.proofFile
                      ? 'border-red-500'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 break-all">
                      {selectedFile.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openFilePicker}
                      disabled={submitting}
                      className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      disabled={submitting}
                      className="h-9 px-3.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg transition-colors hover:bg-red-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 bg-white border border-dashed rounded-lg ${
                    fieldErrors.proofFile
                      ? 'border-red-500'
                      : 'border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={openFilePicker}
                    disabled={submitting}
                    className="h-10 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    Choose document
                  </button>
                  <span className="text-sm text-slate-500">
                    No document selected
                  </span>
                </div>
              )}

              {fieldErrors.proofFile && (
                <p
                  id="od-proof-file-error"
                  className="text-xs text-red-700"
                  role="alert"
                >
                  {fieldErrors.proofFile}
                </p>
              )}
            </section>

            {formError && (
              <p className="text-sm text-red-700" role="alert">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
              >
                {submitting ? 'Submitting...' : 'Submit request'}
              </button>
              <button
                type="button"
                onClick={handleCancelForm}
                disabled={submitting}
                className="h-11 px-5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="pt-6 border-t border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Previous Requests
          </h3>

          {loadingRequests ? (
            <p className="mt-4 text-sm text-slate-500">
              Loading your OD requests...
            </p>
          ) : loadError ? (
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="text-sm text-red-700" role="alert">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void loadRequests()}
                className="h-9 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap self-start"
              >
                Retry
              </button>
            </div>
          ) : requests.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              You have not submitted any On-Duty requests yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 pr-4 font-medium">Event name</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium whitespace-nowrap">
                      Submitted
                    </th>
                    <th className="py-3 px-4 font-medium whitespace-nowrap">
                      Document
                    </th>
                    <th className="py-3 pl-4 font-medium sm:text-right whitespace-nowrap">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((request) => {
                    const statusDisplay = getStatusDisplay(request.status);
                    const dateRange =
                      request.start_date === request.end_date
                        ? formatDateOnly(request.start_date)
                        : `${formatDateOnly(request.start_date)} – ${formatDateOnly(request.end_date)}`;

                    return (
                      <tr key={request.id}>
                        <td className="py-3.5 pr-4 align-top">
                          <p className="font-medium text-slate-900 break-words">
                            {request.event_name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                            {dateRange}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-700 whitespace-nowrap">
                          {request.category}
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-600 whitespace-nowrap tabular-nums">
                          {formatShortDate(request.created_at)}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          {request.proof_file_path ? (
                            <ProofDocumentViewer
                              filePath={request.proof_file_path}
                              compact
                            />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td
                          className={`py-3.5 pl-4 align-top font-medium sm:text-right whitespace-nowrap ${statusDisplay.textClass}`}
                        >
                          {statusDisplay.label}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
