import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Users, Plus, Trash2, Send, Search, UserPlus, 
  ArrowRight, Check, AlertCircle, X 
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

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

export default function Contacts() {
  const { user, demoUsers } = useAuth();
  const navigate = useNavigate();

  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Contact Form states
  const [contactIdentifier, setContactIdentifier] = useState('');
  const [nickname, setNickname] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');

  useEffect(() => {
    fetchContacts();
  }, []);

  const fetchContacts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/contacts');
      if (res.success) {
        setContacts(res.data || []);
      }
    } catch (err) {
      console.error('Failed to load contacts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteContact = async (contactId) => {
    if (!window.confirm('Remove this user from your contacts?')) return;
    try {
      const res = await api.delete(`/contacts/${contactId}`);
      if (res.success) {
        setContacts(prev => prev.filter(c => c.contact_id !== contactId));
      }
    } catch (err) {
      alert(err.message || 'Failed to remove contact');
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddLoading(true);
    setAddError('');
    setAddSuccess('');

    try {
      const res = await api.post('/contacts', {
        contact_identifier: contactIdentifier,
        nickname
      });

      if (res.success) {
        setAddSuccess('Contact saved successfully!');
        setContactIdentifier('');
        setNickname('');
        await fetchContacts();
        setTimeout(() => {
          setAddSuccess('');
          setShowAddModal(false);
        }, 1000);
      }
    } catch (err) {
      setAddError(err.message || 'Failed to add contact');
    } finally {
      setAddLoading(false);
    }
  };

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.upi_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.nickname && c.nickname.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="max-w-4xl mx-auto py-2 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Saved Contacts</h1>
          <p className="text-xs text-slate-500">
            Fast-access address book stored in MySQL `contacts` table
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition-all"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add New Contact</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter contacts by name or UPI..."
          className="w-full pl-10 pr-4 py-2.5 text-xs rounded-2xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
      </div>

      {/* Contacts Grid */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(n => (
              <div key={n} className="h-20 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-700">No contacts saved</h3>
            <p className="text-xs text-slate-500 mt-1">
              Add demo users to your contact book for quick 1-click payments.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredContacts.map((c) => (
              <div
                key={c.contact_id}
                className="p-4 rounded-2xl border border-slate-200/80 hover:border-blue-400 hover:bg-blue-50/20 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3 truncate mr-2">
                  <div className={`w-11 h-11 rounded-full bg-gradient-to-tr ${getContactColor(c.name)} font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-sm ring-2 ring-slate-100`}>
                    {(c.nickname || c.name).charAt(0).toUpperCase()}
                  </div>

                  <div className="truncate">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {c.nickname || c.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      {c.upi_id}
                    </div>
                    {c.nickname && (
                      <div className="text-[10px] text-slate-400 truncate">
                        Full Name: {c.name}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    onClick={() => navigate(`/send?receiver=${encodeURIComponent(c.upi_id)}`)}
                    className="p-2 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition-colors"
                    title="Send Money"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteContact(c.contact_id)}
                    className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                    title="Delete Contact"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Add New Contact */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 animate-in fade-in zoom-in-95">
            
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center pb-4 border-b border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-2">
                <UserPlus className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Add New Contact</h3>
              <p className="text-xs text-slate-500">Save a registered demo user</p>
            </div>

            {addError && (
              <div className="my-3 p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{addError}</span>
              </div>
            )}

            {addSuccess && (
              <div className="my-3 p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{addSuccess}</span>
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4 pt-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipient Identifier (UPI, Email, or Phone)
                </label>
                <input
                  type="text"
                  value={contactIdentifier}
                  onChange={(e) => setContactIdentifier(e.target.value)}
                  placeholder="e.g. ayush@smartpay or 9876543211"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nickname (Optional)
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g. Ayush (College Lead)"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              {/* Demo recipient quick picks */}
              <div className="pt-2">
                <span className="text-[11px] text-slate-500 font-semibold block mb-1.5">
                  Quick Select Demo User:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {demoUsers
                    .filter(u => u.email !== user?.email)
                    .map((u) => (
                      <button
                        key={u.email}
                        type="button"
                        onClick={() => {
                          setContactIdentifier(u.upi);
                          setNickname(u.name.split(' ')[0]);
                        }}
                        className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[11px] font-medium transition-colors"
                      >
                        {u.name}
                      </button>
                    ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={addLoading}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {addLoading ? 'Saving...' : 'Save Contact'}
              </button>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}
