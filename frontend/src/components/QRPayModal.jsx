import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, X, Upload, Camera, ArrowRight, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function QRPayModal({ isOpen, onClose }) {
  const { user, demoUsers } = useAuth();
  const navigate = useNavigate();
  const [selectedDemoUser, setSelectedDemoUser] = useState(null);
  const [customQrPayload, setCustomQrPayload] = useState('');

  if (!isOpen) return null;

  // Filter demo recipients excluding current user
  const otherUsers = demoUsers.filter(u => u.email !== user?.email);

  const handleSelectDemo = (targetUser) => {
    onClose();
    navigate(`/send?receiver=${encodeURIComponent(targetUser.upi)}`);
  };

  const handleCustomPayloadSubmit = (e) => {
    e.preventDefault();
    if (!customQrPayload.trim()) return;

    let upiId = customQrPayload.trim();
    // Parse smartpay://pay?pa=... or upi://pay?pa=...
    if (upiId.includes('pa=')) {
      const match = upiId.match(/pa=([^&]+)/);
      if (match) upiId = decodeURIComponent(match[1]);
    }

    onClose();
    navigate(`/send?receiver=${encodeURIComponent(upiId)}`);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-7 animate-in fade-in zoom-in-95 duration-200">
        
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center pb-5 border-b border-slate-100">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mb-2">
            <QrCode className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">QR Payment Simulator</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Scan or select a demo user's QR identity to initiate payment
          </p>
        </div>

        {/* Quick Demo Scan (Simulates pointing camera at recipient's QR) */}
        <div className="py-4">
          <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between">
            <span>Simulate Scan on Demo Users</span>
            <span className="text-[10px] text-blue-600 font-semibold">1-Tap Scan</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {otherUsers.slice(0, 4).map((u) => (
              <button
                key={u.email}
                onClick={() => handleSelectDemo(u)}
                className="p-3 text-left rounded-2xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 transition-all group"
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

        {/* Manual QR Code or String Paste */}
        <div className="pt-3 border-t border-slate-100">
          <form onSubmit={handleCustomPayloadSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Paste QR Payload or Recipient UPI
              </label>
              <input
                type="text"
                value={customQrPayload}
                onChange={(e) => setCustomQrPayload(e.target.value)}
                placeholder="smartpay://pay?pa=ayush@smartpay or ayush@smartpay"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <button
              type="submit"
              disabled={!customQrPayload.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <span>Process QR & Pay</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
