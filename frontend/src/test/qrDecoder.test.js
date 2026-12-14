import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { decodeQrFromImageData, decodeQrFromImageFile, decodeQrWithCanvas } from '../utils/qrDecoder';

vi.mock('jsqr', () => ({
  default: vi.fn((data) => {
    if (data && data[0] === 42) {
      return { data: 'upi://pay?pa=peer@smartpay&pn=Peer&am=350&tn=Tea' };
    }
    return null;
  })
}));

describe('qrDecoder utility (jsQR fallback)', () => {
  const originalBarcodeDetector = window.BarcodeDetector;
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalCreateElement = document.createElement.bind(document);

  beforeEach(() => {
    vi.clearAllMocks();
    delete window.BarcodeDetector;
  });

  afterEach(() => {
    window.BarcodeDetector = originalBarcodeDetector;
    globalThis.createImageBitmap = originalCreateImageBitmap;
    vi.restoreAllMocks();
  });

  it('decodes valid QR payload from ImageData using jsQR', () => {
    const validPixels = new Uint8ClampedArray([42, 0, 0, 255]);
    expect(decodeQrFromImageData({ data: validPixels, width: 1, height: 1 })).toBe(
      'upi://pay?pa=peer@smartpay&pn=Peer&am=350&tn=Tea'
    );

    const blankPixels = new Uint8ClampedArray([255, 255, 255, 255]);
    expect(decodeQrFromImageData({ data: blankPixels, width: 1, height: 1 })).toBeNull();
  });

  it('falls back to jsQR canvas decoding when BarcodeDetector is unavailable', async () => {
    globalThis.createImageBitmap = vi.fn().mockResolvedValue({
      width: 200,
      height: 200,
      close: vi.fn()
    });

    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: vi.fn(),
            drawImage: vi.fn(),
            getImageData: () => ({
              data: new Uint8ClampedArray([42, 0, 0, 255]),
              width: 1,
              height: 1
            })
          })
        };
      }
      return originalCreateElement(tag);
    });

    const mockFile = new File(['png-bytes'], 'qr.png', { type: 'image/png' });
    const decoded = await decodeQrFromImageFile(mockFile);

    expect(decoded).toBe('upi://pay?pa=peer@smartpay&pn=Peer&am=350&tn=Tea');
  });

  it('returns null gracefully from decodeQrWithCanvas when context is unavailable', () => {
    const fakeCanvas = { width: 0, height: 0, getContext: () => null };
    expect(decodeQrWithCanvas({}, 100, 100, fakeCanvas)).toBeNull();
  });
});
