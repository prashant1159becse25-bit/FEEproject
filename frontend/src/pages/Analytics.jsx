import React, { useState, useEffect } from 'react';
import { 
  BarChart3, PieChart as PieIcon, TrendingDown, TrendingUp, 
  Sparkles, Search, ArrowUpRight, ArrowDownLeft, ShieldCheck, 
  Award, Calendar, RefreshCw 
} from 'lucide-react';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend 
} from 'recharts';
import api from '../services/api';
import TransactionReceiptModal from '../components/TransactionReceiptModal';

const CATEGORY_COLORS = {
  Food: '#f59e0b',
  Shopping: '#8b5cf6',
  Travel: '#3b82f6',
  Bills: '#ef4444',
  Entertainment: '#ec4899',
  Education: '#6366f1',
  Healthcare: '#14b8a6',
  Other: '#64748b'
};

export default function Analytics() {
  const [summary, setSummary] = useState(null);
  const [categoryData, setCategoryData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Natural Language Search state
  const [nlQuery, setNlQuery] = useState('');
  const [nlResults, setNlResults] = useState(null);
  const [nlLoading, setNlLoading] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState(null);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [sumRes, catRes, monthRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/analytics/categories'),
        api.get('/analytics/monthly')
      ]);

      if (sumRes.success) setSummary(sumRes.data);
      if (catRes.success) setCategoryData(catRes.data.categories || []);
      if (monthRes.success) setMonthlyData(monthRes.data || []);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleNlSearch = async (queryText) => {
    const q = queryText || nlQuery;
    if (!q.trim()) return;
    setNlLoading(true);
    try {
      const res = await api.get(`/ai/search-nl?query=${encodeURIComponent(q)}`);
      if (res.success) {
        setNlResults(res.data);
      }
    } catch (err) {
      console.error('NL search error:', err);
    } finally {
      setNlLoading(false);
    }
  };

  // Prepare Pie Chart data
  const pieChartData = categoryData.map(c => ({
    name: c.category,
    value: c.total_spent,
    color: CATEGORY_COLORS[c.category] || '#94a3b8'
  }));

  const exampleNlQueries = [
    'Payments above ₹1,000',
    'Food expenses',
    'Payments to Ayush',
    'Shopping transactions'
  ];

  return (
    <div className="max-w-6xl mx-auto py-2 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Financial Analytics & Insights</h1>
          <p className="text-xs text-slate-500">
            Real-time MySQL aggregate metrics (SUM, COUNT, GROUP BY, DATE_FORMAT)
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Total Spent */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Sent</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{(summary?.total_spent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {summary?.sent_count || 0} debit transactions
          </span>
        </div>

        {/* Card 2: Total Received */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Received</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{(summary?.total_received || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {summary?.received_count || 0} credit transfers
          </span>
        </div>

        {/* Card 3: Net Cashflow */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Net Cash Flow</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black mt-2 ${
            (summary?.net_cashflow || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }`}>
            {(summary?.net_cashflow || 0) >= 0 ? '+' : ''}
            ₹{(summary?.net_cashflow || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Current balance: ₹{(summary?.current_balance || 0).toLocaleString('en-IN')}
          </span>
        </div>

        {/* Card 4: Largest Transaction */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Largest Expense</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{(summary?.largest_expense?.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 truncate block">
            {summary?.largest_expense ? `To ${summary.largest_expense.recipient} (${summary.largest_expense.category})` : 'No data'}
          </span>
        </div>

      </div>

      {/* Charts Row: Category Breakdown & Monthly Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Chart: Category Distribution */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-900">Spending by Category</h2>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700">
              SQL GROUP BY
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Percentage distribution of total expenditure
          </p>

          <div className="h-64 w-full flex items-center justify-center">
            {pieChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val) => `₹${parseFloat(val).toLocaleString('en-IN')}`}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-xs text-slate-400">No expense categories available yet</div>
            )}
          </div>

          {/* Category Progress Bars */}
          <div className="space-y-2 mt-4 max-h-40 overflow-y-auto pr-1">
            {categoryData.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700">{cat.category}</span>
                  <span className="text-slate-900">
                    ₹{cat.total_spent.toLocaleString('en-IN')} ({cat.percentage}%)
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-500"
                    style={{ 
                      width: `${cat.percentage}%`,
                      backgroundColor: CATEGORY_COLORS[cat.category] || '#3b82f6'
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Chart: Monthly Volume Trends */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-900">Monthly Spending & Income</h2>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700">
              SQL DATE_FORMAT
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Comparison of sent vs received simulated funds over time
          </p>

          <div className="h-72 w-full">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip 
                    formatter={(val) => `₹${parseFloat(val).toLocaleString('en-IN')}`}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Bar dataKey="sent" name="Sent (Expenses)" fill="#ef4444" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="received" name="Received (Credits)" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-slate-400">
                No monthly transactions recorded yet
              </div>
            )}
          </div>

          <div className="p-3 mt-2 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
            <span>Aggregated with zero client-side simulation</span>
            <strong className="text-slate-900">100% MySQL Data</strong>
          </div>
        </div>

      </div>

      {/* Feature 19: Natural Language Transaction Filter Search */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Natural-Language Transaction Search</h2>
              <p className="text-xs text-slate-500">
                Converts plain English phrases into safe parameterized SQL queries
              </p>
            </div>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-700">
            Feature 19
          </span>
        </div>

        {/* Input Bar */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={nlQuery}
              onChange={(e) => setNlQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleNlSearch(); }}
              placeholder="e.g. Show payments above ₹1,000, or Food expenses with Ayush..."
              className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <button
            onClick={() => handleNlSearch()}
            disabled={nlLoading || !nlQuery.trim()}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5"
          >
            {nlLoading ? 'Querying...' : 'Find Transactions'}
          </button>
        </div>

        {/* Example Query Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 text-[11px]">Try searching:</span>
          {exampleNlQueries.map((ex) => (
            <button
              key={ex}
              onClick={() => {
                setNlQuery(ex);
                handleNlSearch(ex);
              }}
              className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 text-[11px] font-medium border border-slate-200 transition-colors"
            >
              "{ex}"
            </button>
          ))}
        </div>

        {/* Results List */}
        {nlResults && (
          <div className="pt-3 border-t border-slate-100">
            <div className="text-xs font-bold text-slate-700 mb-2 flex items-center justify-between">
              <span>Matched Database Records ({nlResults.length})</span>
              <button 
                onClick={() => setNlResults(null)}
                className="text-slate-400 hover:text-slate-600 text-[11px]"
              >
                Clear
              </button>
            </div>

            {nlResults.length === 0 ? (
              <div className="text-xs text-slate-500 py-3 text-center">
                No transactions matched that natural language description.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {nlResults.map((t) => (
                  <div
                    key={t.transaction_id}
                    onClick={() => setSelectedTxn(t)}
                    className="py-2.5 px-2 flex items-center justify-between hover:bg-blue-50/50 rounded-xl cursor-pointer transition-colors text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {t.flow_direction === 'SEND' ? `To: ${t.receiver_name}` : `From: ${t.sender_name}`}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {t.category} • {t.created_at.substring(0, 10)} {t.description ? `• "${t.description}"` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-black text-slate-900">
                        ₹{t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{t.txn_reference}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Transaction Details Modal */}
      {selectedTxn && (
        <TransactionReceiptModal
          transaction={selectedTxn}
          onClose={() => setSelectedTxn(null)}
        />
      )}

    </div>
  );
}
