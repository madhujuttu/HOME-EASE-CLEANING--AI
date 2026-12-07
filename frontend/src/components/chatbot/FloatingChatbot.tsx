import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  MessageSquare,
  X,
  Minimize2,
  Maximize2,
  Send,
  RotateCcw,
  Settings,
  PhoneCall,
  CalendarClock,
  Globe,
  RefreshCw,
  AlertCircle,
  Sparkles,
  UserCheck,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import {
  chatbotApi,
  getStoredSessionId,
  setStoredSessionId,
  type ChatbotMessage,
  type ChatbotPublicConfig,
  type ChatUserContext
} from '../../services/chatbotApi';
import { ChatbotAdminModal } from './ChatbotAdminModal';

const LANG_OPTIONS: Record<string, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  te: 'తెలుగు (Telugu)',
  ta: 'தமிழ் (Tamil)',
  kn: 'ಕನ್ನಡ (Kannada)',
  ml: 'മലയാളം (Malayalam)'
};

export const FloatingChatbot: React.FC = () => {
  const { isAuthenticated, role, currentUser, theme } = useCrm();
  const isDark = theme === 'dark';

  const userContext: ChatUserContext = useMemo(
    () => ({
      isAuthenticated,
      id: currentUser?.id,
      name: currentUser?.name,
      role
    }),
    [isAuthenticated, currentUser?.id, currentUser?.name, role]
  );

  const isAdminOrManager = isAuthenticated && (role === 'admin' || role === 'manager');

  const [config, setConfig] = useState<ChatbotPublicConfig>({
    enabled: true,
    botName: 'Aria — HomeEase AI Support',
    avatarUrl: '/logo.png',
    welcomeMessage:
      'Hello! Welcome to HomeEase Guru. Ask me about services, verified pricing, timings, app help, or connect with our team.',
    isAvailable: true,
    availabilityMessage: 'Online • Instant Verified Support',
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'hi', 'te', 'ta', 'kn', 'ml'],
    suggestedQuestions: [
      'What cleaning services and pricing do you offer?',
      'What are your business timings?',
      'What is your cancellation & warranty policy?',
      'I want to speak with a human representative'
    ],
    humanSupportEnabled: true,
    enableCallback: true,
    enableAiCallingConnect: true
  });

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [sessionId, setSessionId] = useState<string | null>(() => getStoredSessionId(userContext));
  const [messages, setMessages] = useState<ChatbotMessage[]>([]);
  const [language, setLanguage] = useState<string>('en');
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [errorState, setErrorState] = useState<{ message: string; retryText?: string } | null>(null);

  // Human support callback & call connection state
  const [callbackOpenForMsgId, setCallbackOpenForMsgId] = useState<string | null>(null);
  const [callbackName, setCallbackName] = useState('');
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackTime, setCallbackTime] = useState('Today, within 30 minutes');
  const [callbackDept, setCallbackDept] = useState<'sales' | 'support' | 'accounts' | 'reception'>('support');
  const [callbackSubmitting, setCallbackSubmitting] = useState(false);
  const [callConnectingMsgId, setCallConnectingMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const fetchPublicConfig = async () => {
    try {
      const res = await chatbotApi.getPublicConfig();
      if (res.data) {
        setConfig(res.data);
        setLanguage(prev =>
          res.data!.supportedLanguages.includes(prev) ? prev : res.data!.defaultLanguage || 'en'
        );
      }
    } catch {
      // Fall back to default public config if backend temporarily unavailable
    }
  };

  useEffect(() => {
    fetchPublicConfig();
  }, []);

  // Re-sync stored session scope when auth state changes
  useEffect(() => {
    const scopedId = getStoredSessionId(userContext);
    setSessionId(scopedId);
    setMessages([]);
    if (isAuthenticated && currentUser?.name) {
      setCallbackName(currentUser.name);
      if (currentUser.phone) setCallbackPhone(currentUser.phone);
    }
  }, [isAuthenticated, currentUser?.id]);

  // Initialize or resume session when popup opens
  const ensureSession = async (targetLanguage?: string): Promise<string | null> => {
    setInitializing(true);
    setErrorState(null);
    try {
      const stored = sessionId || getStoredSessionId(userContext) || undefined;
      const res = await chatbotApi.createOrResumeSession({
        sessionId: stored,
        language: targetLanguage || language,
        user: userContext
      });
      if (res.data) {
        setSessionId(res.data.sessionId);
        setStoredSessionId(res.data.sessionId, userContext);
        setMessages(res.data.messages || []);
        if (res.data.language) setLanguage(res.data.language);
        return res.data.sessionId;
      }
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Unable to connect to assistant right now.' });
      if (messages.length === 0) {
        setMessages([
          {
            id: 'local-welcome',
            sender: 'bot',
            text: config.welcomeMessage,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      }
    } finally {
      setInitializing(false);
    }
    return null;
  };

  useEffect(() => {
    if (isOpen && !isMinimized && messages.length === 0 && !initializing) {
      ensureSession();
    }
  }, [isOpen, isMinimized]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen, isMinimized]);

  const handleToggleWidget = () => {
    if (!isOpen) {
      setIsOpen(true);
      setIsMinimized(false);
      setTimeout(() => inputRef.current?.focus(), 180);
    } else if (isMinimized) {
      setIsMinimized(false);
      setTimeout(() => inputRef.current?.focus(), 180);
    } else {
      setIsMinimized(true);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setIsMinimized(false);
    setIsMaximized(false);
  };

  const handleClearConversation = async () => {
    setErrorState(null);
    if (!sessionId) {
      await ensureSession(language);
      return;
    }
    try {
      setInitializing(true);
      const res = await chatbotApi.clearSession(sessionId, userContext);
      if (res.data) {
        setMessages(res.data.messages || []);
        setCallbackOpenForMsgId(null);
      }
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Could not clear conversation.' });
    } finally {
      setInitializing(false);
    }
  };

  const handleSend = async (textOverride?: string) => {
    const trimmed = (textOverride ?? inputValue).trim();
    if (!trimmed || isTyping || !config.enabled) return;

    if (!textOverride) setInputValue('');
    setErrorState(null);

    const optimisticId = `temp-u-${Date.now()}`;
    const optimisticMsg: ChatbotMessage = {
      id: optimisticId,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setIsTyping(true);

    try {
      const res = await chatbotApi.sendMessage({
        sessionId: sessionId || undefined,
        message: trimmed,
        preferredLanguage: language,
        user: userContext
      });
      if (res.data?.conversation) {
        setSessionId(res.data.conversation.sessionId);
        setStoredSessionId(res.data.conversation.sessionId, userContext);
        setMessages(res.data.conversation.messages);
        if (res.data.conversation.language) {
          setLanguage(res.data.conversation.language);
        }
      }
    } catch (err: any) {
      setMessages(prev => prev.filter(m => m.id !== optimisticId));
      setErrorState({
        message: err?.message || 'Message could not be delivered.',
        retryText: trimmed
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmitCallback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId || !callbackPhone.trim() || callbackSubmitting) return;
    setCallbackSubmitting(true);
    setErrorState(null);
    try {
      const res = await chatbotApi.requestCallback({
        sessionId,
        phone: callbackPhone.trim(),
        customerName: callbackName.trim() || undefined,
        preferredTime: callbackTime.trim() || undefined,
        department: callbackDept,
        user: userContext
      });
      if (res.botMessage) {
        setMessages(prev => [...prev, res.botMessage!]);
      }
      setCallbackOpenForMsgId(null);
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Failed to schedule callback.' });
    } finally {
      setCallbackSubmitting(false);
    }
  };

  const handleConnectCall = async (msgId: string, department: string) => {
    if (!sessionId || callConnectingMsgId) return;
    setCallConnectingMsgId(msgId);
    setErrorState(null);
    try {
      const dept = (['sales', 'support', 'accounts', 'reception'].includes(department)
        ? department
        : 'reception') as 'sales' | 'support' | 'accounts' | 'reception';
      const res = await chatbotApi.connectToEmployee({
        sessionId,
        phone: callbackPhone.trim() || undefined,
        customerName: callbackName.trim() || currentUser?.name,
        department: dept,
        user: userContext
      });
      if (res.botMessage) {
        setMessages(prev => [...prev, res.botMessage!]);
      }
    } catch (err: any) {
      setErrorState({ message: err?.message || 'Unable to connect to an employee right now.' });
    } finally {
      setCallConnectingMsgId(null);
    }
  };

  // Hide widget for regular visitors when admin disables chatbot (admins still see launcher so they can re-enable it)
  if (!config.enabled && !isAdminOrManager) {
    return null;
  }

  const popupBg = isDark
    ? 'bg-navy-900/95 border-navy-700 text-slate-100 shadow-2xl shadow-black/60'
    : 'bg-white border-slate-200 text-slate-900 shadow-2xl shadow-slate-900/15';
  const headerBg = isDark
    ? 'bg-gradient-to-r from-navy-950 via-navy-900 to-navy-850 border-navy-700'
    : 'bg-gradient-to-r from-slate-900 via-slate-800 to-navy-900 text-white border-slate-700';

  const dimensionsCls = isMaximized
    ? 'w-[calc(100vw-1.5rem)] sm:w-[540px] md:w-[640px] h-[min(84vh,680px)]'
    : 'w-[calc(100vw-1.5rem)] sm:w-[390px] h-[min(76vh,560px)]';

  return (
    <>
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end gap-3 pointer-events-none">
        {/* Expanded Chat Popup */}
        {isOpen && !isMinimized && (
          <div
            className={`pointer-events-auto flex flex-col rounded-2xl border backdrop-blur-xl overflow-hidden transition-all duration-200 ease-out animate-[fadeIn_0.18s_ease-out] ${dimensionsCls} ${popupBg}`}
            role="dialog"
            aria-label={config.botName}
          >
            {/* Header */}
            <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${headerBg}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-xl bg-electric-500/15 border border-electric-500/40 flex items-center justify-center overflow-hidden shrink-0">
                  {config.avatarUrl && !avatarFailed ? (
                    <img
                      src={config.avatarUrl}
                      alt={config.botName}
                      onError={() => setAvatarFailed(true)}
                      className="w-7 h-7 object-contain"
                    />
                  ) : (
                    <Bot className="w-5 h-5 text-electric-400" />
                  )}
                  <span
                    className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-navy-950 ${
                      config.enabled && config.isAvailable ? 'bg-electric-500' : 'bg-amber-400'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate">{config.botName}</h3>
                  <p className="text-[11px] text-slate-300 truncate flex items-center gap-1">
                    <span
                      className={`inline-block w-1.5 h-1.5 rounded-full ${
                        config.enabled && config.isAvailable ? 'bg-electric-400' : 'bg-amber-400'
                      }`}
                    />
                    {config.enabled ? config.availabilityMessage : 'Disabled (Admin Preview)'}
                  </p>
                </div>
              </div>

              {/* Header Controls */}
              <div className="flex items-center gap-1 shrink-0">
                {/* Language switcher */}
                <div className="relative flex items-center bg-white/10 rounded-lg px-1.5 py-1">
                  <Globe className="w-3 h-3 text-electric-400 mr-1" />
                  <select
                    value={language}
                    onChange={e => setLanguage(e.target.value)}
                    aria-label="Select chat language"
                    className="bg-transparent text-[11px] font-medium text-white focus:outline-none cursor-pointer"
                  >
                    {config.supportedLanguages.map(code => (
                      <option key={code} value={code} className="bg-navy-900 text-white">
                        {code.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                {isAdminOrManager && (
                  <button
                    onClick={() => setShowAdminModal(true)}
                    title="Chatbot Admin Settings & Analytics"
                    className="p-1.5 rounded-lg text-slate-300 hover:text-electric-400 hover:bg-white/10 transition"
                    aria-label="Chatbot admin settings"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={handleClearConversation}
                  title="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                  aria-label="Clear conversation"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => setIsMaximized(v => !v)}
                  title={isMaximized ? 'Restore size' : 'Maximize'}
                  className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                  aria-label={isMaximized ? 'Restore chat size' : 'Maximize chat'}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => setIsMinimized(true)}
                  title="Minimize"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                  aria-label="Minimize chat"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={handleClose}
                  title="Close"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-red-300 hover:bg-white/10 transition"
                  aria-label="Close chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Language Sub-banner */}
            {language !== 'en' && (
              <div
                className={`px-3 py-1 text-[11px] flex items-center justify-between border-b ${
                  isDark ? 'bg-navy-850 border-navy-700 text-electric-400' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                <span>Language: {LANG_OPTIONS[language] || language.toUpperCase()}</span>
                <button onClick={() => setLanguage('en')} className="underline hover:opacity-80">
                  Switch to EN
                </button>
              </div>
            )}

            {/* Messages Container */}
            <div
              className={`flex-1 overflow-y-auto px-3.5 py-3 space-y-3 ${
                isDark ? 'bg-navy-950/50' : 'bg-slate-50/70'
              }`}
            >
              {initializing && messages.length === 0 ? (
                <div className="h-full flex items-center justify-center gap-2 text-xs opacity-70">
                  <Loader2 className="w-4 h-4 animate-spin text-electric-500" />
                  Starting conversation...
                </div>
              ) : (
                messages.map(msg => {
                  const isUser = msg.sender === 'user';
                  const hs = msg.humanSupportOptions;

                  return (
                    <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-sm ${
                          isUser
                            ? 'bg-electric-500 text-navy-950 font-medium rounded-br-sm'
                            : isDark
                            ? 'bg-navy-800 border border-navy-700 text-slate-100 rounded-bl-sm'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                        {/* Human Support & AI Calling Handoff Card */}
                        {hs && (
                          <div
                            className={`mt-2.5 pt-2.5 border-t space-y-2 ${
                              isDark ? 'border-navy-700' : 'border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] font-semibold">
                              <span className="flex items-center gap-1 text-electric-500">
                                <UserCheck className="w-3.5 h-3.5" />
                                {hs.department.toUpperCase()} Support Team
                              </span>
                            </div>

                            {hs.availableEmployees.length > 0 && (
                              <div className="space-y-1">
                                {hs.availableEmployees.slice(0, 2).map(emp => (
                                  <div
                                    key={emp.employeeId}
                                    className={`px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 ${
                                      isDark ? 'bg-navy-900/90' : 'bg-slate-100'
                                    }`}
                                  >
                                    <div className="truncate">
                                      <span className="font-medium">{emp.employeeName}</span>
                                      <span className="opacity-70 ml-1">({emp.extension})</span>
                                    </div>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0">
                                      {emp.availability}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {hs.canRequestCallback && (
                                <button
                                  onClick={() => {
                                    setCallbackDept((hs.department as any) || 'support');
                                    setCallbackOpenForMsgId(
                                      callbackOpenForMsgId === msg.id ? null : msg.id
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-electric-500 text-navy-950 font-semibold text-[11px] hover:bg-electric-400 transition"
                                >
                                  <CalendarClock className="w-3 h-3" />
                                  Request Callback
                                </button>
                              )}
                              {hs.canConnectCall && (
                                <button
                                  onClick={() => handleConnectCall(msg.id, hs.department)}
                                  disabled={callConnectingMsgId === msg.id}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium text-[11px] transition ${
                                    isDark
                                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                                      : 'border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100'
                                  }`}
                                >
                                  {callConnectingMsgId === msg.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <PhoneCall className="w-3 h-3" />
                                  )}
                                  Talk to an Employee
                                </button>
                              )}
                            </div>

                            {/* Inline Callback Form */}
                            {callbackOpenForMsgId === msg.id && (
                              <form
                                onSubmit={handleSubmitCallback}
                                className={`mt-2 p-2.5 rounded-xl border space-y-2 ${
                                  isDark ? 'bg-navy-950 border-navy-700' : 'bg-slate-50 border-slate-300'
                                }`}
                              >
                                <input
                                  type="text"
                                  placeholder="Your name"
                                  value={callbackName}
                                  onChange={e => setCallbackName(e.target.value)}
                                  className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                    isDark ? 'bg-navy-900 border-navy-700 text-white' : 'bg-white border-slate-300'
                                  }`}
                                />
                                <input
                                  type="tel"
                                  required
                                  placeholder="Phone number * (e.g. +91 98765 43210)"
                                  value={callbackPhone}
                                  onChange={e => setCallbackPhone(e.target.value)}
                                  className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                    isDark ? 'bg-navy-900 border-navy-700 text-white' : 'bg-white border-slate-300'
                                  }`}
                                />
                                <input
                                  type="text"
                                  placeholder="Preferred time (e.g. Today 4 PM)"
                                  value={callbackTime}
                                  onChange={e => setCallbackTime(e.target.value)}
                                  className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                    isDark ? 'bg-navy-900 border-navy-700 text-white' : 'bg-white border-slate-300'
                                  }`}
                                />
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setCallbackOpenForMsgId(null)}
                                    className="px-2.5 py-1 rounded text-[11px] opacity-75 hover:opacity-100"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={callbackSubmitting}
                                    className="px-3 py-1 rounded-lg bg-electric-500 text-navy-950 font-semibold text-[11px] inline-flex items-center gap-1"
                                  >
                                    {callbackSubmitting ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <CheckCircle2 className="w-3 h-3" />
                                    )}
                                    Confirm Callback
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        )}
                      </div>
                      <span className="text-[10px] opacity-50 mt-1 px-1">{msg.timestamp}</span>
                    </div>
                  );
                })
              )}

              {/* Suggested Quick Questions (shown near top when only welcome or 1-2 messages exist) */}
              {messages.length <= 2 && config.suggestedQuestions.length > 0 && !isTyping && (
                <div className="pt-1 space-y-1.5">
                  <div className="text-[11px] font-medium opacity-60 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-electric-500" />
                    Suggested questions
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {config.suggestedQuestions.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(q)}
                        className={`text-left text-[11px] px-2.5 py-1.5 rounded-xl border transition ${
                          isDark
                            ? 'bg-navy-900 border-navy-700 text-slate-200 hover:border-electric-500/60 hover:text-electric-400'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Typing Indicator */}
              {isTyping && (
                <div className="flex items-start">
                  <div
                    className={`px-3.5 py-2.5 rounded-2xl rounded-bl-sm border flex items-center gap-1.5 ${
                      isDark ? 'bg-navy-800 border-navy-700' : 'bg-white border-slate-200'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-electric-500 animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-electric-500 animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-electric-500 animate-bounce" />
                  </div>
                </div>
              )}

              {/* Error & Retry Banner */}
              {errorState && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">{errorState.message}</span>
                  </div>
                  {errorState.retryText && (
                    <button
                      onClick={() => handleSend(errorState.retryText)}
                      className="px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30 font-semibold text-[11px] inline-flex items-center gap-1 shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Footer */}
            <div
              className={`p-3 border-t ${
                isDark ? 'bg-navy-900 border-navy-700' : 'bg-white border-slate-200'
              }`}
            >
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  disabled={!config.enabled || isTyping}
                  onChange={e => setInputValue(e.target.value)}
                  placeholder={
                    config.enabled
                      ? 'Ask about services, prices, timings, or human support...'
                      : 'Chatbot is currently disabled'
                  }
                  className={`flex-1 px-3.5 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-electric-500/50 ${
                    isDark
                      ? 'bg-navy-950 border-navy-700 text-white placeholder-slate-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!config.enabled || isTyping || !inputValue.trim()}
                  className="p-2.5 rounded-xl bg-electric-500 text-navy-950 hover:bg-electric-400 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-glow-sm"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Minimized Pill Bar */}
        {isOpen && isMinimized && (
          <div
            className={`pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-full border shadow-xl transition-all duration-200 ${popupBg}`}
          >
            <button
              onClick={() => setIsMinimized(false)}
              className="flex items-center gap-2 text-xs font-semibold"
            >
              <span className="w-2 h-2 rounded-full bg-electric-500 animate-pulse" />
              <span className="max-w-[180px] truncate">{config.botName}</span>
            </button>
            <button
              onClick={() => setIsMinimized(false)}
              className="p-1 rounded-full hover:bg-electric-500/15 text-electric-500"
              aria-label="Restore chat"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleClose}
              className="p-1 rounded-full hover:bg-red-500/15 text-slate-400 hover:text-red-400"
              aria-label="Close chat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Floating Launcher Button */}
        <button
          onClick={handleToggleWidget}
          aria-label={isOpen && !isMinimized ? 'Minimize AI chatbot' : 'Open AI chatbot'}
          className={`pointer-events-auto group relative h-14 w-14 rounded-full flex items-center justify-center transition-all duration-200 shadow-xl hover:scale-105 active:scale-95 ${
            isOpen && !isMinimized
              ? 'bg-navy-800 border-2 border-electric-500 text-electric-400'
              : 'bg-gradient-to-br from-electric-400 to-electric-600 text-navy-950 shadow-glow'
          }`}
        >
          {isOpen && !isMinimized ? (
            <X className="w-6 h-6" />
          ) : config.avatarUrl && !avatarFailed ? (
            <img
              src={config.avatarUrl}
              alt={config.botName}
              onError={() => setAvatarFailed(true)}
              className="w-8 h-8 object-contain"
            />
          ) : (
            <MessageSquare className="w-6 h-6" />
          )}

          {/* Live Availability Dot */}
          <span
            className={`absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-navy-950 ${
              config.enabled && config.isAvailable ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </button>
      </div>

      {/* Admin Configuration & Analytics Modal (inside chatbot module) */}
      {isAdminOrManager && (
        <ChatbotAdminModal
          isOpen={showAdminModal}
          onClose={() => setShowAdminModal(false)}
          userContext={userContext}
          isDark={isDark}
          onConfigUpdated={fetchPublicConfig}
        />
      )}
    </>
  );
};
