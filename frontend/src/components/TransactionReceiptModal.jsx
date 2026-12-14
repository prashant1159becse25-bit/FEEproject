import React, { useState, useRef, useEffect } from 'react';
import { 
  CheckCircle2, XCircle, Download, Printer, 
  Star, Check, Copy, X, ShieldCheck, RefreshCw, AlertCircle 
} from 'lucide-react';
import html2canvas from 'html2canvas';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import useEscapeKey from '../hooks/useEscapeKey';

export default function TransactionReceiptModal({ transaction, onClose, onFeedbackSubmitted }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const receiptRef = useRef(null);

  useEscapeKey(!!transaction && !isDownloading && !isSubmittingFeedback, onClose);

  useEffect(() => {
    if (!transaction) return;
    document.body.classList.add('receipt-modal-open');
    return () => {
      document.body.classList.remove('receipt-modal-open');
    };
  }, [transaction]);

  if (!transaction) return null;

  const isSuccess = transaction.status === 'SUCCESS';
  const utrNumber = `UTR${(transaction.txn_reference || '').replace(/[^0-9]/g, '').padEnd(12, '0').slice(0, 12) || '202610269482'}`;

  const handleCopyRef = () => {
    navigator.clipboard.writeText(transaction.txn_reference);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async () => {
    if (receiptRef.current) {
      try {
        setIsDownloading(true);
        const canvas = await html2canvas(receiptRef.current, { 
          scale: 3,
          useCORS: true,
          backgroundColor: '#ffffff'
        });
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `SmartPay_Receipt_${transaction.txn_reference}.png`;
        link.href = dataUrl;
        link.click();
      } catch (err) {
        console.error('Failed to export receipt image:', err);
      } finally {
        setIsDownloading(false);
      }
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (rating === 0) return;
    setIsSubmittingFeedback(true);
    setFeedbackError('');
    try {
      await api.post(`/transactions/${transaction.transaction_id}/feedback`, {
        rating,
        comment
      });
      setFeedbackSuccess(true);
      toast?.success('Thank you for rating this transaction!');
      if (onFeedbackSubmitted) onFeedbackSubmitted();
    } catch (err) {
      const friendly = err.message || 'Unable to submit feedback right now. Please try again.';
      setFeedbackError(friendly);
      toast?.error(friendly);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-transparent print:backdrop-blur-none print:p-0 print:block">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Transaction Receipt Details"
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-modal-in print:shadow-none print:border-0 print:rounded-none print:max-w-full print:overflow-visible"
      >
        
        {/* Header Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isDownloading}
          aria-label="Close transaction receipt"
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors print:hidden disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Printable & Exportable Receipt Container */}
        <div ref={receiptRef} id="printable-receipt" className="p-6 sm:p-8 bg-white">
          
          {/* Bank Brand Header on Slip */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 text-left">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-black flex items-center justify-center text-xs shadow-sm">
                S
              </div>
              <div>
                <div className="text-xs font-black text-slate-900 tracking-tight">SmartPay Federal Bank</div>
                <div className="text-[9px] text-slate-400 font-medium">Digital Instant Payment Slip</div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-md">
                {transaction.category || 'UPI'}
              </span>
            </div>
          </div>

          {/* Status Icon & Header */}
          <div className="text-center pt-4 pb-4 border-b border-dashed border-slate-200">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 mb-2 ring-8 ring-emerald-50/50">
              {isSuccess ? (
                <CheckCircle2 className="w-8 h-8 stroke-[2.5]" />
              ) : (
                <XCircle className="w-8 h-8 text-rose-600 stroke-[2.5]" />
              )}
            </div>

            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
              {isSuccess ? 'Payment Successful' : 'Payment Failed'}
            </h3>

            <div className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-1">
              ₹{parseFloat(transaction.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>

            {transaction.description && (
              <p className="text-xs text-slate-500 mt-1 italic font-medium">
                "{transaction.description}"
              </p>
            )}

            {/* Official Stamp */}
            <div className="mt-2.5 inline-flex items-center gap-1.5 py-1 px-3 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>ACID SETTLED & VERIFIED</span>
            </div>
          </div>

          {/* Transaction Metadata Grid */}
          <div className="py-4 space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">From</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.sender_name || transaction.sender?.name || 'You'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">To</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.receiver_name || transaction.receiver?.name}
                <div className="text-[10px] text-slate-500 font-normal">
                  {transaction.receiver_upi || transaction.receiver?.upi_id}
                </div>
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Transaction Reference</span>
              <div className="flex items-center gap-1.5 font-mono text-slate-800 font-bold">
                <span>{transaction.txn_reference}</span>
                <button 
                  onClick={handleCopyRef} 
                  className="p-1 hover:text-blue-600 transition-colors"
                  title="Copy Reference"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Bank UTR / Ref No</span>
              <span className="font-mono font-bold text-slate-700">
                {utrNumber}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Date & Time</span>
              <span className="font-semibold text-slate-800">
                {new Date(transaction.created_at).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Payment Protocol</span>
              <span className="font-semibold text-slate-800">SmartPay Instant UPI 2.0</span>
            </div>
          </div>

          {/* Educational Watermark */}
          <div className="pt-3 border-t border-slate-100 text-center">
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
              SmartPay Educational Simulator
            </div>
            <div className="text-[9px] text-slate-400">
              Row-Locked MySQL ACID Ledger Transfer
            </div>
          </div>
        </div>

        {/* Action Buttons: Print & Download */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 print:hidden">
          <button
            onClick={handleDownload}
            disabled={isDownloading}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm shadow-blue-500/20 disabled:opacity-50"
          >
            {isDownloading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Downloading...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download Slip</span>
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition-colors shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>

        {/* Rating & Feedback Form */}
        <div className="px-6 py-4 bg-white border-t border-slate-100 print:hidden">
          {feedbackSuccess ? (
            <div className="text-center py-2 text-xs font-semibold text-emerald-600 flex items-center justify-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Thank you for your feedback!</span>
            </div>
          ) : (
            <form onSubmit={handleSubmitFeedback} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700">Rate this transaction</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-0.5 text-amber-400 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          (hoverRating || rating) >= star 
                            ? 'fill-amber-400 text-amber-400' 
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {rating > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Optional comment (e.g., Fast & smooth)"
                      className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingFeedback}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
                    >
                      {isSubmittingFeedback ? '...' : 'Submit'}
                    </button>
                  </div>
                  {feedbackError && (
                    <div className="text-[11px] text-rose-600 font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{feedbackError}</span>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </div>

      </div>
    </div>
  );
}
