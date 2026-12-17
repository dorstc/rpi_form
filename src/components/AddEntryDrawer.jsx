import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  ExternalLink,
  FileUp,
  Info,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { uploadEvidenceFile } from '../lib/driveUpload';
import {
  CATEGORIES,
  SCORING_LOOKUP,
  TRACKS,
  calculateAnnualizedFundingSlab,
  calculateConsultancyPoints,
  calculateEntryPoints,
} from '../lib/scoring';
import { isDriveUploadConfigured } from '../lib/supabase';

const PROJECT_SLAB_CODES = [
  'MEGA_PROJECT',
  'MAJOR_PROJECT',
  'MINOR_PROJECT',
  'MICRO_PROJECT',
];

function isValidHttpUrl(value) {
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AddEntryDrawer({
  isOpen,
  onClose,
  onSave,
  category,
  subcategory,
  track,
  application,
  settings,
  initialEntry = null,
  existingEntries = [],
}) {
  const isProjectSlab =
    category === 'B' && PROJECT_SLAB_CODES.includes(subcategory);
  const isConsultancy = category === 'C' && subcategory === 'CONSULTANCY';

  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [authorRole, setAuthorRole] = useState('P1');
  const [projectRole, setProjectRole] = useState('PI');
  const [sanctionedAmount, setSanctionedAmount] = useState('');
  const [durationYears, setDurationYears] = useState('1');
  const [amountReceived, setAmountReceived] = useState('');
  const [detailNote, setDetailNote] = useState('');
  const [exatUrl, setExatUrl] = useState('');
  const [files, setFiles] = useState([]);
  const [links, setLinks] = useState([]);
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setNewLinkUrl('');
    setNewLinkLabel('');
    setUploadStatusText('');

    if (initialEntry) {
      setTitle(initialEntry.title || '');
      setEventDate(initialEntry.event_date || '');
      setAuthorRole(initialEntry.author_role || 'P1');
      setProjectRole(initialEntry.project_role || 'PI');
      setSanctionedAmount(
        initialEntry.sanctioned_amount !== null &&
          initialEntry.sanctioned_amount !== undefined
          ? String(initialEntry.sanctioned_amount)
          : ''
      );
      setDurationYears(
        initialEntry.duration_years !== null &&
          initialEntry.duration_years !== undefined
          ? String(initialEntry.duration_years)
          : '1'
      );
      setAmountReceived(
        initialEntry.amount_received !== null &&
          initialEntry.amount_received !== undefined
          ? String(initialEntry.amount_received)
          : ''
      );
      setDetailNote(initialEntry.metadata?.detail || '');
      setExatUrl(initialEntry.exat_url || '');
      setFiles(Array.isArray(initialEntry.files) ? initialEntry.files : []);
      setLinks(Array.isArray(initialEntry.links) ? initialEntry.links : []);
    } else {
      setTitle('');
      setEventDate('');
      setAuthorRole('P1');
      setProjectRole('PI');
      setSanctionedAmount('');
      setDurationYears('1');
      setAmountReceived('');
      setDetailNote('');
      setExatUrl('');
      setFiles([]);
      setLinks([]);
    }
  }, [isOpen, initialEntry, category, subcategory]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !uploadingFiles) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, uploadingFiles, onClose]);

  const fundingCalc = useMemo(() => {
    if (!isProjectSlab) return null;
    return calculateAnnualizedFundingSlab(
      sanctionedAmount,
      durationYears,
      projectRole
    );
  }, [isProjectSlab, sanctionedAmount, durationYears, projectRole]);

  const effectiveSubcategory = useMemo(() => {
    if (isProjectSlab && fundingCalc?.slabCode) {
      return fundingCalc.slabCode;
    }
    return subcategory;
  }, [isProjectSlab, fundingCalc, subcategory]);

  const consultancyPoints = useMemo(() => {
    if (!isConsultancy) return 0;
    return calculateConsultancyPoints(amountReceived);
  }, [isConsultancy, amountReceived]);

  const computedPoints = useMemo(() => {
    if (isProjectSlab) {
      return fundingCalc?.points ?? 0;
    }
    if (isConsultancy) {
      return consultancyPoints;
    }
    return calculateEntryPoints({
      category,
      subcategory: effectiveSubcategory,
      track,
      authorRole,
      projectRole,
      sanctionedAmount,
      durationYears,
      amountReceived,
    });
  }, [
    isProjectSlab,
    isConsultancy,
    fundingCalc,
    consultancyPoints,
    category,
    effectiveSubcategory,
    track,
    authorRole,
    projectRole,
    sanctionedAmount,
    durationYears,
    amountReceived,
  ]);

  if (!isOpen) return null;

  const catInfo = CATEGORIES[category];
  const subSpec = SCORING_LOOKUP[category]?.[effectiveSubcategory] ||
    SCORING_LOOKUP[category]?.[subcategory];

  const maxFiles = Number(settings?.max_files_per_achievement) || 4;
  const maxFileSizeMb = Number(settings?.max_file_size_mb) || 8;

  const duplicateOnceWarning =
    !initialEntry &&
    ['ACTIVE_PARTICIPATION', 'HIGH_IMPACT_PRESUBMISSION'].includes(subcategory) &&
    existingEntries.some((e) => e.subcategory === subcategory);

  async function handleFileSelect(e) {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    setErrorMsg('');

    if (files.length + selected.length > maxFiles) {
      setErrorMsg(
        `Maximum ${maxFiles} files allowed per achievement (you already have ${files.length}).`
      );
      return;
    }

    setUploadingFiles(true);
    const uploadedBatch = [];

    try {
      for (let i = 0; i < selected.length; i += 1) {
        const file = selected[i];
        setUploadStatusText(
          `Uploading ${i + 1} of ${selected.length}: ${file.name}...`
        );
        const uploaded = await uploadEvidenceFile({
          file,
          department: application?.department || 'General',
          track,
          applicantName: application?.applicant_name || application?.applicant_email || 'Applicant',
          category,
          subcategory: effectiveSubcategory,
          maxFileSizeMb,
        });
        uploadedBatch.push(uploaded);
      }
      setFiles((prev) => [...prev, ...uploadedBatch]);
      setUploadStatusText('');
    } catch (err) {
      setErrorMsg(err.message || 'File upload failed.');
      setUploadStatusText('');
    } finally {
      setUploadingFiles(false);
    }
  }

  function handleAddLink() {
    setErrorMsg('');
    const trimmed = newLinkUrl.trim();
    if (!trimmed) return;

    if (!isValidHttpUrl(trimmed)) {
      setErrorMsg('Please enter a valid http:// or https:// hyperlink.');
      return;
    }

    setLinks((prev) => [
      ...prev,
      {
        url: trimmed,
        label: newLinkLabel.trim() || trimmed,
      },
    ]);
    setNewLinkUrl('');
    setNewLinkLabel('');
  }

  function handleRemoveFile(index) {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleRemoveLink(index) {
    setLinks((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim()) {
      setErrorMsg('Please enter an achievement title or citation.');
      return;
    }

    if (isProjectSlab) {
      if (!(Number(sanctionedAmount) > 0) || !(Number(durationYears) > 0)) {
        setErrorMsg(
          'Enter a valid positive sanctioned amount and project duration in years.'
        );
        return;
      }
    }

    if (isConsultancy && !(Number(amountReceived) > 0)) {
      setErrorMsg('Enter the consultancy amount received in INR.');
      return;
    }

    if (files.length === 0 && links.length === 0) {
      setErrorMsg(
        'Please attach at least one uploaded evidence file (PDF/JPG/PNG) or external hyperlink.'
      );
      return;
    }

    if (exatUrl.trim() && !isValidHttpUrl(exatUrl)) {
      setErrorMsg('EXAT reference URL must start with http:// or https:// (or leave blank).');
      return;
    }

    const entryPayload = {
      id: initialEntry?.id || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      subcategory: effectiveSubcategory,
      title: title.trim(),
      event_date: eventDate || null,
      author_role: category === 'A' ? authorRole : null,
      project_role: category === 'B' ? projectRole : null,
      sanctioned_amount: isProjectSlab ? Number(sanctionedAmount) : null,
      duration_years: isProjectSlab ? Number(durationYears) : null,
      amount_received: isConsultancy ? Number(amountReceived) : null,
      claimed_points: computedPoints,
      metadata: {
        ...(initialEntry?.metadata || {}),
        detail: detailNote.trim(),
        annualized_amount: isProjectSlab ? fundingCalc?.annualizedAmount : undefined,
      },
      files,
      links,
      exat_url: exatUrl.trim() || null,
    };

    onSave(entryPayload);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Add Achievement Entry"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 bg-[#faf8f4] px-6 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gold-600">
              Category {category} &bull; {catInfo?.name}
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-bold text-slate-900">
              {initialEntry ? 'Edit Achievement Entry' : 'Add Achievement Entry'}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {subSpec?.label || subcategory}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={uploadingFiles}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-stone-200/70 hover:text-slate-900 cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {catInfo?.overlapNote && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <p>{catInfo.overlapNote}</p>
            </div>
          )}

          {duplicateOnceWarning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <p>
                An entry already exists for <strong>{subSpec?.label}</strong>. This
                subcategory is limited to once per assessment period / once overall.
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <p>{errorMsg}</p>
            </div>
          )}

          {/* Title & Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Title / Citation / Description <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Full paper title, project title, patent title, or award name"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-maroon-800 focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Date of Achievement
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm focus:border-maroon-800 focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
              />
              <p className="mt-1 text-[10px] text-slate-400">
                Window: {settings?.assessment_start} to {settings?.assessment_end}
              </p>
            </div>
          </div>

          {/* Category A Author Role */}
          {category === 'A' && (
            <div className="rounded-xl border border-stone-200 bg-[#faf8f4] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Authorship Role
                </p>
                {subSpec?.equalForAllAuthors && (
                  <span className="rounded bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-maroon-900">
                    Equal points ({subSpec.P1} pts) for all authors
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer transition ${
                    authorRole === 'P1'
                      ? 'border-maroon-800 bg-white text-maroon-900 ring-1 ring-maroon-800'
                      : 'border-stone-200 bg-white/70 text-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="authorRole"
                      value="P1"
                      checked={authorRole === 'P1'}
                      onChange={() => setAuthorRole('P1')}
                      className="accent-maroon-800"
                    />
                    P1: First / Corresponding Author
                  </span>
                  <span className="tabular-nums font-bold">{subSpec?.P1} pts</span>
                </label>

                <label
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer transition ${
                    authorRole === 'P2'
                      ? 'border-maroon-800 bg-white text-maroon-900 ring-1 ring-maroon-800'
                      : 'border-stone-200 bg-white/70 text-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="authorRole"
                      value="P2"
                      checked={authorRole === 'P2'}
                      onChange={() => setAuthorRole('P2')}
                      className="accent-maroon-800"
                    />
                    P2: Co-Author
                  </span>
                  <span className="tabular-nums font-bold">{subSpec?.P2} pts</span>
                </label>
              </div>
            </div>
          )}

          {/* Category B Smart Annualized Project Slab Calculator */}
          {isProjectSlab && (
            <div className="rounded-xl border border-stone-200 bg-[#faf8f4] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-maroon-900">
                <Calculator className="h-4 w-4 text-gold-600" />
                Annualized Funding Slab Calculator
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Sanctioned Amount (₹) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={sanctionedAmount}
                    onChange={(e) => setSanctionedAmount(e.target.value)}
                    placeholder="e.g., 1200000"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Duration (Years) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={durationYears}
                    onChange={(e) => setDurationYears(e.target.value)}
                    placeholder="e.g., 2"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Investigator Role
                  </label>
                  <select
                    value={projectRole}
                    onChange={(e) => setProjectRole(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-maroon-800 focus:outline-none"
                  >
                    <option value="PI">Principal Investigator (PI)</option>
                    <option value="CO_PI">Co-PI</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Annualized Funding:{' '}
                    <strong className="tabular-nums text-slate-900">
                      ₹{(fundingCalc?.annualizedAmount || 0).toLocaleString('en-IN')}/yr
                    </strong>
                  </span>
                  <span className="font-bold text-maroon-800">
                    {fundingCalc?.slabCode
                      ? `${fundingCalc.label} → ${fundingCalc.points} pts`
                      : fundingCalc?.label}
                  </span>
                </div>
                {fundingCalc?.slabCode && fundingCalc.slabCode !== subcategory && (
                  <p className="mt-1 text-[11px] text-amber-800">
                    Auto-matched slab to <strong>{fundingCalc.slabCode}</strong> based on
                    annualized amount.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Category B Non-Slab Role (Project Submission / Travel Grant) */}
          {category === 'B' && subcategory === 'PROJECT_SUBMISSION' && (
            <div className="rounded-xl border border-stone-200 bg-[#faf8f4] p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Investigator Role
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {['PI', 'CO_PI'].map((roleKey) => (
                  <label
                    key={roleKey}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer ${
                      projectRole === roleKey
                        ? 'border-maroon-800 bg-white text-maroon-900 ring-1 ring-maroon-800'
                        : 'border-stone-200 bg-white/70 text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="projectRoleNonSlab"
                        value={roleKey}
                        checked={projectRole === roleKey}
                        onChange={() => setProjectRole(roleKey)}
                        className="accent-maroon-800"
                      />
                      {roleKey === 'PI' ? 'PI' : 'Co-PI'}
                    </span>
                    <span className="tabular-nums font-bold">
                      {subSpec?.[roleKey]} pts
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Category C Consultancy Smart Calculator */}
          {isConsultancy && (
            <div className="rounded-xl border border-stone-200 bg-[#faf8f4] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-maroon-900">
                <Calculator className="h-4 w-4 text-gold-600" />
                Consultancy Slab Calculator: FLOOR(amount / 5000) * 5
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Consultancy Amount Received (₹) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    placeholder="e.g., 28000"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-maroon-800 focus:outline-none"
                    required
                  />
                </div>
                <div className="rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-xs">
                  <p className="text-slate-500">Completed ₹5,000 slabs</p>
                  <p className="tabular-nums text-base font-bold text-maroon-800">
                    {Math.floor((Number(amountReceived) || 0) / 5000)} slabs ={' '}
                    {consultancyPoints} pts
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Optional Details */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Additional Particulars (Journal / Agency / Patent No. / Venue)
            </label>
            <input
              type="text"
              value={detailNote}
              onChange={(e) => setDetailNote(e.target.value)}
              placeholder="Optional identifying details for reviewer verification"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-maroon-800 focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
            />
          </div>

          {/* Multi-File Evidence Upload (VITE_DRIVE_UPLOAD_URL) */}
          <div className="rounded-xl border border-stone-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Uploaded Evidence Files (PDF / JPG / PNG)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Up to {maxFiles} files &bull; Max {maxFileSizeMb} MB per file &bull;
                  Stored in Google Drive
                </p>
              </div>
              <span className="tabular-nums rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {files.length} / {maxFiles} files
              </span>
            </div>

            {!isDriveUploadConfigured && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                <code className="font-mono">VITE_DRIVE_UPLOAD_URL</code> is currently a
                placeholder. Configure it in <code className="font-mono">.env</code> to
                enable Drive uploads, or use External Hyperlinks below.
              </p>
            )}

            <label
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                files.length >= maxFiles || uploadingFiles
                  ? 'cursor-not-allowed border-stone-200 bg-stone-50 opacity-60'
                  : 'cursor-pointer border-stone-300 bg-[#faf8f4] hover:border-maroon-800/50 hover:bg-maroon-50/30'
              }`}
            >
              {uploadingFiles ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin text-maroon-800" />
                  <p className="mt-2 text-xs font-semibold text-maroon-900">
                    {uploadStatusText || 'Uploading to Google Drive...'}
                  </p>
                </>
              ) : (
                <>
                  <FileUp className="h-6 w-6 text-maroon-800" />
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    Click to select PDF, JPG, or PNG files (base64 upload)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {files.length >= maxFiles
                      ? 'Maximum file limit reached for this achievement'
                      : `${maxFiles - files.length} slot(s) remaining`}
                  </p>
                </>
              )}
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                disabled={files.length >= maxFiles || uploadingFiles}
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>

            {files.length > 0 && (
              <ul className="space-y-2">
                {files.map((file, idx) => (
                  <li
                    key={`${file.fileId || file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Paperclip className="h-3.5 w-3.5 shrink-0 text-maroon-800" />
                      <span className="truncate font-medium text-slate-800">
                        {file.name}
                      </span>
                      {file.previewUrl && (
                        <a
                          href={file.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-maroon-800 hover:underline"
                        >
                          Preview <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Multiple External Hyperlinks */}
          <div className="rounded-xl border border-stone-200 p-4 space-y-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                External Hyperlinks (DOI / Journal Page / Drive Link)
              </h3>
              <p className="text-[11px] text-slate-500">
                Add one or more verifiable URLs supporting this achievement.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="url"
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://doi.org/..."
                className="sm:col-span-6 rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-maroon-800 focus:outline-none"
              />
              <input
                type="text"
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                placeholder="Label (optional, e.g. DOI)"
                className="sm:col-span-4 rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-maroon-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddLink}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-stone-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {links.length > 0 && (
              <ul className="space-y-1.5">
                {links.map((item, idx) => (
                  <li
                    key={`${item.url}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                  >
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-w-0 items-center gap-2 font-medium text-maroon-800 hover:underline"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label || item.url}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(idx)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      aria-label="Remove hyperlink"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Optional EXAT Reference Field */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              EXAT Reference URL{' '}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              type="url"
              value={exatUrl}
              onChange={(e) => setExatUrl(e.target.value)}
              placeholder="https://... (optional institutional EXAT reference link)"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-maroon-800 focus:outline-none focus:ring-2 focus:ring-maroon-800/15"
            />
          </div>

          {/* Drawer Footer */}
          <div className="sticky bottom-0 -mx-6 -mb-5 flex items-center justify-between gap-4 border-t border-stone-200 bg-white px-6 py-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Claimed Raw Points
              </p>
              <p className="tabular-nums text-2xl font-bold text-maroon-900">
                {computedPoints} <span className="text-xs font-medium text-slate-500">pts</span>
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={uploadingFiles}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingFiles}
                className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-maroon-900 disabled:opacity-60 cursor-pointer"
              >
                {initialEntry ? 'Update Entry' : 'Save Entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
