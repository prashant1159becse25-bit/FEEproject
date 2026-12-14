import jsQR from 'jsqr';

const MAX_DECODE_DIMENSION = 1024;

/**
 * Decode a QR payload string from an ImageData buffer using jsQR.
 */
export function decodeQrFromImageData(imageData) {
  if (!imageData || !imageData.data || !imageData.width || !imageData.height) {
    return null;
  }
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth'
  });
  return result?.data ? String(result.data) : null;
}

/**
 * Draw an image or video frame onto a canvas with a white backdrop and decode via jsQR.
 */
export function decodeQrWithCanvas(drawable, width, height, reusableCanvas = null) {
  if (!drawable || !width || !height) return null;

  const scale = Math.min(1, MAX_DECODE_DIMENSION / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = reusableCanvas || document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Fill white so transparent QR PNGs maintain contrast
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(drawable, 0, 0, targetWidth, targetHeight);

  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  return decodeQrFromImageData(imageData);
}

/**
 * Load an uploaded image File into a drawable element (ImageBitmap or HTMLImageElement).
 */
async function loadImageFile(file) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      drawable: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => {
        if (typeof bitmap.close === 'function') bitmap.close();
      }
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load image file.'));
      image.src = objectUrl;
    });
    return {
      drawable: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl)
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Decode a QR code from an uploaded image file (PNG/JPG), using native BarcodeDetector
 * when available and falling back seamlessly to jsQR canvas decoding.
 */
export async function decodeQrFromImageFile(file) {
  if (!file) return null;

  const { drawable, width, height, cleanup } = await loadImageFile(file);
  try {
    if (typeof window.BarcodeDetector !== 'undefined') {
      try {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const codes = await detector.detect(drawable);
        if (codes?.length > 0 && codes[0].rawValue) {
          return String(codes[0].rawValue);
        }
      } catch {
        // Fall through to pure-JS jsQR decoding
      }
    }

    return decodeQrWithCanvas(drawable, width, height);
  } finally {
    cleanup();
  }
}

/**
 * Decode a QR code from an active HTMLVideoElement frame.
 */
export async function decodeQrFromVideoFrame(videoEl, reusableCanvas = null, detector = null) {
  if (!videoEl || videoEl.readyState < 2) return null;

  if (detector) {
    try {
      const barcodes = await detector.detect(videoEl);
      if (barcodes?.length > 0 && barcodes[0].rawValue) {
        return String(barcodes[0].rawValue);
      }
    } catch {
      // Ignore transient native detector failure and fall back to jsQR
    }
  }

  const width = videoEl.videoWidth || videoEl.width || 0;
  const height = videoEl.videoHeight || videoEl.height || 0;
  if (!width || !height) return null;

  return decodeQrWithCanvas(videoEl, width, height, reusableCanvas);
}
