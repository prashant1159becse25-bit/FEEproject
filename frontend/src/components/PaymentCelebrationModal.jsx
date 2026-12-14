import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { X, Download, RefreshCw, AlertCircle, Gift, Sparkles } from 'lucide-react';
import { playSuccessChime, playErrorChime } from '../utils/audioChimes';
import useEscapeKey from '../hooks/useEscapeKey';

const PROCESSING_STAGES = [
  'Connecting to SmartPay Federal Bank...',
  'Verifying 4-digit UPI PIN...',
  'Acquiring MySQL ACID Row Locks...',
  'Committing Ledger Transfer...'
];

export default function PaymentCelebrationModal({ 
  isOpen, 
  status, // 'PROCESSING' | 'SUCCESS' | 'FAILED'
  amount, 
  recipientName, 
  recipientUpi, 
  category, 
  txnReference, 
  errorMessage, 
  reward,
  onOpenReward,
  onClose, 
  onViewReceipt, 
  onRetry 
}) {
  const [processingStage, setProcessingStage] = useState(0);
  const onOpenRewardRef = useRef(onOpenReward);

  useEffect(() => {
    onOpenRewardRef.current = onOpenReward;
  }, [onOpenReward]);

  const stages = PROCESSING_STAGES;

  useEffect(() => {
    if (!isOpen) return;

    if (status === 'PROCESSING') {
      setProcessingStage(0);
      const interval = setInterval(() => {
        setProcessingStage(prev => (prev < PROCESSING_STAGES.length - 1 ? prev + 1 : prev));
      }, 400);
      return () => clearInterval(interval);
    }

    if (status === 'SUCCESS') {
      // 1. Play Google Pay synthesized audio chime
      playSuccessChime();

      // 2. Fire celebratory confetti
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899']
        });
      } catch {
        // Confetti canvas fallback ignored in headless/restricted environments
      }

      // 3. Auto-open scratch card after celebratory animation (2.2 seconds)
      let timer;
      if (reward && onOpenRewardRef.current) {
        timer = setTimeout(() => {
          onOpenRewardRef.current?.(reward);
        }, 2200);
      }
      return () => {
        if (timer) clearTimeout(timer);
      };
    }

    if (status === 'FAILED') {
      playErrorChime();
    }
  }, [isOpen, status, reward]);

  useEscapeKey(isOpen && status !== 'PROCESSING', onClose);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 transition-all">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          status === 'PROCESSING'
            ? 'Processing payment'
            : status === 'SUCCESS'
            ? 'Payment successful'
            : 'Payment declined'
        }
        className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-center animate-pop-in"
      >
        
        {/* ======================================================== */}
        {/* 1. PROCESSING STATE (Google Pay Bank Connection Screen) */}
        {/* ======================================================== */}
        {status === 'PROCESSING' && (
          <div className="p-8 space-y-6">
            <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
              {/* Pulsing Ripple Rings */}
              <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
              <div className="absolute inset-2 rounded-full bg-blue-600/20 animate-pulse" />
              <div className="relative w-16 h-16 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30">
                <RefreshCw className="w-8 h-8 animate-spin" />
              </div>
            </div>

            <div>
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                ₹{parseFloat(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <p className="text-xs font-semibold text-slate-500 mt-1">
                Paying to <strong>{recipientName}</strong>
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100">
              <div className="text-xs font-bold text-blue-700">
                {stages[processingStage]}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Executing ACID atomic transfer
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 2. SUCCESS STATE (The Iconic Google Pay Green Tick)      */}
        {/* ======================================================== */}
        {status === 'SUCCESS' && (
          <div className="p-7 sm:p-8 space-y-5">
            
            {/* Animated SVG Checkmark */}
            <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
              <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="#10b981"
                  className="animate-pop-in"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="#ffffff"
                  strokeWidth="3"
                  fill="transparent"
                  className="animate-checkmark-circle"
                />
              </svg>

              {/* Hand-drawn Tick Path */}
              <svg
                className="absolute w-12 h-12 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" className="animate-checkmark-check" />
              </svg>
            </div>

            {/* Amount & Recipient */}
            <div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                ₹{parseFloat(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs font-bold text-emerald-600 mt-1 flex items-center justify-center gap-1">
                <span>Paid to {recipientName}</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full font-bold">✓</span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                {recipientUpi}
              </div>
            </div>

            {/* Scratch Card Reward Card if won (Front & Center) */}
            {reward && (
              <div
                onClick={() => onOpenReward && onOpenReward(reward)}
                className="cursor-pointer group p-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white shadow-xl shadow-amber-500/25 flex items-center justify-between border-2 border-yellow-300 transform hover:scale-[1.02] transition-all animate-bounce"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-yellow-200">
                    <Gift className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <div>
                    <div className="text-xs font-black tracking-wide flex items-center gap-1">
                      <span>YOU WON A SCRATCH CARD!</span>
                      <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                    </div>
                    <div className="text-[10px] text-amber-100 font-medium">Tap to scratch and claim cashback</div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-black uppercase tracking-wider shadow-sm">
                  Scratch
                </div>
              </div>
            )}

            {/* Transaction Reference & Timestamp Box */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID:</span>
                <span className="font-mono font-bold text-slate-800">{txnReference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Category:</span>
                <span className="font-semibold text-blue-600">{category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Time:</span>
                <span className="font-medium text-slate-700">
                  {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                onClick={onViewReceipt}
                className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>View & Download Receipt Slip</span>
              </button>

              <button
                onClick={() => {
                  if (reward && onOpenReward) {
                    onOpenReward(reward);
                  } else {
                    onClose();
                  }
                }}
                className="w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Done
              </button>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* 3. FAILED STATE (Animated Red Alert & Error Sound)       */}
        {/* ======================================================== */}
        {status === 'FAILED' && (
          <div className="p-7 sm:p-8 space-y-5">
            
            <div className="relative mx-auto w-20 h-20 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center animate-pop-in shadow-inner">
              <X className="w-10 h-10 stroke-[3]" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Payment Declined</h3>
              <p className="text-xs text-rose-600 font-semibold mt-1 px-2">
                {errorMessage || 'Transaction could not be completed.'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 text-left space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Account Protection Guarantee</span>
              </div>
              <div className="text-[11px] text-rose-700">
                No money was deducted from your account. The transaction was automatically rolled back in MySQL.
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={onRetry}
                className="w-full py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all"
              >
                Try Again with Correct PIN
              </button>

              <button
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Cancel
              </button>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
