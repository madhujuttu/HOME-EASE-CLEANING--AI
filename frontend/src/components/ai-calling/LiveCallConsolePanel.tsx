import React, { useState, useEffect, useRef } from 'react';
import { useCrm } from '../../context/CrmContext';
import { aiCallingApi, SUPPORTED_INDIAN_LANGUAGES } from '../../services/aiCallingApi';
import {
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  UserCheck,
  Send,
  Sparkles,
  CheckCircle2,
  Globe,
  AlertTriangle,
  Radio
} from 'lucide-react';

interface LiveCallConsolePanelProps {
  direction: 'inbound' | 'outbound';
  routings: any[];
  knowledgeBase: any;
  onCallFinalized: () => void;
}

export const LiveCallConsolePanel: React.FC<LiveCallConsolePanelProps> = ({
  direction,
  routings,
  knowledgeBase,
  onCallFinalized
}) => {
  const { customers, showToast } = useCrm();

  const [customerName, setCustomerName] = useState('Sophia Montgomery');
  const [phone, setPhone] = useState('+1 (555) 014-9921');
  const [selectedLang, setSelectedLang] = useState('en');
  const [callMode, setCallMode] = useState<'interactive_ai' | 'greeting_only'>('interactive_ai');
  const [outboundPurpose, setOutboundPurpose] = useState('service_enquiry_followup');
  const [aiInstructions, setAiInstructions] = useState('');

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState<Array<{ speaker: string; text: string; time: string }>>([]);
  const [keyPoints, setKeyPoints] = useState<string[]>([]);
  const [detectedIntent, setDetectedIntent] = useState('general');
  const [recommendedDept, setRecommendedDept] = useState<'sales' | 'support' | 'accounts' | 'reception'>('sales');
  const [transferInfo, setTransferInfo] = useState<any>(null);

  const [speechInput, setSpeechInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDept, setTransferDept] = useState<'sales' | 'support' | 'accounts' | 'reception'>('sales');
  const [simulateNoAnswer, setSimulateNoAnswer] = useState(false);

  const recognitionRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  useEffect(() => {
    let t: any;
    if (isActive) {
      t = setInterval(() => setSeconds(s => s + 1), 1000);
    }
    return () => clearInterval(t);
  }, [isActive]);

  const speak = (text: string, langCode: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const langObj = SUPPORTED_INDIAN_LANGUAGES.find(l => l.code === langCode) || SUPPORTED_INDIAN_LANGUAGES[0];
      const u = new SpeechSynthesisUtterance(text);
      u.lang = langObj.speechLocale;
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    } catch {}
  };

  const handleStartCall = async () => {
    try {
      setIsProcessing(true);
      const res = await aiCallingApi.startSession({
        direction,
        customerName,
        phone,
        language: selectedLang,
        callMode,
        purpose: direction === 'outbound' ? outboundPurpose : undefined,
        aiInstructions
      });
      setSessionId(res.session.sessionId);
      setIsActive(true);
      setSeconds(0);
      setTranscript(res.session.transcript || []);
      setKeyPoints([]);
      setDetectedIntent(res.session.detectedIntent || 'general');
      setTransferInfo(null);
      speak(res.openingMessage, res.session.language || selectedLang);
    } catch (err: any) {
      showToast('Call Start Failed', err.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSendTurn = async (textToSend?: string) => {
    const query = (textToSend ?? speechInput).trim();
    if (!query || !isActive) return;

    if (!textToSend) setSpeechInput('');
    setIsProcessing(true);

    try {
      const res = await aiCallingApi.sendTurn({
        sessionId: sessionId || undefined,
        query,
        customerName,
        phone,
        preferredLanguage: selectedLang,
        direction
      });

      const nowStr = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
      setTranscript(prev => [
        ...prev,
        { speaker: customerName || 'Customer', text: query, time: nowStr },
        { speaker: 'Aria (AI Voice)', text: res.answer, time: nowStr }
      ]);
      if (res.language && res.language !== selectedLang) {
        setSelectedLang(res.language);
      }
      setDetectedIntent(res.detectedIntent || 'general');
      setRecommendedDept(res.recommendedDepartment || 'reception');
      setKeyPoints(res.keyPoints || []);
      if (res.transferResult) {
        setTransferInfo(res.transferResult);
      }
      speak(res.answer, res.language || selectedLang);
    } catch (err: any) {
      showToast('Turn Error', err.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      try { recognitionRef.current?.stop(); } catch {}
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Speech Recognition Unavailable', 'Use Chrome/Edge for live mic input, or type/use sample phrases below.', 'warning');
      return;
    }

    const langObj = SUPPORTED_INDIAN_LANGUAGES.find(l => l.code === selectedLang) || SUPPORTED_INDIAN_LANGUAGES[0];
    const rec = new SpeechRecognition();
    rec.lang = langObj.speechLocale;
    rec.interimResults = false;
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    rec.onresult = (e: any) => {
      const text = e.results?.[0]?.[0]?.transcript;
      if (text) handleSendTurn(text);
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const handleExecuteTransfer = async () => {
    try {
      setIsProcessing(true);
      const res = await aiCallingApi.transferCall({
        sessionId: sessionId || undefined,
        department: transferDept,
        reason: keyPoints.join(' | ') || 'Customer requested employee assistance',
        simulateNoAnswer
      });

      const nowStr = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
      setTranscript(prev => [...prev, { speaker: 'Aria (AI Voice)', text: res.spokenMessage, time: nowStr }]);
      setTransferInfo(res);
      setShowTransferModal(false);
      speak(res.spokenMessage, selectedLang);
      showToast(
        res.transferred ? 'Call Transferred' : 'Callback Scheduled',
        res.transferred
          ? `Connected to ${res.employeeName} (${res.department.toUpperCase()} Ext #${res.extension})`
          : `No available staff in ${res.department}; priority callback saved.`,
        res.transferred ? 'success' : 'warning'
      );
    } catch (err: any) {
      showToast('Transfer Failed', err.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndCall = async () => {
    try { recognitionRef.current?.stop(); } catch {}
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsListening(false);

    try {
      await aiCallingApi.endSession({
        sessionId: sessionId || undefined,
        durationSeconds: Math.max(seconds, 12),
        customerName,
        phone,
        direction,
        language: selectedLang
      });
      setIsActive(false);
      setSessionId(null);
      showToast('Call Saved', 'Recording reference, transcript, summary & outcome saved to Call History.', 'success');
      onCallFinalized();
    } catch (err: any) {
      showToast('Save Error', err.message, 'error');
    }
  };

  const activeLangPack = SUPPORTED_INDIAN_LANGUAGES.find(l => l.code === selectedLang) || SUPPORTED_INDIAN_LANGUAGES[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: Caller Setup & Grounded KB Quick Reference */}
      <div className="space-y-4 text-xs">
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {direction === 'inbound' ? <PhoneIncoming className="w-4 h-4 text-blue-400" /> : <PhoneOutgoing className="w-4 h-4 text-electric-400" />}
              {direction === 'inbound' ? 'Incoming AI Reception' : 'Outgoing AI Call Console'}
            </h3>
            <span className="font-mono text-[10px] text-slate-400">{knowledgeBase?.registeredPhone}</span>
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-medium">Pick Existing Customer</label>
            <select
              disabled={isActive}
              onChange={e => {
                const c = customers.find(x => x.id === e.target.value);
                if (c) {
                  setCustomerName(c.name);
                  setPhone(c.phone);
                }
              }}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            >
              <option value="">-- Custom / Select CRM Customer --</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Customer Name</label>
              <input
                type="text"
                disabled={isActive}
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Phone Number</label>
              <input
                type="text"
                disabled={isActive}
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-medium flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-electric-400" />
              Conversation Language (Indian Languages)
            </label>
            <select
              value={selectedLang}
              onChange={e => setSelectedLang(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white font-semibold"
            >
              {SUPPORTED_INDIAN_LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>{l.name} ({l.nativeName}) — {l.speechLocale}</option>
              ))}
            </select>
          </div>

          {direction === 'outbound' && (
            <>
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Call Purpose</label>
                <select
                  disabled={isActive}
                  value={outboundPurpose}
                  onChange={e => setOutboundPurpose(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
                >
                  <option value="service_enquiry_followup">Service Enquiry Follow-Up</option>
                  <option value="appointment_reminder">Appointment Reminder</option>
                  <option value="payment_reminder">Payment Reminder</option>
                  <option value="renewal_reminder">Renewal Reminder</option>
                  <option value="festival_greeting">Festival Greeting (e.g. Diwali)</option>
                  <option value="birthday_greeting">Birthday Greeting</option>
                  <option value="anniversary_greeting">Anniversary Greeting</option>
                  <option value="follow_up">General Follow-Up</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Conversation Mode</label>
                <select
                  disabled={isActive}
                  value={callMode}
                  onChange={e => setCallMode(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
                >
                  <option value="interactive_ai">Two-Way Interactive AI Conversation</option>
                  <option value="greeting_only">Simple Greeting / Announcement</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1 font-medium">AI Instructions (Optional)</label>
                <input
                  type="text"
                  disabled={isActive}
                  value={aiInstructions}
                  onChange={e => setAiInstructions(e.target.value)}
                  placeholder="e.g. Mention Diwali wishes and check if service needed"
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
                />
              </div>
            </>
          )}

          {!isActive ? (
            <button
              onClick={handleStartCall}
              disabled={isProcessing}
              className="w-full py-3 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold shadow-glow-sm flex items-center justify-center gap-2"
            >
              <Radio className="w-4 h-4" />
              {direction === 'inbound' ? 'Answer Incoming Call with AI' : 'Place Outgoing AI Call'}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setTransferDept(recommendedDept);
                  setShowTransferModal(true);
                }}
                className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold flex items-center justify-center gap-1.5"
              >
                <UserCheck className="w-4 h-4" />
                Transfer
              </button>
              <button
                onClick={handleEndCall}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-1.5"
              >
                <PhoneOff className="w-4 h-4" />
                End & Save
              </button>
            </div>
          )}
        </div>

        {/* Captured Key Points & Intent */}
        <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-electric-400" />
              Live Call Intelligence
            </h4>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-electric-500/15 text-electric-400">
              {detectedIntent.replace(/_/g, ' ')}
            </span>
          </div>

          {transferInfo && (
            <div className={`p-2.5 rounded-xl border text-[11px] ${
              transferInfo.transferred || transferInfo.initiated
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}>
              {transferInfo.employeeName
                ? `Transferred to ${transferInfo.employeeName} (${transferInfo.department?.toUpperCase()})`
                : `Callback queued for ${transferInfo.department?.toUpperCase()} team`}
            </div>
          )}

          <ul className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
            {keyPoints.length === 0 ? (
              <li className="text-slate-400 italic">AI answers strictly from Knowledge Base & captures verified key points here.</li>
            ) : (
              keyPoints.map((kp, i) => (
                <li key={i} className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-electric-500 flex-shrink-0 mt-0.5" />
                  <span>{kp}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Right 2 cols: Live Two-Way Conversation */}
      <div className="lg:col-span-2 p-5 rounded-2xl bg-gradient-to-br from-navy-900 via-navy-850 to-navy-900 border border-navy-700 shadow-lg flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-navy-800">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-electric-400 animate-ping' : 'bg-slate-500'}`} />
            <div>
              <h3 className="text-sm font-extrabold text-white">
                {isActive ? `${direction.toUpperCase()} CALL ACTIVE: ${customerName}` : 'Voice Line Standby'}
              </h3>
              <p className="text-[11px] text-slate-400 font-mono">
                {activeLangPack.name} ({activeLangPack.speechLocale}) • Grounded Knowledge Base Active
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setTtsEnabled(v => !v)}
              className="p-2 rounded-xl bg-navy-800 text-slate-200 hover:text-electric-400"
              title="Toggle AI Spoken Audio"
            >
              {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <span className="font-mono text-xs font-bold text-electric-400 px-2.5 py-1 rounded-lg bg-navy-950">
              {Math.floor(seconds / 60).toString().padStart(2, '0')}:{(seconds % 60).toString().padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Transcript */}
        <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 h-72 overflow-y-auto custom-scrollbar space-y-2.5 text-xs">
          {transcript.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-2">
              <Sparkles className="w-8 h-8 text-electric-400/40" />
              <p>Start the call to test two-way multilingual conversations grounded in your Business Knowledge Base.</p>
            </div>
          ) : (
            transcript.map((line, idx) => (
              <div key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-[10px] text-slate-500 mt-0.5 flex-shrink-0">{line.time}</span>
                <div>
                  <span className={`font-bold font-mono ${line.speaker.includes('AI') ? 'text-electric-400' : 'text-blue-400'}`}>
                    {line.speaker}:
                  </span>
                  <span className="text-slate-200 ml-1.5 leading-relaxed">{line.text}</span>
                </div>
              </div>
            ))
          )}
          {isProcessing && <p className="text-electric-400 font-mono italic">Processing speech & checking verified Knowledge Base...</p>}
          <div ref={endRef} />
        </div>

        {/* Sample Language Prompts */}
        {isActive && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            {activeLangPack.samplePrompts.map((p, idx) => (
              <button
                key={idx}
                disabled={isProcessing}
                onClick={() => handleSendTurn(p)}
                className="px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 border border-navy-700 text-[11px] text-slate-200 whitespace-nowrap"
              >
                + "{p}"
              </button>
            ))}
          </div>
        )}

        {/* Voice Mic & Input */}
        <form
          onSubmit={e => {
            e.preventDefault();
            handleSendTurn();
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            disabled={!isActive}
            onClick={handleToggleMic}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 ${
              isListening ? 'bg-rose-600 text-white animate-pulse' : 'bg-navy-800 text-electric-400 border border-electric-500/30'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{isListening ? 'Listening...' : 'Speak'}</span>
          </button>

          <input
            type="text"
            disabled={!isActive}
            value={speechInput}
            onChange={e => setSpeechInput(e.target.value)}
            placeholder={isActive ? `Speak or type in ${activeLangPack.name}...` : 'Start a call first...'}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-navy-950 border border-navy-700 text-white text-xs focus:outline-none focus:border-electric-400 disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!isActive || isProcessing || !speechInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 disabled:opacity-40 text-navy-950 font-bold text-xs flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>

      {/* Employee Call Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 p-6 space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-amber-400" />
              Transfer Active Call to Employee
            </h3>
            <p className="text-slate-400">
              Checks employee availability in the target department, shares AI summary with the agent, and falls back to priority callback if unanswered.
            </p>

            <div>
              <label className="block text-slate-400 mb-1 font-medium">Target Department</label>
              <select
                value={transferDept}
                onChange={e => setTransferDept(e.target.value as any)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              >
                <option value="sales">Sales Team (Pricing & New Bookings)</option>
                <option value="support">Support Team (Technical & Active Jobs)</option>
                <option value="accounts">Accounts Team (Payments, Invoices & Refunds)</option>
                <option value="reception">Reception (General Enquiries)</option>
              </select>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-300 block">Available Agents in {transferDept.toUpperCase()}:</span>
              {routings
                .filter(r => r.department === transferDept)
                .map(r => (
                  <div key={r.employeeId} className="flex justify-between text-[11px]">
                    <span className="text-slate-900 dark:text-white font-semibold">{r.employeeName} (Ext #{r.extension})</span>
                    <span className={r.availability === 'available' ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                      {r.availability}
                    </span>
                  </div>
                ))}
            </div>

            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateNoAnswer}
                onChange={e => setSimulateNoAnswer(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Test Employee No-Answer Fallback (Return to AI & Schedule Callback)</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-navy-800">
              <button
                onClick={() => setShowTransferModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteTransfer}
                disabled={isProcessing}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
