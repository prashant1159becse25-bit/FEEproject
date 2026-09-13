import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  User, CreditCard, Building, Shield, Check, 
  Copy, LogOut, ArrowRightLeft, PlusCircle, RefreshCw 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Profile({ onOpenDeposit }) {
  const { user, logout, refreshUser, quickSwitch, demoUsers } = useAuth();
  const navigate = useNavigate();
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(user?.upi_id || '');
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleCopyAcc = () => {
    navigator.clipboard.writeText(user?.account?.account_number || '');
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshUser();
    setTimeout(() => setIsRefreshing(false), 500);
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
                {user?.role === 'admin' ? 'Administrator' : 'Verified User'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono mt-1">
              <span>{user?.upi_id}</span>
              <button onClick={handleCopyUpi} className="text-blue-600 hover:text-blue-700" title="Copy UPI">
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

      {/* Linked Bank Account Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Linked Primary Bank Account</h2>
              <p className="text-xs text-slate-500">Stored in MySQL `bank_accounts` table</p>
            </div>
          </div>

          <button
            onClick={onOpenDeposit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold border border-emerald-200 transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Demo Funds</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-2">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 font-medium">Bank Name</span>
            <div className="text-sm font-bold text-slate-900 mt-1">
              {user?.account?.bank_name}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 font-medium">Account Number</span>
            <div className="flex items-center gap-2 text-sm font-mono font-bold text-slate-900 mt-1">
              <span>{user?.account?.account_number}</span>
              <button onClick={handleCopyAcc} className="text-blue-600 hover:text-blue-700">
                {copiedAcc ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 font-medium">IFSC Code</span>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">
              {user?.account?.ifsc_code || 'SMPY0001001'}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100">
            <span className="text-emerald-700 font-medium">Verified Live Balance</span>
            <div className="text-base font-black text-emerald-900 mt-0.5">
              ₹{(user?.account?.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Switch Demo Account (Crucial for Demonstration!) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <ArrowRightLeft className="w-5 h-5 text-blue-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Switch Demo Account (1-Click)</h2>
            <p className="text-xs text-slate-500">
              Instantly test the simulator from the perspective of different users
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
          {demoUsers.map((u) => {
            const isCurrent = user?.email === u.email;
            return (
              <button
                key={u.email}
                onClick={() => !isCurrent && quickSwitch(u.email)}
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

    </div>
  );
}
