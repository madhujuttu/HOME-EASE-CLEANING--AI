import React, { useEffect, useState } from 'react';
import {
  X,
  Save,
  Plus,
  Trash2,
  Settings,
  HelpCircle,
  BarChart3,
  Search,
  AlertTriangle,
  PhoneCall,
  MessageSquare,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import {
  chatbotApi,
  type ChatbotAdminConfig,
  type ChatbotAnalytics,
  type ChatbotConversation,
  type ChatUserContext
} from '../../services/chatbotApi';

interface ChatbotAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  userContext: ChatUserContext;
  isDark: boolean;
  onConfigUpdated: () => void;
}

const LANGUAGE_LABELS: Array<{ code: string; label: string }> = [
  { code: 'en', label: 'English (EN)' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml', label: 'Malayalam (മലയാളം)' }
];

export const ChatbotAdminModal: React.FC<ChatbotAdminModalProps> = ({
  isOpen,
  onClose,
  userContext,
  isDark,
  onConfigUpdated
}) => {
  const [activeTab, setActiveTab] = useState<'settings' | 'faqs' | 'history'>('settings');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [config, setConfig] = useState<ChatbotAdminConfig | null>(null);
  const [analytics, setAnalytics] = useState<ChatbotAnalytics | null>(null);
  const [conversations, setConversations] = useState<ChatbotConversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<ChatbotConversation | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [unresolvedOnly, setUnresolvedOnly] = useState(false);
  const [humanOnly, setHumanOnly] = useState(false);

  const [newSuggestion, setNewSuggestion] = useState('');
  const [newFaq, setNewFaq] = useState({ question: '', answer: '', category: 'General' });

  const loadAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, anaRes, convRes] = await Promise.all([
        chatbotApi.getAdminConfig(userContext),
        chatbotApi.getAdminAnalytics(userContext),
        chatbotApi.getAdminConversations(
          { search: searchTerm, unresolvedOnly, humanOnly },
          userContext
        )
      ]);
      if (cfgRes.data) setConfig(cfgRes.data);
      if (anaRes.data) setAnalytics(anaRes.data);
      if (convRes.data) {
        setConversations(convRes.data);
        if (!selectedConv && convRes.data.length > 0) {
          setSelectedConv(convRes.data[0]);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load chatbot administration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAdminData();
    }
  }, [isOpen]);

  const handleFilterHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await chatbotApi.getAdminConversations(
        { search: searchTerm, unresolvedOnly, humanOnly },
        userContext
      );
      if (res.data) {
        setConversations(res.data);
        setSelectedConv(res.data[0] || null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to filter conversation history.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setError(null);
    setSaveNotice(null);
    try {
      const res = await chatbotApi.updateAdminConfig(config, userContext);
      if (res.data) setConfig(res.data);
      setSaveNotice('Chatbot configuration saved and applied live.');
      onConfigUpdated();
      setTimeout(() => setSaveNotice(null), 3500);
    } catch (err: any) {
      setError(err?.message || 'Could not save chatbot settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLanguage = (code: string) => {
    if (!config) return;
    const exists = config.supportedLanguages.includes(code);
    if (exists && config.supportedLanguages.length === 1) return; // keep at least one language
    const next = exists
      ? config.supportedLanguages.filter(l => l !== code)
      : [...config.supportedLanguages, code];
    setConfig({
      ...config,
      supportedLanguages: next,
      defaultLanguage: next.includes(config.defaultLanguage) ? config.defaultLanguage : next[0]
    });
  };

  const handleAddSuggestion = () => {
    if (!config || !newSuggestion.trim()) return;
    setConfig({
      ...config,
      suggestedQuestions: [...config.suggestedQuestions, newSuggestion.trim()]
    });
    setNewSuggestion('');
  };

  const handleRemoveSuggestion = (idx: number) => {
    if (!config) return;
    setConfig({
      ...config,
      suggestedQuestions: config.suggestedQuestions.filter((_, i) => i !== idx)
    });
  };

  const handleAddFaq = () => {
    if (!config || !newFaq.question.trim() || !newFaq.answer.trim()) return;
    setConfig({
      ...config,
      faqs: [
        ...config.faqs,
        {
          id: `faq-${Date.now()}`,
          question: newFaq.question.trim(),
          answer: newFaq.answer.trim(),
          category: newFaq.category.trim() || 'General'
        }
      ]
    });
    setNewFaq({ question: '', answer: '', category: 'General' });
  };

  const handleDeleteFaq = (id: string) => {
    if (!config) return;
    setConfig({
      ...config,
      faqs: config.faqs.filter(f => f.id !== id)
    });
  };

  if (!isOpen) return null;

  const surfaceCls = isDark
    ? 'bg-navy-900 border-navy-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subCardCls = isDark
    ? 'bg-navy-850 border-navy-700/80'
    : 'bg-slate-50 border-slate-200';
  const inputCls = isDark
    ? 'bg-navy-950 border-navy-700 text-slate-100 placeholder-slate-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surfaceCls}`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            isDark ? 'border-navy-700 bg-navy-950/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div>
            <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
              <Settings className="w-5 h-5 text-electric-500" />
              AI Chatbot Admin Console
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Configure assistant behavior, FAQs, grounded knowledge sources & inspect chat analytics
            </p>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg transition ${
              isDark ? 'hover:bg-navy-800 text-slate-400' : 'hover:bg-slate-200 text-slate-600'
            }`}
            aria-label="Close admin panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`flex gap-1 px-5 pt-3 border-b ${
            isDark ? 'border-navy-700' : 'border-slate-200'
          }`}
        >
          {[
            { id: 'settings', label: 'Settings & Knowledge', icon: Settings },
            { id: 'faqs', label: `FAQs (${config?.faqs.length || 0})`, icon: HelpCircle },
            { id: 'history', label: 'History & Analytics', icon: BarChart3 }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium border-b-2 transition ${
                  active
                    ? 'border-electric-500 text-electric-500'
                    : `border-transparent ${
                        isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                      }`
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {saveNotice && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}

          {loading && !config ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm opacity-75">
              <Loader2 className="w-5 h-5 animate-spin text-electric-500" />
              Loading chatbot configuration...
            </div>
          ) : (
            <>
              {/* TAB 1: SETTINGS */}
              {activeTab === 'settings' && config && (
                <div className="space-y-4">
                  <div className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-4 ${subCardCls}`}>
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <span className="text-sm font-medium block">Enable Floating Chatbot</span>
                        <span className="text-xs opacity-70">Display widget across application pages</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.enabled}
                        onChange={e => setConfig({ ...config, enabled: e.target.checked })}
                        className="w-4 h-4 accent-emerald-500"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <span className="text-sm font-medium block">Live Online Indicator</span>
                        <span className="text-xs opacity-70">Show chatbot as online / available</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.isAvailable}
                        onChange={e => setConfig({ ...config, isAvailable: e.target.checked })}
                        className="w-4 h-4 accent-emerald-500"
                      />
                    </label>

                    <div>
                      <label className="block text-xs font-medium mb-1 opacity-80">Chatbot Name</label>
                      <input
                        type="text"
                        value={config.botName}
                        onChange={e => setConfig({ ...config, botName: e.target.value })}
                        className={`w-full px-3 py-2 text-sm rounded-lg border ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1 opacity-80">Availability Status Text</label>
                      <input
                        type="text"
                        value={config.availabilityMessage}
                        onChange={e => setConfig({ ...config, availabilityMessage: e.target.value })}
                        className={`w-full px-3 py-2 text-sm rounded-lg border ${inputCls}`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1 opacity-80">Welcome Message</label>
                      <textarea
                        rows={2}
                        value={config.welcomeMessage}
                        onChange={e => setConfig({ ...config, welcomeMessage: e.target.value })}
                        className={`w-full px-3 py-2 text-sm rounded-lg border ${inputCls}`}
                      />
                    </div>
                  </div>

                  {/* Languages */}
                  <div className={`p-4 rounded-xl border space-y-3 ${subCardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">Supported Languages</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs opacity-70">Default:</span>
                        <select
                          value={config.defaultLanguage}
                          onChange={e => setConfig({ ...config, defaultLanguage: e.target.value })}
                          className={`px-2 py-1 text-xs rounded border ${inputCls}`}
                        >
                          {config.supportedLanguages.map(code => (
                            <option key={code} value={code}>
                              {code.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {LANGUAGE_LABELS.map(lang => (
                        <label
                          key={lang.code}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                            config.supportedLanguages.includes(lang.code)
                              ? 'border-electric-500/60 bg-electric-500/10'
                              : isDark
                              ? 'border-navy-700'
                              : 'border-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={config.supportedLanguages.includes(lang.code)}
                            onChange={() => handleToggleLanguage(lang.code)}
                            className="accent-emerald-500"
                          />
                          <span>{lang.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Suggested Questions */}
                  <div className={`p-4 rounded-xl border space-y-3 ${subCardCls}`}>
                    <span className="text-sm font-medium block">Suggested Quick Questions</span>
                    <div className="flex flex-wrap gap-2">
                      {config.suggestedQuestions.map((q, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border ${
                            isDark ? 'bg-navy-900 border-navy-700' : 'bg-white border-slate-300'
                          }`}
                        >
                          {q}
                          <button
                            onClick={() => handleRemoveSuggestion(idx)}
                            className="text-red-400 hover:text-red-300"
                            aria-label="Remove suggestion"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add suggested question..."
                        value={newSuggestion}
                        onChange={e => setNewSuggestion(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleAddSuggestion()}
                        className={`flex-1 px-3 py-1.5 text-xs rounded-lg border ${inputCls}`}
                      />
                      <button
                        onClick={handleAddSuggestion}
                        className="px-3 py-1.5 rounded-lg bg-electric-500 text-navy-950 font-medium text-xs flex items-center gap-1 hover:bg-electric-400"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  {/* Knowledge Sources & Routing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className={`p-4 rounded-xl border space-y-2.5 ${subCardCls}`}>
                      <span className="text-sm font-medium block">Grounded Knowledge Sources</span>
                      {[
                        { key: 'servicesCatalog', label: 'Services & Verified Pricing Catalog' },
                        { key: 'aiCallingKnowledgeBase', label: 'AI Calling Approved Knowledge Base' },
                        { key: 'employeesAndDepartments', label: 'Employees & Department Directory' },
                        { key: 'policiesAndTimings', label: 'Business Timings & Policies' }
                      ].map(item => (
                        <label key={item.key} className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={(config.knowledgeSources as any)[item.key]}
                            onChange={e =>
                              setConfig({
                                ...config,
                                knowledgeSources: {
                                  ...config.knowledgeSources,
                                  [item.key]: e.target.checked
                                }
                              })
                            }
                            className="accent-emerald-500"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                      <textarea
                        rows={2}
                        placeholder="Optional verified custom company notes..."
                        value={config.knowledgeSources.customNotes}
                        onChange={e =>
                          setConfig({
                            ...config,
                            knowledgeSources: {
                              ...config.knowledgeSources,
                              customNotes: e.target.value
                            }
                          })
                        }
                        className={`w-full mt-2 px-2.5 py-1.5 text-xs rounded-lg border ${inputCls}`}
                      />
                    </div>

                    <div className={`p-4 rounded-xl border space-y-2.5 ${subCardCls}`}>
                      <span className="text-sm font-medium block">Human Support & Calling Routing</span>
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.humanSupportRouting.enabled}
                          onChange={e =>
                            setConfig({
                              ...config,
                              humanSupportRouting: {
                                ...config.humanSupportRouting,
                                enabled: e.target.checked
                              }
                            })
                          }
                          className="accent-emerald-500"
                        />
                        <span>Enable Human Support Handoff</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.humanSupportRouting.enableCallback}
                          onChange={e =>
                            setConfig({
                              ...config,
                              humanSupportRouting: {
                                ...config.humanSupportRouting,
                                enableCallback: e.target.checked
                              }
                            })
                          }
                          className="accent-emerald-500"
                        />
                        <span>Allow Callback Scheduling (saves CRM FollowUp)</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.humanSupportRouting.enableAiCallingConnect}
                          onChange={e =>
                            setConfig({
                              ...config,
                              humanSupportRouting: {
                                ...config.humanSupportRouting,
                                enableAiCallingConnect: e.target.checked
                              }
                            })
                          }
                          className="accent-emerald-500"
                        />
                        <span>Show "Talk to an Employee" (AI Calling button)</span>
                      </label>
                      <div className="pt-1">
                        <label className="block text-xs opacity-75 mb-1">Default Support Department</label>
                        <select
                          value={config.humanSupportRouting.defaultDepartment}
                          onChange={e =>
                            setConfig({
                              ...config,
                              humanSupportRouting: {
                                ...config.humanSupportRouting,
                                defaultDepartment: e.target.value as any
                              }
                            })
                          }
                          className={`w-full px-2.5 py-1.5 text-xs rounded-lg border ${inputCls}`}
                        >
                          <option value="reception">Reception</option>
                          <option value="sales">Sales</option>
                          <option value="support">Support</option>
                          <option value="accounts">Accounts</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FAQS */}
              {activeTab === 'faqs' && config && (
                <div className="space-y-4">
                  <div className={`p-4 rounded-xl border space-y-3 ${subCardCls}`}>
                    <h3 className="text-sm font-medium">Add Verified FAQ Entry</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Customer question..."
                        value={newFaq.question}
                        onChange={e => setNewFaq({ ...newFaq, question: e.target.value })}
                        className={`sm:col-span-2 px-3 py-2 text-xs rounded-lg border ${inputCls}`}
                      />
                      <input
                        type="text"
                        placeholder="Category (e.g. Pricing)"
                        value={newFaq.category}
                        onChange={e => setNewFaq({ ...newFaq, category: e.target.value })}
                        className={`px-3 py-2 text-xs rounded-lg border ${inputCls}`}
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Verified answer..."
                      value={newFaq.answer}
                      onChange={e => setNewFaq({ ...newFaq, answer: e.target.value })}
                      className={`w-full px-3 py-2 text-xs rounded-lg border ${inputCls}`}
                    />
                    <button
                      onClick={handleAddFaq}
                      className="px-3.5 py-1.5 rounded-lg bg-electric-500 text-navy-950 font-medium text-xs inline-flex items-center gap-1 hover:bg-electric-400"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add FAQ (Click Save below to persist)
                    </button>
                  </div>

                  <div className="space-y-2">
                    {config.faqs.map(faq => (
                      <div key={faq.id} className={`p-3 rounded-xl border flex justify-between gap-3 ${subCardCls}`}>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded bg-electric-500/15 text-electric-400 text-[10px] font-semibold uppercase">
                              {faq.category}
                            </span>
                            <span className="text-xs font-semibold">{faq.question}</span>
                          </div>
                          <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{faq.answer}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteFaq(faq.id)}
                          className="text-red-400 hover:text-red-300 self-start p-1"
                          aria-label="Delete FAQ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: HISTORY & ANALYTICS */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  {/* Analytics summary */}
                  {analytics && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className={`p-3 rounded-xl border ${subCardCls}`}>
                        <div className="text-[11px] opacity-70">Total Conversations</div>
                        <div className="text-xl font-bold mt-0.5">{analytics.totalConversations}</div>
                      </div>
                      <div className={`p-3 rounded-xl border ${subCardCls}`}>
                        <div className="text-[11px] opacity-70">Unresolved Queries</div>
                        <div className="text-xl font-bold text-amber-400 mt-0.5">
                          {analytics.unresolvedQueriesCount}
                        </div>
                      </div>
                      <div className={`p-3 rounded-xl border ${subCardCls}`}>
                        <div className="text-[11px] opacity-70">Human Support Requests</div>
                        <div className="text-xl font-bold text-sky-400 mt-0.5">
                          {analytics.humanSupportRequestsCount}
                        </div>
                      </div>
                      <div className={`p-3 rounded-xl border ${subCardCls}`}>
                        <div className="text-[11px] opacity-70">Callbacks Scheduled</div>
                        <div className="text-xl font-bold text-emerald-400 mt-0.5">
                          {analytics.callbacksScheduledCount}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Popular Questions */}
                  {analytics && analytics.popularQuestions.length > 0 && (
                    <div className={`p-3 rounded-xl border ${subCardCls}`}>
                      <div className="text-xs font-semibold mb-2">Popular Questions</div>
                      <div className="flex flex-wrap gap-2">
                        {analytics.popularQuestions.map((pq, i) => (
                          <span
                            key={i}
                            className={`px-2.5 py-1 rounded-lg text-xs border ${
                              isDark ? 'bg-navy-900 border-navy-700' : 'bg-white border-slate-200'
                            }`}
                          >
                            {pq.question} <strong className="text-electric-500">({pq.count})</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Search & Filter */}
                  <div className="flex flex-wrap gap-2 items-center">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                      <input
                        type="text"
                        placeholder="Search user, topic, or message..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleFilterHistory()}
                        className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border ${inputCls}`}
                      />
                    </div>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={unresolvedOnly}
                        onChange={e => setUnresolvedOnly(e.target.checked)}
                        className="accent-amber-500"
                      />
                      Unresolved Only
                    </label>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={humanOnly}
                        onChange={e => setHumanOnly(e.target.checked)}
                        className="accent-sky-500"
                      />
                      Human Support Only
                    </label>
                    <button
                      onClick={handleFilterHistory}
                      className="px-3 py-1.5 rounded-lg bg-electric-500 text-navy-950 font-medium text-xs"
                    >
                      Filter
                    </button>
                  </div>

                  {/* Conversation Master-Detail */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3 min-h-[260px]">
                    <div className={`md:col-span-2 rounded-xl border p-2 space-y-1.5 max-h-[300px] overflow-y-auto ${subCardCls}`}>
                      {conversations.length === 0 ? (
                        <div className="text-xs opacity-60 text-center py-8">No matching conversations found.</div>
                      ) : (
                        conversations.map(conv => (
                          <button
                            key={conv.sessionId}
                            onClick={() => setSelectedConv(conv)}
                            className={`w-full text-left p-2.5 rounded-lg border transition ${
                              selectedConv?.sessionId === conv.sessionId
                                ? 'border-electric-500 bg-electric-500/10'
                                : isDark
                                ? 'border-transparent hover:bg-navy-800'
                                : 'border-transparent hover:bg-slate-200/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-semibold truncate">{conv.userName}</span>
                              <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-500/20">
                                {conv.language}
                              </span>
                            </div>
                            <div className="text-[11px] opacity-70 truncate mt-0.5">
                              {conv.lastServiceTopic || `${conv.messages.length} messages`}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              {conv.unresolvedQueries?.length > 0 && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400">
                                  {conv.unresolvedQueries.length} unresolved
                                </span>
                              )}
                              {conv.humanSupportRequested && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 flex items-center gap-0.5">
                                  <PhoneCall className="w-2.5 h-2.5" /> Human
                                </span>
                              )}
                            </div>
                          </button>
                        ))
                      )}
                    </div>

                    <div className={`md:col-span-3 rounded-xl border p-3 max-h-[300px] overflow-y-auto space-y-2 ${subCardCls}`}>
                      {!selectedConv ? (
                        <div className="text-xs opacity-60 text-center py-10 flex flex-col items-center gap-2">
                          <MessageSquare className="w-6 h-6 opacity-50" />
                          Select a conversation to view full transcript
                        </div>
                      ) : (
                        <>
                          <div className="pb-2 border-b border-slate-500/20 flex flex-wrap justify-between gap-2 text-xs">
                            <div>
                              <strong>{selectedConv.userName}</strong> ({selectedConv.userRole})
                              {selectedConv.routedDepartment && (
                                <span className="ml-2 text-sky-400">
                                  • Routed: {selectedConv.routedDepartment.toUpperCase()}
                                </span>
                              )}
                            </div>
                            <span className="opacity-60">{selectedConv.sessionId}</span>
                          </div>
                          {selectedConv.messages.map(m => (
                            <div
                              key={m.id}
                              className={`p-2 rounded-lg text-xs ${
                                m.sender === 'user'
                                  ? 'bg-electric-500/15 border border-electric-500/30 ml-6'
                                  : isDark
                                  ? 'bg-navy-900 border border-navy-700 mr-6'
                                  : 'bg-white border border-slate-200 mr-6'
                              }`}
                            >
                              <div className="flex justify-between opacity-60 text-[10px] mb-0.5">
                                <span>{m.sender.toUpperCase()}</span>
                                <span>{m.timestamp}</span>
                              </div>
                              <p className="whitespace-pre-wrap">{m.text}</p>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {activeTab !== 'history' && config && (
          <div
            className={`flex items-center justify-end gap-2 px-5 py-3.5 border-t ${
              isDark ? 'border-navy-700 bg-navy-950/60' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <button
              onClick={onClose}
              className={`px-4 py-2 rounded-lg text-xs font-medium border ${
                isDark ? 'border-navy-700 hover:bg-navy-800' : 'border-slate-300 hover:bg-slate-100'
              }`}
            >
              Close
            </button>
            <button
              onClick={handleSaveConfig}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-electric-500 text-navy-950 font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-electric-400 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Changes
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
