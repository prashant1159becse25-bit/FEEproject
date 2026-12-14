import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, X, ArrowRight, Camera, Upload, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import useEscapeKey from '../hooks/useEscapeKey';
import { parseSmartPayQrPayload } from '../utils/qrPayload';
import { decodeQrFromImageFile, decodeQrFromVideoFrame } from '../utils/qrDecoder';

export default function QRPayModal({ isOpen, onClose }) {
  const { user, demoUsers } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [scanTab, setScanTab] = useState('QUICK'); // 'QUICK' | 'CAMERA' | 'UPLOAD'
  const [customQrPayload, setCustomQrPayload] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Camera state
  const [cameraStatus, setCameraStatus] = useState('IDLE'); // 'IDLE' | 'STARTING' | 'ACTIVE' | 'UNSUPPORTED' | 'ERROR'
  const [cameraMessage, setCameraMessage] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanIntervalRef = useRef(null);
  const handlingScanRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('IDLE');
  }, []);

  const handleClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  useEscapeKey(isOpen && !isValidating, handleClose);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setErrorMessage('');
      setCustomQrPayload('');
      setScanTab('QUICK');
    }
    return () => stopCamera();
  }, [isOpen, stopCamera]);

  const validateAndProceed = useCallback(
    async (rawPayload) => {
      if (handlingScanRef.current) return;
      handlingScanRef.current = true;
      setErrorMessage('');

      const parsed = parseSmartPayQrPayload(rawPayload, user?.upi_id);
      if (!parsed.valid) {
        setErrorMessage(parsed.error);
        toast?.error(parsed.error);
        handlingScanRef.current = false;
        return;
      }

      setIsValidating(true);
      try {
        const res = await api.get(`/contacts/search?q=${encodeURIComponent(parsed.upiId)}`);
        const matches = Array.isArray(res.data) ? res.data : [];
        const exactRecipient = matches.find(
          (item) => (item.upi_id || '').toLowerCase() === parsed.upiId
        );

        if (!exactRecipient) {
          const notFoundMsg = `Unknown recipient: no SmartPay user found for "${parsed.upiId}".`;
          setErrorMessage(notFoundMsg);
          toast?.error(notFoundMsg);
          return;
        }

        stopCamera();
        onClose();

        const query = new URLSearchParams({ receiver: exactRecipient.upi_id });
        if (parsed.amount) query.set('amount', parsed.amount);
        if (parsed.note) query.set('note', parsed.note);
        navigate(`/send?${query.toString()}`);
      } catch {
        const errText = 'Unable to verify recipient from SmartPay directory. Please try again.';
        setErrorMessage(errText);
        toast?.error(errText);
      } finally {
        setIsValidating(false);
        handlingScanRef.current = false;
      }
    },
    [user?.upi_id, toast, stopCamera, onClose, navigate]
  );

  // Start camera scanner when CAMERA tab is selected
  useEffect(() => {
    if (!isOpen || scanTab !== 'CAMERA') {
      stopCamera();
      return;
    }

    let cancelled = false;

    async function startCameraScanner() {
      setErrorMessage('');
      setCameraMessage('');

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('UNSUPPORTED');
        setCameraMessage('Camera access is not supported in this browser. Use Upload QR or Paste QR Payload instead.');
        return;
      }

      try {
        setCameraStatus('STARTING');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraStatus('ACTIVE');

        const nativeDetector =
          typeof window.BarcodeDetector !== 'undefined'
            ? new window.BarcodeDetector({ formats: ['qr_code'] })
            : null;
        const frameCanvas = document.createElement('canvas');

        scanIntervalRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2 || handlingScanRef.current) return;
          try {
            const rawValue = await decodeQrFromVideoFrame(videoRef.current, frameCanvas, nativeDetector);
            if (rawValue) {
              validateAndProceed(rawValue);
            }
          } catch {
            // Ignore transient frame detection errors
          }
        }, 300);
      } catch (err) {
        if (cancelled) return;
        setCameraStatus('ERROR');
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setCameraMessage('Camera permission was denied. Allow camera access in your browser or use Upload QR / Paste Payload.');
        } else if (err?.name === 'NotFoundError') {
          setCameraMessage('No camera device was detected. Use Upload QR or Paste QR Payload instead.');
        } else {
          setCameraMessage('Unable to start camera scanner. Use Upload QR or Paste QR Payload instead.');
        }
      }
    }

    startCameraScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, scanTab, stopCamera, validateAndProceed]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');

    try {
      setIsValidating(true);
      const rawValue = await decodeQrFromImageFile(file);

      if (!rawValue) {
        const msg = 'No valid SmartPay QR code was detected in that image.';
        setErrorMessage(msg);
        toast?.error(msg);
        return;
      }

      await validateAndProceed(rawValue);
    } catch {
      const msg = 'Could not read QR code from the uploaded image.';
      setErrorMessage(msg);
      toast?.error(msg);
    } finally {
      setIsValidating(false);
      e.target.value = '';
    }
  };

  if (!isOpen) return null;

  const otherUsers = demoUsers.filter((u) => u.upi !== user?.upi_id);

  const handleCustomPayloadSubmit = (e) => {
    e.preventDefault();
    validateAndProceed(customQrPayload);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-7 animate-modal-in"
      >
        <button
          type="button"
          onClick={handleClose}
          disabled={isValidating}
          aria-label="Close QR payment modal"
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center pb-4 border-b border-slate-100">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mb-2">
            <QrCode className="w-6 h-6" />
          </div>
          <h3 id="qr-modal-title" className="text-lg font-bold text-slate-900">
            SmartPay Scan & Pay
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Scan a SmartPay QR via camera, upload a QR image, or paste a QR link
          </p>
        </div>

        {/* Scanner Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 my-4 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setErrorMessage('');
              setScanTab('QUICK');
            }}
            className={`py-2 rounded-xl transition-all ${
              scanTab === 'QUICK' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Quick & Paste
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMessage('');
              setScanTab('CAMERA');
            }}
            className={`py-2 rounded-xl transition-all flex items-center justify-center gap-1 ${
              scanTab === 'CAMERA' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Camera</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMessage('');
              setScanTab('UPLOAD');
            }}
            className={`py-2 rounded-xl transition-all flex items-center justify-center gap-1 ${
              scanTab === 'UPLOAD' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload QR</span>
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {scanTab === 'CAMERA' && (
          <div className="mb-4 space-y-3">
            <div className="relative aspect-square max-h-64 w-full rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center border border-slate-200">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {cameraStatus === 'STARTING' && (
                <div className="absolute inset-0 bg-slate-950/70 text-white flex flex-col items-center justify-center gap-2 text-xs font-semibold">
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>Starting camera...</span>
                </div>
              )}
              {(cameraStatus === 'ERROR' || cameraStatus === 'UNSUPPORTED') && (
                <div className="absolute inset-0 bg-slate-900/95 text-slate-200 p-5 flex flex-col items-center justify-center text-center gap-2">
                  <Camera className="w-7 h-7 text-amber-400" />
                  <p className="text-xs leading-relaxed">{cameraMessage}</p>
                </div>
              )}
              {cameraStatus === 'ACTIVE' && (
                <div className="pointer-events-none absolute inset-8 border-2 border-blue-400/80 rounded-2xl" />
              )}
            </div>
          </div>
        )}

        {scanTab === 'UPLOAD' && (
          <div className="mb-4">
            <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 cursor-pointer transition-all text-center gap-2">
              <Upload className="w-7 h-7 text-blue-600" />
              <span className="text-xs font-bold text-slate-800">
                Choose a SmartPay QR Image (PNG / JPG)
              </span>
              <span className="text-[11px] text-slate-500">
                Works with QR PNGs downloaded from Receive Money
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={isValidating}
                className="hidden"
              />
            </label>
          </div>
        )}

        {scanTab === 'QUICK' && (
          <div className="pb-4">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between">
              <span>1-Tap Scan SmartPay Users</span>
              <span className="text-[10px] text-blue-600 font-semibold">Instant Verify</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {otherUsers.slice(0, 4).map((u) => (
                <button
                  key={u.upi}
                  type="button"
                  disabled={isValidating}
                  onClick={() => validateAndProceed(`upi://pay?pa=${encodeURIComponent(u.upi)}&pn=${encodeURIComponent(u.name)}`)}
                  className="p-3 text-left rounded-2xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 transition-all group disabled:opacity-50"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center mb-1.5 shadow-sm">
                    {u.name.charAt(0)}
                  </div>
                  <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate">
                    {u.name}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">
                    {u.upi}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Manual QR Payload or SmartPay ID Paste */}
        <div className="pt-3 border-t border-slate-100">
          <form onSubmit={handleCustomPayloadSubmit} className="space-y-3">
            <div>
              <label htmlFor="qr-payload-input" className="block text-xs font-semibold text-slate-700 mb-1">
                Paste QR Payload or Recipient SmartPay ID
              </label>
              <input
                id="qr-payload-input"
                type="text"
                value={customQrPayload}
                onChange={(e) => {
                  setCustomQrPayload(e.target.value);
                  setErrorMessage('');
                }}
                placeholder="upi://pay?pa=ayush@smartpay or ayush@smartpay"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <button
              type="submit"
              disabled={!customQrPayload.trim() || isValidating}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {isValidating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Recipient...</span>
                </>
              ) : (
                <>
                  <span>Validate QR & Pay</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
