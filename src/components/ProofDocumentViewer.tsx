import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, RefreshCw, X } from 'lucide-react';
import {
  createProofSignedUrl,
  downloadProofFile,
  getProofFileKind,
  SIGNED_URL_EXPIRY_SECONDS,
} from '../types/odRequest';

interface ProofDocumentViewerProps {
  filePath: string;
  compact?: boolean;
}

export default function ProofDocumentViewer({
  filePath,
  compact = false,
}: ProofDocumentViewerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);

  const fileKind = getProofFileKind(filePath);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setSignedUrl(null);
        setError('');
        setPreviewFailed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const loadSignedUrl = async () => {
    setLoading(true);
    setError('');
    setPreviewFailed(false);

    try {
      const result = await createProofSignedUrl(filePath);
      if (result.error || !result.signedUrl) {
        setSignedUrl(null);
        setError(result.error || 'Unable to load the supporting document.');
        return;
      }
      setSignedUrl(result.signedUrl);
    } catch {
      setSignedUrl(null);
      setError('Unable to load the supporting document. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    setIsOpen(true);
    void loadSignedUrl();
  };

  const handleClose = () => {
    setIsOpen(false);
    setSignedUrl(null);
    setError('');
    setPreviewFailed(false);
  };

  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    try {
      const result = await downloadProofFile(filePath);
      if (result.error) {
        setError(result.error);
      }
    } catch {
      setError('Unable to download the supporting document.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 rounded-sm cursor-pointer whitespace-nowrap'
            : 'inline-flex items-center gap-2 h-9 px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer whitespace-nowrap'
        }
      >
        <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
        View Document
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Supporting Document Preview"
          onClick={handleClose}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 truncate">
                  Supporting Document
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Private link expires in {SIGNED_URL_EXPIRY_SECONDS} seconds
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadSignedUrl()}
                  disabled={loading}
                  title="Refresh secure link"
                  className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg transition-colors hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {downloading ? 'Downloading...' : 'Download'}
                </button>
                {signedUrl && (
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in new tab"
                    className="h-9 w-9 inline-flex items-center justify-center text-slate-700 bg-white border border-slate-300 rounded-lg transition-colors hover:bg-slate-50 shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close document preview"
                  className="h-9 w-9 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg transition-colors hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[320px] max-h-[75vh] overflow-auto bg-slate-50 flex items-center justify-center p-4">
              {loading ? (
                <p className="text-sm text-slate-600">
                  Loading secure document preview...
                </p>
              ) : error ? (
                <div className="text-center space-y-3 max-w-md">
                  <p className="text-sm text-red-700" role="alert">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadSignedUrl()}
                    className="h-9 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : signedUrl && fileKind === 'image' && !previewFailed ? (
                <img
                  src={signedUrl}
                  alt="Supporting OD proof document"
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewFailed(true)}
                  className="max-w-full max-h-[68vh] w-auto h-auto rounded-lg border border-slate-200 bg-white object-contain"
                />
              ) : signedUrl && fileKind === 'pdf' ? (
                <iframe
                  src={signedUrl}
                  title="Supporting PDF document preview"
                  className="w-full h-[68vh] rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <div className="text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    Preview is unavailable for this file. Use Download or open it in a new tab.
                  </p>
                  {signedUrl && (
                    <a
                      href={signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-4 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      Open document
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
