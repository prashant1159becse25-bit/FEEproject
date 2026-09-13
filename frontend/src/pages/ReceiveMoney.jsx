import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Copy, Check, Download, Share2, ArrowDownLeft, 
  Sparkles, CheckCircle2, ShieldCheck, RefreshCw, UserCheck 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import TransactionReceiptModal from '../components/TransactionReceiptModal';

export default function ReceiveMoney() {
  const { user, refreshUser, demoUsers } = useAuth();
  const [copied, setCopied] = useState(false);
  const [simulatedPayer, setSimulatedPayer] = useState(
    demoUsers.find(u => u.email !== user?.email)?.email || 'ayush@smartpay.demo'
  );
  const [simulatedAmount, setSimulatedAmount] = useState('750');
  const [simulatedCategory, setSimulatedCategory] = useState('Food');
  const [isSimulating, setIsSimulating] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState(null);
  const [successNotice, setSuccessNotice] = useState('');
  const qrRef = useRef(null);

  const qrPayload = `smartpay://pay?pa=${encodeURIComponent(user?.upi_id || '')}&pn=${encodeURIComponent(user?.name || '')}&cu=INR`;

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(user?.upi_id || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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

  // Simulate an incoming payment from another demo user
  const handleSimulateIncoming = async (e) => {
    e.preventDefault();
    setIsSimulating(true);
    setSuccessNotice('');

    try {
      // 1. Temporarily log in as the payer to obtain payer token
      const payerLogin = await api.post('/auth/login', {
        identifier: simulatedPayer,
        password: 'Demo@1234'
      });

      const payerToken = payerLogin.data.token;

      // 2. Execute payment from payer to current user using payer's token
      const rawRes = await fetch('/api/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${payerToken}`
        },
        body: JSON.stringify({
          receiver: user.upi_id,
          amount: parseFloat(simulatedAmount),
          category: simulatedCategory,
          description: 'Simulated Incoming Transfer for Viva',
          pin: '1234'
        })
      });

      const paymentResult = await rawRes.json();

      if (paymentResult.success) {
        setSuccessNotice(`Received ₹${parseFloat(simulatedAmount).toLocaleString('en-IN')} from ${paymentResult.data.sender.name}!`);
        await refreshUser(); // refresh receiver's balance in state
        setReceiptTxn({
          ...paymentResult.data,
          flow_direction: 'RECEIVE',
          sender_name: paymentResult.data.sender.name,
          receiver_name: user.name
        });
      } else {
        alert(paymentResult.message || 'Simulation failed');
      }
    } catch (err) {
      console.error('Incoming transfer simulation failed:', err);
      alert('Simulation error: ' + err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-2 space-y-6">
      
      <div className="text-center max-w-lg mx-auto">
        <h1 className="text-xl font-bold text-slate-900">Receive Money & QR Code</h1>
        <p className="text-xs text-slate-500 mt-1">
          Share your demo QR code or UPI ID to accept simulated payments.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        
        {/* Left: Dynamic QR Code Card */}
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
            Scan using any SmartPay camera simulator
          </div>

          <div className="flex gap-2.5 mt-5 w-full">
            <button
              onClick={handleDownloadQR}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download QR</span>
            </button>
            <button
              onClick={handleCopyUpi}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied!' : 'Copy UPI'}</span>
            </button>
          </div>

          {/* Linked Bank Footnote */}
          <div className="mt-5 pt-4 border-t border-slate-100 w-full text-left text-[11px] text-slate-500 flex justify-between">
            <span>Primary Deposit Account:</span>
            <strong className="text-slate-700">{user?.account?.bank_name}</strong>
          </div>
        </div>

        {/* Right: Interactive Incoming Payment Simulator (Crucial for Viva!) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900">
                Simulate Incoming Transfer
              </h2>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Test receiving money right now without opening a second browser window. 
              This calls the real backend ACID payment transaction with another demo user as sender.
            </p>

            {successNotice && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{successNotice}</span>
              </div>
            )}

            <form onSubmit={handleSimulateIncoming} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Payer (Demo User)
                </label>
                <select
                  value={simulatedPayer}
                  onChange={(e) => setSimulatedPayer(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-xs font-semibold text-slate-800"
                >
                  {demoUsers
                    .filter(u => u.email !== user?.email)
                    .map((u) => (
                      <option key={u.email} value={u.email}>
                        {u.name} ({u.upi})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Transfer Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50000"
                  value={simulatedAmount}
                  onChange={(e) => setSimulatedAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-sm font-bold text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={simulatedCategory}
                  onChange={(e) => setSimulatedCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-xs font-semibold text-slate-800"
                >
                  <option value="Food">Food & Dining</option>
                  <option value="Shopping">Shopping</option>
                  <option value="Travel">Travel & Cab</option>
                  <option value="Bills">Bills & Utilities</option>
                  <option value="Education">Education</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isSimulating}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSimulating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Executing MySQL Transaction...</span>
                  </>
                ) : (
                  <>
                    <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                    <span>Trigger Incoming ₹{parseFloat(simulatedAmount || 0).toLocaleString('en-IN')}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-6 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Updates sender & receiver MySQL rows with COMMIT / ROLLBACK</span>
          </div>
        </div>

      </div>

      {/* Transaction Receipt Modal */}
      {receiptTxn && (
        <TransactionReceiptModal
          transaction={receiptTxn}
          onClose={() => setReceiptTxn(null)}
        />
      )}

    </div>
  );
}
