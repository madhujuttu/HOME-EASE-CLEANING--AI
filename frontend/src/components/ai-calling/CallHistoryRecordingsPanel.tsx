import React, { useState } from 'react';
import { SUPPORTED_INDIAN_LANGUAGES } from '../../services/aiCallingApi';
import {
  PhoneIncoming,
  PhoneOutgoing,
  Search,
  Play,
  Pause,
  X,
  CheckCircle2,
  UserCheck
} from 'lucide-react';

interface CallHistoryRecordingsPanelProps {
  mode: 'history' | 'recordings';
  callLogs: any[];
  selectedCall: any | null;
  onSelectCall: (call: any | null) => void;
}

export const CallHistoryRecordingsPanel: React.FC<CallHistoryRecordingsPanelProps> = ({
  mode,
  callLogs,
  selectedCall,
  onSelectCall
}) => {
  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState('all');

  const [isPlaying, setIsPlaying] = useState(false);

  const filtered = callLogs.filter(c => {
    if (directionFilter !== 'all' && c.type !== directionFilter) return false;
    if (langFilter !== 'all' && (c.language || 'en') !== langFilter) return false;
    if (outcomeFilter !== 'all' && (c.outcome || 'answered') !== outcomeFilter) return false;
    if (mode === 'recordings' && c.recordingEnabled === false) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.customerName?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.summary?.toLowerCase().includes(q) ||
        c.serviceEnquired?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleTogglePlayback = (call: any) => {
    if (!isPlaying) {
      setIsPlaying(true);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const text =
          call.transcript?.map((t: any) => `${t.speaker} says: ${t.text}`).join('. ') ||
          call.summary ||
          'No audio transcript available.';
        const langObj = SUPPORTED_INDIAN_LANGUAGES.find(l => l.code === (call.language || 'en')) || SUPPORTED_INDIAN_LANGUAGES[0];
        const u = new SpeechSynthesisUtterance(text);
        u.lang = langObj.speechLocale;
        u.onend = () => setIsPlaying(false);
        u.onerror = () => setIsPlaying(false);
        window.speechSynthesis.speak(u);
      }
    } else {
      setIsPlaying(false);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Search & Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search customer, phone, service, or transcript summary..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={directionFilter}
          onChange={e => setDirectionFilter(e.target.value)}
          className="p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
        >
          <option value="all">All Directions</option>
          <option value="inbound">Incoming</option>
          <option value="outbound">Outgoing</option>
        </select>

        <select
          value={langFilter}
          onChange={e => setLangFilter(e.target.value)}
          className="p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
        >
          <option value="all">All Languages</option>
          {SUPPORTED_INDIAN_LANGUAGES.map(l => (
            <option key={l.code} value={l.code}>{l.name}</option>
          ))}
        </select>

        <select
          value={outcomeFilter}
          onChange={e => setOutcomeFilter(e.target.value)}
          className="p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
        >
          <option value="all">All Outcomes</option>
          <option value="answered">Answered</option>
          <option value="transferred">Transferred</option>
          <option value="callback_scheduled">Callback Scheduled</option>
          <option value="no_answer">No Answer</option>
          <option value="missed">Missed</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-navy-800 bg-slate-50/70 dark:bg-navy-950/70 text-slate-400 font-mono text-[10px] uppercase">
                <th className="py-3 px-4">Customer & Direction</th>
                <th className="py-3 px-4">Lang & Duration</th>
                <th className="py-3 px-4">Intent & Transfer</th>
                <th className="py-3 px-4">Outcome & Summary</th>
                <th className="py-3 px-4 text-right">{mode === 'recordings' ? 'Recording / Transcript' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">No matching call records found.</td>
                </tr>
              ) : (
                filtered.map(call => (
                  <tr
                    key={call.id}
                    onClick={() => onSelectCall(call)}
                    className="hover:bg-slate-50 dark:hover:bg-navy-850/60 cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-xl ${call.type === 'inbound' ? 'bg-blue-500/15 text-blue-400' : 'bg-electric-500/15 text-electric-400'}`}>
                          {call.type === 'inbound' ? <PhoneIncoming className="w-4 h-4" /> : <PhoneOutgoing className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{call.customerName}</p>
                          <p className="text-[11px] font-mono text-slate-400">{call.phone} • {call.timestamp}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                        {(call.language || 'en').toUpperCase()}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {Math.floor((call.durationSeconds || 0) / 60)}m {(call.durationSeconds || 0) % 60}s
                      </p>
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-electric-500/15 text-electric-400 text-[10px] font-mono font-bold uppercase">
                        {(call.detectedIntent || 'general').replace(/_/g, ' ')}
                      </span>
                      {call.transferred && (
                        <p className="text-[11px] text-amber-400 font-semibold mt-1 flex items-center gap-1">
                          <UserCheck className="w-3 h-3" /> {call.transferredToEmployeeName || call.transferDepartment}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-mono uppercase text-[10px] font-bold text-emerald-400">
                        {call.outcome || call.status}
                      </span>
                      <p className="text-slate-600 dark:text-slate-300 line-clamp-2 max-w-sm mt-0.5">{call.summary}</p>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          onSelectCall(call);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-electric-500/15 text-electric-400 hover:bg-electric-500/25 font-semibold"
                      >
                        {mode === 'recordings' ? 'Play & Read →' : 'View Audit →'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Recording Playback, Summary, Transfer Info & Verbatim Transcript */}
      {selectedCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/75 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 p-6 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-navy-800">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {selectedCall.customerName} — {selectedCall.type?.toUpperCase()} Call Audit
                </h3>
                <p className="text-[11px] font-mono text-slate-400">
                  #{selectedCall.id} • {selectedCall.timestamp} • Language: {(selectedCall.language || 'en').toUpperCase()} • Consent: {selectedCall.consentGiven ? 'Recorded' : 'N/A'}
                </p>
              </div>
              <button
                onClick={() => {
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                  setIsPlaying(false);
                  onSelectCall(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 custom-scrollbar">
              {/* Recording / Audio Playback */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleTogglePlayback(selectedCall)}
                    className="w-10 h-10 rounded-full bg-electric-500 text-navy-950 flex items-center justify-center font-bold"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Call Recording / Voice Playback</p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {selectedCall.recordingUrl?.startsWith('http')
                        ? 'Twilio Hosted Audio Recording Available'
                        : 'Synthesized Transcript Audio Playback'}
                    </p>
                  </div>
                </div>
                {selectedCall.recordingUrl?.startsWith('http') && (
                  <a
                    href={selectedCall.recordingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-blue-500/15 text-blue-400 font-semibold"
                  >
                    Open Recording URL
                  </a>
                )}
              </div>

              {/* Transfer Details */}
              {selectedCall.transferred && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                  <p className="font-bold text-amber-400">
                    Transferred to {selectedCall.transferredToEmployeeName} ({selectedCall.transferDepartment?.toUpperCase()})
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">{selectedCall.transferSummary}</p>
                </div>
              )}

              {/* Summary & Key Points */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white uppercase text-[11px] font-mono">AI Summary & Key Points</h4>
                <p className="text-slate-700 dark:text-slate-300">{selectedCall.summary}</p>
                <ul className="space-y-1 pt-1">
                  {(selectedCall.keyPoints?.length ? selectedCall.keyPoints : selectedCall.extractedRequirements || []).map((kp: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-electric-500 flex-shrink-0 mt-0.5" />
                      <span>{kp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Transcript */}
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white uppercase text-[11px] font-mono mb-2">Transcript</h4>
                <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 max-h-56 overflow-y-auto">
                  {(selectedCall.transcript || []).length === 0 ? (
                    <p className="text-slate-400 italic">No verbatim transcript captured.</p>
                  ) : (
                    selectedCall.transcript.map((line: any, i: number) => (
                      <div key={i}>
                        <span className="font-mono text-[10px] text-slate-400 mr-2">{line.time}</span>
                        <span className={`font-bold ${line.speaker?.includes('AI') ? 'text-electric-400' : 'text-blue-400'}`}>
                          {line.speaker}:
                        </span>{' '}
                        <span className="text-slate-700 dark:text-slate-200">{line.text}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
