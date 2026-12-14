import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  Search, AlertCircle, Shield, ArrowRight, Utensils, 
  ShoppingBag, Plane, FileText, Film, GraduationCap, 
  HeartPulse, MoreHorizontal, Lock, ArrowLeft 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import useDebounce from '../hooks/useDebounce';
import TransactionReceiptModal from '../components/TransactionReceiptModal';
import PaymentCelebrationModal from '../components/PaymentCelebrationModal';
import ScratchCardModal from '../components/ScratchCardModal';

const CATEGORIES = [
  { id: 'Food', label: 'Food & Dining', icon: Utensils, color: 'text-amber-600 bg-amber-50 border-amber-200' },
  { id: 'Shopping', label: 'Shopping', icon: ShoppingBag, color: 'text-purple-600 bg-purple-50 border-purple-200' },
  { id: 'Travel', label: 'Travel & Cab', icon: Plane, color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { id: 'Bills', label: 'Bills & Utilities', icon: FileText, color: 'text-rose-600 bg-rose-50 border-rose-200' },
  { id: 'Entertainment', label: 'Movies & Games', icon: Film, color: 'text-pink-600 bg-pink-50 border-pink-200' },
  { id: 'Education', label: 'Education', icon: GraduationCap, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
  { id: 'Healthcare', label: 'Healthcare', icon: HeartPulse, color: 'text-teal-600 bg-teal-50 border-teal-200' },
  { id: 'Other', label: 'Other', icon: MoreHorizontal, color: 'text-slate-600 bg-slate-50 border-slate-200' }
];

export default function SendMoney() {
  const { user, refreshUser, demoUsers } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Form states
  const [recipientQuery, setRecipientQuery] = useState(searchParams.get('receiver') || '');
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('');

  // UI flow states
  const [step, setStep] = useState(1); // 1: Select Recipient, 2: Amount & Category, 3: Confirmation / PIN, 4: Success
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completedTxn, setCompletedTxn] = useState(null);
  const [simulatedPin, setSimulatedPin] = useState('');
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showScratchModal, setShowScratchModal] = useState(false);

  // Google Pay Celebration Animation Modal state
  const [celebrationState, setCelebrationState] = useState({
    isOpen: false,
    status: 'PROCESSING', // 'PROCESSING' | 'SUCCESS' | 'FAILED'
    txnReference: '',
    errorMessage: '',
    reward: null
  });

  const quickAmounts = [100, 250, 500, 1000, 2000, 5000];
  const debouncedQuery = useDebounce(recipientQuery, 300);

  const lookupRecipient = useCallback(async (identifier) => {
    setIsSearching(true);
    setErrorMessage('');
    try {
      const res = await api.get(`/contacts/search?q=${encodeURIComponent(identifier)}`);
      if (res.success && res.data?.length > 0) {
        setSelectedRecipient(res.data[0]);
        setStep(2);
      } else {
        // Allow using directly as UPI ID
        setSelectedRecipient({
          name: identifier.split('@')[0],
          upi_id: identifier,
          phone: 'N/A'
        });
        setStep(2);
      }
    } catch {
      setErrorMessage('Could not find recipient.');
    } finally {
      setIsSearching(false);
    }
  }, []);

  // Auto-search if URL receiver param exists (e.g. from QR Scan-to-Pay)
  useEffect(() => {
    const paramReceiver = searchParams.get('receiver');
    const paramAmount = searchParams.get('amount');
    const paramNote = searchParams.get('note');

    if (paramAmount && parseFloat(paramAmount) > 0) {
      setAmount(paramAmount);
    }
    if (paramNote) {
      setDescription(paramNote);
    }
    if (paramReceiver) {
      setRecipientQuery(paramReceiver);
      lookupRecipient(paramReceiver);
    }
  }, [searchParams, lookupRecipient]);

  // Debounced recipient search with request cancellation to avoid race conditions
  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed || (selectedRecipient && selectedRecipient.upi_id === debouncedQuery)) {
      setSearchSuggestions([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    let isActive = true;

    async function searchContacts() {
      setIsSearching(true);
      try {
        const res = await api.get(`/contacts/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal
        });
        if (isActive && !controller.signal.aborted && res.success) {
          setSearchSuggestions(res.data || []);
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          return;
        }
      } finally {
        if (isActive && !controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }

    searchContacts();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [debouncedQuery, selectedRecipient]);

  // Recipient input change handler
  const handleQueryChange = (e) => {
    const val = e.target.value;
    setRecipientQuery(val);
    setSelectedRecipient(null);
    setErrorMessage('');

    if (!val.trim()) {
      setSearchSuggestions([]);
      setIsSearching(false);
    }
  };

  const handleSelectUser = (u) => {
    setSelectedRecipient(u);
    setRecipientQuery(u.upi_id);
    setSearchSuggestions([]);
    setErrorMessage('');
    setStep(2);
  };

  // Submit payment to backend ACID transaction with Google Pay animations
  const handleExecutePayment = async (e) => {
    if (e) e.preventDefault();
    
    if (!/^\d{4}$/.test(simulatedPin.trim())) {
      setErrorMessage('Please enter your 4-digit numeric UPI PIN (Default: 1234).');
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');

    // Open Google Pay Processing Overlay immediately
    setCelebrationState({
      isOpen: true,
      status: 'PROCESSING',
      txnReference: '',
      errorMessage: ''
    });

    const startTime = Date.now();

    try {
      const numAmount = parseFloat(amount);
      const res = await api.post('/transactions', {
        receiver: selectedRecipient.upi_id || recipientQuery,
        amount: numAmount,
        category,
        description,
        pin: simulatedPin.trim()
      });

      // Ensure at least 800ms of smooth bank authorization animation is experienced
      const elapsed = Date.now() - startTime;
      if (elapsed < 800) {
        await new Promise(r => setTimeout(r, 800 - elapsed));
      }

      if (res.success) {
        setCompletedTxn(res.data);
        await refreshUser(); // refresh balance immediately
        
        // Transition to Google Pay Celebratory Green Tick!
        setCelebrationState({
          isOpen: true,
          status: 'SUCCESS',
          txnReference: res.data.txn_reference,
          reward: res.data.reward || null,
          errorMessage: ''
        });
      }
    } catch (err) {
      const elapsed = Date.now() - startTime;
      if (elapsed < 600) {
        await new Promise(r => setTimeout(r, 600 - elapsed));
      }

      const msg = err.message || 'Payment execution failed.';
      setErrorMessage(msg);
      
      // Transition to Declined Red Shake state
      setCelebrationState({
        isOpen: true,
        status: 'FAILED',
        txnReference: '',
        errorMessage: msg
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-2">
      
      {/* Step Header Indicator */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => {
            if (step > 1 && step < 4) setStep(step - 1);
            else navigate('/');
          }}
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="text-base font-bold text-slate-900">
          {step === 1 && 'Choose Recipient'}
          {step === 2 && 'Enter Amount'}
          {step === 3 && 'Authorize Payment'}
          {step === 4 && 'Payment Result'}
        </h1>

        <div className="text-xs font-semibold text-slate-400">
          Step {step} of 3
        </div>
      </div>

      {/* Error Alert Box */}
      {errorMessage && (
        <div className="mb-5 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-3 animate-fade-in">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Payment Error</div>
            <div className="mt-0.5 font-normal">{errorMessage}</div>
          </div>
        </div>
      )}

      {/* STEP 1: Select Recipient */}
      {step === 1 && (
        <div className="space-y-5 bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Send to UPI ID, Phone, or Name
            </label>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={recipientQuery}
                onChange={handleQueryChange}
                placeholder="e.g. ayush@smartpay or 9876543211"
                className="w-full pl-10 pr-24 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-sm font-medium text-slate-900"
                autoFocus
              />
              <button
                type="button"
                onClick={() => lookupRecipient(recipientQuery)}
                disabled={!recipientQuery.trim() || isSearching}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-40"
              >
                {isSearching ? '...' : 'Proceed'}
              </button>
            </div>
          </div>

          {/* Search Dropdown / Suggestions */}
          {searchSuggestions.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
              {searchSuggestions.map((s) => (
                <button
                  key={s.user_id}
                  onClick={() => handleSelectUser(s)}
                  className="w-full text-left p-3 hover:bg-blue-50 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
                      {s.name.charAt(0)}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{s.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{s.upi_id}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {/* Quick SmartPay Recipients Grid */}
          <div className="pt-4 border-t border-slate-100">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Quick SmartPay Contacts (1-Click Selection)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {demoUsers
                .filter(u => u.upi !== user?.upi_id)
                .map((u) => (
                  <button
                    key={u.upi}
                    onClick={() => handleSelectUser({ name: u.name, upi_id: u.upi, phone: 'Verified SmartPay ID' })}
                    className="p-3 text-left rounded-2xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 transition-all flex items-center gap-3 group"
                  >
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
                      {u.name.charAt(0)}
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono truncate">
                        {u.upi}
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Enter Amount & Category */}
      {step === 2 && selectedRecipient && (
        <div className="space-y-6 bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm">
          
          {/* Recipient Badge Preview */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shadow-sm">
                {selectedRecipient.name.charAt(0)}
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <span>{selectedRecipient.name}</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full font-bold">
                    VERIFIED
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono">{selectedRecipient.upi_id}</div>
              </div>
            </div>

            <button
              onClick={() => setStep(1)}
              className="text-xs font-bold text-blue-600 hover:text-blue-700"
            >
              Change
            </button>
          </div>

          {/* Amount Input with Large Google Pay Style Typography */}
          <div className="text-center py-2">
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Payment Amount
            </label>
            <div className="inline-flex items-center justify-center text-4xl sm:text-5xl font-black text-slate-900 tracking-tight">
              <span className="text-slate-400 mr-1 text-3xl font-bold">₹</span>
              <input
                type="number"
                min="1"
                max="100000"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-48 sm:w-64 text-center focus:outline-none bg-transparent placeholder:text-slate-300 font-black"
                autoFocus
              />
            </div>

            <div className="text-[11px] text-slate-500 mt-2">
              Available Balance: <strong className="text-slate-700">₹{(user?.account?.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
            </div>

            {/* Quick Amount Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              {quickAmounts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setAmount(q.toString())}
                  className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                >
                  +₹{q}
                </button>
              ))}
            </div>
          </div>

          {/* Category Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">
              Select Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-500/20 shadow-sm'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${cat.color}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {cat.id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description / Note */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Add a note (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Dinner share, books, groceries"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!amount || parseFloat(amount) <= 0) {
                setErrorMessage('Please enter a valid amount greater than zero.');
                return;
              }
              if (parseFloat(amount) > (user?.account?.balance || 0)) {
                setErrorMessage(`Insufficient balance. You only have ₹${user?.account?.balance || 0}.`);
                return;
              }
              setStep(3);
            }}
            className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
          >
            <span>Proceed to Confirm</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP 3: Confirm & Authorize Payment (PIN Step) */}
      {step === 3 && selectedRecipient && (
        <div className="space-y-6 bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm animate-fade-in">
          
          <div className="text-center pb-4 border-b border-slate-100">
            <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Shield className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Authorize Simulated Payment</h2>
            <p className="text-xs text-slate-500 mt-1">
              Transferring from <strong>{user?.account?.bank_name}</strong>
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Paying To:</span>
              <span className="font-bold text-slate-900">{selectedRecipient.name} ({selectedRecipient.upi_id})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Category:</span>
              <span className="font-semibold text-blue-700">{category}</span>
            </div>
            {description && (
              <div className="flex justify-between">
                <span className="text-slate-500">Note:</span>
                <span className="italic text-slate-700">"{description}"</span>
              </div>
            )}
            <div className="flex justify-between text-base font-black pt-2 border-t border-slate-200 text-slate-900">
              <span>Total Amount:</span>
              <span>₹{parseFloat(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          {/* Simulated UPI PIN Input */}
          <div className="space-y-2">
            <label className="block text-center text-xs font-bold uppercase tracking-wider text-slate-700">
              Enter 4-Digit UPI PIN (Mandatory)
            </label>
            <div className="flex items-center justify-center gap-3">
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={simulatedPin}
                onChange={(e) => {
                  setSimulatedPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setErrorMessage('');
                }}
                placeholder="••••"
                aria-label="4-digit UPI PIN"
                className="w-40 text-center text-2xl tracking-[0.4em] font-mono py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                autoFocus
                required
              />
            </div>

            <div className="flex items-center justify-center gap-2 pt-1">
              <span className="text-[11px] text-slate-500">Demo PIN: <strong>1234</strong></span>
              <button
                type="button"
                onClick={() => {
                  setSimulatedPin('1234');
                  setErrorMessage('');
                }}
                className="px-2.5 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold transition-colors"
              >
                Auto-fill 1234
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={isProcessing}
              className="flex-1 py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
            >
              Back
            </button>

            <button
              type="button"
              onClick={handleExecutePayment}
              disabled={isProcessing}
              className="flex-[2] py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <span className="animate-spin text-base">⟳</span>
                  <span>Processing ACID Transaction...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Confirm & Pay ₹{parseFloat(amount).toLocaleString('en-IN')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Payment Completed / Receipt */}
      {step === 4 && completedTxn && (
        <TransactionReceiptModal
          transaction={completedTxn}
          onClose={() => navigate('/')}
        />
      )}

      {/* Google Pay Celebration Animation Modal */}
      <PaymentCelebrationModal
        isOpen={celebrationState.isOpen}
        status={celebrationState.status}
        amount={amount}
        recipientName={selectedRecipient?.name}
        recipientUpi={selectedRecipient?.upi_id || recipientQuery}
        category={category}
        txnReference={celebrationState.txnReference}
        errorMessage={celebrationState.errorMessage}
        reward={celebrationState.reward}
        onOpenReward={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          setShowScratchModal(true);
        }}
        onClose={() => {
          const earnedReward = celebrationState.reward;
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          if (earnedReward) {
            setShowScratchModal(true);
          } else if (celebrationState.status === 'SUCCESS') {
            navigate('/');
          }
        }}
        onViewReceipt={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          setShowReceiptModal(true);
        }}
        onRetry={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          setStep(3);
        }}
      />

      {/* Transaction Receipt Modal (when user clicks 'View Full Receipt' from celebration modal) */}
      {showReceiptModal && completedTxn && (
        <TransactionReceiptModal
          transaction={completedTxn}
          onClose={() => navigate('/')}
        />
      )}

      {/* Digital Scratch Card Modal */}
      <ScratchCardModal
        isOpen={showScratchModal}
        onClose={() => {
          setShowScratchModal(false);
          navigate('/');
        }}
        initialRewardId={celebrationState.reward?.reward_id}
        onRewardClaimed={() => refreshUser()}
      />

    </div>
  );
}
