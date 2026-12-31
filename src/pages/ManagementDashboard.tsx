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

interface ManagementDashboardProps {
  profile: UserProfile;
  signingOut: boolean;
  onSignOut: () => void;
}

type ManagementDecision = 'approved' | 'rejected';

export default function ManagementDashboard({
  profile,
  signingOut,
  onSignOut,
}: ManagementDashboardProps) {
  const [requests, setRequests] = useState<OdRequest[]>([]);
  const [studentsById, setStudentsById] = useState<
    Record<string, StudentSummary>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedRequest, setSelectedRequest] = useState<OdRequest | null>(null);
  const [remarks, setRemarks] = useState('');
  const [submittingAction, setSubmittingAction] =
    useState<ManagementDecision | null>(null);
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadFacultyApprovedRequests = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const { data, error } = await supabase
        .from('od_requests')
        .select(
          'id, student_id, category, event_name, start_date, end_date, reason, proof_file_path, status, faculty_reviewer_id, faculty_remarks, faculty_decided_at, management_reviewer_id, management_remarks, management_decided_at, created_at'
        )
        .eq('status', 'faculty_approved')
        .order('faculty_decided_at', { ascending: true });

      if (error) {
        setLoadError(error.message);
        setRequests([]);
        setStudentsById({});
        return;
      }

      const approvedRows = (data ?? []) as OdRequest[];
      setRequests(approvedRows);

      const uniqueStudentIds = Array.from(
        new Set(approvedRows.map((row) => row.student_id))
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
        return;
      }

      const nextMap: Record<string, StudentSummary> = {};
      for (const student of studentRows as StudentSummary[]) {
        nextMap[student.id] = student;
      }

      setStudentsById(nextMap);
    } catch {
      setLoadError(
        'Unable to load OD requests awaiting final approval. Please check your connection and try again.'
      );
      setRequests([]);
      setStudentsById({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFacultyApprovedRequests();
  }, [loadFacultyApprovedRequests]);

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

  const handleDecision = async (decision: ManagementDecision) => {
    if (!selectedRequest || submittingAction) return;

    if (selectedRequest.status !== 'faculty_approved') {
      setActionError(
        'Only faculty-approved requests can receive a final decision.'
      );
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
          management_remarks: trimmedRemarks || null,
        })
        .eq('id', selectedRequest.id)
        .eq('status', 'faculty_approved')
        .select('id, status');

      if (updateError) {
        setActionError(updateError.message);
        return;
      }

      if (!updatedRows || updatedRows.length === 0) {
        setActionError(
          'This request has already received a final decision or is no longer awaiting management approval.'
        );
        setSelectedRequest(null);
        setRemarks('');
        await loadFacultyApprovedRequests();
        return;
      }

      const decidedEventName = selectedRequest.event_name;
      setSelectedRequest(null);
      setRemarks('');
      setSuccessMessage(
        decision === 'approved'
          ? `Final approval recorded for "${decidedEventName}".`
          : `Final rejection recorded for "${decidedEventName}".`
      );
      await loadFacultyApprovedRequests();
    } catch {
      setActionError(
        'Unable to submit your final decision right now. Please try again.'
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
      title="Management Dashboard"
      subtitle="Review faculty-approved On-Duty (OD) requests and record the final decision."
      profile={profile}
      signingOut={signingOut}
      onSignOut={onSignOut}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              {selectedRequest
                ? 'Request Details'
                : 'Awaiting Final Approval'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {selectedRequest
                ? 'Review the submission and faculty remarks before making a final decision.'
                : 'Requests approved by faculty and ready for management decision.'}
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
              onClick={() => void loadFacultyApprovedRequests()}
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
                <dt className="text-slate-500">Faculty Approval Date</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {selectedRequest.faculty_decided_at
                    ? formatShortDate(selectedRequest.faculty_decided_at)
                    : '—'}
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
              <div className="py-3 space-y-1">
                <dt className="text-slate-500">Faculty Remarks</dt>
                <dd className="text-slate-900 whitespace-pre-wrap break-words leading-relaxed">
                  {selectedRequest.faculty_remarks?.trim() ||
                    'No remarks provided.'}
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
                  htmlFor="management-remarks"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Management Remarks
                </label>
                <textarea
                  id="management-remarks"
                  rows={3}
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  disabled={submittingAction !== null}
                  placeholder="Add optional remarks for your final decision"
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
                  onClick={() => void handleDecision('approved')}
                  disabled={submittingAction !== null}
                  className="h-11 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
                >
                  {submittingAction === 'approved' ? 'Approving...' : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDecision('rejected')}
                  disabled={submittingAction !== null}
                  className="h-11 px-5 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg transition-colors hover:bg-red-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap"
                >
                  {submittingAction === 'rejected' ? 'Rejecting...' : 'Reject'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-slate-200">
            {loading ? (
              <p className="text-sm text-slate-500">
                Loading faculty-approved OD requests...
              </p>
            ) : loadError ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <p className="text-sm text-red-700" role="alert">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadFacultyApprovedRequests()}
                  className="h-9 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap self-start"
                >
                  Retry
                </button>
              </div>
            ) : requests.length === 0 ? (
              <p className="text-sm text-slate-600">
                There are no faculty-approved OD requests waiting for final decision.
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
                        Faculty Approved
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
                            {request.faculty_decided_at
                              ? formatShortDate(request.faculty_decided_at)
                              : '—'}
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
