import React, { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  PiggyBank, Plus, Lock, Unlock, Trash2, ArrowUpRight,
  ArrowDownLeft, Target, Calendar, CheckCircle2, AlertCircle,
  RefreshCw, X, Sparkles, ShieldCheck
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useEscapeKey from '../hooks/useEscapeKey';
import ConfirmModal from '../components/ConfirmModal';
import { playCashbackChime, playSuccessChime } from '../utils/audioChimes';

export default function Vault() {
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [overview, setOverview] = useState({
    available_balance: 0,
    total_saved: 0,
    goals_count: 0,
    completed_count: 0,
    goals: [],
    history: []
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Create Goal Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [creatingGoal, setCreatingGoal] = useState(false);
  const [createError, setCreateError] = useState('');

  // Deposit / Withdraw Modal
  const [transferState, setTransferState] = useState({
    isOpen: false,
    mode: 'DEPOSIT', // 'DEPOSIT' | 'WITHDRAW'
    goal: null
  });
  const [transferAmount, setTransferAmount] = useState('');
  const [transferError, setTransferError] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Safe Delete Goal Confirm Modal
  const [goalToDelete, setGoalToDelete] = useState(null);
  const [deletingGoal, setDeletingGoal] = useState(false);

  useEscapeKey(showCreateModal && !creatingGoal, () => setShowCreateModal(false));
  useEscapeKey(transferState.isOpen && !transferring, () =>
    setTransferState({ isOpen: false, mode: 'DEPOSIT', goal: null })
  );

  const fetchVault = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get('/vault');
      if (res.success && res.data) {
        setOverview(res.data);
      }
    } catch {
      const friendly = 'Unable to load SmartPay Vault right now. Please try again.';
      setErrorMsg(friendly);
      toast?.error(friendly);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchVault();
  }, [fetchVault]);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    setCreateError('');

    const cleanName = goalName.trim();
    const numTarget = parseFloat(targetAmount);

    if (!cleanName) {
      setCreateError('Please enter a goal name (e.g., Buy Headphones).');
      return;
    }
    if (Number.isNaN(numTarget) || numTarget <= 0) {
      setCreateError('Target amount must be greater than ₹0.');
      return;
    }

    setCreatingGoal(true);
    try {
      const res = await api.post('/vault/goals', {
        goal_name: cleanName,
        target_amount: numTarget,
        target_date: targetDate || null
      });
      if (res.success) {
        toast?.success(`Goal "${cleanName}" created!`);
        setShowCreateModal(false);
        setGoalName('');
        setTargetAmount('');
        setTargetDate('');
        await fetchVault();
      }
    } catch (err) {
      setCreateError(err.message || 'Unable to create savings goal.');
    } finally {
      setCreatingGoal(false);
    }
  };

  const openTransferModal = (mode, goal) => {
    setTransferError('');
    setTransferAmount(
      mode === 'WITHDRAW' ? String(goal.saved_amount || '') : ''
    );
    setTransferState({ isOpen: true, mode, goal });
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!transferState.goal) return;
    setTransferError('');

    const numAmt = parseFloat(transferAmount);
    if (Number.isNaN(numAmt) || numAmt <= 0) {
      setTransferError('Please enter an amount greater than ₹0.');
      return;
    }

    if (transferState.mode === 'DEPOSIT' && numAmt > overview.available_balance) {
      setTransferError(
        `Insufficient available balance (₹${overview.available_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}).`
      );
      return;
    }

    if (transferState.mode === 'WITHDRAW' && numAmt > transferState.goal.saved_amount) {
      setTransferError(
        `You can unlock up to ₹${transferState.goal.saved_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} from this goal.`
      );
      return;
    }

    setTransferring(true);
    try {
      const endpoint =
        transferState.mode === 'DEPOSIT'
          ? `/vault/goals/${transferState.goal.goal_id}/deposit`
          : `/vault/goals/${transferState.goal.goal_id}/withdraw`;

      const res = await api.post(endpoint, { amount: numAmt });
      if (res.success) {
        if (transferState.mode === 'DEPOSIT' && res.data?.goal_completed) {
          playCashbackChime();
          try {
            confetti({
              particleCount: 90,
              spread: 75,
              origin: { y: 0.6 },
              colors: ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6']
            });
          } catch {
            // ignore headless canvas restrictions
          }
          toast?.success(`Goal achieved! "${transferState.goal.goal_name}" reached 100%!`);
        } else {
          playSuccessChime();
          toast?.success(res.message || 'Vault updated successfully!');
        }

        setTransferState({ isOpen: false, mode: 'DEPOSIT', goal: null });
        await Promise.all([refreshUser(), fetchVault()]);
      }
    } catch (err) {
      setTransferError(err.message || 'Vault transfer failed. Please try again.');
    } finally {
      setTransferring(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!goalToDelete) return;
    setDeletingGoal(true);
    try {
      const res = await api.delete(`/vault/goals/${goalToDelete.goal_id}`);
      if (res.success) {
        toast?.success(res.message || 'Goal deleted.');
        setGoalToDelete(null);
        await fetchVault();
      }
    } catch (err) {
      toast?.error(err.message || 'Cannot delete this goal.');
    } finally {
      setDeletingGoal(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-2 space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white p-6 sm:p-8 shadow-xl shadow-blue-900/15">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-blue-200 text-[11px] font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>SmartPay Vault</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Save Today. Achieve Tomorrow.
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-1 max-w-xl">
              Lock simulated funds away from everyday payments toward personal milestones. Unlock anytime back to your SmartPay balance.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 text-xs sm:text-sm font-bold shadow-lg transition-all flex-shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Create Savings Goal</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Locked in Vault</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              ₹{overview.total_saved.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 block">Protected from regular payments</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Available Balance</span>
            <div className="text-2xl font-black text-emerald-700 mt-1">
              ₹{overview.available_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 block">Ready to transfer into Vault</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <PiggyBank className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Goals Achieved</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {overview.completed_count} / {overview.goals_count}
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 block">Active & completed milestones</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Target className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchVault}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Savings Goals Grid */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Your Savings Goals</h2>
            <p className="text-xs text-slate-500">Track progress and lock or unlock simulated savings</p>
          </div>
          <button
            type="button"
            onClick={fetchVault}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Refresh Vault"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : overview.goals.length === 0 ? (
          <div className="text-center py-12 px-4 space-y-3 bg-slate-50/60 rounded-2xl border border-dashed border-slate-200">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <PiggyBank className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">No Savings Goals Yet</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Start with a goal like &ldquo;Buy Headphones — ₹5,000&rdquo; and move simulated funds safely into your Vault.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Goal</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {overview.goals.map((goal) => {
              const isAchieved = goal.saved_amount >= goal.target_amount;
              return (
                <div
                  key={goal.goal_id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4 ${
                    isAchieved
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-extrabold text-slate-900">{goal.goal_name}</h3>
                        {isAchieved && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Goal Achieved
                          </span>
                        )}
                      </div>
                      {goal.target_date && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                          <Calendar className="w-3 h-3" />
                          <span>Target: {goal.target_date}</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (goal.saved_amount > 0) {
                          toast?.warning('Unlock and withdraw all locked savings before deleting this goal.');
                          return;
                        }
                        setGoalToDelete(goal);
                      }}
                      aria-label={`Delete goal ${goal.goal_name}`}
                      className={`p-1.5 rounded-xl transition-colors ${
                        goal.saved_amount > 0
                          ? 'text-slate-300 hover:text-amber-600 hover:bg-amber-50'
                          : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                      }`}
                      title={goal.saved_amount > 0 ? 'Withdraw savings first to delete' : 'Delete Goal'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Progress & Numbers */}
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-black text-slate-900 text-base">
                        ₹{goal.saved_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        <span className="text-[11px] font-semibold text-slate-500 ml-1">
                          / ₹{goal.target_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </span>
                      <span className="font-extrabold text-blue-700">{goal.progress_percent}%</span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isAchieved ? 'bg-emerald-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${goal.progress_percent}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Saved: ₹{goal.saved_amount.toLocaleString('en-IN')}</span>
                      <span>
                        {goal.remaining_amount > 0
                          ? `Remaining: ₹${goal.remaining_amount.toLocaleString('en-IN')}`
                          : 'Target reached!'}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openTransferModal('DEPOSIT', goal)}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Add Savings</span>
                    </button>

                    <button
                      type="button"
                      disabled={goal.saved_amount <= 0}
                      onClick={() => openTransferModal('WITHDRAW', goal)}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Withdraw</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Vault Activity Ledger */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Vault Activity Log</h2>
            <p className="text-xs text-slate-500">ACID-recorded deposits and withdrawals</p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            Row-Locked Ledger
          </span>
        </div>

        {overview.history.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No Vault transfers recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {overview.history.map((item) => {
              const isDeposit = item.txn_type === 'DEPOSIT';
              return (
                <div key={item.vault_txn_id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isDeposit ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {isDeposit ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {isDeposit ? 'Moved to Vault' : 'Unlocked to Wallet'} • {item.goal_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(item.created_at).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-xs font-black ${isDeposit ? 'text-blue-700' : 'text-emerald-600'}`}>
                      {isDeposit ? '+' : '-'}₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Goal Saved: ₹{item.goal_saved_after.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Goal Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-create-modal-title"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-7 animate-modal-in"
          >
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              disabled={creatingGoal}
              aria-label="Close create goal modal"
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center pb-4 border-b border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-2">
                <Target className="w-6 h-6" />
              </div>
              <h3 id="vault-create-modal-title" className="text-base font-bold text-slate-900">
                Create SmartPay Vault Goal
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Save Today. Achieve Tomorrow.</p>
            </div>

            {createError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateGoal} className="space-y-4 mt-4">
              <div>
                <label htmlFor="vault-goal-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Goal Name
                </label>
                <input
                  id="vault-goal-name"
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="e.g. Buy Headphones"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vault-target-amount" className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Amount (₹)
                  </label>
                  <input
                    id="vault-target-amount"
                    type="number"
                    min="1"
                    step="any"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="5000"
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="vault-target-date" className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Date (Optional)
                  </label>
                  <input
                    id="vault-target-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingGoal}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-50"
              >
                {creatingGoal ? 'Creating Goal...' : 'Create Savings Goal'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Deposit / Withdraw Modal */}
      {transferState.isOpen && transferState.goal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-transfer-modal-title"
            className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 animate-modal-in"
          >
            <button
              type="button"
              onClick={() => setTransferState({ isOpen: false, mode: 'DEPOSIT', goal: null })}
              disabled={transferring}
              aria-label="Close vault transfer modal"
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center pb-4 border-b border-slate-100">
              <h3 id="vault-transfer-modal-title" className="text-base font-bold text-slate-900">
                {transferState.mode === 'DEPOSIT' ? 'Add Savings to Vault' : 'Unlock Vault Savings'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{transferState.goal.goal_name}</p>
            </div>

            {transferError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {transferError}
              </div>
            )}

            <form onSubmit={handleTransferSubmit} className="space-y-4 mt-4">
              <div>
                <label htmlFor="vault-transfer-amount" className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (₹)
                </label>
                <input
                  id="vault-transfer-amount"
                  type="number"
                  min="1"
                  step="any"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="500"
                  className="w-full px-3.5 py-2.5 text-base font-black rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  required
                />
                <div className="text-[11px] text-slate-500 mt-1">
                  {transferState.mode === 'DEPOSIT'
                    ? `Available wallet balance: ₹${overview.available_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                    : `Locked in this goal: ₹${transferState.goal.saved_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                </div>
              </div>

              <div className="flex gap-2">
                {(transferState.mode === 'DEPOSIT' ? ['500', '1000', '2000'] : [String(transferState.goal.saved_amount)]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTransferAmount(preset)}
                      className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                    >
                      {transferState.mode === 'WITHDRAW' ? 'Withdraw All' : `+₹${preset}`}
                    </button>
                  )
                )}
              </div>

              <button
                type="submit"
                disabled={transferring}
                className={`w-full py-2.5 px-4 rounded-xl text-white text-xs font-bold shadow-md disabled:opacity-50 ${
                  transferState.mode === 'DEPOSIT'
                    ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                }`}
              >
                {transferring
                  ? 'Processing...'
                  : transferState.mode === 'DEPOSIT'
                  ? 'Lock in Vault'
                  : 'Unlock to Available Balance'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!goalToDelete}
        title="Delete Savings Goal"
        message={goalToDelete ? `Delete empty goal "${goalToDelete.goal_name}"?` : ''}
        confirmLabel="Delete Goal"
        isProcessing={deletingGoal}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deletingGoal) setGoalToDelete(null);
        }}
      />
    </div>
  );
}
