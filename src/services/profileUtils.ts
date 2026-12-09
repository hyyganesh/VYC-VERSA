export interface UsernameValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

const USERNAME_MIN_LENGTH = 2;
const USERNAME_MAX_LENGTH = 28;
const ALLOWED_USERNAME_REGEX = /^[\p{L}\p{N}_.\-\s]+$/u;

export function validateUsername(raw: string): UsernameValidationResult {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Please enter a username.' };
  }
  if (normalized.length < USERNAME_MIN_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Username must be at least ${USERNAME_MIN_LENGTH} characters.`,
    };
  }
  if (normalized.length > USERNAME_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Username must be ${USERNAME_MAX_LENGTH} characters or less.`,
    };
  }
  if (!ALLOWED_USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use letters, numbers, spaces, dots, hyphens, or underscores only.',
    };
  }
  return { valid: true, normalized };
}

/**
 * Resize and square-crop an image file into a compact natural-color Data URL
 * suitable for persistent local storage across app restarts.
 */
export function resizeImageFileToAvatarDataUrl(
  file: File,
  maxDimension = 360
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Selected image appears to be empty.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        try {
          const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
          if (!side) {
            reject(new Error('Invalid image dimensions.'));
            return;
          }
          const sx = ((img.naturalWidth || img.width) - side) / 2;
          const sy = ((img.naturalHeight || img.height) - side) / 2;
          const targetSize = Math.min(side, maxDimension);

          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          resolve(dataUrl);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Resize an uploaded photo to fit cleanly as a full-screen background wallpaper
 * while preserving natural colors and keeping localStorage footprint compact.
 */
export function resizeWallpaperFileToDataUrl(
  file: File,
  maxDimension = 1440
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected picture.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Selected image appears to be empty.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected picture.'));
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;
          if (!origW || !origH) {
            reject(new Error('Invalid image dimensions.'));
            return;
          }
          const scale = Math.min(1, maxDimension / Math.max(origW, origH));
          const targetW = Math.max(1, Math.round(origW * scale));
          const targetH = Math.max(1, Math.round(origH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          resolve(dataUrl);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
