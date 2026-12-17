import { driveUploadUrl, isDriveUploadConfigured } from './supabase';

export const ALLOWED_EVIDENCE_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
];

export const ALLOWED_EVIDENCE_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

/**
 * Validate a selected file against allowed types and dynamic max_file_size_mb.
 */
export function validateEvidenceFile(file, maxFileSizeMb = 8) {
  if (!file) return 'No file selected.';

  const fileName = (file.name || '').toLowerCase();
  const hasAllowedExtension = ALLOWED_EVIDENCE_EXTENSIONS.some((ext) =>
    fileName.endsWith(ext)
  );
  const hasAllowedMime = ALLOWED_EVIDENCE_MIME_TYPES.includes(file.type);

  if (!hasAllowedMime && !hasAllowedExtension) {
    return `"${file.name}" is not supported. Please upload PDF, JPG, or PNG files only.`;
  }

  const maxBytes = Number(maxFileSizeMb) * 1024 * 1024;
  if (Number.isFinite(maxBytes) && maxBytes > 0 && file.size > maxBytes) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return `"${file.name}" (${sizeMb} MB) exceeds the ${maxFileSizeMb} MB limit.`;
  }

  return null;
}

/**
 * Convert a File object to a base64 string (without the data URL prefix).
 */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

/**
 * Upload an evidence file to the Google Apps Script Web App bridge (VITE_DRIVE_UPLOAD_URL).
 * Sends base64 payload so GAS creates: Root / Department / Track_ApplicantName / file.
 * Returns normalized metadata: { fileId, name, size, mimeType, previewUrl, uploadedAt }.
 */
export async function uploadEvidenceFile({
  file,
  department,
  track,
  applicantName,
  category,
  subcategory,
  maxFileSizeMb = 8,
}) {
  const validationError = validateEvidenceFile(file, maxFileSizeMb);
  if (validationError) {
    throw new Error(validationError);
  }

  if (!isDriveUploadConfigured) {
    throw new Error(
      'Google Drive upload URL (VITE_DRIVE_UPLOAD_URL) is not configured yet. Update .env or attach an external hyperlink instead.'
    );
  }

  const base64Data = await fileToBase64(file);
  const trackLabel = track === 'scholar' ? 'Scholar' : 'Faculty';
  const cleanDept = (department || 'General').trim();
  const cleanApplicant = (applicantName || 'Applicant').trim();

  const payload = {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    base64Data,
    department: cleanDept,
    track: trackLabel,
    applicantName: cleanApplicant,
    folderSegment: `${trackLabel}_${cleanApplicant.replace(/[^a-zA-Z0-9_-]+/g, '_')}`,
    category,
    subcategory,
  };

  // Use text/plain to avoid CORS preflight failures against Google Apps Script Web Apps.
  const response = await fetch(driveUploadUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Drive upload failed with HTTP ${response.status}.`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Drive upload endpoint returned an invalid response.');
  }

  if (data?.error || data?.status === 'error') {
    throw new Error(data.error || data.message || 'Drive upload rejected by Apps Script.');
  }

  const fileId = data?.fileId || data?.id || '';
  const previewUrl =
    data?.previewUrl ||
    (fileId ? `https://drive.google.com/file/d/${fileId}/preview` : data?.url || '');

  if (!fileId && !previewUrl) {
    throw new Error('Drive upload succeeded but did not return a fileId or previewUrl.');
  }

  return {
    fileId,
    name: data?.fileName || file.name,
    size: file.size,
    mimeType: file.type,
    previewUrl,
    webViewLink:
      data?.webViewLink ||
      (fileId ? `https://drive.google.com/file/d/${fileId}/view` : previewUrl),
    uploadedAt: new Date().toISOString(),
  };
}
