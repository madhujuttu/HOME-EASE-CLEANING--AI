import React, { useState, useEffect } from 'react';
import { aiCallingApi } from '../../services/aiCallingApi';
import { CallHistoryRecordingsPanel } from '../../components/ai-calling/CallHistoryRecordingsPanel';
import { Disc } from 'lucide-react';

export const SalesCallHistory: React.FC = () => {
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [selectedCall, setSelectedCall] = useState<any | null>(null);

  useEffect(() => {
    aiCallingApi.getCallLogs().then(res => {
      setCallLogs(res.callLogs || []);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Disc className="w-5 h-5 text-electric-400" />
            Call History, Recordings & Transcripts
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-electric-500/20 text-electric-400 font-mono font-bold">
              {callLogs.length} calls
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Filterable call records, multilingual transcripts, AI summaries, transfer history, and recording playback.
          </p>
        </div>
      </div>

      <CallHistoryRecordingsPanel
        mode="recordings"
        callLogs={callLogs}
        selectedCall={selectedCall}
        onSelectCall={setSelectedCall}
      />
    </div>
  );
};
