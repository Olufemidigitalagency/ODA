const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const MIME_TO_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
  'video/mp4': ['mp4'],
  'video/webm': ['webm'],
  'video/quicktime': ['mov'],
};

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

export function validateMediaFile(file: File): { valid: boolean; error?: string; extension?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  const isImage = ALLOWED_IMAGE_MIME_TYPES.has(file.type);
  const isVideo = ALLOWED_VIDEO_MIME_TYPES.has(file.type);

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error: 'Unsupported file type. Allowed: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.',
    };
  }

  const allowedForMime = MIME_TO_EXTENSIONS[file.type] || [];
  if (!ext || !allowedForMime.includes(ext)) {
    return {
      valid: false,
      error: 'File extension does not match its content type.',
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'Cannot upload an empty file.' };
  }

  const maxSize = isVideo ? MAX_VIDEO_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES;
  if (file.size > maxSize) {
    return {
      valid: false,
      error: isVideo
        ? 'Video file exceeds the 100 MB size limit.'
        : 'Image file exceeds the 10 MB size limit.',
    };
  }

  return { valid: true, extension: ext };
}

export async function validateFileMagicBytes(file: File): Promise<boolean> {
  try {
    const buffer = await file.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 4) return false;

    switch (file.type) {
      case 'image/jpeg':
        return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      case 'image/png':
        return (
          bytes.length >= 8 &&
          bytes[0] === 0x89 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x4e &&
          bytes[3] === 0x47 &&
          bytes[4] === 0x0d &&
          bytes[5] === 0x0a &&
          bytes[6] === 0x1a &&
          bytes[7] === 0x0a
        );
      case 'image/gif':
        return (
          bytes[0] === 0x47 &&
          bytes[1] === 0x49 &&
          bytes[2] === 0x46 &&
          bytes[3] === 0x38
        );
      case 'image/webp':
        return (
          bytes.length >= 12 &&
          bytes[0] === 0x52 &&
          bytes[1] === 0x49 &&
          bytes[2] === 0x46 &&
          bytes[3] === 0x46 &&
          bytes[8] === 0x57 &&
          bytes[9] === 0x45 &&
          bytes[10] === 0x42 &&
          bytes[11] === 0x50
        );
      case 'video/webm':
        return (
          bytes[0] === 0x1a &&
          bytes[1] === 0x45 &&
          bytes[2] === 0xdf &&
          bytes[3] === 0xa3
        );
      case 'video/mp4':
      case 'video/quicktime':
        return (
          bytes.length >= 8 &&
          bytes[4] === 0x66 &&
          bytes[5] === 0x74 &&
          bytes[6] === 0x79 &&
          bytes[7] === 0x70
        );
      default:
        return false;
    }
  } catch {
    return false;
  }
}

export function isSafeMediaUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  // Allow relative local assets
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  // Allow raster data URLs only (explicitly block svg+xml, text/html, etc.)
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractOdaStoragePath(url: string): string | null {
  if (url.includes('..')) return null;
  try {
    const parsed = new URL(url);
    const marker = '/storage/v1/object/public/oda-assets/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const relative = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
    if (!relative || relative.includes('..') || !relative.startsWith('uploads/')) return null;
    return relative;
  } catch {
    return null;
  }
}
