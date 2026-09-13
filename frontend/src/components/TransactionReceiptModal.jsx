import React, { useState, useRef } from 'react';
import { 
  CheckCircle2, XCircle, Clock, Download, Printer, 
  Share2, Star, Check, Copy, ArrowDownLeft, ArrowUpRight, X 
} from 'lucide-react';
import html2canvas from 'html2canvas';
import api from '../services/api';

export default function TransactionReceiptModal({ transaction, onClose, onFeedbackSubmitted }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const receiptRef = useRef(null);

  if (!transaction) return null;

  const isSuccess = transaction.status === 'SUCCESS';
  const isSend = transaction.flow_direction === 'SEND' || transaction.sender_name === undefined;

  const handleCopyRef = () => {
    navigator.clipboard.writeText(transaction.txn_reference);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async () => {
    if (receiptRef.current) {
      try {
        const canvas = await html2canvas(receiptRef.current, { scale: 2 });
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `SmartPay_Receipt_${transaction.txn_reference}.png`;
        link.href = dataUrl;
        link.click();
      } catch (err) {
        console.error('Failed to export receipt image:', err);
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
    try {
      await api.post(`/transactions/${transaction.transaction_id}/feedback`, {
        rating,
        comment
      });
      setFeedbackSuccess(true);
      if (onFeedbackSubmitted) onFeedbackSubmitted();
    } catch (err) {
      console.error('Feedback error:', err);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Printable & Exportable Receipt Container */}
        <div ref={receiptRef} className="p-6 sm:p-8 bg-white">
          
          {/* Status Icon & Header */}
          <div className="text-center pt-2 pb-5 border-b border-dashed border-slate-200">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 mb-3 ring-8 ring-emerald-50/50">
              {isSuccess ? (
                <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
              ) : (
                <XCircle className="w-10 h-10 text-rose-600 stroke-[2.5]" />
              )}
            </div>

            <h3 className="text-base font-bold text-slate-800 uppercase tracking-wider">
              {isSuccess ? 'Payment Successful' : 'Payment Failed'}
            </h3>

            <div className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2">
              ₹{parseFloat(transaction.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>

            {transaction.description && (
              <p className="text-xs text-slate-500 mt-1 italic">
                "{transaction.description}"
              </p>
            )}
          </div>

          {/* Transaction Metadata Grid */}
          <div className="py-5 space-y-3.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-medium">From</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.sender_name || transaction.sender?.name || 'You'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-medium">To</span>
              <span className="font-bold text-slate-900 text-right">
                {transaction.receiver_name || transaction.receiver?.name}
                <div className="text-[11px] text-slate-600 font-normal">
                  {transaction.receiver_upi || transaction.receiver?.upi_id}
                </div>
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-medium">Category</span>
              <span className="px-2.5 py-0.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                {transaction.category}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-medium">Transaction ID</span>
              <div className="flex items-center gap-1.5 font-mono text-slate-700 font-semibold">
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
              <span className="text-slate-600 font-medium">Date & Time</span>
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
              <span className="text-slate-600 font-medium">Payment Mode</span>
              <span className="font-semibold text-slate-800">SmartPay Demo UPI</span>
            </div>
          </div>

          {/* Educational Watermark */}
          <div className="pt-4 border-t border-slate-100 text-center">
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-600">
              SmartPay Educational Simulator
            </div>
            <div className="text-[9px] text-slate-600">
              ACID Compliant Simulated Ledger Transaction
            </div>
          </div>
        </div>

        {/* Action Buttons: Print & Download */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>

        {/* Rating & Feedback Form */}
        <div className="px-6 py-4 bg-white border-t border-slate-100">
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
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Optional comment (e.g., Quick and seamless)"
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
              )}
            </form>
          )}
        </div>

      </div>
    </div>
  );
}
