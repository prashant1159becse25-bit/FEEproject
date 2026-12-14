import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import QRPayModal from '../components/QRPayModal';
import { ToastProvider } from '../context/ToastContext';
import { parseSmartPayQrPayload } from '../utils/qrPayload';
import * as qrDecoder from '../utils/qrDecoder';
import api from '../services/api';

const mockNavigate = vi.fn();

vi.mock('../utils/qrDecoder', () => ({
  decodeQrFromImageFile: vi.fn(),
  decodeQrFromVideoFrame: vi.fn()
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate
  };
});

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn()
  }
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { user_id: 1, name: 'Mock Payer', upi_id: 'payer@smartpay' },
    demoUsers: [
      { name: 'Peer User', upi: 'peer@smartpay', role: 'user', desc: 'Peer' }
    ]
  })
}));

describe('QR Scan-to-Pay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates and parses SmartPay QR payloads safely', () => {
    const valid = parseSmartPayQrPayload(
      'upi://pay?pa=peer@smartpay&pn=Peer%20User&am=250.00&tn=Lunch',
      'payer@smartpay'
    );
    expect(valid).toEqual({
      valid: true,
      upiId: 'peer@smartpay',
      name: 'Peer User',
      amount: '250',
      note: 'Lunch'
    });

    const selfPay = parseSmartPayQrPayload('upi://pay?pa=payer@smartpay', 'payer@smartpay');
    expect(selfPay.valid).toBe(false);

    const unsupported = parseSmartPayQrPayload('https://example.com', 'payer@smartpay');
    expect(unsupported.valid).toBe(false);
  });

  it('rejects unknown recipient and navigates when QR recipient exists', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    api.get
      .mockResolvedValueOnce({ success: true, data: [] })
      .mockResolvedValueOnce({
        success: true,
        data: [{ user_id: 2, name: 'Peer User', upi_id: 'peer@smartpay' }]
      });

    render(
      <MemoryRouter>
        <ToastProvider>
          <QRPayModal isOpen={true} onClose={onClose} />
        </ToastProvider>
      </MemoryRouter>
    );

    const input = screen.getByLabelText(/paste qr payload/i);
    await user.type(input, 'upi://pay?pa=ghost@smartpay');
    await user.click(screen.getByRole('button', { name: /validate qr & pay/i }));

    const errorMatches = await screen.findAllByText(/unknown recipient/i);
    expect(errorMatches.length).toBeGreaterThan(0);
    expect(mockNavigate).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'upi://pay?pa=peer@smartpay&am=500&tn=Dinner');
    await user.click(screen.getByRole('button', { name: /validate qr & pay/i }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/send?receiver=peer%40smartpay&amount=500&note=Dinner');
    });
  });

  it('decodes uploaded QR images without BarcodeDetector and handles unreadable images', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    delete window.BarcodeDetector;

    qrDecoder.decodeQrFromImageFile
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('upi://pay?pa=peer@smartpay&pn=Peer%20User&am=350&tn=Upload%20Coffee');

    api.get.mockResolvedValueOnce({
      success: true,
      data: [{ user_id: 2, name: 'Peer User', upi_id: 'peer@smartpay' }]
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <QRPayModal isOpen={true} onClose={onClose} />
        </ToastProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /upload qr/i }));
    const fileInput = screen.getByLabelText(/choose a smartpay qr image/i);

    await user.upload(fileInput, new File(['bad'], 'blank.png', { type: 'image/png' }));
    const emptyErrors = await screen.findAllByText(/no valid smartpay qr code was detected/i);
    expect(emptyErrors.length).toBeGreaterThan(0);

    await user.upload(fileInput, new File(['qr'], 'bob.png', { type: 'image/png' }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith(
        '/send?receiver=peer%40smartpay&amount=350&note=Upload+Coffee'
      );
    });
  });

  it('starts camera fallback scanning without BarcodeDetector and stops stream tracks on close', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    delete window.BarcodeDetector;

    const stopTrack = vi.fn();
    const mockStream = { getTracks: () => [{ stop: stopTrack }] };
    const origMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream)
      }
    });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();

    const { rerender } = render(
      <MemoryRouter>
        <ToastProvider>
          <QRPayModal isOpen={true} onClose={onClose} />
        </ToastProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /camera/i }));

    await waitFor(() => {
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
        video: { facingMode: 'environment' }
      });
    });

    rerender(
      <MemoryRouter>
        <ToastProvider>
          <QRPayModal isOpen={false} onClose={onClose} />
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(stopTrack).toHaveBeenCalled();
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: origMediaDevices
    });
    vi.restoreAllMocks();
  });
});
