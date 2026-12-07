import React, { useState, useEffect, useRef } from 'react';
import { useCrm } from '../../context/CrmContext';
import { api } from '../../services/api';
import { analyzeVoiceTurnLocally, VoiceTurnAnalysis } from '../../utils/voiceAssistantLocal';
import { CallDetectedIntent, CallLog, CallStatus } from '../../types';
import {
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  Play,
  Pause,
  Sliders,
  ShieldCheck,
  UserCheck,
  CheckCircle2,
  Radio,
  X,
  FileText,
  Send,
  Bell,
  Wrench,
  Plus
} from 'lucide-react';

const QUICK_CUSTOMER_PROMPTS = [
  'How much for Sofa Cleaning and how long does it take?',
  'My AC is not cooling, what is the charge and remind me tomorrow at 10 AM',
  'Set a reminder for tomorrow at 4 PM for RO Water Purifier service',
  'Check my upcoming reminder and booking status'
];

export const AICallingCenter: React.FC = () => {
  const { callLogs, addCallLog, services, followUps, showToast } = useCrm();

  const [activeTab, setActiveTab] = useState<'monitoring' | 'outbound' | 'history' | 'config'>('monitoring');
  const [selectedCall, setSelectedCall] = useState<CallLog | null>(null);

  // Active call simulator / live AI voice assistant state
  const [isSimulatingCall, setIsSimulatingCall] = useState(false);
  const [simCallType, setSimCallType] = useState<'inbound' | 'outbound'>('inbound');
  const [simCallStatus, setSimCallStatus] = useState<CallStatus>('initiated');
  const [simPhoneNumber, setSimPhoneNumber] = useState('+1 (555) 890-4412');
  const [simCustomerName, setSimCustomerName] = useState('Sophia Montgomery');
  const [simSeconds, setSimSeconds] = useState(0);
  const [simLiveTranscript, setSimLiveTranscript] = useState<{ speaker: string; text: string; time: string }[]>([]);

  // Live Voice Assistant intelligence state
  const [customerSpeechInput, setCustomerSpeechInput] = useState('');
  const [isProcessingTurn, setIsProcessingTurn] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [capturedIntent, setCapturedIntent] = useState<CallDetectedIntent>('general');
  const [capturedKeyPoints, setCapturedKeyPoints] = useState<string[]>([]);
  const [capturedRequirements, setCapturedRequirements] = useState<string[]>([]);
  const [capturedService, setCapturedService] = useState<string | undefined>(undefined);
  const [capturedReminder, setCapturedReminder] = useState<VoiceTurnAnalysis['reminderSuggestion'] | undefined>(undefined);
  const [capturedRecommendedAction, setCapturedRecommendedAction] = useState('Capture service enquiry or reminder and sync to dashboard.');
  const [capturedSentiment, setCapturedSentiment] = useState<CallLog['sentiment']>('positive');
  const [manualKeyPoint, setManualKeyPoint] = useState('');

  const recognitionRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Audio player simulation state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackSeconds, setPlaybackSeconds] = useState(0);

  // Config state
  const [voicePersona, setVoicePersona] = useState('Aria (Empathetic & Polished Concierge)');
  const [speechRate, setSpeechRate] = useState(1.0);
  const [handoffThreshold, setHandoffThreshold] = useState(85);
  const [recordConsentRequired, setRecordConsentRequired] = useState(true);

  const formatTimer = (secs: number) =>
    `${Math.floor(secs / 60).toString().padStart(2, '0')}:${(secs % 60).toString().padStart(2, '0')}`;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simLiveTranscript]);

  // Timer for active call
  useEffect(() => {
    let interval: any;
    if (isSimulatingCall && (simCallStatus === 'connected' || simCallStatus === 'ringing')) {
      interval = setInterval(() => {
        setSimSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isSimulatingCall, simCallStatus]);

  // Audio player simulator
  useEffect(() => {
    let interval: any;
    if (isPlayingAudio) {
      interval = setInterval(() => {
        setPlaybackSeconds(prev => {
          if (prev >= 45) {
            setIsPlayingAudio(false);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlayingAudio]);

  const speakText = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speechRate;
      window.speechSynthesis.speak(utterance);
    } catch {}
  };

  const handleToggleAudioPlayback = () => {
    if (!isPlayingAudio) {
      setIsPlayingAudio(true);
      if ('speechSynthesis' in window && selectedCall?.summary) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(selectedCall.summary);
        utterance.rate = 1.05;
        utterance.onend = () => setIsPlayingAudio(false);
        utterance.onerror = () => setIsPlayingAudio(false);
        window.speechSynthesis.speak(utterance);
      }
    } else {
      setIsPlayingAudio(false);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  };

  const handleStartCallSession = (direction: 'inbound' | 'outbound' = 'inbound') => {
    setActiveTab('monitoring');
    setSimCallType(direction);
    setIsSimulatingCall(true);
    setSimCallStatus(direction === 'inbound' ? 'connected' : 'initiated');
    setSimSeconds(0);
    setCapturedIntent('general');
    setCapturedKeyPoints([]);
    setCapturedRequirements([]);
    setCapturedService(undefined);
    setCapturedReminder(undefined);
    setCapturedRecommendedAction('Listening for customer service enquiry or reminder request...');
    setCapturedSentiment('positive');

    const greeting =
      direction === 'inbound'
        ? `Hello ${simCustomerName}! Welcome to HomeEase Guru AI Voice Assistance. ${recordConsentRequired ? 'This call may be recorded for quality assurance. ' : ''}You can ask me about any home service pricing or ask me to set or check a reminder. How can I help you today?`
        : `Hello ${simCustomerName}! This is Aria calling from HomeEase Guru. ${recordConsentRequired ? 'This call may be recorded for quality assurance. ' : ''}How can I help with your service enquiry or reminder today?`;

    if (direction === 'inbound') {
      setSimLiveTranscript([
        { speaker: 'System Telephony', text: `Inbound line connected from ${simCustomerName} (${simPhoneNumber})`, time: '00:00' },
        { speaker: 'Aria (AI Voice)', text: greeting, time: '00:02' }
      ]);
      speakText(greeting);
      return;
    }

    setSimLiveTranscript([
      { speaker: 'System Engine', text: 'Initiating telephony session via authorized carrier SIP trunk...', time: '00:00' }
    ]);

    setTimeout(() => {
      setSimCallStatus('ringing');
      setSimLiveTranscript(prev => [
        ...prev,
        { speaker: 'Carrier Gateway', text: 'Cellular network ringing recipient handset...', time: '00:02' }
      ]);
    }, 800);

    setTimeout(() => {
      setSimCallStatus('connected');
      setSimLiveTranscript(prev => [
        ...prev,
        { speaker: 'Aria (AI Voice)', text: greeting, time: '00:05' }
      ]);
      speakText(greeting);
    }, 1800);
  };

  const processCustomerUtterance = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean || !isSimulatingCall) return;

    const timeStamp = formatTimer(simSeconds);
    setSimLiveTranscript(prev => [...prev, { speaker: simCustomerName, text: clean, time: timeStamp }]);
    setCustomerSpeechInput('');
    setIsProcessingTurn(true);

    let result: VoiceTurnAnalysis | null = null;
    try {
      const apiRes = await api.processVoiceAssistantTurn({
        query: clean,
        customerName: simCustomerName,
        phone: simPhoneNumber
      });
      if (apiRes && apiRes.success && apiRes.answer) {
        result = apiRes;
      }
    } catch {}

    if (!result) {
      result = analyzeVoiceTurnLocally({
        query: clean,
        customerName: simCustomerName,
        phone: simPhoneNumber,
        services,
        followUps
      });
    }

    setIsProcessingTurn(false);

    // Update live transcript with Aria's detected response
    setSimLiveTranscript(prev => [
      ...prev,
      { speaker: 'Aria (AI Voice)', text: result!.answer, time: formatTimer(simSeconds + 1) }
    ]);
    speakText(result.answer);

    // Merge captured key points & detected intent in hand
    setCapturedIntent(prevIntent => {
      if (prevIntent === 'general') return result!.detectedIntent;
      if (prevIntent === result!.detectedIntent) return prevIntent;
      if (
        (prevIntent === 'service_enquiry' && (result!.detectedIntent === 'reminder' || result!.detectedIntent === 'mixed')) ||
        (prevIntent === 'reminder' && (result!.detectedIntent === 'service_enquiry' || result!.detectedIntent === 'mixed'))
      ) {
        return 'mixed';
      }
      return result!.detectedIntent !== 'general' ? result!.detectedIntent : prevIntent;
    });

    setCapturedKeyPoints(prev => {
      const merged = [...prev];
      result!.keyPoints.forEach(pt => {
        if (!merged.includes(pt)) merged.push(pt);
      });
      return merged;
    });

    setCapturedRequirements(prev => {
      const merged = [...prev];
      result!.extractedRequirements.forEach(req => {
        if (!merged.includes(req)) merged.push(req);
      });
      return merged;
    });

    if (result.serviceEnquired) {
      setCapturedService(result.serviceEnquired);
    }
    if (result.reminderSuggestion) {
      setCapturedReminder(result.reminderSuggestion);
    }
    setCapturedRecommendedAction(result.recommendedAction);
    setCapturedSentiment(result.sentiment);
  };

  const handleToggleMic = () => {
    if (isListeningMic) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListeningMic(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Microphone Speech Unavailable', 'Your browser does not support Web Speech Recognition. Use the text input or quick prompts below.', 'warning');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListeningMic(true);
    recognition.onend = () => setIsListeningMic(false);
    recognition.onerror = () => {
      setIsListeningMic(false);
      showToast('Mic Notice', 'Could not capture audio. You can also type or pick a quick prompt.', 'warning');
    };
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        processCustomerUtterance(transcript);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleAddManualKeyPoint = () => {
    if (!manualKeyPoint.trim()) return;
    setCapturedKeyPoints(prev => [...prev, manualKeyPoint.trim()]);
    setManualKeyPoint('');
  };

  const handleEndSimCall = async () => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsListeningMic(false);
    setIsSimulatingCall(false);
    setSimCallStatus('completed');

    const finalKeyPoints =
      capturedKeyPoints.length > 0
        ? capturedKeyPoints
        : [`Voice consultation completed with ${simCustomerName}`];

    const summaryText = [
      `AI Voice ${simCallType.toUpperCase()} call with ${simCustomerName}.`,
      capturedService ? `Service Enquired: ${capturedService}.` : '',
      capturedReminder ? `Reminder Scheduled: ${capturedReminder.scheduledDateTime} (${capturedReminder.purpose}).` : '',
      `Key points saved: ${finalKeyPoints.slice(0, 3).join(' • ')}`
    ]
      .filter(Boolean)
      .join(' ');

    await addCallLog({
      type: simCallType,
      customerName: simCustomerName,
      phone: simPhoneNumber,
      durationSeconds: Math.max(simSeconds, 15),
      status: 'completed',
      agentType: 'ai_voice',
      agentName: voicePersona.split(' (')[0] + ' (AI Voice Assistant)',
      sentiment: capturedSentiment,
      consentGiven: recordConsentRequired,
      summary: summaryText,
      detectedIntent: capturedIntent,
      keyPoints: finalKeyPoints,
      serviceEnquired: capturedService,
      reminderScheduled: capturedReminder ? `${capturedReminder.scheduledDateTime} — ${capturedReminder.purpose}` : undefined,
      reminderSuggestion: capturedReminder,
      extractedRequirements: capturedRequirements.length > 0 ? capturedRequirements : finalKeyPoints,
      recommendedAction: capturedRecommendedAction,
      transcript: simLiveTranscript
    });
  };

  const handleTriggerHumanHandoff = () => {
    const handoffText = 'Allow me to seamlessly connect you with our senior operations specialist, Marcus Vance, along with your captured key points.';
    setSimLiveTranscript(prev => [
      ...prev,
      { speaker: 'Aria (AI Voice)', text: handoffText, time: formatTimer(simSeconds) },
      { speaker: 'System Telephony', text: 'Transferred session to Marcus Vance (Extension #104). Warm handoff complete.', time: formatTimer(simSeconds + 1) }
    ]);
    speakText(handoffText);
    setCapturedKeyPoints(prev => [...prev, 'Escalated via Warm Human Handoff to Marcus Vance']);
    showToast('Human Handoff Executed', 'Call and key points bridged to sales representative.', 'info');
  };

  const serviceCallsCount = callLogs.filter(c => c.detectedIntent === 'service_enquiry' || c.detectedIntent === 'mixed' || Boolean(c.serviceEnquired)).length;
  const reminderCallsCount = callLogs.filter(c => c.detectedIntent === 'reminder' || c.detectedIntent === 'mixed' || Boolean(c.reminderScheduled)).length;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
            AI Voice Assistant & Calling Studio
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-electric-500/20 text-electric-400 font-mono font-bold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-electric-400 animate-ping" />
              VOICE AI LIVE
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Detects customer service enquiries & reminders in real time, answers from live CRM/catalog, and saves key points to the dashboard.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => handleStartCallSession('inbound')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-sm transition-all"
          >
            <PhoneIncoming className="w-4 h-4" />
            Answer Inbound Voice
          </button>
          <button
            onClick={() => setActiveTab('outbound')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold text-xs shadow-glow-sm transition-all"
          >
            <PhoneOutgoing className="w-4 h-4" />
            Launch Outbound Call
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-navy-800 text-xs font-semibold overflow-x-auto">
        {[
          { key: 'monitoring', label: 'Live Voice Assistant', icon: Radio },
          { key: 'outbound', label: 'Outbound Voice Dialer', icon: PhoneOutgoing },
          { key: 'history', label: `Call History & Key Points (${callLogs.length})`, icon: FileText },
          { key: 'config', label: 'AI Voice Configuration', icon: Sliders }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`pb-3 px-3.5 flex items-center gap-2 transition-all border-b-2 whitespace-nowrap ${
                activeTab === tab.key
                  ? 'border-electric-400 text-electric-400 font-bold'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MONITORING / INTERACTIVE VOICE ASSISTANT */}
      {activeTab === 'monitoring' && (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Voice Sessions</span>
              <p className="text-2xl font-black text-electric-400 font-mono mt-1">{callLogs.length}</p>
              <span className="text-[11px] text-slate-400">Saved with key points in hand</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Service Enquiries Detected</span>
              <p className="text-2xl font-black text-blue-400 font-mono mt-1">{serviceCallsCount}</p>
              <span className="text-[11px] text-slate-400">Answered from {services.length} services</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Reminders Captured</span>
              <p className="text-2xl font-black text-amber-400 font-mono mt-1">{reminderCallsCount}</p>
              <span className="text-[11px] text-slate-400">Auto-synced to Follow-Ups</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Voice Engine Status</span>
              <p className="text-2xl font-black text-cyan-400 font-mono mt-1">READY</p>
              <span className="text-[11px] text-slate-400">Speech Recognition + TTS</span>
            </div>
          </div>

          {isSimulatingCall ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 cols: Live Call Controls + Transcript + Customer Speech Input */}
              <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-navy-900 via-navy-850 to-navy-900 border-2 border-electric-500/50 shadow-glow space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img src="/logo.png" alt="Aria AI Voice" className="w-14 h-14 rounded-2xl object-cover border-2 border-electric-500/50 shadow-glow flex-shrink-0" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold text-white">
                          {simCallType === 'inbound' ? 'Inbound' : 'Outbound'} Call: {simCustomerName}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-electric-500 text-navy-950">
                          {simCallStatus}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-300 mt-0.5">
                        {simPhoneNumber} • Duration: {formatTimer(simSeconds)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setVoiceReplyEnabled(v => !v)}
                      className="p-2 rounded-xl bg-navy-800 text-slate-200 hover:text-electric-400 border border-navy-700"
                      title={voiceReplyEnabled ? 'Mute AI Spoken Voice' : 'Unmute AI Spoken Voice'}
                    >
                      {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={handleTriggerHumanHandoff}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold text-xs flex items-center gap-1.5 transition-all"
                    >
                      <UserCheck className="w-4 h-4" /> Transfer
                    </button>
                    <button
                      onClick={handleEndSimCall}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg transition-all"
                    >
                      <PhoneOff className="w-4 h-4" /> End & Save Key Points
                    </button>
                  </div>
                </div>

                {/* Live Audio Waveform */}
                <div className="p-2.5 rounded-xl bg-navy-950/80 border border-navy-800 flex items-center justify-center gap-1 h-12">
                  {[40, 65, 80, 30, 95, 45, 75, 85, 30, 90, 60, 45, 80, 100, 50, 70, 90, 40, 60, 85].map((h, i) => (
                    <div
                      key={i}
                      className={`w-1.5 rounded-full animate-pulse ${isListeningMic ? 'bg-rose-400' : 'bg-electric-400'}`}
                      style={{ height: `${h * (simCallStatus === 'connected' ? 1 : 0.25)}%`, animationDelay: `${i * 0.05}s` }}
                    />
                  ))}
                </div>

                {/* Live Transcript Stream */}
                <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-2.5 h-60 overflow-y-auto custom-scrollbar text-xs">
                  {simLiveTranscript.map((t, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-[10px] text-slate-500 mt-0.5 flex-shrink-0">{t.time}</span>
                      <div>
                        <span className={`font-bold font-mono text-[11px] ${
                          t.speaker.includes('AI') ? 'text-electric-400' : t.speaker.includes('System') || t.speaker.includes('Carrier') ? 'text-slate-400' : 'text-blue-400'
                        }`}>
                          {t.speaker}:
                        </span>
                        <span className="text-slate-200 ml-1.5 leading-relaxed">{t.text}</span>
                      </div>
                    </div>
                  ))}
                  {isProcessingTurn && (
                    <div className="text-electric-400 font-mono text-[11px] italic">
                      Aria AI is detecting intent & preparing response...
                    </div>
                  )}
                  <div ref={transcriptEndRef} />
                </div>

                {/* Quick Sample Customer Prompts */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                  {QUICK_CUSTOMER_PROMPTS.map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={isProcessingTurn}
                      onClick={() => processCustomerUtterance(prompt)}
                      className="px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 border border-navy-700 text-[11px] text-slate-200 whitespace-nowrap transition-colors"
                    >
                      + "{prompt}"
                    </button>
                  ))}
                </div>

                {/* Live Mic + Text Input Bar */}
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    processCustomerUtterance(customerSpeechInput);
                  }}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all flex-shrink-0 ${
                      isListeningMic
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-navy-800 hover:bg-navy-700 text-electric-400 border border-electric-500/30'
                    }`}
                  >
                    {isListeningMic ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span>{isListeningMic ? 'Listening...' : 'Speak'}</span>
                  </button>

                  <input
                    type="text"
                    value={customerSpeechInput}
                    onChange={e => setCustomerSpeechInput(e.target.value)}
                    placeholder="Speak or type customer enquiry / reminder (e.g. 'AC service price & remind me tomorrow 10 AM')..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-navy-950 border border-navy-700 text-white text-xs focus:outline-none focus:border-electric-400"
                  />

                  <button
                    type="submit"
                    disabled={isProcessingTurn || !customerSpeechInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 disabled:opacity-50 text-navy-950 font-bold text-xs flex items-center gap-1.5 flex-shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Ask Aria</span>
                  </button>
                </form>
              </div>

              {/* Right Col: Live Key Points in Hand Panel */}
              <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm flex flex-col justify-between space-y-4 text-xs">
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-navy-800">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-electric-500" />
                      Key Points in Hand
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-electric-500/15 text-electric-500">
                      {capturedIntent.replace('_', ' ')}
                    </span>
                  </div>

                  {capturedService && (
                    <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-blue-400 font-bold flex items-center gap-1">
                        <Wrench className="w-3 h-3" /> Detected Service Enquiry
                      </span>
                      <p className="font-bold text-slate-900 dark:text-white">{capturedService}</p>
                    </div>
                  )}

                  {capturedReminder && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-amber-500 font-bold flex items-center gap-1">
                        <Bell className="w-3 h-3" /> Auto-Reminder Queued
                      </span>
                      <p className="font-bold text-slate-900 dark:text-white">{capturedReminder.scheduledDateTime}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-300">{capturedReminder.purpose}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">
                      Captured Bullet Points ({capturedKeyPoints.length})
                    </span>
                    {capturedKeyPoints.length === 0 ? (
                      <p className="text-slate-400 italic p-3 rounded-xl bg-slate-50 dark:bg-navy-850">
                        Key points from customer enquiries & reminders will populate here automatically as the call progresses.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                        {capturedKeyPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2 p-2 rounded-lg bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-electric-500 flex-shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Add Manual Note in Hand */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={manualKeyPoint}
                      onChange={e => setManualKeyPoint(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddManualKeyPoint();
                        }
                      }}
                      placeholder="Add manual key point..."
                      className="flex-1 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddManualKeyPoint}
                      className="p-2 rounded-lg bg-slate-200 dark:bg-navy-800 text-slate-700 dark:text-white hover:bg-electric-500 hover:text-navy-950"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-navy-800 space-y-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-700 dark:text-slate-200">Next Action:</strong> {capturedRecommendedAction}
                  </p>
                  <button
                    onClick={handleEndSimCall}
                    className="w-full py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold text-xs shadow-glow-sm"
                  >
                    End Call & Save to Dashboard
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 text-center space-y-4">
              <Radio className="w-10 h-10 text-electric-400/60 mx-auto" />
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  AI Voice Assistant Ready • Service Enquiries & Reminders
                </h3>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  Start an Inbound Customer Call or Outbound Call. Speak or type any service question or reminder request — Aria detects the intent, answers from your live catalog/reminders, and saves key points directly to your Dashboards.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button
                  onClick={() => handleStartCallSession('inbound')}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2"
                >
                  <PhoneIncoming className="w-4 h-4" />
                  Start Inbound Voice Assistant
                </button>
                <button
                  onClick={() => handleStartCallSession('outbound')}
                  className="px-4 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold text-xs shadow-glow-sm flex items-center gap-2"
                >
                  <PhoneOutgoing className="w-4 h-4" />
                  Start Outbound AI Call
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OUTBOUND VOICE DIALER */}
      {activeTab === 'outbound' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              AI Voice Call Dispatcher
            </h3>
            <p className="text-xs text-slate-400">
              Launch an interactive AI Voice session to answer customer service enquiries, capture reminders, and log key points to the dashboard.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Customer Full Name</label>
                <input
                  type="text"
                  value={simCustomerName}
                  onChange={e => setSimCustomerName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Phone Number</label>
                <input
                  type="text"
                  value={simPhoneNumber}
                  onChange={e => setSimPhoneNumber(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-electric-400" />
                  <span className="text-[11px] text-slate-700 dark:text-slate-300">
                    Consent & TCPA Compliance Verified
                  </span>
                </div>
                <span className="text-[10px] font-mono text-electric-400 font-bold">APPROVED</span>
              </div>

              <button
                disabled={isSimulatingCall}
                onClick={() => handleStartCallSession('outbound')}
                className="w-full py-3 rounded-xl bg-electric-500 hover:bg-electric-400 disabled:opacity-50 text-navy-950 font-bold text-xs shadow-glow-sm transition-all"
              >
                {isSimulatingCall ? 'Call In Progress...' : 'Initiate Interactive AI Voice Call'}
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-electric-400" />
              What the Voice Assistant Detects Automatically
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
                <strong className="text-blue-400 block mb-0.5">1. Service Enquiries (86+ Catalog Services)</strong>
                Detects questions about AC, Sofa Cleaning, Plumbing, RO Purifier, Chimney, Villa Cleaning, etc., and replies with live price & duration.
              </li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
                <strong className="text-amber-400 block mb-0.5">2. Reminders & Callback Requests</strong>
                Detects phrases like "remind me tomorrow at 10 AM", parses date/time, creates a Follow-Up reminder, and alerts the team.
              </li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
                <strong className="text-electric-400 block mb-0.5">3. Key Points Saved to Dashboard</strong>
                Every call saves structured key points in hand and displays them directly on the Admin & Employee Dashboards.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 3: CALL HISTORY & KEY POINTS */}
      {activeTab === 'history' && (
        <div className="rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-800 bg-slate-50/70 dark:bg-navy-950/70 text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-semibold">Caller & Type</th>
                  <th className="py-3.5 px-4 font-semibold">Detected Intent</th>
                  <th className="py-3.5 px-4 font-semibold">Key Points in Hand</th>
                  <th className="py-3.5 px-4 font-semibold">Duration</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Transcript</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {callLogs.map(call => (
                  <tr
                    key={call.id}
                    onClick={() => setSelectedCall(call)}
                    className="hover:bg-slate-50 dark:hover:bg-navy-850/60 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-xl ${
                          call.type === 'inbound' ? 'bg-blue-500/10 text-blue-400' : 'bg-electric-500/10 text-electric-400'
                        }`}>
                          {call.type === 'inbound' ? <PhoneIncoming className="w-4 h-4" /> : <PhoneOutgoing className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{call.customerName}</p>
                          <p className="text-[11px] text-slate-400 font-mono">{call.phone} • {call.timestamp}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-electric-500/15 text-electric-400">
                        {(call.detectedIntent || 'general').replace('_', ' ')}
                      </span>
                      {call.reminderScheduled && (
                        <p className="text-[10px] text-amber-400 mt-1 font-mono truncate max-w-[180px]">
                          {call.reminderScheduled}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <ul className="space-y-0.5 max-w-sm">
                        {(call.keyPoints && call.keyPoints.length > 0 ? call.keyPoints : call.extractedRequirements).slice(0, 2).map((kp, idx) => (
                          <li key={idx} className="text-slate-600 dark:text-slate-300 truncate">• {kp}</li>
                        ))}
                      </ul>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {Math.floor(call.durationSeconds / 60)}m {call.durationSeconds % 60}s
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          setSelectedCall(call);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-electric-500/15 text-electric-400 hover:bg-electric-500/25 font-semibold text-[11px] transition-colors"
                      >
                        View & Listen →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CONFIGURATION */}
      {activeTab === 'config' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm max-w-2xl space-y-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            AI Voice Agent Engine Parameters
          </h3>
          <p className="text-xs text-slate-400">
            Configure speech synthesis, automatic consent disclosures, and warm transfer thresholds.
          </p>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Default Voice Persona</label>
              <select
                value={voicePersona}
                onChange={e => setVoicePersona(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white focus:outline-none"
              >
                <option>Aria (Empathetic & Polished Concierge)</option>
                <option>Orion (Direct & Authoritative Sales Closer)</option>
                <option>Atlas (Technical & Precise Commercial Specialist)</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 font-medium">Speaking Pace: {speechRate}x</label>
                <span className="text-slate-400 font-mono text-[11px]">Optimal: 1.0x</span>
              </div>
              <input
                type="range"
                min="0.8"
                max="1.3"
                step="0.05"
                value={speechRate}
                onChange={e => setSpeechRate(Number(e.target.value))}
                className="w-full accent-electric-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 font-medium">Human Handoff Confidence Threshold: {handoffThreshold}%</label>
                <span className="text-slate-400 font-mono text-[11px]">Triggers transfer if AI confidence falls below</span>
              </div>
              <input
                type="range"
                min="60"
                max="95"
                step="5"
                value={handoffThreshold}
                onChange={e => setHandoffThreshold(Number(e.target.value))}
                className="w-full accent-electric-400"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-xs">Mandatory Call Recording Disclosure</h4>
                <p className="text-[11px] text-slate-400">Play "This call may be recorded" disclosure on every connected line.</p>
              </div>
              <input
                type="checkbox"
                checked={recordConsentRequired}
                onChange={e => setRecordConsentRequired(e.target.checked)}
                className="w-4 h-4 accent-electric-500 rounded"
              />
            </div>

            <button
              onClick={() => showToast('Voice Settings Saved', 'Telephony parameters updated.', 'success')}
              className="px-5 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold text-xs"
            >
              Save Configuration
            </button>
          </div>
        </div>
      )}

      {/* CALL DETAIL & TRANSCRIPT MODAL */}
      {selectedCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/70 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 shadow-2xl p-6 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-navy-800">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  Call Audit: {selectedCall.customerName}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-electric-500/20 text-electric-400 font-mono">
                    #{selectedCall.id}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  {selectedCall.timestamp} • {selectedCall.type.toUpperCase()} • {selectedCall.agentName}
                </p>
              </div>
              <button
                onClick={() => {
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                  setIsPlayingAudio(false);
                  setSelectedCall(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 custom-scrollbar text-xs">
              {/* Audio Player */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-center gap-3">
                <button
                  onClick={handleToggleAudioPlayback}
                  className="w-10 h-10 rounded-full bg-electric-500 text-navy-950 flex items-center justify-center font-bold flex-shrink-0 shadow-glow-sm transition-transform active:scale-95"
                >
                  {isPlayingAudio ? <Pause className="w-4 h-4 fill-navy-950" /> : <Play className="w-4 h-4 fill-navy-950 ml-0.5" />}
                </button>
                <div className="flex-1">
                  <div className="flex items-center justify-between font-mono text-[11px] text-slate-400 mb-1">
                    <span>AI Voice Summary Playback</span>
                    <span>00:{playbackSeconds.toString().padStart(2, '0')} / 00:45</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-navy-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-electric-400 h-full rounded-full transition-all"
                      style={{ width: `${(playbackSeconds / 45) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Saved Key Points in Hand */}
              <div className="p-4 rounded-xl bg-electric-500/5 border border-electric-500/25 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-mono">
                    Saved Key Points in Hand
                  </h4>
                  {selectedCall.detectedIntent && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-electric-500/15 text-electric-400">
                      {selectedCall.detectedIntent.replace('_', ' ')}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {(selectedCall.keyPoints && selectedCall.keyPoints.length > 0
                    ? selectedCall.keyPoints
                    : selectedCall.extractedRequirements
                  ).map((kp, i) => (
                    <li key={i} className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-electric-500 flex-shrink-0 mt-0.5" />
                      <span>{kp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Summary & Recommended Action */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-mono">
                  AI Call Summary & Next Action
                </h4>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedCall.summary}
                </p>
                <p className="text-electric-500 font-semibold">
                  Recommended Action: {selectedCall.recommendedAction}
                </p>
              </div>

              {/* Full Transcript */}
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-mono mb-2">
                  Verbatim Call Transcript
                </h4>
                <div className="space-y-2.5 max-h-64 overflow-y-auto p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 custom-scrollbar">
                  {selectedCall.transcript.length === 0 ? (
                    <p className="text-slate-400 italic">No audio was captured for this call attempt.</p>
                  ) : (
                    selectedCall.transcript.map((line, i) => (
                      <div key={i} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span className={`font-bold ${
                            line.speaker.includes('AI') ? 'text-electric-400' : 'text-blue-400'
                          }`}>
                            {line.speaker}
                          </span>
                          <span>{line.time}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed text-xs">
                          {line.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-navy-800 flex items-center justify-end">
              <button
                onClick={() => {
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                  setIsPlayingAudio(false);
                  setSelectedCall(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-navy-800 text-slate-800 dark:text-white font-semibold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
