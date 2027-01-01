import { isPreviewableImageMime } from './storage';

const MAX_DIMENSION_PX = 1920;
const JPEG_QUALITY = 0.82;

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image for compression.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compresses PNG and JPEG screenshots client-side using the native Canvas API.
 * Preserves MIME type, caps max dimension to 1920px, and returns the original File
 * if compression does not reduce file size.
 */
export async function compressImageForMov(file: File): Promise<File> {
  if (!isPreviewableImageMime(file.type)) {
    return file;
  }

  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return file;
  }

  try {
    const img = await loadImageFromFile(file);
    const { naturalWidth, naturalHeight } = img;
    if (naturalWidth <= 0 || naturalHeight <= 0) {
      return file;
    }

    const scale = Math.min(
      1,
      MAX_DIMENSION_PX / naturalWidth,
      MAX_DIMENSION_PX / naturalHeight,
    );

    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

    // Skip re-encoding PNGs that already fit within the dimension cap.
    if (file.type === 'image/png' && scale === 1) {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const quality = file.type === 'image/jpeg' ? JPEG_QUALITY : undefined;
    const blob = await canvasToBlob(canvas, file.type, quality);

    if (!blob || blob.size >= file.size) {
      return file;
    }

    return new File([blob], file.name, {
      type: file.type,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
