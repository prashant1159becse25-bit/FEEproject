import React, { useEffect, useState } from 'react';
import { Building, X, AlertCircle, ShieldCheck, ArrowRight, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useEscapeKey from '../hooks/useEscapeKey';

const PRESET_BANKS = [
  'HDFC Bank',
  'State Bank of India',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'SmartPay Federal Bank',
  'Other Bank'
];

export default function AddBankModal({ isOpen, onClose, onBankAdded }) {
  const { user } = useAuth();
  const toast = useToast();

  const [selectedBank, setSelectedBank] = useState(PRESET_BANKS[0]);
  const [customBankName, setCustomBankName] = useState('');
  const [holderName, setHolderName] = useState(user?.name || '');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [setAsPrimary, setSetAsPrimary] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEscapeKey(isOpen && !submitting, onClose);

  useEffect(() => {
    if (isOpen) {
      setSelectedBank(PRESET_BANKS[0]);
      setCustomBankName('');
      setHolderName(user?.name || '');
      setAccountNumber('');
      setIfscCode('');
      setSetAsPrimary(false);
      setFieldErrors({});
      setSubmitError('');
    }
  }, [isOpen, user?.name]);

  if (!isOpen) return null;

  const clearError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validate = () => {
    const errs = {};
    const resolvedBank = selectedBank === 'Other Bank' ? customBankName.trim() : selectedBank;

    if (!resolvedBank) {
      errs.bankName = 'Please enter a simulated bank name.';
    }
    if (!holderName.trim()) {
      errs.holderName = 'Account holder name is required.';
    }
    if (!/^\d{9,18}$/.test(accountNumber.trim())) {
      errs.accountNumber = 'Enter a valid 9 to 18 digit simulated account number.';
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim().toUpperCase())) {
      errs.ifscCode = 'Enter a valid 11-character IFSC code (e.g. HDFC0000240).';
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    const bankName = selectedBank === 'Other Bank' ? customBankName.trim() : selectedBank;
    setSubmitting(true);
    try {
      const res = await api.post('/accounts', {
        bank_name: bankName,
        account_holder_name: holderName.trim(),
        account_number: accountNumber.trim(),
        ifsc_code: ifscCode.trim().toUpperCase(),
        is_primary: setAsPrimary
      });

      if (res.success) {
        toast?.success(`${bankName} linked to your SmartPay profile!`);
        if (onBankAdded) await onBankAdded(res.data);
        onClose();
      }
    } catch (err) {
      const msg = err.message || 'Unable to add simulated bank account.';
      setSubmitError(msg);
      toast?.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-bank-modal-title"
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-7 animate-modal-in"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close add bank modal"
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center pb-4 border-b border-slate-100">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mb-2">
            <Building className="w-6 h-6" />
          </div>
          <h3 id="add-bank-modal-title" className="text-lg font-bold text-slate-900">
            Add Simulated Bank Account
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Simulated banking profile only. Never enter real banking credentials.
          </p>
        </div>

        {submitError && (
          <div className="mt-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-4">
          <div>
            <label htmlFor="bank-select" className="block text-xs font-semibold text-slate-700 mb-1">
              Bank Name
            </label>
            <select
              id="bank-select"
              value={selectedBank}
              onChange={(e) => {
                setSelectedBank(e.target.value);
                clearError('bankName');
              }}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-medium text-slate-900"
            >
              {PRESET_BANKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {selectedBank === 'Other Bank' && (
            <div>
              <label htmlFor="custom-bank-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Enter Bank Name
              </label>
              <input
                id="custom-bank-name"
                type="text"
                value={customBankName}
                onChange={(e) => {
                  setCustomBankName(e.target.value);
                  clearError('bankName');
                }}
                placeholder="e.g. Punjab National Bank"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          )}
          {fieldErrors.bankName && (
            <p className="text-[11px] font-medium text-rose-600 -mt-2">{fieldErrors.bankName}</p>
          )}

          <div>
            <label htmlFor="bank-holder-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Account Holder Name
            </label>
            <input
              id="bank-holder-name"
              type="text"
              value={holderName}
              onChange={(e) => {
                setHolderName(e.target.value);
                clearError('holderName');
              }}
              placeholder="e.g. Prince Sharma"
              className={`w-full px-3.5 py-2.5 text-xs rounded-xl border focus:outline-none focus:ring-2 ${
                fieldErrors.holderName
                  ? 'border-rose-400 focus:ring-rose-500/30'
                  : 'border-slate-200 focus:ring-blue-500/30'
              }`}
            />
            {fieldErrors.holderName && (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.holderName}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bank-account-number" className="block text-xs font-semibold text-slate-700 mb-1">
                Simulated Account Number
              </label>
              <input
                id="bank-account-number"
                type="text"
                inputMode="numeric"
                maxLength={18}
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18));
                  clearError('accountNumber');
                }}
                placeholder="9 to 18 digits"
                className={`w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border focus:outline-none focus:ring-2 ${
                  fieldErrors.accountNumber
                    ? 'border-rose-400 focus:ring-rose-500/30'
                    : 'border-slate-200 focus:ring-blue-500/30'
                }`}
              />
              {fieldErrors.accountNumber && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.accountNumber}</p>
              )}
            </div>

            <div>
              <label htmlFor="bank-ifsc" className="block text-xs font-semibold text-slate-700 mb-1">
                IFSC Code
              </label>
              <input
                id="bank-ifsc"
                type="text"
                maxLength={11}
                value={ifscCode}
                onChange={(e) => {
                  setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11));
                  clearError('ifscCode');
                }}
                placeholder="HDFC0000240"
                className={`w-full px-3.5 py-2.5 text-xs font-mono uppercase rounded-xl border focus:outline-none focus:ring-2 ${
                  fieldErrors.ifscCode
                    ? 'border-rose-400 focus:ring-rose-500/30'
                    : 'border-slate-200 focus:ring-blue-500/30'
                }`}
              />
              {fieldErrors.ifscCode && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.ifscCode}</p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 font-medium pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={setAsPrimary}
              onChange={(e) => setSetAsPrimary(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Set as my primary SmartPay payment account</span>
          </label>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Simulated bank numbers are masked automatically in the UI.</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Linking Account...</span>
              </>
            ) : (
              <>
                <span>Link Simulated Bank</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
