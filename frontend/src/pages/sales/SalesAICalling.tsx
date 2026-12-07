import React, { useState, useEffect, useCallback } from 'react';
import { aiCallingApi } from '../../services/aiCallingApi';
import { useCrm } from '../../context/CrmContext';
import { LiveCallConsolePanel } from '../../components/ai-calling/LiveCallConsolePanel';
import { SchedulerCampaignPanel } from '../../components/ai-calling/SchedulerCampaignPanel';
import { CallHistoryRecordingsPanel } from '../../components/ai-calling/CallHistoryRecordingsPanel';
import {
  PhoneIncoming,
  PhoneOutgoing,
  CalendarClock,
  History,
  UserCheck,
  BookOpen
} from 'lucide-react';

type SalesCallingTab = 'incoming' | 'outgoing' | 'transfers' | 'scheduler' | 'kb' | 'history';

export const SalesAICalling: React.FC = () => {
  const { showToast } = useCrm();

  const [activeTab, setActiveTab] = useState<SalesCallingTab>('incoming');
  const [routings, setRoutings] = useState<any[]>([]);
  const [knowledgeBase, setKnowledgeBase] = useState<any>(null);
  const [scheduledCalls, setScheduledCalls] = useState<any[]>([]);
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [selectedCall, setSelectedCall] = useState<any | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [logsRes, kbRes, routeRes, schedRes] = await Promise.all([
        aiCallingApi.getCallLogs(),
        aiCallingApi.getKnowledgeBase(),
        aiCallingApi.getRoutings(),
        aiCallingApi.getScheduledCalls()
      ]);
      setCallLogs(logsRes.callLogs || []);
      setKnowledgeBase(kbRes.knowledgeBase);
      setRoutings(routeRes.routings || []);
      setScheduledCalls(schedRes.scheduledCalls || []);
    } catch (err: any) {
      showToast('Load Notice', err.message || 'Could not load AI Calling state.', 'warning');
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const transferredCalls = callLogs.filter(c => c.transferred || c.transferStatus === 'no_answer_callback');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
          AI Calling Assistant Workspace
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-electric-500/20 text-electric-400 font-mono font-bold">
            Sales & Handover Studio
          </span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Handle multilingual customer calls, review AI-summarized transfers, schedule follow-up calls, and audit recordings.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="p-2 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm flex flex-wrap gap-1.5 text-xs">
        {[
          { key: 'incoming', label: 'Incoming AI Calls', icon: PhoneIncoming },
          { key: 'outgoing', label: 'Outgoing AI Calls', icon: PhoneOutgoing },
          { key: 'transfers', label: `Transferred Calls (${transferredCalls.length})`, icon: UserCheck },
          { key: 'scheduler', label: 'Call Scheduler', icon: CalendarClock },
          { key: 'kb', label: 'Verified Knowledge Base', icon: BookOpen },
          { key: 'history', label: 'Call History & Recordings', icon: History }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as SalesCallingTab)}
              className={`px-3 py-2 rounded-xl flex items-center gap-1.5 font-semibold transition-all ${
                activeTab === tab.key
                  ? 'bg-electric-500 text-navy-950 font-bold shadow-glow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-850'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {(activeTab === 'incoming' || activeTab === 'outgoing') && (
        <LiveCallConsolePanel
          direction={activeTab === 'incoming' ? 'inbound' : 'outbound'}
          routings={routings}
          knowledgeBase={knowledgeBase}
          onCallFinalized={loadData}
        />
      )}

      {activeTab === 'transfers' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            AI Handover Summaries & Callback Fallbacks
          </h3>
          {transferredCalls.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">No transferred calls yet.</p>
          ) : (
            transferredCalls.map(c => (
              <div key={c.id} className="p-4 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{c.customerName} ({c.phone})</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-amber-500/15 text-amber-400">
                    {c.transferDepartment?.toUpperCase() || 'SALES'} • {c.transferStatus}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{c.transferSummary || c.summary}</p>
                <p className="text-[11px] font-mono text-slate-400">
                  Handled by: {c.transferredToEmployeeName || 'Priority Callback Scheduled'} • {c.timestamp}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'scheduler' && (
        <SchedulerCampaignPanel
          mode="scheduler"
          scheduledCalls={scheduledCalls}
          campaigns={[]}
          onRefresh={loadData}
        />
      )}

      {activeTab === 'kb' && knowledgeBase && (
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{knowledgeBase.companyName} — Verified Knowledge Base (Read-Only)</h3>
            <p className="text-slate-400 mt-0.5">Timings: {knowledgeBase.businessTimings} • Registered Phone: {knowledgeBase.registeredPhone}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
            {(knowledgeBase.services || []).map((s: any) => (
              <div key={s.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
                <p className="font-bold text-slate-900 dark:text-white">{s.name}</p>
                <p className="text-electric-400 font-mono text-[11px]">
                  {s.price != null ? `₹${s.price}` : 'Confirm with Sales'} • {s.duration}
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-1">{s.pricingCondition}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <CallHistoryRecordingsPanel
          mode="history"
          callLogs={callLogs}
          selectedCall={selectedCall}
          onSelectCall={setSelectedCall}
        />
      )}
    </div>
  );
};
