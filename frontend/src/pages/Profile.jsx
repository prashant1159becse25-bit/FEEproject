import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building, Check, Copy, LogOut, ArrowRightLeft, 
  RefreshCw, Trash2, Star, Plus, AlertCircle 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import AddBankModal from '../components/AddBankModal';
import ConfirmModal from '../components/ConfirmModal';

function maskAccountNumber(num = '') {
  const clean = String(num || '').trim();
  if (!clean) return '••••';
  const last4 = clean.slice(-4);
  return `•••• •••• ${last4}`;
}

export default function Profile() {
  const { user, logout, refreshUser, quickSwitch, demoUsers } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Bank accounts management state
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [accountsError, setAccountsError] = useState('');
  const [showAddBankModal, setShowAddBankModal] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [switchingPrimaryId, setSwitchingPrimaryId] = useState(null);

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    setAccountsError('');
    try {
      const res = await api.get('/accounts');
      if (res.success) {
        setAccounts(res.data || []);
      }
    } catch {
      setAccountsError('Unable to load linked bank accounts.');
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [user?.user_id, fetchAccounts]);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(user?.upi_id || '');
    setCopiedUpi(true);
    toast?.success('SmartPay ID copied!');
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([refreshUser(), fetchAccounts()]);
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const handleSetPrimary = async (accountId) => {
    setSwitchingPrimaryId(accountId);
    try {
      const res = await api.patch(`/accounts/${accountId}/primary`);
      if (res.success) {
        toast?.success(res.message || 'Primary bank account updated!');
        await Promise.all([refreshUser(), fetchAccounts()]);
      }
    } catch (err) {
      toast?.error(err.message || 'Failed to update primary bank account.');
    } finally {
      setSwitchingPrimaryId(null);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!accountToDelete) return;
    setIsDeletingAccount(true);
    try {
      const res = await api.delete(`/accounts/${accountToDelete.account_id}`);
      if (res.success) {
        toast?.success(res.message || 'Bank account removed safely.');
        setAccountToDelete(null);
        await fetchAccounts();
      }
    } catch (err) {
      toast?.error(err.message || 'Could not remove bank account.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-2 space-y-6">
      
      {/* Header Profile Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {user?.profile_image ? (
            <img
              src={user.profile_image}
              alt={user.name}
              className="w-16 h-16 rounded-full object-cover ring-4 ring-blue-50 shadow-md"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-2xl flex items-center justify-center shadow-md">
              {user?.name?.charAt(0) || 'U'}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{user?.name}</h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                {user?.role === 'admin' ? 'Administrator' : 'Verified SmartPay'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600 font-mono mt-1">
              <span>{user?.upi_id}</span>
              <button onClick={handleCopyUpi} className="text-blue-600 hover:text-blue-700" title="Copy SmartPay ID">
                {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {user?.email} • +91 {user?.phone}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Refresh Account Data"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Linked Primary Bank Account Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Linked Simulated Bank Accounts</h2>
              <p className="text-xs text-slate-500">Manage primary settlement account (masked numbers only)</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddBankModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Bank</span>
            </button>
          </div>
        </div>

        {/* Active Primary Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-1">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 font-medium">Primary Bank</span>
            <div className="text-sm font-bold text-slate-900 mt-1">
              {user?.account?.bank_name}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 font-medium">Account Number</span>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">
              {maskAccountNumber(user?.account?.account_number)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 font-medium">IFSC Code</span>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">
              {user?.account?.ifsc_code || 'SMPY0001001'}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100">
            <span className="text-emerald-700 font-medium">Available Balance</span>
            <div className="text-base font-black text-emerald-900 mt-0.5">
              ₹{(user?.account?.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* All Linked Bank Accounts List */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          {loadingAccounts ? (
            <div className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
          ) : accountsError ? (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>{accountsError}</span>
              </div>
              <button type="button" onClick={fetchAccounts} className="underline font-bold">
                Retry
              </button>
            </div>
          ) : (
            accounts.map((acc) => (
              <div
                key={acc.account_id}
                className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  acc.is_primary
                    ? 'border-blue-300 bg-blue-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{acc.bank_name}</span>
                    {acc.is_primary && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                        <Star className="w-2.5 h-2.5 fill-white" />
                        Primary
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {acc.account_holder_name} • {acc.masked_account_number} • IFSC {acc.ifsc_code}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xs font-black text-slate-900">
                    ₹{(acc.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>

                  {!acc.is_primary && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={switchingPrimaryId === acc.account_id}
                        onClick={() => handleSetPrimary(acc.account_id)}
                        className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition-colors disabled:opacity-50"
                      >
                        {switchingPrimaryId === acc.account_id ? 'Setting...' : 'Set Primary'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAccountToDelete(acc)}
                        aria-label={`Remove ${acc.bank_name}`}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Remove account"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Quick Switch SmartPay Account */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <ArrowRightLeft className="w-5 h-5 text-blue-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Switch SmartPay Account (1-Click)</h2>
            <p className="text-xs text-slate-500">
              Instantly switch identities to test transfers, splits, and vault workflows
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
          {demoUsers.map((u) => {
            const isCurrent = user?.upi_id === u.upi;
            return (
              <button
                key={u.upi}
                onClick={() => !isCurrent && quickSwitch(u.upi)}
                disabled={isCurrent}
                className={`p-3.5 text-left rounded-2xl border transition-all ${
                  isCurrent
                    ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20 shadow-sm cursor-default'
                    : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900">{u.name}</span>
                  {isCurrent ? (
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">Active</span>
                  ) : u.role === 'admin' ? (
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">Admin</span>
                  ) : null}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">{u.upi}</div>
                <div className="text-[10px] text-slate-400 mt-1">{u.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <AddBankModal
        isOpen={showAddBankModal}
        onClose={() => setShowAddBankModal(false)}
        onBankAdded={async () => {
          await Promise.all([refreshUser(), fetchAccounts()]);
        }}
      />

      <ConfirmModal
        isOpen={!!accountToDelete}
        title="Remove Simulated Bank Account"
        message={
          accountToDelete
            ? `Remove ${accountToDelete.bank_name} (${accountToDelete.masked_account_number}) from your SmartPay profile?`
            : ''
        }
        confirmLabel="Remove Account"
        isProcessing={isDeletingAccount}
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => {
          if (!isDeletingAccount) setAccountToDelete(null);
        }}
      />

    </div>
  );
}
