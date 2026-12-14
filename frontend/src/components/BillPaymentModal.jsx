import React, { useState } from 'react';
import { 
  X, Zap, Smartphone, Wifi, Tv, Flame, GraduationCap, 
  Lock, AlertCircle, RefreshCw 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import useEscapeKey from '../hooks/useEscapeKey';

const BILL_CATEGORIES = [
  { 
    id: 'Electricity', 
    label: 'Electricity', 
    icon: Zap, 
    color: 'text-amber-500 bg-amber-50 border-amber-200',
    operators: ['Tata Power Delhi', 'BSES Rajdhani', 'Adani Electricity', 'Maharashtra State Electricity (MSEDCL)', 'UP Power Corp (UPPCL)'],
    sampleId: 'CA-902834710',
    defaultAmount: 850
  },
  { 
    id: 'Mobile', 
    label: 'Mobile Recharge', 
    icon: Smartphone, 
    color: 'text-blue-600 bg-blue-50 border-blue-200',
    operators: ['Jio 5G Prepaid', 'Airtel Unlimited', 'Vodafone Idea (Vi)', 'BSNL Mobile'],
    sampleId: '9876543210',
    defaultAmount: 299
  },
  { 
    id: 'Broadband', 
    label: 'Broadband & Wi-Fi', 
    icon: Wifi, 
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    operators: ['Airtel Xstream Fiber', 'JioFiber High-Speed', 'ACT Fibernet', 'Tata Play Fiber'],
    sampleId: 'BB-55421908',
    defaultAmount: 1179
  },
  { 
    id: 'DTH', 
    label: 'DTH / Cable TV', 
    icon: Tv, 
    color: 'text-purple-600 bg-purple-50 border-purple-200',
    operators: ['Tata Play (Tata Sky)', 'Airtel Digital TV', 'Dish TV India', 'Sun Direct'],
    sampleId: 'DTH-40192837',
    defaultAmount: 450
  },
  { 
    id: 'Gas', 
    label: 'Piped Gas & Water', 
    icon: Flame, 
    color: 'text-rose-600 bg-rose-50 border-rose-200',
    operators: ['Indraprastha Gas (IGL)', 'Mahanagar Gas (MGL)', 'Gujarat Gas Ltd', 'Delhi Jal Board'],
    sampleId: 'GAS-7728109',
    defaultAmount: 620
  },
  { 
    id: 'Education', 
    label: 'Education Fees', 
    icon: GraduationCap, 
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    operators: ['College Semester Tuition', 'Hostel & Mess Dues', 'Exam Registration Fee'],
    sampleId: 'STU-2026-099',
    defaultAmount: 2500
  }
];

export default function BillPaymentModal({ isOpen, onClose, onBillSuccess, initialCategory = 'Electricity' }) {
  const { user, refreshUser } = useAuth();
  
  const defaultCat = BILL_CATEGORIES.find(c => c.id === initialCategory) || BILL_CATEGORIES[0];
  const [selectedCategory, setSelectedCategory] = useState(defaultCat);
  const [operator, setOperator] = useState(defaultCat.operators[0]);
  const [consumerNumber, setConsumerNumber] = useState(defaultCat.sampleId);
  const [amount, setAmount] = useState(defaultCat.defaultAmount.toString());
  const [pin, setPin] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      const cat = BILL_CATEGORIES.find(c => c.id === initialCategory) || BILL_CATEGORIES[0];
      setSelectedCategory(cat);
      setOperator(cat.operators[0]);
      setConsumerNumber(cat.sampleId);
      setAmount(cat.defaultAmount.toString());
      setPin('');
      setErrorMessage('');
    }
  }, [isOpen, initialCategory]);

  useEscapeKey(isOpen && !isProcessing, onClose);

  if (!isOpen) return null;

  const handleCategorySelect = (cat) => {
    setSelectedCategory(cat);
    setOperator(cat.operators[0]);
    setConsumerNumber(cat.sampleId);
    setAmount(cat.defaultAmount.toString());
    setErrorMessage('');
  };

  const handlePayBill = async (e) => {
    e.preventDefault();

    if (!amount || parseFloat(amount) <= 0) {
      setErrorMessage('Please enter a valid bill amount.');
      return;
    }

    if (parseFloat(amount) > (user?.account?.balance || 0)) {
      setErrorMessage(`Insufficient balance. Available: ₹${user?.account?.balance || 0}.`);
      return;
    }

    if (!/^\d{4}$/.test(pin.trim())) {
      setErrorMessage('Please enter your 4-digit numeric UPI PIN (Default: 1234).');
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');

    try {
      const res = await api.post('/transactions', {
        receiver: 'bills@smartpay',
        amount: parseFloat(amount),
        category: 'Bills',
        description: `${selectedCategory.label} - ${operator} (${consumerNumber})`,
        pin: pin.trim()
      });

      if (res.success) {
        await refreshUser();
        onClose();
        if (onBillSuccess) {
          onBillSuccess(res.data);
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Bill payment execution failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 transition-all">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bill-modal-title"
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-modal-in"
      >
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 id="bill-modal-title" className="text-base font-bold text-slate-900">Pay Bills & Utilities</h3>
              <p className="text-xs text-slate-500">Instant settlements via SmartPay BillDesk</p>
            </div>
          </div>
          
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            aria-label="Close bill payment modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handlePayBill} className="p-5 sm:p-6 space-y-5">

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Category Chips Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Select Bill Category
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {BILL_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = selectedCategory.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategorySelect(cat)}
                    className={`p-2.5 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-500/20 shadow-sm'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${cat.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-bold truncate w-full">
                      {cat.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Provider / Operator Dropdown */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Biller / Service Provider
            </label>
            <select
              value={operator}
              onChange={(e) => setOperator(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900 bg-white font-medium"
            >
              {selectedCategory.operators.map((op) => (
                <option key={op} value={op}>{op}</option>
              ))}
            </select>
          </div>

          {/* 3. Consumer / Account Number */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Consumer / Account ID
              </label>
              <button
                type="button"
                onClick={() => setConsumerNumber(selectedCategory.sampleId)}
                className="text-[11px] text-blue-600 hover:underline font-semibold"
              >
                Use Demo ID
              </button>
            </div>
            <input
              type="text"
              value={consumerNumber}
              onChange={(e) => setConsumerNumber(e.target.value)}
              placeholder="e.g. CA Number, Mobile No, or Consumer ID"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900 font-mono"
              required
            />
          </div>

          {/* 4. Bill Amount & User Balance */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Bill Amount Due
              </label>
              <div className="flex items-center text-xl font-black text-slate-900 mt-0.5">
                <span className="text-slate-400 mr-1 text-base">₹</span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-28 bg-transparent font-black focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Wallet Balance</span>
              <div className="text-xs font-bold text-slate-700 mt-0.5">
                ₹{(user?.account?.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* 5. Simulated UPI PIN Entry */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Enter 4-Digit UPI PIN (Default: 1234)
              </label>
              <button
                type="button"
                onClick={() => setPin('1234')}
                className="px-2 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold transition-colors"
              >
                Auto-fill 1234
              </button>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                aria-label="4-digit UPI PIN"
                className="w-full pl-10 pr-4 py-2.5 text-center text-lg tracking-[0.4em] font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
                required
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isProcessing}
            className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Processing Utility Settlement...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                <span>Pay ₹{parseFloat(amount || 0).toLocaleString('en-IN')} Now</span>
              </>
            )}
          </button>

        </form>

      </div>
    </div>
  );
}
