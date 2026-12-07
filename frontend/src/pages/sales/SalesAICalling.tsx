import React, { useState, useEffect, useRef } from 'react';
import { useCrm } from '../../context/CrmContext';
import { api } from '../../services/api';
import { analyzeVoiceTurnLocally, VoiceTurnAnalysis } from '../../utils/voiceAssistantLocal';
import { CallDetectedIntent } from '../../types';
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Sparkles,
  Volume2,
  VolumeX,
  CheckCircle2,
  Lightbulb,
  Send,
  Bell,
  Wrench
} from 'lucide-react';

export const SalesAICalling: React.FC = () => {
  const { currentUser, leads, services, followUps, addCallLog, showToast } = useCrm();

  const [activeLead, setActiveLead] = useState<any>(leads[0]);
  const [isCalling, setIsCalling] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  // Live real-time transcript stream
  const [liveTranscript, setLiveTranscript] = useState<{ speaker: string; text: string; time: string }[]>([]);
  const [customerInput, setCustomerInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);

  const [detectedIntent, setDetectedIntent] = useState<CallDetectedIntent>('general');
  const [capturedKeyPoints, setCapturedKeyPoints] = useState<string[]>([]);
  const [capturedService, setCapturedService] = useState<string | undefined>(undefined);
  const [capturedReminder, setCapturedReminder] = useState<VoiceTurnAnalysis['reminderSuggestion'] | undefined>(undefined);
  const [recommendedAction, setRecommendedAction] = useState('Listen for customer enquiry or callback reminder.');

  const recognitionRef = useRef<any>(null);

  // AI live objection prompt suggestions
  const [aiPrompts, setAiPrompts] = useState<string[]>([
    `Greeting: Introduce yourself as ${currentUser.name || 'Sales Specialist'} with HomeEase Guru Voice Assistant.`,
    'Ask if the customer needs any service pricing details or would like to set a callback reminder.'
  ]);

  useEffect(() => {
    if (!activeLead && leads.length > 0) {
      setActiveLead(leads[0]);
    }
  }, [leads, activeLead]);

  useEffect(() => {
    let interval: any;
    if (isCalling) {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isCalling]);

  const formatTimer = (secs: number) =>
    `${Math.floor(secs / 60).toString().padStart(2, '0')}:${(secs % 60).toString().padStart(2, '0')}`;

  const speakText = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    } catch {}
  };

  const handleStartCall = () => {
    const custName = activeLead?.name || 'Valued Customer';
    const custPhone = activeLead?.phone || '+1 (555) 000-0000';
    setIsCalling(true);
    setCallDuration(0);
    setDetectedIntent('general');
    setCapturedKeyPoints([]);
    setCapturedService(undefined);
    setCapturedReminder(undefined);
    setRecommendedAction('Capture service enquiry or reminder and sync to dashboard.');

    const greeting = `Hello ${custName}! This is ${currentUser.name || 'Marcus Vance'} with HomeEase Guru AI Assistant. How can I assist with your service enquiry or reminder today?`;
    setLiveTranscript([
      { speaker: 'System', text: `Call connected to ${custName} (${custPhone})`, time: '00:01' },
      { speaker: 'Aria (AI Voice)', text: greeting, time: '00:03' }
    ]);
    speakText(greeting);
  };

  const processCustomerTurn = async (text: string) => {
    const clean = text.trim();
    if (!clean || !isCalling) return;

    const custName = activeLead?.name || 'Valued Customer';
    const custPhone = activeLead?.phone || '';

    setLiveTranscript(prev => [...prev, { speaker: custName, text: clean, time: formatTimer(callDuration) }]);
    setCustomerInput('');
    setIsProcessing(true);

    let result: VoiceTurnAnalysis | null = null;
    try {
      const apiRes = await api.processVoiceAssistantTurn({
        query: clean,
        customerName: custName,
        phone: custPhone
      });
      if (apiRes && apiRes.success && apiRes.answer) result = apiRes;
    } catch {}

    if (!result) {
      result = analyzeVoiceTurnLocally({
        query: clean,
        customerName: custName,
        phone: custPhone,
        services,
        followUps
      });
    }

    setIsProcessing(false);
    setLiveTranscript(prev => [
      ...prev,
      { speaker: 'Aria (AI Voice)', text: result!.answer, time: formatTimer(callDuration + 1) }
    ]);
    speakText(result.answer);

    setDetectedIntent(prev => (prev === 'general' ? result!.detectedIntent : prev === result!.detectedIntent ? prev : 'mixed'));
    setCapturedKeyPoints(prev => {
      const next = [...prev];
      result!.keyPoints.forEach(k => {
        if (!next.includes(k)) next.push(k);
      });
      return next;
    });
    if (result.serviceEnquired) setCapturedService(result.serviceEnquired);
    if (result.reminderSuggestion) setCapturedReminder(result.reminderSuggestion);
    setRecommendedAction(result.recommendedAction);
    setAiPrompts([
      `Detected Intent: ${result.detectedIntent.replace('_', ' ').toUpperCase()}`,
      `Recommended Next Action: ${result.recommendedAction}`
    ]);
  };

  const handleToggleMic = () => {
    if (isListeningMic) {
      try { recognitionRef.current?.stop(); } catch {}
      setIsListeningMic(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Mic Unavailable', 'Speech recognition not supported in this browser; type below instead.', 'warning');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.onstart = () => setIsListeningMic(true);
    rec.onend = () => setIsListeningMic(false);
    rec.onerror = () => setIsListeningMic(false);
    rec.onresult = (e: any) => {
      const spoken = e.results?.[0]?.[0]?.transcript;
      if (spoken) processCustomerTurn(spoken);
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const handleEndCall = async () => {
    try { recognitionRef.current?.stop(); } catch {}
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsListeningMic(false);
    setIsCalling(false);

    const custName = activeLead?.name || 'Valued Customer';
    const custPhone = activeLead?.phone || '+1 (555) 000-0000';
    const finalPoints = capturedKeyPoints.length > 0 ? capturedKeyPoints : [`Completed call with ${custName}`];

    await addCallLog({
      type: 'outbound',
      customerName: custName,
      phone: custPhone,
      durationSeconds: Math.max(callDuration, 10),
      status: 'completed',
      agentType: 'ai_voice',
      agentName: `${currentUser.name || 'Sales Rep'} + Aria Voice AI`,
      sentiment: 'positive',
      consentGiven: true,
      summary: `AI Voice consultation with ${custName}. ${capturedService ? `Service: ${capturedService}. ` : ''}${capturedReminder ? `Reminder: ${capturedReminder.scheduledDateTime}.` : ''}`,
      detectedIntent,
      keyPoints: finalPoints,
      serviceEnquired: capturedService,
      reminderScheduled: capturedReminder ? `${capturedReminder.scheduledDateTime} — ${capturedReminder.purpose}` : undefined,
      reminderSuggestion: capturedReminder,
      extractedRequirements: finalPoints,
      recommendedAction,
      transcript: liveTranscript
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            AI Sales Voice Assistant Studio
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-electric-500/20 text-electric-400 font-mono font-bold">
              Enquiries & Reminders
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live voice detection for service enquiries and customer reminders — key points auto-save to your Dashboard.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Lead Selector & Captured Key Points in Hand */}
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Target Lead</h3>

            <div>
              <label className="block text-slate-400 mb-1 font-medium">Select Lead to Call</label>
              <select
                value={activeLead?.id || ''}
                onChange={e => setActiveLead(leads.find(l => l.id === e.target.value))}
                disabled={isCalling}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white font-medium"
              >
                {leads.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.serviceInterest})
                  </option>
                ))}
              </select>
            </div>

            {activeLead && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Phone</span>
                  <span className="font-mono text-slate-900 dark:text-white font-bold">{activeLead.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Service</span>
                  <span className="font-bold text-electric-400 truncate max-w-[150px]">{activeLead.serviceInterest}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Estimated Value</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">₹{activeLead.estimatedValue}</span>
                </div>
              </div>
            )}

            {!isCalling ? (
              <button
                onClick={handleStartCall}
                className="w-full py-3 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold text-xs shadow-glow-sm flex items-center justify-center gap-2 transition-all"
              >
                <Phone className="w-4 h-4" />
                Start Live AI Voice Session
              </button>
            ) : (
              <button
                onClick={handleEndCall}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg flex items-center justify-center gap-2 transition-all"
              >
                <PhoneOff className="w-4 h-4" />
                End Call & Save Key Points
              </button>
            )}
          </div>

          {/* Live Key Points in Hand */}
          <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-electric-500" />
                Key Points in Hand
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-electric-500/15 text-electric-400">
                {detectedIntent.replace('_', ' ')}
              </span>
            </div>

            {capturedService && (
              <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center gap-2 text-blue-400 font-semibold">
                <Wrench className="w-3.5 h-3.5" />
                <span>{capturedService}</span>
              </div>
            )}

            {capturedReminder && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-semibold space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  <span>{capturedReminder.scheduledDateTime}</span>
                </div>
                <p className="text-[11px] opacity-85">{capturedReminder.purpose}</p>
              </div>
            )}

            <ul className="space-y-1.5">
              {capturedKeyPoints.length === 0 ? (
                <li className="text-slate-400 italic">Key points will auto-populate as the customer speaks.</li>
              ) : (
                capturedKeyPoints.map((kp, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-electric-500 flex-shrink-0 mt-0.5" />
                    <span>{kp}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        {/* Center: Live Call Monitor & Voice Controls */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-navy-800">
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${isCalling ? 'bg-electric-400 animate-ping' : 'bg-slate-400'}`} />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isCalling ? `On Call: ${activeLead?.name || 'Customer'}` : 'Call Audio Inactive'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setVoiceReplyEnabled(v => !v)}
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-navy-800 text-slate-500 dark:text-slate-300"
                  title="Toggle spoken voice reply"
                >
                  {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <span className="font-mono text-xs font-bold text-electric-400">{formatTimer(callDuration)}</span>
              </div>
            </div>

            {/* Waveform */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex items-center justify-center gap-1.5 h-12">
              {[30, 60, 90, 45, 100, 35, 75, 80, 20, 85, 95, 40, 70, 80, 50].map((h, i) => (
                <div
                  key={i}
                  className={`w-1.5 rounded-full transition-all ${isListeningMic ? 'bg-rose-400' : 'bg-electric-400'}`}
                  style={{ height: `${h * (isCalling ? 1 : 0.15)}%` }}
                />
              ))}
            </div>

            {/* Live Transcript */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 h-56 overflow-y-auto custom-scrollbar space-y-2 text-xs">
              {liveTranscript.length === 0 ? (
                <p className="text-slate-400 text-center py-8 italic">
                  Press "Start Live AI Voice Session" to detect customer service enquiries & reminders.
                </p>
              ) : (
                liveTranscript.map((t, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-[10px] text-slate-400 mt-0.5">{t.time}</span>
                    <span className={`font-bold ${t.speaker.includes('AI') ? 'text-electric-400' : 'text-blue-400'}`}>{t.speaker}:</span>
                    <span className="text-slate-800 dark:text-slate-200">{t.text}</span>
                  </div>
                ))
              )}
              {isProcessing && <p className="text-electric-400 font-mono italic">Detecting intent & extracting key points...</p>}
            </div>

            {isCalling && (
              <form
                onSubmit={e => {
                  e.preventDefault();
                  processCustomerTurn(customerInput);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    isListeningMic ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-100 dark:bg-navy-800 text-electric-500'
                  }`}
                >
                  {isListeningMic ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{isListeningMic ? 'Listening' : 'Speak'}</span>
                </button>
                <input
                  type="text"
                  value={customerInput}
                  onChange={e => setCustomerInput(e.target.value)}
                  placeholder="Enter customer question or reminder request..."
                  className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isProcessing || !customerInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 disabled:opacity-50 text-navy-950 font-bold text-xs flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            )}
          </div>

          {/* AI Live Cues */}
          <div className="p-4 rounded-xl bg-electric-500/10 border border-electric-500/30 space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-electric-400" />
              <h4 className="font-bold text-xs text-slate-900 dark:text-white">AI Real-Time Cues & Detected Next Action</h4>
            </div>
            <div className="space-y-1.5">
              {aiPrompts.map((cue, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span>{cue}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
