import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowUpRight, ArrowDownLeft, QrCode, Clock, Eye, EyeOff, 
  ChevronRight, Plus, RefreshCw, TrendingUp, 
  TrendingDown, ArrowRight, Zap, Smartphone, Wifi, Tv,
  Gift, Sparkles, Users, Download, AlertCircle 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import TransactionReceiptModal from '../components/TransactionReceiptModal';
import QRPayModal from '../components/QRPayModal';
import BillPaymentModal from '../components/BillPaymentModal';
import PaymentCelebrationModal from '../components/PaymentCelebrationModal';
import ScratchCardModal from '../components/ScratchCardModal';
import SplitBillModal from '../components/SplitBillModal';

const getContactColor = (name = '') => {
  const colors = [
    'from-blue-600 to-indigo-600 text-white',
    'from-emerald-600 to-teal-600 text-white',
    'from-purple-600 to-indigo-600 text-white',
    'from-amber-500 to-orange-600 text-white',
    'from-rose-500 to-pink-600 text-white',
    'from-cyan-600 to-blue-600 text-white'
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return colors[hash % colors.length];
};

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [showBalance, setShowBalance] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedTxn, setSelectedTxn] = useState(null);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);
  const [initialBillCategory, setInitialBillCategory] = useState('Electricity');
  const [showScratchModal, setShowScratchModal] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [initialRewardId, setInitialRewardId] = useState(null);
  const [rewardsSummary, setRewardsSummary] = useState({ total_cashback: 0, unscratched_count: 0 });
  const [celebrationState, setCelebrationState] = useState({
    isOpen: false,
    status: 'PROCESSING',
    txnReference: '',
    amount: 0,
    recipientName: '',
    recipientUpi: '',
    category: 'Bills',
    reward: null,
    transaction: null,
    errorMessage: ''
  });

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const [summaryRes, txnRes, contactsRes, rewardsRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/transactions?limit=6'),
        api.get('/contacts'),
        api.get('/rewards').catch(() => ({ success: false }))
      ]);

      if (summaryRes.success) setSummary(summaryRes.data);
      if (txnRes.success) setRecentTransactions(txnRes.data.transactions || []);
      if (contactsRes.success) setContacts(contactsRes.data || []);
      if (rewardsRes?.success) setRewardsSummary(rewardsRes.data);
    } catch {
      const friendly = 'Unable to load your latest dashboard data. Please try refreshing.';
      setErrorMsg(friendly);
      toast?.error(friendly);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchDashboardData();
  }, [user?.user_id, fetchDashboardData]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshUser();
    await fetchDashboardData();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      
      {/* 1. Google Pay Inspired Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 text-white p-6 sm:p-8 shadow-xl shadow-blue-500/10">
        
        {/* Background decorative circles */}
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
        <div className="absolute right-32 -bottom-16 w-48 h-48 rounded-full bg-blue-400/10 blur-xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-blue-100 text-xs sm:text-sm font-medium">
              <span>Welcome back,</span>
              <strong className="text-white font-semibold">{user?.name}</strong>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-200 border border-blue-400/20 font-bold">
                {user?.role === 'admin' ? 'ADMIN' : 'STUDENT DEMO'}
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-3">
              <div className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                {showBalance 
                  ? `₹${(user?.account?.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` 
                  : '••••••••'}
              </div>
              <button
                onClick={() => setShowBalance(!showBalance)}
                className="p-1.5 rounded-full text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
                title={showBalance ? 'Hide Balance' : 'Show Balance'}
              >
                {showBalance ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
              <button
                onClick={handleManualRefresh}
                className="p-1.5 rounded-full text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
                title="Refresh from MySQL"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="mt-2 flex items-center gap-3 text-xs text-blue-100/90 font-mono">
              <span>UPI: <strong>{user?.upi_id}</strong></span>
              <span>•</span>
              <span>{user?.account?.bank_name}</span>
            </div>
          </div>

          {/* Quick Actions Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate('/send')}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 text-sm font-bold shadow-lg shadow-black/10 transition-all hover:scale-105 active:scale-95"
            >
              <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
              <span>Send Money</span>
            </button>

            <button
              onClick={() => setShowSplitModal(true)}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/20 text-white text-sm font-semibold backdrop-blur-sm border border-white/10 transition-all hover:scale-105"
            >
              <Users className="w-4 h-4" />
              <span>Split Bill</span>
            </button>

            <button
              onClick={() => {
                setInitialRewardId(null);
                setShowScratchModal(true);
              }}
              className="relative flex items-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 text-sm font-extrabold shadow-lg shadow-amber-400/20 transition-all hover:scale-105"
            >
              <Gift className="w-4 h-4 text-slate-950 stroke-[2.5]" />
              <span>Rewards</span>
              {rewardsSummary.unscratched_count > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white animate-pulse" />
              )}
            </button>

            <button
              onClick={() => navigate('/receive')}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/20 text-white text-sm font-semibold backdrop-blur-sm border border-white/10 transition-all hover:scale-105"
            >
              <QrCode className="w-4 h-4" />
              <span>Receive / QR</span>
            </button>

            <button
              onClick={() => setShowQRScanner(true)}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/20 text-white text-sm font-semibold backdrop-blur-sm border border-white/10 transition-all hover:scale-105"
              title="Scan QR Code"
            >
              <span>Scan QR</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Quick Pay Contacts (Horizontal Avatars Carousel) */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            People & Contacts
          </h2>
          <Link 
            to="/contacts" 
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex items-center gap-4 overflow-x-auto pb-2 scrollbar-none">
          {/* New Contact / Search trigger */}
          <button
            onClick={() => navigate('/send')}
            className="flex flex-col items-center gap-1.5 flex-shrink-0 group"
          >
            <div className="w-14 h-14 rounded-full border-2 border-dashed border-slate-300 group-hover:border-blue-500 group-hover:bg-blue-50 flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-all">
              <Plus className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-semibold text-slate-600 group-hover:text-blue-600">New Pay</span>
          </button>

          {/* Contact Circles */}
          {contacts.map((c) => (
            <button
              key={c.contact_id}
              onClick={() => navigate(`/send?receiver=${encodeURIComponent(c.upi_id)}`)}
              className="flex flex-col items-center gap-1.5 flex-shrink-0 group w-16 text-center"
            >
              <div className={`w-14 h-14 rounded-full bg-gradient-to-tr ${getContactColor(c.name)} font-bold text-lg flex items-center justify-center ring-2 ring-slate-100 group-hover:ring-blue-500 group-hover:scale-105 transition-all shadow-sm`}>
                {(c.nickname || c.name).charAt(0).toUpperCase()}
              </div>
              <span className="text-[11px] font-semibold text-slate-800 truncate w-full group-hover:text-blue-600">
                {c.nickname || c.name.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Financial KPI Snapshot & SmartPay Rewards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Spent Widget */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Sent</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              ₹{(summary?.total_spent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 block">
              {summary?.sent_count || 0} transfers
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <TrendingDown className="w-6 h-6 stroke-[2.5]" />
          </div>
        </div>

        {/* Total Received Widget */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Received</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              ₹{(summary?.total_received || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 block">
              {summary?.received_count || 0} credits
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-6 h-6 stroke-[2.5]" />
          </div>
        </div>

        {/* Bills & Recharges Card (Clean & Simple) */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pay Bills</span>
            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Electricity');
                setShowBillModal(true);
              }}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              <span>Explore</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 my-1">
            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Electricity');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-amber-50/60 transition-all text-center group/btn"
              title="Pay Electricity Bill"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center group-hover/btn:scale-105 transition-transform">
                <Zap className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-700">Electricity</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Mobile');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-blue-50/60 transition-all text-center group/btn"
              title="Mobile Recharge"
            >
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center group-hover/btn:scale-105 transition-transform">
                <Smartphone className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-700">Mobile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Broadband');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-indigo-50/60 transition-all text-center group/btn"
              title="Broadband / Wi-Fi"
            >
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center group-hover/btn:scale-105 transition-transform">
                <Wifi className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-700">Wi-Fi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('DTH');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-purple-50/60 transition-all text-center group/btn"
              title="DTH TV"
            >
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center group-hover/btn:scale-105 transition-transform">
                <Tv className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-700">DTH</span>
            </button>
          </div>
        </div>

        {/* Google Pay Scratch Card Rewards Card */}
        <div className="bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white rounded-3xl p-5 shadow-lg shadow-amber-500/15 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-100 uppercase tracking-wider">Rewards</span>
            <div className="p-1 rounded-lg bg-white/20 backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            </div>
          </div>

          <div className="my-1.5">
            <div className="text-2xl font-black text-white tracking-tight">
              ₹{(rewardsSummary.total_cashback || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-amber-100 mt-0.5 truncate">
              {rewardsSummary.unscratched_count > 0 
                ? `🎁 ${rewardsSummary.unscratched_count} scratch cards waiting!` 
                : 'Simulated cashback (₹1–₹5)'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setInitialRewardId(null);
              setShowScratchModal(true);
            }}
            className="w-full py-2 px-3 rounded-2xl bg-white text-slate-900 text-xs font-black hover:bg-amber-50 transition-all flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Gift className="w-3.5 h-3.5 text-amber-600" />
            <span>{rewardsSummary.unscratched_count > 0 ? 'Scratch & Win' : 'View Rewards'}</span>
          </button>
        </div>

      </div>

      {/* 4. Recent Transactions Feed */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Transactions</h2>
            <p className="text-xs text-slate-500">Real-time ledger entries from MySQL</p>
          </div>
          <Link
            to="/transactions"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <span>Full Statement</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={fetchDashboardData}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors flex-shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : recentTransactions.length === 0 ? (
          <div className="text-center py-10">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <div className="text-xs font-semibold text-slate-600">No transactions recorded yet</div>
            <p className="text-[11px] text-slate-600 mt-1">Send your first payment using the button above.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTransactions.map((t) => {
              const isSend = t.flow_direction === 'SEND';
              return (
                <div
                  key={t.transaction_id}
                  onClick={() => setSelectedTxn(t)}
                  className="py-3.5 flex items-center justify-between hover:bg-slate-50/80 rounded-2xl px-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm ${
                      isSend 
                        ? 'bg-rose-50 text-rose-600' 
                        : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {isSend ? <ArrowUpRight className="w-5 h-5 stroke-[2.5]" /> : <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />}
                    </div>

                    <div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900">
                        {isSend ? `To: ${t.receiver_name}` : `From: ${t.sender_name}`}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium text-[10px]">
                          {t.category}
                        </span>
                        <span>•</span>
                        <span>
                          {new Date(t.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short'
                          })}
                        </span>
                        {t.description && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[120px] sm:max-w-[180px] italic">
                              "{t.description}"
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="text-right">
                      <div className={`text-xs sm:text-sm font-black ${
                        isSend ? 'text-slate-900' : 'text-emerald-600'
                      }`}>
                        {isSend ? '-' : '+'}₹{t.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {t.txn_reference}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTxn(t);
                      }}
                      className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Download / View Slip"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      {selectedTxn && (
        <TransactionReceiptModal
          transaction={selectedTxn}
          onClose={() => setSelectedTxn(null)}
        />
      )}

      {showQRScanner && (
        <QRPayModal
          isOpen={showQRScanner}
          onClose={() => setShowQRScanner(false)}
        />
      )}

      {/* Bill Payment Modal */}
      {showBillModal && (
        <BillPaymentModal
          isOpen={showBillModal}
          initialCategory={initialBillCategory}
          onClose={() => setShowBillModal(false)}
          onBillSuccess={(txnData) => {
            setCelebrationState({
              isOpen: true,
              status: 'SUCCESS',
              txnReference: txnData.txn_reference,
              amount: txnData.amount,
              recipientName: txnData.receiver?.name || 'SmartPay BillDesk',
              recipientUpi: txnData.receiver?.upi_id || 'bills@smartpay',
              category: txnData.category || 'Bills',
              reward: txnData.reward || null,
              transaction: txnData,
              errorMessage: ''
            });
            fetchDashboardData();
          }}
        />
      )}

      {/* Google Pay Celebration Modal for Bill Payment */}
      <PaymentCelebrationModal
        isOpen={celebrationState.isOpen}
        status={celebrationState.status}
        amount={celebrationState.amount}
        recipientName={celebrationState.recipientName}
        recipientUpi={celebrationState.recipientUpi}
        category={celebrationState.category}
        txnReference={celebrationState.txnReference}
        errorMessage={celebrationState.errorMessage}
        reward={celebrationState.reward}
        onOpenReward={(reward) => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          setInitialRewardId(reward.reward_id);
          setShowScratchModal(true);
        }}
        onClose={() => {
          const earnedReward = celebrationState.reward;
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          if (earnedReward) {
            setInitialRewardId(earnedReward.reward_id);
            setShowScratchModal(true);
          }
          fetchDashboardData();
        }}
        onViewReceipt={() => {
          const completedTxn =
            celebrationState.transaction ||
            recentTransactions.find(t => t.txn_reference === celebrationState.txnReference);
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          if (completedTxn) setSelectedTxn(completedTxn);
        }}
        onRetry={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          setShowBillModal(true);
        }}
      />

      {/* Digital Scratch Card Modal */}
      <ScratchCardModal
        isOpen={showScratchModal}
        initialRewardId={initialRewardId}
        onClose={() => {
          setShowScratchModal(false);
          fetchDashboardData();
        }}
        onRewardClaimed={() => {
          refreshUser();
          fetchDashboardData();
        }}
      />

      {/* Split Bill with Friends Modal */}
      <SplitBillModal
        isOpen={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        onSplitCreated={() => {
          refreshUser();
          fetchDashboardData();
        }}
      />

    </div>
  );
}
