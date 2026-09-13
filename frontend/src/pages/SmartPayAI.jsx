import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, Send, Plus, Trash2, Database, ShieldCheck, 
  Bot, User, MessageSquare, AlertCircle, RefreshCw, X, Check 
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SmartPayAI() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [promptInput, setPromptInput] = useState('');
  const [loadingConv, setLoadingConv] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [showContextModal, setShowContextModal] = useState(false);
  const [verifiedContext, setVerifiedContext] = useState(null);
  const messagesEndRef = useRef(null);

  const suggestedQuestions = [
    'How much did I spend on Food this month?',
    'What was my biggest expense?',
    'Compare my spending this month and last month',
    'Which category do I spend the most on?',
    'Give me suggestions to reduce my spending',
    'How much money do I have in my bank?'
  ];

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
    }
  }, [activeConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const loadConversations = async () => {
    setLoadingConv(true);
    try {
      const res = await api.get('/ai/conversations');
      if (res.success && res.data) {
        setConversations(res.data);
        if (res.data.length > 0) {
          setActiveConvId(res.data[0].conversation_id);
        } else {
          // Auto create first conversation if none
          handleNewConversation();
        }
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setLoadingConv(false);
    }
  };

  const loadMessages = async (convId) => {
    try {
      const res = await api.get(`/ai/conversations/${convId}`);
      if (res.success && res.data) {
        setMessages(res.data.messages || []);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  };

  const handleNewConversation = async () => {
    try {
      const title = `Financial Review ${new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`;
      const res = await api.post('/ai/conversations', { title });
      if (res.success && res.data) {
        setConversations(prev => [res.data, ...prev]);
        setActiveConvId(res.data.conversation_id);
        setMessages([]);
      }
    } catch (err) {
      console.error('Failed to create new conversation:', err);
    }
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    try {
      await api.delete(`/ai/conversations/${convId}`);
      const remaining = conversations.filter(c => c.conversation_id !== convId);
      setConversations(remaining);
      if (activeConvId === convId) {
        if (remaining.length > 0) {
          setActiveConvId(remaining[0].conversation_id);
        } else {
          handleNewConversation();
        }
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  const handleSendMessage = async (textToSend) => {
    const query = textToSend || promptInput;
    if (!query.trim() || !activeConvId || isSending) return;

    setPromptInput('');
    setIsSending(true);

    // Optimistic user message
    const tempUserMsg = {
      message_id: 'temp-' + Date.now(),
      role: 'user',
      content: query.trim(),
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await api.post(`/ai/conversations/${activeConvId}/messages`, {
        prompt: query.trim()
      });

      if (res.success && res.data) {
        // Replace with persisted messages
        setMessages(prev => [
          ...prev.filter(m => m.message_id !== tempUserMsg.message_id),
          res.data.user_message,
          res.data.assistant_message
        ]);
      }
    } catch (err) {
      console.error('AI chat error:', err);
      setMessages(prev => [
        ...prev,
        {
          message_id: 'err-' + Date.now(),
          role: 'assistant',
          content: 'I encountered an issue querying the database records. Please try again.',
          created_at: new Date().toISOString()
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const fetchContextInspection = async () => {
    try {
      const res = await api.get('/ai/context');
      if (res.success) {
        setVerifiedContext(res.data);
        setShowContextModal(true);
      }
    } catch (err) {
      console.error('Failed to inspect context:', err);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-2">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">SmartPay AI</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Grounded Financial Advisor
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Conversational intelligence answering questions strictly from your MySQL ledger
            </p>
          </div>
        </div>

        <button
          onClick={fetchContextInspection}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
          title="View raw MySQL facts fed to AI"
        >
          <Database className="w-4 h-4 text-blue-600" />
          <span>Inspect Live MySQL Context</span>
        </button>
      </div>

      {/* Main Chat Container with Two Columns */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col md:flex-row h-[620px]">
        
        {/* Left: Chat Session Threads Sidebar */}
        <div className="w-full md:w-64 bg-slate-50 border-r border-slate-200 flex flex-col justify-between p-4 flex-shrink-0">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Conversations
              </span>
              <button
                onClick={handleNewConversation}
                className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-sm"
                title="New Chat"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1 overflow-y-auto max-h-[480px]">
              {conversations.map((conv) => {
                const isActive = conv.conversation_id === activeConvId;
                return (
                  <div
                    key={conv.conversation_id}
                    onClick={() => setActiveConvId(conv.conversation_id)}
                    className={`group w-full text-left p-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                      isActive 
                        ? 'bg-white shadow-sm border border-slate-200 font-bold text-slate-900' 
                        : 'text-slate-600 hover:bg-slate-200/60 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                      <span className="text-xs truncate">{conv.title}</span>
                    </div>

                    <button
                      onClick={(e) => handleDeleteConversation(e, conv.conversation_id)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 transition-opacity"
                      title="Delete chat"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5 text-emerald-600 font-bold mb-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Zero Arbitrary SQL</span>
            </div>
            Queries are safely parameterized and scoped to user ID {user?.user_id}.
          </div>
        </div>

        {/* Right: Active Chat Window */}
        <div className="flex-1 flex flex-col justify-between h-full bg-white">
          
          {/* Message Stream */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 max-w-md mx-auto">
                <div className="w-14 h-14 rounded-3xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Ask SmartPay AI Anything
                </h3>
                <p className="text-xs text-slate-500 mt-1 mb-5">
                  I analyze your actual transactions, categories, and account balance to answer your financial questions with verified numbers.
                </p>

                {/* Suggested Questions Grid */}
                <div className="grid grid-cols-1 gap-2 w-full text-left">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSendMessage(q)}
                      className="p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 text-xs font-medium text-slate-700 hover:text-blue-700 transition-colors"
                    >
                      "{q}"
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.message_id}
                    className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div className={`max-w-lg p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'bg-blue-600 text-white font-medium rounded-tr-none shadow-md shadow-blue-500/10'
                        : 'bg-slate-100 text-slate-900 rounded-tl-none border border-slate-200/80 whitespace-pre-wrap'
                    }`}>
                      {m.content}
                    </div>

                    {isUser && (
                      <div className="w-8 h-8 rounded-xl bg-slate-800 text-white flex items-center justify-center flex-shrink-0 shadow-sm text-xs font-bold">
                        {user?.name?.charAt(0) || 'U'}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isSending && (
              <div className="flex items-start gap-3 justify-start">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm animate-pulse">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-100 text-slate-600 rounded-tl-none border border-slate-200 text-xs flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-600 animate-ping" />
                  <span>Querying MySQL & analyzing finances...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestion Pills above input */}
          {messages.length > 0 && (
            <div className="px-4 py-1.5 flex gap-2 overflow-x-auto scrollbar-none border-t border-slate-100 bg-slate-50/50">
              {suggestedQuestions.slice(0, 3).map((q) => (
                <button
                  key={q}
                  onClick={() => handleSendMessage(q)}
                  className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 text-[10px] font-medium border border-slate-200 whitespace-nowrap transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Prompt Input Box */}
          <div className="p-4 border-t border-slate-200 bg-white">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask about expenses, categories, comparisons..."
                disabled={isSending}
                className="flex-1 px-4 py-2.5 text-xs sm:text-sm rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-slate-900"
              />
              <button
                type="submit"
                disabled={!promptInput.trim() || isSending}
                className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl transition-colors shadow-md shadow-blue-500/20 disabled:opacity-40"
                title="Send Message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

        </div>
      </div>

      {/* Modal: Live Context Inspection */}
      {showContextModal && verifiedContext && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-7 max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95">
            
            <button
              onClick={() => setShowContextModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <Database className="w-5 h-5 text-blue-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Verified MySQL Grounding Context</h3>
                <p className="text-xs text-slate-500">Live aggregated metrics supplied to the AI engine</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto my-4 bg-slate-900 text-emerald-400 p-4 rounded-2xl font-mono text-xs">
              <pre>{JSON.stringify(verifiedContext, null, 2)}</pre>
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
              <span>All values computed via direct SQL queries against `smartpay_db`.</span>
              <button
                onClick={() => setShowContextModal(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
