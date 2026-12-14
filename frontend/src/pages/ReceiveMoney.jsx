import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { buildSmartPayQrPayload } from '../utils/qrPayload';

export default function ReceiveMoney() {
  const { user } = useAuth();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [requestAmount, setRequestAmount] = useState('');

  const qrPayload = buildSmartPayQrPayload({
    upiId: user?.upi_id || '',
    name: user?.name || '',
    amount: requestAmount
  });

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(user?.upi_id || '');
    setCopied(true);
    toast?.success('SmartPay ID copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyQrPayload = () => {
    navigator.clipboard.writeText(qrPayload);
    setCopiedPayload(true);
    toast?.success('QR payment link copied!');
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  const handleDownloadQR = () => {
    const svg = document.getElementById('smartpay-qr-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width + 40;
      canvas.height = img.height + 40;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 20, 20);
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `SmartPay_QR_${user?.upi_id}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  return (
    <div className="max-w-4xl mx-auto py-2 space-y-6">
      
      <div className="text-center max-w-lg mx-auto">
        <h1 className="text-xl font-bold text-slate-900">Receive Money & QR Code</h1>
        <p className="text-xs text-slate-500 mt-1">
          Share your demo QR code or UPI ID to accept simulated payments.
        </p>
      </div>

      <div className="max-w-lg mx-auto">
        
        {/* Dynamic QR Code Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm text-center flex flex-col items-center">
          
          <div className="flex items-center gap-2 mb-4">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Active Payment Identifier
            </span>
          </div>

          {/* User Name & UPI ID Header */}
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
            <div className="inline-flex items-center gap-2 mt-1 px-3 py-1 rounded-full bg-blue-50 border border-blue-100">
              <span className="text-xs font-mono font-bold text-blue-700">{user?.upi_id}</span>
              <button
                onClick={handleCopyUpi}
                className="text-blue-600 hover:text-blue-800 transition-colors"
                title="Copy UPI ID"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* QR Code Canvas */}
          <div className="p-5 rounded-3xl bg-white border-2 border-slate-200 shadow-md inline-block my-2">
            <QRCodeSVG
              id="smartpay-qr-svg"
              value={qrPayload}
              size={180}
              level="H"
              includeMargin={true}
              imageSettings={{
                src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%232563eb'%3E%3Cpath d='M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z'/%3E%3C/svg%3E",
                x: undefined,
                y: undefined,
                height: 32,
                width: 32,
                excavate: true,
              }}
            />
          </div>

          <div className="text-[11px] text-slate-600 mt-2">
            Scan with SmartPay QR Scanner to pay {user?.name?.split(' ')[0]}
          </div>

          <div className="w-full mt-3 text-left">
            <label htmlFor="qr-request-amount" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Optional Preset Amount (₹)
            </label>
            <input
              id="qr-request-amount"
              type="number"
              min="1"
              max="100000"
              step="any"
              value={requestAmount}
              onChange={(e) => setRequestAmount(e.target.value)}
              placeholder="Leave blank for any amount"
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex gap-2 mt-4 w-full">
            <button
              type="button"
              onClick={handleDownloadQR}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download QR</span>
            </button>
            <button
              type="button"
              onClick={handleCopyQrPayload}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors"
            >
              {copiedPayload ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copiedPayload ? 'Copied QR!' : 'Copy QR'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied!' : 'Copy ID'}</span>
            </button>
          </div>

          {/* Linked Bank Footnote */}
          <div className="mt-5 pt-4 border-t border-slate-100 w-full text-left text-[11px] text-slate-500 flex justify-between">
            <span>Primary Deposit Account:</span>
            <strong className="text-slate-700">{user?.account?.bank_name}</strong>
          </div>
        </div>

      </div>

    </div>
  );
}
