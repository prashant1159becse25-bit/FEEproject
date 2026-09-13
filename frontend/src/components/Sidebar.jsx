import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, Send, QrCode, Receipt, BarChart3, 
  Sparkles, Users, Bell, User, ShieldCheck, PlusCircle 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ isOpen, onClose, onOpenDeposit }) {
  const { user } = useAuth();

  const navItems = [
    { to: '/', label: 'Dashboard', icon: Home },
    { to: '/send', label: 'Send Money', icon: Send },
    { to: '/receive', label: 'Receive & QR', icon: QrCode },
    { to: '/transactions', label: 'Transactions', icon: Receipt },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/ai', label: 'SmartPay AI', icon: Sparkles, badge: 'AI' },
    { to: '/contacts', label: 'Contacts', icon: Users },
    { to: '/notifications', label: 'Notifications', icon: Bell },
  ];

  if (user?.role === 'admin') {
    navItems.push({ to: '/admin', label: 'Admin Panel', icon: ShieldCheck, adminBadge: true });
  }

  navItems.push({ to: '/profile', label: 'Profile & Settings', icon: User });

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside className={`
        fixed top-16 bottom-0 left-0 z-40 w-64 bg-white border-r border-slate-200 
        flex flex-col justify-between py-5 px-4 transition-transform duration-200 ease-in-out
        lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Navigation Items */}
        <div className="space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Menu
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={({ isActive }) => `
                  flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all
                  ${isActive 
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}
                `}
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                    {item.badge}
                  </span>
                )}
                {item.adminBadge && (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                    Admin
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Bottom Card: Simulated Deposit & Disclaimer */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <button
            onClick={() => {
              if (window.innerWidth < 1024) onClose();
              onOpenDeposit();
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition-colors shadow-sm"
          >
            <PlusCircle className="w-4 h-4 text-emerald-600" />
            <span>+ Deposit Demo Funds</span>
          </button>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
              Educational Simulator
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              Simulated money only. Zero connection to real banks or UPI.
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
