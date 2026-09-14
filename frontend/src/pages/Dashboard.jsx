import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowUpRight, ArrowDownLeft, QrCode, Clock, Eye, EyeOff, 
  BarChart3, ChevronRight, Plus, RefreshCw, Wallet, TrendingUp, 
  TrendingDown, ShieldCheck, ArrowRight, Zap, Smartphone, Wifi, Tv 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import TransactionReceiptModal from '../components/TransactionReceiptModal';
import QRPayModal from '../components/QRPayModal';
import BillPaymentModal from '../components/BillPaymentModal';
import PaymentCelebrationModal from '../components/PaymentCelebrationModal';

export default function Dashboard({ onOpenDeposit }) {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [showBalance, setShowBalance] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedTxn, setSelectedTxn] = useState(null);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);
  const [initialBillCategory, setInitialBillCategory] = useState('Electricity');
  const [celebrationState, setCelebrationState] = useState({
    isOpen: false,
    status: 'PROCESSING',
    txnReference: '',
    amount: 0,
    recipientName: '',
    recipientUpi: '',
    category: 'Bills',
    errorMessage: ''
  });

  useEffect(() => {
    fetchDashboardData();
  }, [user?.user_id]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [summaryRes, txnRes, contactsRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/transactions?limit=6'),
        api.get('/contacts')
      ]);

      if (summaryRes.success) setSummary(summaryRes.data);
      if (txnRes.success) setRecentTransactions(txnRes.data.transactions || []);
      if (contactsRes.success) setContacts(contactsRes.data || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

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
              {c.profile_image ? (
                <img
                  src={c.profile_image}
                  alt={c.name}
                  className="w-14 h-14 rounded-full object-cover ring-2 ring-slate-100 group-hover:ring-blue-500 group-hover:scale-105 transition-all shadow-sm"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-slate-700 to-slate-900 text-white font-bold text-base flex items-center justify-center group-hover:ring-2 group-hover:ring-blue-500 group-hover:scale-105 transition-all shadow-sm">
                  {c.nickname?.charAt(0) || c.name.charAt(0)}
                </div>
              )}
              <span className="text-[11px] font-semibold text-slate-800 truncate w-full group-hover:text-blue-600">
                {c.nickname || c.name.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Financial KPI Snapshot & SmartPay AI Banner Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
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

        {/* Bills & Recharges Quick Card (Google Pay Style) */}
        <div className="rounded-3xl p-5 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-400 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 fill-amber-400" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">Pay Bills & Recharges</span>
            </div>
            <span className="text-[10px] bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-400/30 font-bold">
              INSTANT PAY
            </span>
          </div>

          {/* Quick Bill Category Shortcuts */}
          <div className="grid grid-cols-4 gap-2 my-2.5">
            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Electricity');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-2 rounded-2xl bg-white/10 hover:bg-white/20 transition-all group/btn"
              title="Pay Electricity Bill"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-400 flex items-center justify-center group-hover/btn:scale-110 transition-transform">
                <Zap className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-200">Electricity</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Mobile');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-2 rounded-2xl bg-white/10 hover:bg-white/20 transition-all group/btn"
              title="Mobile Recharge"
            >
              <div className="w-8 h-8 rounded-xl bg-blue-400/20 text-blue-400 flex items-center justify-center group-hover/btn:scale-110 transition-transform">
                <Smartphone className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-200">Mobile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('Broadband');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-2 rounded-2xl bg-white/10 hover:bg-white/20 transition-all group/btn"
              title="Broadband / Wi-Fi Bill"
            >
              <div className="w-8 h-8 rounded-xl bg-indigo-400/20 text-indigo-400 flex items-center justify-center group-hover/btn:scale-110 transition-transform">
                <Wifi className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-200">Wi-Fi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInitialBillCategory('DTH');
                setShowBillModal(true);
              }}
              className="flex flex-col items-center gap-1 p-2 rounded-2xl bg-white/10 hover:bg-white/20 transition-all group/btn"
              title="DTH / Cable TV"
            >
              <div className="w-8 h-8 rounded-xl bg-purple-400/20 text-purple-400 flex items-center justify-center group-hover/btn:scale-110 transition-transform">
                <Tv className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-200">DTH TV</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setInitialBillCategory('Electricity');
              setShowBillModal(true);
            }}
            className="flex items-center justify-between text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors pt-0.5"
          >
            <span>More Utilities (Gas, Water, Fees)</span>
            <ArrowRight className="w-3.5 h-3.5" />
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

                  <div className="text-right">
                    <div className={`text-xs sm:text-sm font-black ${
                      isSend ? 'text-slate-900' : 'text-emerald-600'
                    }`}>
                      {isSend ? '-' : '+'}₹{t.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono">
                      {t.txn_reference}
                    </div>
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
              recipientUpi: 'bills@smartpay',
              category: 'Bills',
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
        onClose={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          fetchDashboardData();
        }}
        onViewReceipt={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          const matchTxn = recentTransactions.find(t => t.txn_reference === celebrationState.txnReference);
          if (matchTxn) setSelectedTxn(matchTxn);
        }}
        onRetry={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          setShowBillModal(true);
        }}
      />

    </div>
  );
}
