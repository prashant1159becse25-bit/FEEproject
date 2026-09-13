import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  CreditCard, Bell, Sparkles, User, LogOut, ChevronDown, 
  RefreshCw, ShieldAlert, ArrowRightLeft, Menu, X 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function Navbar({ onToggleSidebar, isSidebarOpen }) {
  const { user, logout, refreshUser, quickSwitch, demoUsers } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDemoMenu, setShowDemoMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const navigate = useNavigate();

  // Fetch unread notification count
  useEffect(() => {
    let isMounted = true;
    async function checkNotifications() {
      try {
        const res = await api.get('/notifications?limit=1');
        if (isMounted && res.success) {
          setUnreadCount(res.data.unread_count || 0);
        }
      } catch (e) {
        // silent fail for polling
      }
    }

    if (user) {
      checkNotifications();
      const interval = setInterval(checkNotifications, 10000); // 10s poll
      return () => {
        isMounted = false;
        clearInterval(interval);
      };
    }
  }, [user]);

  const handleRefreshBalance = async () => {
    setIsRefreshing(true);
    await refreshUser();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Left: Mobile Toggle & Brand Logo */}
          <div className="flex items-center gap-3">
            <button
              onClick={onToggleSidebar}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation"
            >
              {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
                <CreditCard className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xl font-bold tracking-tight text-slate-900">SmartPay</span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                    Simulator
                  </span>
                </div>
                <span className="text-[11px] text-slate-600 -mt-0.5">Educational UPI & AI</span>
              </div>
            </Link>
          </div>

          {/* Center: Demo Account Quick Switcher (Highlighted for Viva/Presentation) */}
          <div className="relative hidden md:block">
            <button
              onClick={() => setShowDemoMenu(!showDemoMenu)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors"
              title="Quickly switch between demo accounts"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" />
              <span>Demo User: <strong className="text-slate-900">{user?.name?.split(' ')[0]}</strong></span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
            </button>

            {showDemoMenu && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-3 py-1.5 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Switch Demo Identity (1-Click)
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
                  {demoUsers.map((u) => (
                    <button
                      key={u.email}
                      onClick={() => {
                        setShowDemoMenu(false);
                        quickSwitch(u.email);
                      }}
                      className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-blue-50 transition-colors ${
                        user?.email === u.email ? 'bg-blue-50/70' : ''
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                          {u.name}
                          {u.role === 'admin' && (
                            <span className="text-[9px] bg-purple-100 text-purple-700 px-1 rounded font-bold">Admin</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600">{u.desc}</div>
                      </div>
                      {user?.email === u.email && (
                        <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Balance, Notifications, Profile */}
          <div className="flex items-center gap-3">
            
            {/* Live Balance Pill */}
            {user?.account && (
              <div 
                onClick={handleRefreshBalance}
                className="cursor-pointer group flex items-center gap-2 bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 rounded-full border border-slate-200 transition-colors"
                title="Click to refresh live database balance"
              >
                <div className="text-right">
                  <div className="text-[10px] uppercase font-semibold text-slate-600 leading-none">Balance</div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    ₹{user.account.balance?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <RefreshCw className={`w-3.5 h-3.5 text-slate-600 group-hover:text-blue-600 ${isRefreshing ? 'animate-spin' : ''}`} />
              </div>
            )}

            {/* SmartPay AI Quick Shortcut */}
            <Link
              to="/ai"
              className="relative p-2 rounded-xl text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
              title="SmartPay AI Assistant"
            >
              <Sparkles className="w-5 h-5" />
            </Link>

            {/* Notifications Bell */}
            <Link
              to="/notifications"
              className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* User Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-blue-500/20 transition-all focus:outline-none"
              >
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-300"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white text-xs font-bold flex items-center justify-center shadow-sm">
                    {user?.name?.charAt(0) || 'U'}
                  </div>
                )}
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <div className="text-xs font-bold text-slate-900 truncate">{user?.name}</div>
                    <div className="text-[11px] text-slate-600 truncate">{user?.upi_id}</div>
                  </div>

                  <Link
                    to="/profile"
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <User className="w-4 h-4 text-slate-600" />
                    <span>My Profile & Bank</span>
                  </Link>

                  {user?.role === 'admin' && (
                    <Link
                      to="/admin"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs text-purple-700 hover:bg-purple-50 transition-colors font-medium"
                    >
                      <ShieldAlert className="w-4 h-4 text-purple-600" />
                      <span>Admin Dashboard</span>
                    </Link>
                  )}

                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      logout();
                      navigate('/login');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors border-t border-slate-100 mt-1"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>

          </div>

        </div>
      </div>
    </header>
  );
}
