import React, { useRef, useState } from 'react';

function SarvamMark({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 6.36 15.36" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function UploadIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function DocumentIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function formatBytes(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSourceLabel(source) {
  if (source === 'sarvam-vision') return 'Sarvam Document AI (Vision)';
  if (source === 'local-pdf-fallback') return 'Local PDF Parser (Zero-Key)';
  return 'Text & URL Context';
}

export function DocumentContextDropzone({
  variant = 'compact', // 'compact' | 'directory'
  hasSarvamKey = false,
  onOpenSettings,
  dictionaryContext = [],
  resumeText = '',
  onChangeResumeText,
  jobUrl = '',
  onChangeJobUrl,
  jobText = '',
  onChangeJobText,
  onFetchJobUrl,
  jobFetching = false,
  jobFetchError = '',
  jobFetchSuccess = '',
  onExtractContext,
  onLoadDemoProfile,
  contextLoading = false,
  contextSummary = '',
  docMeta = null,
  docError = '',
  tailoredCount = 0,
  onClearProfile,
  onViewTailored,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');
  const [termsExpanded, setTermsExpanded] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(variant === 'compact');

  const combinedError = localError || docError;
  const hasContextInput = Boolean(resumeText.trim() || jobText.trim());
  const isSynced = Boolean(contextSummary || dictionaryContext.length > 0 || tailoredCount > 0);
  const hasSavedProfile = Boolean(jobUrl.trim() || hasContextInput || isSynced || docMeta);

  const handleSelectedFile = (file) => {
    setLocalError('');
    if (!file) return;

    const validExt = /\.(pdf|png|jpe?g|webp)$/i.test(file.name || '');
    const validMime = /^(application\/pdf|image\/(png|jpe?g|webp))$/i.test(file.type || '');
    if (!validExt && !validMime) {
      setLocalError('Unsupported format. Upload a PDF document or a PNG, JPG, or WEBP image.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setLocalError('File exceeds 10 MB limit. Upload a smaller PDF/image or paste text directly.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      onExtractContext({
        resumeText: '',
        fileBase64: base64,
        filename: file.name,
        contentType: file.type || (validExt && !/\.pdf$/i.test(file.name) ? 'image/png' : 'application/pdf'),
        fileSize: file.size,
      });
    };
    reader.onerror = () => {
      setLocalError('Unable to read the selected file from disk.');
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    handleSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    handleSelectedFile(file);
  };

  return (
    <div className="card p-4 sm:p-5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-zinc-950 tracking-tight">
              Document AI &amp; Context Sync
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200/80">
              Sarvam Vision
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Drop a resume PDF, pitch deck, or photo of handwritten notes to extract up to 50 Saaras v4 keyterms and 3 custom drills.
          </p>
        </div>

        {hasSavedProfile ? (
          <button
            type="button"
            onClick={() => {
              setLocalError('');
              onClearProfile?.();
            }}
            className="text-xs text-zinc-500 hover:text-red-600 font-medium shrink-0 px-2 py-1 rounded hover:bg-red-50 transition-colors"
          >
            Clear
          </button>
        ) : (
          onLoadDemoProfile && (
            <button
              type="button"
              onClick={() => {
                setLocalError('');
                onLoadDemoProfile();
              }}
              disabled={contextLoading}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 shrink-0 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
            >
              Load Demo
            </button>
          )
        )}
      </div>

      {/* Dropzone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload PDF or image to extract speaking drills and keyterms"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${
          dragging
            ? 'border-blue-600 bg-blue-50/70'
            : 'border-zinc-300/90 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/30'
        }`}
      >
        <input
          id={`doc-file-input-${variant}`}
          name="documentUpload"
          ref={inputRef}
          type="file"
          accept=".pdf,image/png,image/jpeg,image/webp"
          aria-label="Upload PDF or image document"
          onChange={handleInputChange}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-1.5">
          <div className="w-9 h-9 rounded-full bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 shadow-sm">
            <UploadIcon size={16} />
          </div>
          <div className="text-xs font-semibold text-zinc-900">
            {dragging ? 'Drop file to extract with Sarvam Vision' : 'Drop PDF, pitch deck, or photo of notes here'}
          </div>
          <div className="text-[11px] text-zinc-500">
            PDF, PNG, JPG, WEBP up to 10 MB · Click to browse
          </div>
        </div>
      </div>

      {/* Loading skeleton / pipeline progress */}
      {contextLoading && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2.5 fade-in" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-blue-800">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              {hasSarvamKey
                ? 'Parsing with Sarvam Document AI & synthesizing drills…'
                : 'Extracting text, Saaras v4 keyterms & custom drills…'}
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="h-2.5 w-3/4 rounded bg-blue-200/70 animate-pulse" />
            <div className="h-2.5 w-1/2 rounded bg-blue-200/60 animate-pulse" />
          </div>
        </div>
      )}

      {/* Error State with explicit recovery */}
      {combinedError && !contextLoading && (
        <div className="rounded-xl border border-red-200 bg-red-50/80 p-3 space-y-2 fade-in" role="alert">
          <p className="text-xs text-red-800 leading-snug">{combinedError}</p>
          <div className="flex flex-wrap gap-2">
            {!hasSarvamKey && /key|ocr|vision|image/i.test(combinedError) && onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="btn btn-sm bg-white border border-red-200 text-red-800 hover:bg-red-100"
              >
                Add Indus API Key
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setLocalError('');
                setNotesExpanded(true);
              }}
              className="btn btn-sm bg-white border border-zinc-200 text-zinc-800"
            >
              Paste Text Instead
            </button>
          </div>
        </div>
      )}

      {/* Success / Active File Metadata */}
      {docMeta && !contextLoading && (
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <DocumentIcon size={14} />
            <span className="font-medium text-zinc-900 truncate">{docMeta.filename || 'Extracted document'}</span>
            {docMeta.fileSize ? (
              <span className="text-[11px] text-zinc-500 shrink-0">{formatBytes(docMeta.fileSize)}</span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="badge badge-success">
              {formatSourceLabel(docMeta.extractionSource)}
            </span>
            {docMeta.pagesProcessed ? (
              <span className="badge bg-white border border-emerald-200 text-emerald-800">
                {docMeta.pagesProcessed} {docMeta.pagesProcessed === 1 ? 'page' : 'pages'}
              </span>
            ) : null}
          </div>
        </div>
      )}

      {/* URL & Pasted Context Inputs */}
      <div className={variant === 'directory' ? 'grid sm:grid-cols-2 gap-3' : 'space-y-3'}>
        <div className="p-3 rounded-xl bg-zinc-50/70 border border-zinc-200/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`job-url-input-${variant}`} className="block text-[11px] font-semibold text-zinc-700 uppercase tracking-wide">
              Target Role / Counterpart Brief
            </label>
            {jobText.trim() && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Ready
              </span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id={`job-url-input-${variant}`}
              name="jobUrl"
              type="url"
              value={jobUrl}
              onChange={(e) => onChangeJobUrl(e.target.value)}
              placeholder="https://... public JD or brief URL"
              className="flex-1 min-w-0 bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="button"
              onClick={onFetchJobUrl}
              disabled={jobFetching || !jobUrl.trim()}
              className="btn btn-ghost btn-sm bg-white border border-zinc-200 shrink-0 w-full sm:w-auto justify-center"
            >
              {jobFetching ? 'Fetching…' : 'Fetch URL'}
            </button>
          </div>
          {jobFetchError && (
            <p className="text-xs text-amber-700 leading-snug">
              Could not fetch URL automatically. Paste the text directly below.
            </p>
          )}
          {!jobFetchError && jobFetchSuccess && (
            <p className="text-xs text-emerald-700 leading-snug">{jobFetchSuccess}</p>
          )}
          <label htmlFor={`job-brief-notes-${variant}`} className="sr-only">
            Target Role or Counterpart Notes
          </label>
          <textarea
            id={`job-brief-notes-${variant}`}
            name="jobText"
            rows={variant === 'directory' ? 3 : 2}
            value={jobText}
            onChange={(e) => onChangeJobText(e.target.value)}
            placeholder="Paste job description, salary band notes, or counterpart brief…"
            className="w-full bg-white border border-zinc-200 rounded-lg p-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
          />
        </div>

        <div className="p-3 rounded-xl bg-zinc-50/70 border border-zinc-200/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {notesExpanded || resumeText.trim() || variant === 'compact' ? (
              <label htmlFor={`resume-notes-input-${variant}`} className="block text-[11px] font-semibold text-zinc-700 uppercase tracking-wide">
                Extracted Document / Note Text
              </label>
            ) : (
              <span className="block text-[11px] font-semibold text-zinc-700 uppercase tracking-wide">
                Extracted Document / Note Text
              </span>
            )}
            {variant === 'directory' && (
              <button
                type="button"
                onClick={() => setNotesExpanded((v) => !v)}
                className="text-[11px] font-medium text-blue-600 hover:text-blue-800"
              >
                {notesExpanded ? 'Collapse' : 'Edit text'}
              </button>
            )}
          </div>
          {(notesExpanded || resumeText.trim() || variant === 'compact') && (
            <textarea
              id={`resume-notes-input-${variant}`}
              name="resumeText"
              rows={variant === 'directory' ? 4 : 3}
              value={resumeText}
              onChange={(e) => onChangeResumeText(e.target.value)}
              placeholder="Paste your resume bullets, pitch points, rental/doctor agreement notes, or let Document AI populate this field…"
              className="w-full bg-white border border-zinc-200 rounded-lg p-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
            />
          )}
          {!notesExpanded && !resumeText.trim() && variant === 'directory' && (
            <p className="text-xs text-zinc-500 py-2">
              Upload a PDF or image above, or click &ldquo;Edit text&rdquo; to paste notes manually.
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={contextLoading || !hasContextInput}
        onClick={() => {
          setLocalError('');
          onExtractContext({ resumeText, jobText, jobUrl });
        }}
        className={`btn w-full ${
          contextLoading || !hasContextInput
            ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
            : 'btn-primary'
        }`}
      >
        {contextLoading ? 'Syncing Context & Drills…' : 'Sync Keyterms & Generate 3 Drills'}
      </button>

      {!hasSarvamKey && (
        <p className="text-[11px] text-zinc-500 text-center leading-snug">
          Digital PDFs work offline;{' '}
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-blue-600 hover:text-blue-800 font-medium underline underline-offset-2"
          >
            add your Indus API key
          </button>{' '}
          for full Sarvam Document AI OCR &amp; scanned-image support.
        </p>
      )}

      {isSynced && !contextLoading && (
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-2 fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Document Context Active ({tailoredCount} tailored {tailoredCount === 1 ? 'drill' : 'drills'} ready)
            </span>
            {variant === 'directory' && tailoredCount > 0 && onViewTailored && (
              <button
                type="button"
                onClick={onViewTailored}
                className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2"
              >
                Show Tailored Drills
              </button>
            )}
          </div>

          {contextSummary && (
            <p className="text-xs text-zinc-800 leading-relaxed" title={contextSummary}>
              {contextSummary}
            </p>
          )}

          {dictionaryContext.length > 0 && (
            <div className="pt-1.5 border-t border-emerald-200/60">
              <button
                type="button"
                onClick={() => setTermsExpanded((v) => !v)}
                className="text-xs font-medium text-zinc-700 hover:text-zinc-950 flex items-center gap-1.5"
              >
                <SarvamMark size={11} />
                <span>
                  {dictionaryContext.length}/50 keyterms loaded for Saaras v4 {termsExpanded ? '(hide)' : '(expand)'}
                </span>
              </button>
              {termsExpanded && (
                <div className="mt-2 flex flex-wrap gap-1 fade-in">
                  {dictionaryContext.map((term, i) => (
                    <span key={i} className="badge bg-white border border-zinc-200 text-zinc-700">
                      {term}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
