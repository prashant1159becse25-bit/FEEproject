import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, Lock, Mail, User, Phone, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/;

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateForm = () => {
    const errors = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanUpi = upiId.trim();

    if (!cleanName) {
      errors.name = 'Full name is required.';
    }

    if (!cleanEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!cleanPhone) {
      errors.phone = 'Phone number is required.';
    } else if (!PHONE_REGEX.test(cleanPhone)) {
      errors.phone = 'Phone number must be exactly 10 digits.';
    }

    if (cleanUpi && !UPI_REGEX.test(cleanUpi)) {
      errors.upiId = 'Enter a valid UPI ID (e.g. rohan@smartpay).';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters long.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        upi_id: upiId.trim() || undefined,
        password
      });
      toast?.success('Demo account created! ₹10,000.00 credited.');
      navigate('/');
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40 flex flex-col justify-center py-10 sm:px-6 lg:px-8">
      
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-xl shadow-blue-500/20 mb-3">
          <CreditCard className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-black tracking-tight text-slate-900">
          SmartPay Registration
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Instant account setup with ₹10,000 simulated initial balance
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-8 shadow-xl shadow-slate-200/50 rounded-3xl border border-slate-200/80">
          
          <h3 className="text-base font-bold text-slate-900 mb-1">Create Student Profile</h3>
          <p className="text-xs text-slate-500 mb-5">Your demo bank account will be automatically generated</p>

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <div>
              <label htmlFor="register-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="register-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearFieldError('name');
                  }}
                  placeholder="e.g. Rohan Gupta"
                  aria-invalid={!!fieldErrors.name}
                  className={`w-full pl-10 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 text-slate-900 ${
                    fieldErrors.name
                      ? 'border-rose-400 focus:ring-rose-500/30'
                      : 'border-slate-200 focus:ring-blue-500/30'
                  }`}
                  required
                />
              </div>
              {fieldErrors.name && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="register-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="register-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  placeholder="rohan@example.com"
                  aria-invalid={!!fieldErrors.email}
                  className={`w-full pl-10 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 text-slate-900 ${
                    fieldErrors.email
                      ? 'border-rose-400 focus:ring-rose-500/30'
                      : 'border-slate-200 focus:ring-blue-500/30'
                  }`}
                  required
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="register-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="register-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      clearFieldError('phone');
                    }}
                    placeholder="9876500001"
                    aria-invalid={!!fieldErrors.phone}
                    className={`w-full pl-10 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 text-slate-900 ${
                      fieldErrors.phone
                        ? 'border-rose-400 focus:ring-rose-500/30'
                        : 'border-slate-200 focus:ring-blue-500/30'
                    }`}
                    required
                  />
                </div>
                {fieldErrors.phone && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.phone}</p>
                )}
              </div>

              <div>
                <label htmlFor="register-upi" className="block text-xs font-semibold text-slate-700 mb-1">
                  Custom UPI ID (Optional)
                </label>
                <input
                  id="register-upi"
                  type="text"
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    clearFieldError('upiId');
                  }}
                  placeholder="rohan@smartpay"
                  aria-invalid={!!fieldErrors.upiId}
                  className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 text-slate-900 ${
                    fieldErrors.upiId
                      ? 'border-rose-400 focus:ring-rose-500/30'
                      : 'border-slate-200 focus:ring-blue-500/30'
                  }`}
                />
                {fieldErrors.upiId && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.upiId}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="register-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  Password (min. 6 chars)
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="register-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                      clearFieldError('confirmPassword');
                    }}
                    placeholder="••••••••"
                    aria-invalid={!!fieldErrors.password}
                    className={`w-full pl-10 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 text-slate-900 ${
                      fieldErrors.password
                        ? 'border-rose-400 focus:ring-rose-500/30'
                        : 'border-slate-200 focus:ring-blue-500/30'
                    }`}
                    required
                  />
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="register-confirm-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="register-confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearFieldError('confirmPassword');
                    }}
                    placeholder="••••••••"
                    aria-invalid={!!fieldErrors.confirmPassword}
                    className={`w-full pl-10 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 text-slate-900 ${
                      fieldErrors.confirmPassword
                        ? 'border-rose-400 focus:ring-rose-500/30'
                        : 'border-slate-200 focus:ring-blue-500/30'
                    }`}
                    required
                  />
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Includes demo account with <strong>₹10,000.00</strong> starting balance.</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Creating Account & Bank Ledger...' : 'Register & Start Demo'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-blue-600 hover:text-blue-700">
              Sign In
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
