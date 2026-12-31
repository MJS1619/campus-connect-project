import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient.js';
import DashboardLayout from '../components/DashboardLayout';
import ProofDocumentViewer from '../components/ProofDocumentViewer';
import type { UserProfile } from '../types/profile';
import {
  formatDateOnly,
  formatShortDate,
  getStatusDisplay,
  type OdRequest,
  type StudentSummary,
} from '../types/odRequest';

interface FacultyDashboardProps {
  profile: UserProfile;
  signingOut: boolean;
  onSignOut: () => void;
}

type FacultyDecision = 'faculty_approved' | 'faculty_rejected';

export default function FacultyDashboard({
  profile,
  signingOut,
  onSignOut,
}: FacultyDashboardProps) {
  const [requests, setRequests] = useState<OdRequest[]>([]);
  const [studentsById, setStudentsById] = useState<
    Record<string, StudentSummary>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [profileVisibilityWarning, setProfileVisibilityWarning] = useState(false);

  const [selectedRequest, setSelectedRequest] = useState<OdRequest | null>(null);
  const [remarks, setRemarks] = useState('');
  const [submittingAction, setSubmittingAction] = useState<FacultyDecision | null>(
    null
  );
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadPendingRequests = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setProfileVisibilityWarning(false);

    try {
      const { data, error } = await supabase
        .from('od_requests')
        .select(
          'id, student_id, category, event_name, start_date, end_date, reason, proof_file_path, status, faculty_reviewer_id, faculty_remarks, faculty_decided_at, created_at'
        )
        .eq('status', 'pending_faculty')
        .order('created_at', { ascending: true });

      if (error) {
        setLoadError(error.message);
        setRequests([]);
        setStudentsById({});
        return;
      }

      const pendingRows = (data ?? []) as OdRequest[];
      setRequests(pendingRows);

      const uniqueStudentIds = Array.from(
        new Set(pendingRows.map((row) => row.student_id))
      );

      if (uniqueStudentIds.length === 0) {
        setStudentsById({});
        return;
      }

      const { data: studentRows, error: studentsError } = await supabase
        .from('profiles')
        .select('id, full_name, email, department')
        .in('id', uniqueStudentIds);

      if (studentsError || !studentRows) {
        setStudentsById({});
        setProfileVisibilityWarning(true);
        return;
      }

      const nextMap: Record<string, StudentSummary> = {};
      for (const student of studentRows as StudentSummary[]) {
        nextMap[student.id] = student;
      }

      setStudentsById(nextMap);
      if (uniqueStudentIds.some((id) => !nextMap[id])) {
        setProfileVisibilityWarning(true);
      }
    } catch {
      setLoadError(
        'Unable to load pending OD requests. Please check your connection and try again.'
      );
      setRequests([]);
      setStudentsById({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPendingRequests();
  }, [loadPendingRequests]);

  const handleOpenRequest = (request: OdRequest) => {
    setSelectedRequest(request);
    setRemarks('');
    setActionError('');
    setSuccessMessage('');
  };

  const handleCloseDetail = () => {
    if (submittingAction) return;
    setSelectedRequest(null);
    setRemarks('');
    setActionError('');
  };

  const handleDecision = async (decision: FacultyDecision) => {
    if (!selectedRequest || submittingAction) return;

    if (selectedRequest.status !== 'pending_faculty') {
      setActionError('This request has already been reviewed.');
      return;
    }

    setSubmittingAction(decision);
    setActionError('');
    setSuccessMessage('');

    try {
      const trimmedRemarks = remarks.trim();

      const { data: updatedRows, error: updateError } = await supabase
        .from('od_requests')
        .update({
          status: decision,
          faculty_remarks: trimmedRemarks || null,
        })
        .eq('id', selectedRequest.id)
        .eq('status', 'pending_faculty')
        .select('id, status');

      if (updateError) {
        setActionError(updateError.message);
        return;
      }

      if (!updatedRows || updatedRows.length === 0) {
        setActionError(
          'This request has already been reviewed or is no longer awaiting faculty approval.'
        );
        setSelectedRequest(null);
        setRemarks('');
        await loadPendingRequests();
        return;
      }

      const reviewedEventName = selectedRequest.event_name;
      setSelectedRequest(null);
      setRemarks('');
      setSuccessMessage(
        decision === 'faculty_approved'
          ? `Approved "${reviewedEventName}" and forwarded it to Management.`
          : `Rejected "${reviewedEventName}".`
      );
      await loadPendingRequests();
    } catch {
      setActionError(
        'Unable to submit your decision right now. Please try again.'
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const renderStudentLabel = (studentId: string) => {
    const student = studentsById[studentId];
    if (!student) {
      return `Student ${studentId.slice(0, 8)}`;
    }
    const trimmedName = (student.full_name ?? '').trim();
    return trimmedName || `Student ${studentId.slice(0, 8)}`;
  };

  const formatEventDates = (request: OdRequest) =>
    request.start_date === request.end_date
      ? formatDateOnly(request.start_date)
      : `${formatDateOnly(request.start_date)} – ${formatDateOnly(request.end_date)}`;

  const selectedStudent = selectedRequest
    ? studentsById[selectedRequest.student_id]
    : undefined;

  return (
    <DashboardLayout
      title="Faculty Dashboard"
      subtitle="Review and approve student On-Duty (OD) requests awaiting faculty decision."
      profile={profile}
      signingOut={signingOut}
      onSignOut={onSignOut}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              {selectedRequest ? 'Request Details' : 'Pending OD Requests'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {selectedRequest
                ? 'Inspect the full submission and record your decision.'
                : 'Requests currently awaiting faculty review.'}
            </p>
          </div>
          {selectedRequest ? (
            <button
              type="button"
              onClick={handleCloseDetail}
              disabled={submittingAction !== null}
              className="h-9 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Back to list
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void loadPendingRequests()}
              disabled={loading}
              className="h-9 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          )}
        </div>

        {successMessage && (
          <p className="text-sm font-medium text-emerald-700" role="status">
            {successMessage}
          </p>
        )}

        {profileVisibilityWarning && !loading && !loadError && (
          <p className="text-xs text-slate-500">
            Student names and departments are hidden by your current profiles table policy; showing student IDs instead.
          </p>
        )}

        {selectedRequest ? (
          <div className="pt-6 border-t border-slate-200 space-y-6">
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Student</dt>
                <dd className="font-medium text-slate-900 break-words">
                  {selectedStudent
                    ? (selectedStudent.full_name ?? '').trim() ||
                      `Student ${selectedRequest.student_id.slice(0, 8)}`
                    : `Student ID: ${selectedRequest.student_id}`}
                </dd>
              </div>
              {selectedStudent?.email && (
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500">Student Email</dt>
                  <dd className="font-medium text-slate-900 break-words">
                    {selectedStudent.email}
                  </dd>
                </div>
              )}
              {selectedStudent?.department?.trim() && (
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900 break-words">
                    {selectedStudent.department}
                  </dd>
                </div>
              )}
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Event Name</dt>
                <dd className="font-medium text-slate-900 break-words">
                  {selectedRequest.event_name}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium text-slate-900">
                  {selectedRequest.category}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Event Dates</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {formatEventDates(selectedRequest)}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Submitted</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {formatShortDate(selectedRequest.created_at)}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-slate-500">Status</dt>
                <dd
                  className={`font-medium ${getStatusDisplay(selectedRequest.status).textClass}`}
                >
                  {getStatusDisplay(selectedRequest.status).label}
                </dd>
              </div>
              <div className="py-3 space-y-1">
                <dt className="text-slate-500">Reason</dt>
                <dd className="text-slate-900 whitespace-pre-wrap break-words leading-relaxed">
                  {selectedRequest.reason}
                </dd>
              </div>
              {selectedRequest.proof_file_path && (
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <dt className="text-slate-500">Supporting Document</dt>
                  <dd>
                    <ProofDocumentViewer
                      filePath={selectedRequest.proof_file_path}
                    />
                  </dd>
                </div>
              )}
            </dl>

            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div>
                <label
                  htmlFor="faculty-remarks"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Faculty Remarks
                </label>
                <textarea
                  id="faculty-remarks"
                  rows={3}
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  disabled={submittingAction !== null}
                  placeholder="Add optional remarks for the student and management"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg transition-colors focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60 resize-y"
                />
              </div>

              {actionError && (
                <p className="text-sm text-red-700" role="alert">
                  {actionError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleDecision('faculty_approved')}
                  disabled={submittingAction !== null}
                  className="h-11 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
                >
                  {submittingAction === 'faculty_approved'
                    ? 'Approving...'
                    : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDecision('faculty_rejected')}
                  disabled={submittingAction !== null}
                  className="h-11 px-5 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg transition-colors hover:bg-red-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
                >
                  {submittingAction === 'faculty_rejected'
                    ? 'Rejecting...'
                    : 'Reject'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-slate-200">
            {loading ? (
              <p className="text-sm text-slate-500">
                Loading pending OD requests...
              </p>
            ) : loadError ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <p className="text-sm text-red-700" role="alert">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPendingRequests()}
                  className="h-9 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap self-start"
                >
                  Retry
                </button>
              </div>
            ) : requests.length === 0 ? (
              <p className="text-sm text-slate-600">
                There are no OD requests waiting for faculty review.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 pr-4 font-medium">Student</th>
                      <th className="py-3 px-4 font-medium">Event</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium whitespace-nowrap">
                        Submitted
                      </th>
                      <th className="py-3 pl-4 font-medium text-right whitespace-nowrap">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {requests.map((request) => {
                      const student = studentsById[request.student_id];
                      const metaParts = [
                        student?.department?.trim(),
                        student?.email,
                      ].filter(Boolean);

                      return (
                        <tr key={request.id}>
                          <td className="py-3.5 pr-4 align-top">
                            <p className="font-medium text-slate-900 break-words">
                              {renderStudentLabel(request.student_id)}
                            </p>
                            {metaParts.length > 0 && (
                              <p className="mt-0.5 text-xs text-slate-500 break-words">
                                {metaParts.join(' · ')}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <p className="font-medium text-slate-900 break-words">
                              {request.event_name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                              {formatEventDates(request)}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 align-top text-slate-700 whitespace-nowrap">
                            {request.category}
                          </td>
                          <td className="py-3.5 px-4 align-top text-slate-600 whitespace-nowrap tabular-nums">
                            {formatShortDate(request.created_at)}
                          </td>
                          <td className="py-3.5 pl-4 align-top text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenRequest(request)}
                              className="text-sm font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 rounded-sm cursor-pointer whitespace-nowrap"
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
