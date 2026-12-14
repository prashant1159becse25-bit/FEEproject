import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  BarChart3, TrendingDown, TrendingUp, 
  Award, RefreshCw, AlertCircle 
} from 'lucide-react';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend 
} from 'recharts';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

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
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [categoryData, setCategoryData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [sumRes, catRes, monthRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/analytics/categories'),
        api.get('/analytics/monthly')
      ]);

      if (sumRes.success) setSummary(sumRes.data);
      if (catRes.success) setCategoryData(catRes.data.categories || []);
      if (monthRes.success) setMonthlyData(monthRes.data || []);
    } catch {
      const friendly = 'Unable to load analytics metrics. Please try again.';
      setErrorMsg(friendly);
      toast?.error(friendly);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Memoize Pie Chart data so unrelated state does not rebuild chart inputs
  const pieChartData = useMemo(
    () =>
      categoryData.map((c) => ({
        name: c.category,
        value: c.total_spent,
        color: CATEGORY_COLORS[c.category] || '#94a3b8'
      })),
    [categoryData]
  );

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

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors"
          >
            Retry
          </button>
        </div>
      )}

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
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">Spending by Category</h2>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                SQL GROUP BY
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Percentage distribution of total expenditure
            </p>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {loading ? (
              <div className="w-full h-full rounded-2xl bg-slate-100 animate-pulse" />
            ) : pieChartData.length > 0 ? (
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
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">Monthly Spending & Income</h2>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                SQL DATE_FORMAT
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Comparison of sent vs received simulated funds over time
            </p>
          </div>

          <div className="h-72 w-full">
            {loading ? (
              <div className="w-full h-full rounded-2xl bg-slate-100 animate-pulse" />
            ) : monthlyData.length > 0 ? (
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

    </div>
  );
}
