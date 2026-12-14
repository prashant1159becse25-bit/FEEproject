import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Users, IndianRupee, Check, AlertCircle, 
  X, RefreshCw, KeyRound, Lock, Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { playSuccessChime, playErrorChime } from '../utils/audioChimes';
import useEscapeKey from '../hooks/useEscapeKey';

export default function SplitBillModal({ isOpen, onClose, onSplitCreated }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('CREATE'); // 'CREATE' | 'LIST'
  const [contacts, setContacts] = useState([]);
  const [friendSearch, setFriendSearch] = useState('');
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [creatorPin, setCreatorPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Splits List State
  const [splits, setSplits] = useState([]);
  const [loadingSplits, setLoadingSplits] = useState(false);

  // Settlement State (for paying pending share)
  const [settlingSplit, setSettlingSplit] = useState(null);
  const [pin, setPin] = useState('');
  const [isSettling, setIsSettling] = useState(false);
  const [settleError, setSettleError] = useState('');

  const fetchContacts = useCallback(async () => {
    try {
      // Fetch both saved contacts and all registered peer users
      const [contactsRes, searchRes] = await Promise.all([
        api.get('/contacts').catch(() => ({ data: [] })),
        api.get('/contacts/search').catch(() => ({ data: [] }))
      ]);

      const saved = contactsRes.data || contactsRes || [];
      const allPeers = searchRes.data || searchRes || [];

      // Normalize items so each has numeric user_id
      const map = new Map();

      // Add peer users first
      if (Array.isArray(allPeers)) {
        allPeers.forEach(u => {
          const uid = Number(u.user_id || u.contact_user_id);
          if (uid && uid !== user?.user_id) {
            map.set(uid, {
              user_id: uid,
              name: u.name,
              upi_id: u.upi_id || `${u.name?.toLowerCase().replace(/\s+/g, '')}@smartpay`,
              phone: u.phone
            });
          }
        });
      }

      // Add or override with saved contacts
      if (Array.isArray(saved)) {
        saved.forEach(c => {
          const uid = Number(c.user_id || c.contact_user_id);
          if (uid && uid !== user?.user_id) {
            map.set(uid, {
              user_id: uid,
              name: c.name,
              upi_id: c.upi_id,
              phone: c.phone
            });
          }
        });
      }

      // If list is still empty, provide the 5 demo users excluding current user
      if (map.size === 0) {
        const demoList = [
          { user_id: 1, name: 'Prince Sharma', upi_id: 'prince@smartpay' },
          { user_id: 2, name: 'Ayush Joshi', upi_id: 'ayush@smartpay' },
          { user_id: 3, name: 'Pulkit Mittal', upi_id: 'pulkit@smartpay' },
          { user_id: 4, name: 'Prashant Thakur', upi_id: 'prashant@smartpay' },
          { user_id: 5, name: 'Kabir Singh', upi_id: 'kabir@smartpay' }
        ];
        demoList.forEach(d => {
          if (d.user_id !== user?.user_id) map.set(d.user_id, d);
        });
      }

      setContacts(Array.from(map.values()));
    } catch (err) {
      console.error('Failed to load contacts:', err);
    }
  }, [user?.user_id]);

  const fetchSplits = useCallback(async () => {
    try {
      setLoadingSplits(true);
      const res = await api.get('/splits');
      const isSuccess = res.success !== undefined ? res.success : res.data?.success;
      if (isSuccess || Array.isArray(res.data) || Array.isArray(res)) {
        setSplits(res.data || res || []);
      }
    } catch (err) {
      console.error('Failed to load splits:', err);
    } finally {
      setLoadingSplits(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchContacts();
      fetchSplits();
      setErrorMessage('');
      setSuccessMessage('');
      setFriendSearch('');
    }
  }, [isOpen, fetchContacts, fetchSplits]);

  const toggleFriend = (userId) => {
    const id = Number(userId);
    if (!id) return;
    setSelectedFriends(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const filteredContacts = useMemo(() => {
    if (!friendSearch.trim()) return contacts;
    const term = friendSearch.toLowerCase().trim();
    return contacts.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(term) ||
        (c.upi_id || '').toLowerCase().includes(term)
    );
  }, [contacts, friendSearch]);

  const trimmedAmount = String(totalAmount).trim();
  const parsedTotal = parseFloat(totalAmount);
  const isAmountEntered = trimmedAmount !== '';
  const isValidAmount = Number.isFinite(parsedTotal) && parsedTotal >= 1;
  const numTotal = isValidAmount ? parsedTotal : 0;
  const totalPeople = selectedFriends.length + 1; // friends + you
  const friendLabel = selectedFriends.length === 1 ? 'friend' : 'friends';

  const sharePreview = useMemo(() => {
    if (!isValidAmount || totalPeople <= 0) return null;
    const totalPaise = Math.round(parsedTotal * 100);
    const basePaise = Math.floor(totalPaise / totalPeople);
    const remainderPaise = totalPaise - basePaise * totalPeople;
    const creatorPaise = basePaise + (remainderPaise > 0 ? 1 : 0);
    return {
      baseShare: (basePaise / 100).toFixed(2),
      creatorShare: (creatorPaise / 100).toFixed(2),
      remainderAmount: (remainderPaise / 100).toFixed(2),
      hasRemainder: remainderPaise > 0
    };
  }, [isValidAmount, parsedTotal, totalPeople]);

  const handleCreateSplit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!title.trim()) {
      setErrorMessage('Please give this bill split a title (e.g., Pizza Party, Wi-Fi).');
      return;
    }

    if (numTotal <= 0) {
      setErrorMessage('Please enter a valid bill amount.');
      return;
    }

    if (selectedFriends.length === 0) {
      setErrorMessage('Please select at least 1 friend to split with.');
      return;
    }

    if (!/^\d{4}$/.test(creatorPin.trim())) {
      setErrorMessage('Please enter your 4-digit numeric UPI PIN (Demo: 1234) to authorize.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post('/splits', {
        title: title.trim(),
        total_amount: numTotal,
        member_ids: selectedFriends,
        pin: creatorPin.trim()
      });

      const isSuccess = res.success !== undefined ? res.success : res.data?.success;
      if (isSuccess || res.split_id || res.data?.split_id) {
        playSuccessChime();
        const createdBaseShare = Number(
          res.data?.per_person_amount ?? res.per_person_amount ?? sharePreview?.baseShare ?? 0
        ).toFixed(2);
        setSuccessMessage(`Split created! ₹${createdBaseShare} base share requested from ${selectedFriends.length} ${friendLabel}.`);
        setTitle('');
        setTotalAmount('');
        setSelectedFriends([]);
        setCreatorPin('');
        fetchSplits();
        if (onSplitCreated) onSplitCreated();
        setTimeout(() => {
          setActiveTab('LIST');
        }, 1200);
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to create bill split.');
      playErrorChime();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSettleShare = async (e) => {
    e.preventDefault();
    if (!settlingSplit) return;
    setSettleError('');

    if (!/^\d{4}$/.test(pin.trim())) {
      setSettleError('Please enter your 4-digit numeric UPI PIN (Demo: 1234).');
      return;
    }

    setIsSettling(true);
    try {
      const res = await api.post(`/splits/${settlingSplit.split_id}/settle`, {
        pin: pin.trim()
      });

      const isSuccess = res.success !== undefined ? res.success : res.data?.success;
      if (isSuccess || res.has_paid || res.data?.has_paid) {
        playSuccessChime();
        setSettlingSplit(null);
        setPin('');
        fetchSplits();
        if (onSplitCreated) onSplitCreated(); // refresh balance
      }
    } catch (err) {
      setSettleError(err.response?.data?.message || err.message || 'Payment failed. Please check your PIN.');
      playErrorChime();
    } finally {
      setIsSettling(false);
    }
  };

  // Helper avatar color
  const getAvatarColor = (name) => {
    const colors = [
      'bg-blue-600', 'bg-emerald-600', 'bg-purple-600', 
      'bg-amber-600', 'bg-rose-600', 'bg-teal-600'
    ];
    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) hash += name.charCodeAt(i);
    return colors[hash % colors.length];
  };

  useEscapeKey(isOpen && !isSubmitting && !isSettling, () => {
    if (settlingSplit) {
      setSettlingSplit(null);
    } else {
      onClose();
    }
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="split-modal-title"
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-pop-in"
      >
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/30 border border-blue-500/40 text-blue-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 id="split-modal-title" className="text-base font-bold">Split with Friends</h2>
              <p className="text-xs text-slate-400">Equal split calculator & UPI tracker</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isSettling}
            aria-label="Close split bill modal"
            className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-600">
          <button
            onClick={() => setActiveTab('CREATE')}
            className={`flex-1 py-3 text-center transition-colors border-b-2 ${
              activeTab === 'CREATE'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            + Create New Split
          </button>
          <button
            onClick={() => { setActiveTab('LIST'); fetchSplits(); }}
            className={`flex-1 py-3 text-center transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'LIST'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <span>Active Splits</span>
            {splits.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-100 text-blue-700 font-bold">
                {splits.length}
              </span>
            )}
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: CREATE NEW SPLIT                                  */}
        {/* ======================================================== */}
        {activeTab === 'CREATE' && (
          <form onSubmit={handleCreateSplit} className="p-6 space-y-4">
            
            {/* Quick Chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px]">
              {['🍕 Dinner & Drinks', '✈️ Weekend Trip', '🏠 Flat Rent / Bills', '🎬 Movie & Snacks'].map(preset => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setTitle(preset.slice(3))}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium whitespace-nowrap transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Title & Amount Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bill Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pizza with Friends"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Total Bill Amount (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="1200.00"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Select Friends */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Select Friends to Split With
                </label>
                <span className="text-[11px] text-blue-600 font-bold">
                  {selectedFriends.length} selected
                </span>
              </div>

              {/* Selected Friends Chips */}
              {selectedFriends.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2 p-2 rounded-xl bg-blue-50/60 border border-blue-100">
                  {selectedFriends.map((fid) => {
                    const friend = contacts.find(c => c.user_id === fid);
                    return (
                      <button
                        type="button"
                        key={fid}
                        onClick={() => toggleFriend(fid)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-sm hover:bg-rose-600 transition-colors"
                        title="Click to remove"
                      >
                        <span>{friend?.name || `Friend #${fid}`}</span>
                        <X className="w-3 h-3 stroke-[3]" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Search Bar for Friends */}
              <div className="relative mb-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by friend name or UPI ID..."
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {/* Friends List */}
              <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 rounded-2xl border border-slate-200 bg-slate-50/50">
                {filteredContacts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No matching friends found.
                  </div>
                ) : (
                  filteredContacts.map((contact) => {
                    const isChecked = selectedFriends.includes(contact.user_id);
                    const initial = (contact.name || 'U').charAt(0).toUpperCase();

                    return (
                      <div
                        key={contact.user_id}
                        onClick={() => toggleFriend(contact.user_id)}
                        className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all ${
                          isChecked 
                            ? 'bg-blue-50 border-2 border-blue-500 shadow-sm' 
                            : 'bg-white hover:bg-slate-100 border border-slate-200/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full ${getAvatarColor(contact.name)} text-white flex items-center justify-center text-xs font-black shadow-sm`}>
                            {initial}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800">{contact.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{contact.upi_id}</div>
                          </div>
                        </div>

                        <div className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                          isChecked 
                            ? 'bg-blue-600 border-blue-600 text-white' 
                            : 'border-slate-300 bg-white'
                        }`}>
                          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Real-time Calculation Summary Box */}
            {isAmountEntered && !isValidAmount ? (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-700 font-semibold">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>Total bill amount must be at least ₹1.00 to calculate participant shares.</span>
              </div>
            ) : !sharePreview ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">
                    Split between <strong className="text-slate-700">{totalPeople} people</strong> (You + {selectedFriends.length} {friendLabel})
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    Enter a bill amount above to preview per-person shares.
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">
                    Split between <strong className="text-blue-700">{totalPeople} people</strong> (You + {selectedFriends.length} {friendLabel})
                  </div>
                  <div className="text-xs font-medium text-slate-700 mt-0.5">
                    Your share: <span className="font-bold text-slate-900">₹{sharePreview.creatorShare}</span> (Marked paid)
                    {sharePreview.hasRemainder && (
                      <span className="ml-1 text-[10px] text-blue-700 font-semibold">
                        • ₹{sharePreview.remainderAmount} rounding reconciled
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-[10px] text-blue-600 uppercase font-bold tracking-wider">
                    {sharePreview.hasRemainder ? 'Base Share' : 'Per Person'}
                  </div>
                  <div className="text-xl font-black text-blue-700">₹{sharePreview.baseShare}</div>
                </div>
              </div>
            )}

            {/* UPI PIN Authorization Input for Creator */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Enter 4-Digit UPI PIN to Authorize</span>
                </label>
                <div className="flex items-center gap-1 text-[11px] text-slate-500">
                  <span>Demo: <strong>1234</strong></span>
                  <button
                    type="button"
                    onClick={() => setCreatorPin('1234')}
                    className="ml-1 px-2 py-0.5 rounded-md bg-blue-100 hover:bg-blue-200 text-blue-700 text-[10px] font-bold transition-colors"
                  >
                    Auto-fill
                  </button>
                </div>
              </div>

              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                required
                placeholder="••••"
                aria-label="4-digit UPI PIN"
                value={creatorPin}
                onChange={(e) => setCreatorPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full py-2.5 px-3 text-center text-lg font-black tracking-[0.4em] rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900"
              />
            </div>

            {/* Error / Success Feedback */}
            {errorMessage && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-1.5 font-bold">
                <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || selectedFriends.length === 0 || !isValidAmount}
              className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Creating Split Requests...</span>
                </>
              ) : (
                <>
                  <IndianRupee className="w-4 h-4" />
                  <span>Create Split & Send Requests</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* ======================================================== */}
        {/* TAB 2: ACTIVE & SETTLED SPLITS LIST                     */}
        {/* ======================================================== */}
        {activeTab === 'LIST' && (
          <div className="p-5 max-h-[460px] overflow-y-auto space-y-3.5">
            {loadingSplits ? (
              <div className="py-16 text-center text-slate-400 flex flex-col items-center gap-2">
                <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                <span className="text-xs font-medium">Loading active splits...</span>
              </div>
            ) : splits.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">No Active Bill Splits</p>
                <p className="text-xs text-slate-500">
                  Click "Create New Split" above to divide any bill with friends!
                </p>
              </div>
            ) : (
              splits.map((split) => {
                const needsMyPayment = split.my_status && !split.my_status.has_paid && !split.is_creator;

                return (
                  <div
                    key={split.split_id}
                    className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-slate-300 transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-extrabold text-slate-900">{split.title}</h4>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            split.status === 'SETTLED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {split.status}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Created by <strong>{split.is_creator ? 'You' : split.creator.name}</strong> • ₹{split.per_person_amount.toFixed(2)}/person
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-black text-slate-900">
                          ₹{split.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-[10px] text-slate-400 font-semibold">
                          {split.paid_count}/{split.members_count} Settled
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-500 ${
                          split.status === 'SETTLED' ? 'bg-emerald-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${split.progress_percentage}%` }}
                      />
                    </div>

                    {/* Members List */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {split.members.map(member => (
                        <div
                          key={member.member_id}
                          className={`text-[10px] px-2 py-1 rounded-xl flex items-center gap-1 font-medium ${
                            member.has_paid 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                              : 'bg-amber-50 text-amber-700 border border-amber-100'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${member.has_paid ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                          <span>{member.is_creator ? `${member.name} (Creator)` : member.name}</span>
                          <span className="text-slate-500">₹{member.share_amount.toFixed(2)}</span>
                          <span className="font-bold">{member.has_paid ? '✓' : 'Pending'}</span>
                        </div>
                      ))}
                    </div>

                    {/* Settle Action Button for Member who Owes */}
                    {needsMyPayment && (
                      <div className="pt-2 border-t border-slate-100">
                        <button
                          onClick={() => { setSettlingSplit(split); setPin(''); setSettleError(''); }}
                          className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>Pay Your Share (₹{(split.my_status?.share_amount ?? split.per_person_amount).toFixed(2)})</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL OVERLAY: UPI PIN PROMPT FOR SETTLING SHARE         */}
        {/* ======================================================== */}
        {settlingSplit && (
          <div className="absolute inset-0 z-20 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-5">
            <div className="w-full max-w-xs bg-white rounded-3xl p-5 shadow-2xl text-center space-y-4 animate-pop-in">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <KeyRound className="w-6 h-6 stroke-[2.2]" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">Authorize Bill Settlement</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Paying <strong>₹{(settlingSplit.my_status?.share_amount ?? settlingSplit.per_person_amount).toFixed(2)}</strong> to {settlingSplit.creator.name}
                </p>
              </div>

              <form onSubmit={handleSettleShare} className="space-y-3">
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  autoFocus
                  required
                  placeholder="••••"
                  aria-label="4-digit UPI PIN to settle share"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full py-2.5 text-center text-lg font-black tracking-[0.4em] rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                  <span>Demo PIN: <strong>1234</strong></span>
                  <button
                    type="button"
                    onClick={() => setPin('1234')}
                    className="px-2 py-0.5 rounded-md bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-bold transition-colors"
                  >
                    Auto-fill
                  </button>
                </div>

                {settleError && (
                  <div className="text-[11px] text-rose-600 font-bold bg-rose-50 p-2 rounded-lg">
                    {settleError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSettlingSplit(null)}
                    className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSettling || pin.length !== 4}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 disabled:opacity-50"
                  >
                    {isSettling ? 'Paying...' : 'Confirm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
