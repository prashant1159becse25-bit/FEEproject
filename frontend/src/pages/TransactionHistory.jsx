import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Receipt, Search, ArrowUpRight, ArrowDownLeft, 
  Download, AlertCircle, RefreshCw, ChevronLeft, ChevronRight, X 
} from 'lucide-react';
import api from '../services/api';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import TransactionReceiptModal from '../components/TransactionReceiptModal';

export default function TransactionHistory() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [typeTab, setTypeTab] = useState('ALL'); // ALL, SENT, RECEIVED
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedTxn, setSelectedTxn] = useState(null);

  const debouncedSearch = useDebounce(search, 300);
  const abortControllerRef = useRef(null);

  const fetchHistory = useCallback(async (searchTerm = debouncedSearch) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setErrorMsg('');
    try {
      const params = new URLSearchParams({
        type: typeTab,
        page: pagination.page,
        limit: 15,
        sortBy
      });

      if (category !== 'ALL') params.append('category', category);
      if (searchTerm.trim()) params.append('search', searchTerm.trim());

      const res = await api.get(`/transactions?${params.toString()}`, {
        signal: controller.signal
      });

      if (!controller.signal.aborted && res.success) {
        setTransactions(res.data.transactions || []);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
        return;
      }
      const friendly = 'Unable to load transaction history right now. Please try again.';
      setErrorMsg(friendly);
      toast?.error(friendly);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [typeTab, category, sortBy, pagination.page, debouncedSearch, toast]);

  useEffect(() => {
    fetchHistory(debouncedSearch);
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchHistory, debouncedSearch]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  };

  const handleClearSearch = () => {
    setSearch('');
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (pagination.page !== 1) {
      setPagination((prev) => ({ ...prev, page: 1 }));
    } else {
      fetchHistory(search);
    }
  };

  const categories = ['ALL', 'Food', 'Shopping', 'Travel', 'Bills', 'Entertainment', 'Education', 'Healthcare', 'Other'];

  return (
    <div className="max-w-5xl mx-auto py-2 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Transaction History</h1>
          <p className="text-xs text-slate-500">
            Official immutable ledger statement from MySQL ({pagination.total} records)
          </p>
        </div>

        {/* Direction Tabs (All, Sent, Received) */}
        <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
          {['ALL', 'SENT', 'RECEIVED'].map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setTypeTab(tab);
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                typeTab === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL' ? 'All Transactions' : tab === 'SENT' ? 'Sent' : 'Received'}
            </button>
          ))}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
        
        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search by note, person, UPI ID, or reference..."
            className="w-full pl-10 pr-28 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-16 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
          >
            Search
          </button>
        </form>

        {/* Category Dropdown */}
        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 bg-white font-semibold text-slate-700"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          {/* Sort Dropdown */}
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 bg-white font-semibold text-slate-700"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount_high">Highest Amount</option>
            <option value="amount_low">Lowest Amount</option>
          </select>
        </div>

      </div>

      {/* Transaction Records List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : errorMsg ? (
          <div className="text-center py-14 px-4 space-y-3">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <div className="text-sm font-bold text-slate-800">{errorMsg}</div>
            <button
              type="button"
              onClick={() => fetchHistory(debouncedSearch)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Receipt className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-700">No transactions found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search criteria or direction filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((t) => {
              const isSend = t.flow_direction === 'SEND';
              return (
                <div
                  key={t.transaction_id}
                  onClick={() => setSelectedTxn(t)}
                  className="p-4 sm:px-6 flex items-center justify-between hover:bg-blue-50/40 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm ${
                      isSend ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {isSend ? (
                        <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
                      ) : (
                        <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
                      )}
                    </div>

                    <div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span>{isSend ? t.receiver_name : t.sender_name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-600">
                          {t.category}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                        <span>{isSend ? t.receiver_upi : t.sender_upi}</span>
                        <span>•</span>
                        <span>
                          {new Date(t.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </div>

                      {t.description && (
                        <div className="text-[11px] text-slate-500 italic mt-0.5">
                          "{t.description}"
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className={`text-sm sm:text-base font-black ${
                        isSend ? 'text-slate-900' : 'text-emerald-600'
                      }`}>
                        {isSend ? '-' : '+'}₹{t.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {t.txn_reference}
                      </div>
                      <div className="text-[9px] text-emerald-600 font-bold uppercase tracking-wider">
                        ✓ SUCCESS
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTxn(t);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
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

        {/* Pagination Controls */}
        {pagination.totalPages > 1 && (
          <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => setPagination(p => ({ ...p, page: Math.max(1, p.page - 1) }))}
                disabled={pagination.page === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                onClick={() => setPagination(p => ({ ...p, page: Math.min(pagination.totalPages, p.page + 1) }))}
                disabled={pagination.page === pagination.totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Transaction Details Modal */}
      {selectedTxn && (
        <TransactionReceiptModal
          transaction={selectedTxn}
          onClose={() => setSelectedTxn(null)}
          onFeedbackSubmitted={fetchHistory}
        />
      )}

    </div>
  );
}
