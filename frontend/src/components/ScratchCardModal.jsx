import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { Gift, Sparkles, X, Check, Award, Zap, RefreshCw, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import useEscapeKey from '../hooks/useEscapeKey';
import { playCashbackChime } from '../utils/audioChimes';

export default function ScratchCardModal({ isOpen, onClose, initialRewardId, onRewardClaimed }) {
  const toast = useToast();
  const [rewards, setRewards] = useState([]);
  const [activeReward, setActiveReward] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [totalCashback, setTotalCashback] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const canvasRef = useRef(null);
  const isDrawing = useRef(false);

  useEscapeKey(isOpen && !claiming, onClose);

  const selectCard = useCallback((reward) => {
    setActiveReward(reward);
    setIsRevealed(reward.is_scratched);
    setErrorMsg('');
  }, []);

  const fetchRewards = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await api.get('/rewards');
      const payload = res.data?.rewards ? res.data : (res.data || res);
      const isSuccess = res.success !== undefined ? res.success : res.data?.success;

      if (isSuccess || Array.isArray(payload.rewards)) {
        const list = payload.rewards || [];
        setRewards(list);
        setTotalCashback(payload.total_cashback || 0);

        if (initialRewardId) {
          const match = list.find(r => r.reward_id === initialRewardId);
          if (match) {
            selectCard(match);
            return;
          }
        }

        // Pick first unscratched reward if available
        const firstUnscratched = list.find(r => !r.is_scratched);
        if (firstUnscratched) {
          selectCard(firstUnscratched);
        } else if (list.length > 0) {
          selectCard(list[0]);
        }
      }
    } catch {
      const friendly = 'Unable to load your scratch card rewards. Please try again.';
      setErrorMsg(friendly);
      toast?.error(friendly);
    } finally {
      setLoading(false);
    }
  }, [initialRewardId, selectCard, toast]);

  useEffect(() => {
    if (isOpen) {
      fetchRewards();
    }
  }, [isOpen, fetchRewards]);

  // Draw scratch card canvas when activeReward changes
  useEffect(() => {
    if (!activeReward || isRevealed) return;

    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const width = canvas.width;
      const height = canvas.height;

      // Draw metallic Google Pay gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#1d4ed8'); // royal blue
      grad.addColorStop(0.5, '#3b82f6'); // bright blue
      grad.addColorStop(1, '#1e40af'); // deep blue

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Draw decorative pattern dots
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      for (let i = 15; i < width; i += 25) {
        for (let j = 15; j < height; j += 25) {
          ctx.beginPath();
          ctx.arc(i, j, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw shiny overlay emblem
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ SMARTPAY REWARDS ✨', width / 2, height / 2 - 25);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '600 13px Inter, sans-serif';
      ctx.fillText('Scratch here with mouse or finger', width / 2, height / 2 + 5);

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.fillText('Simulated Reward: ₹1–₹5', width / 2, height / 2 + 35);
    }, 50);

    return () => clearTimeout(timer);
  }, [activeReward, isRevealed]);

  const handleScratch = (e) => {
    if (isRevealed || !activeReward || activeReward.is_scratched) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    // Check transparent pixels periodically
    checkScratchPercentage(ctx, canvas);
  };

  const checkScratchPercentage = (ctx, canvas) => {
    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = imageData.data;
      let transparentCount = 0;
      for (let i = 3; i < pixels.length; i += 16) {
        if (pixels[i] === 0) transparentCount++;
      }
      const totalSampled = pixels.length / 16;
      if (transparentCount / totalSampled > 0.35) {
        revealReward();
      }
    } catch {
      // In case of canvas security or bounding error
    }
  };

  const revealReward = async () => {
    if (isRevealed || claiming || !activeReward) return;
    setIsRevealed(true);

    // Audio chime
    playCashbackChime();

    // Confetti cannon
    try {
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#fbbf24']
      });
    } catch {
      // Confetti canvas fallback ignored in restricted environments
    }

    // If reward hasn't been claimed in backend yet, claim it
    if (!activeReward.is_scratched) {
      try {
        setClaiming(true);
        setErrorMsg('');
        const res = await api.post(`/rewards/${activeReward.reward_id}/scratch`);
        const payload = res.data?.reward_id ? res.data : (res.data || res);
        const isSuccess = res.success !== undefined ? res.success : res.data?.success;

        if (isSuccess || payload.new_balance !== undefined) {
          const creditedAmount = parseFloat(payload.amount ?? activeReward.amount ?? 0);
          // Update local state
          setActiveReward(prev => ({ ...prev, amount: creditedAmount, is_scratched: true }));
          setRewards(prev => prev.map(r => r.reward_id === activeReward.reward_id ? { ...r, amount: creditedAmount, is_scratched: true } : r));
          setTotalCashback(prev => prev + creditedAmount);
          toast?.success(`₹${creditedAmount.toFixed(0)} simulated cashback credited to your account!`);
          if (onRewardClaimed) onRewardClaimed(payload);
        }
      } catch (err) {
        const friendly = err.message || 'Could not claim cashback right now. Please try again.';
        setErrorMsg(friendly);
        setIsRevealed(false);
        toast?.error(friendly);
      } finally {
        setClaiming(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="scratch-modal-title"
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-center animate-pop-in"
      >
        
        {/* Top Header */}
        <div className="relative bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white p-5">
          <button
            type="button"
            onClick={onClose}
            disabled={claiming}
            aria-label="Close scratch card rewards"
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5 text-white" />
          </button>
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-sm mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Simulated SmartPay Rewards</span>
          </div>

          <h2 id="scratch-modal-title" className="text-xl font-black tracking-tight">SmartPay Scratch Card</h2>
          
          <div className="mt-3 flex items-center justify-center gap-2 text-xs font-medium text-blue-100">
            <span>Total Simulated Cashback:</span>
            <span className="font-extrabold text-amber-300 text-sm">
              ₹{totalCashback.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Card Content Area */}
        <div className="p-6 space-y-5 flex flex-col items-center">
          {errorMsg && (
            <div className="w-full p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2 text-left">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={fetchRewards}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex-shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-16 text-slate-400 flex flex-col items-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
              <span className="text-xs font-medium">Loading your rewards...</span>
            </div>
          ) : activeReward ? (
            <div className="space-y-4 flex flex-col items-center">
              
              {/* Scratchable Card Container */}
              <div className="relative w-64 h-64 rounded-3xl shadow-xl overflow-hidden border-4 border-amber-300/40 select-none cursor-pointer">
                
                {/* Underneath Reward Layer (Always present, revealed when scratched) */}
                <div className="absolute inset-0 bg-gradient-to-br from-amber-50 via-yellow-100 to-amber-200 flex flex-col items-center justify-center p-4 text-center">
                  <div className="w-16 h-16 rounded-full bg-amber-400 text-amber-900 flex items-center justify-center shadow-lg shadow-amber-400/30 mb-2">
                    <Award className="w-9 h-9 stroke-[2.2]" />
                  </div>

                  <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    Simulated Cashback Won
                  </div>

                  <div className="text-4xl font-black text-slate-900 tracking-tight my-1">
                    ₹{parseFloat(activeReward.amount || 0).toFixed(0)}
                  </div>

                  <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                    ✓ Credited to Simulated Account
                  </p>

                  <div className="text-[9px] text-amber-900/60 font-mono mt-2">
                    Simulated Reward (₹1–₹5) • ACID Ledger
                  </div>
                </div>

                {/* Top Canvas Scratch Foil Layer */}
                {!isRevealed && (
                  <canvas
                    ref={canvasRef}
                    width={256}
                    height={256}
                    className="absolute inset-0 z-10 touch-none cursor-crosshair"
                    onMouseDown={() => { isDrawing.current = true; }}
                    onMouseUp={() => { isDrawing.current = false; }}
                    onMouseLeave={() => { isDrawing.current = false; }}
                    onMouseMove={(e) => {
                      if (isDrawing.current) handleScratch(e);
                    }}
                    onTouchStart={() => { isDrawing.current = true; }}
                    onTouchEnd={() => { isDrawing.current = false; }}
                    onTouchMove={(e) => {
                      if (isDrawing.current) handleScratch(e);
                    }}
                  />
                )}
              </div>

              {/* Action Button */}
              {!isRevealed ? (
                <button
                  onClick={revealReward}
                  disabled={claiming}
                  className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  <span>Reveal Instantly</span>
                </button>
              ) : (
                <div className="w-full p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Reward Claimed Successfully!</span>
                </div>
              )}

              {/* Horizontal List of Other Scratch Cards if multiple */}
              {rewards.length > 1 && (
                <div className="w-full pt-3 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-600 text-left mb-2">
                    Your Reward Cards ({rewards.length})
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {rewards.map((r) => {
                      const isSelected = activeReward.reward_id === r.reward_id;
                      return (
                        <button
                          key={r.reward_id}
                          onClick={() => selectCard(r)}
                          className={`flex-shrink-0 w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center text-[10px] font-bold transition-all ${
                            isSelected
                              ? 'border-blue-600 ring-2 ring-blue-500/20 scale-105'
                              : 'border-slate-200 hover:border-slate-300'
                          } ${
                            r.is_scratched
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm'
                          }`}
                        >
                          {r.is_scratched ? (
                            <>
                              <span>₹{parseFloat(r.amount).toFixed(0)}</span>
                              <span className="text-[8px] text-emerald-600 font-semibold">Won</span>
                            </>
                          ) : (
                            <>
                              <Gift className="w-4 h-4 text-amber-300 mb-0.5" />
                              <span className="text-[9px]">Scratch</span>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          ) : (
            <div className="py-10 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                <Gift className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-700">No Scratch Cards Yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Send ₹1 or more to any friend or pay a bill to win simulated cashback up to ₹5 (₹1, ₹2, ₹3, or ₹5)!
                </p>
              </div>
            </div>
          )}

          {/* Bottom Done Button */}
          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
