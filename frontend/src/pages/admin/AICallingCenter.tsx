import React, { useState, useEffect, useCallback } from 'react';
import { aiCallingApi } from '../../services/aiCallingApi';
import { useCrm } from '../../context/CrmContext';
import { OverviewAnalyticsPanel } from '../../components/ai-calling/OverviewAnalyticsPanel';
import { LiveCallConsolePanel } from '../../components/ai-calling/LiveCallConsolePanel';
import { SchedulerCampaignPanel } from '../../components/ai-calling/SchedulerCampaignPanel';
import { KnowledgeBasePanel } from '../../components/ai-calling/KnowledgeBasePanel';
import { RoutingConfigSettingsPanel } from '../../components/ai-calling/RoutingConfigSettingsPanel';
import { CallHistoryRecordingsPanel } from '../../components/ai-calling/CallHistoryRecordingsPanel';
import {
  LayoutDashboard,
  PhoneIncoming,
  PhoneOutgoing,
  CalendarClock,
  Megaphone,
  Sliders,
  BookOpen,
  Users,
  History,
  Disc,
  BarChart3,
  Settings,
  RefreshCw
} from 'lucide-react';

type AICallingSection =
  | 'overview'
  | 'incoming'
  | 'outgoing'
  | 'scheduler'
  | 'campaigns'
  | 'agent_config'
  | 'knowledge_base'
  | 'routing'
  | 'history'
  | 'recordings'
  | 'analytics'
  | 'settings';

const NAV_SECTIONS: Array<{ key: AICallingSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overview', label: 'AI Calling Overview', icon: LayoutDashboard },
  { key: 'incoming', label: 'Incoming Calls', icon: PhoneIncoming },
  { key: 'outgoing', label: 'Outgoing Calls', icon: PhoneOutgoing },
  { key: 'scheduler', label: 'Call Scheduler', icon: CalendarClock },
  { key: 'campaigns', label: 'Campaign Management', icon: Megaphone },
  { key: 'agent_config', label: 'AI Agent Configuration', icon: Sliders },
  { key: 'knowledge_base', label: 'Business Knowledge Base', icon: BookOpen },
  { key: 'routing', label: 'Employees & Call Routing', icon: Users },
  { key: 'history', label: 'Call History', icon: History },
  { key: 'recordings', label: 'Recordings & Transcripts', icon: Disc },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Calling Settings', icon: Settings }
];

export const AICallingCenter: React.FC = () => {
  const { showToast } = useCrm();

  const [activeSection, setActiveSection] = useState<AICallingSection>('overview');
  const [loading, setLoading] = useState(true);

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [knowledgeBase, setKnowledgeBase] = useState<any>(null);
  const [routings, setRoutings] = useState<any[]>([]);
  const [scheduledCalls, setScheduledCalls] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [optOuts, setOptOuts] = useState<any[]>([]);
  const [providerStatus, setProviderStatus] = useState<any>(null);
  const [selectedCall, setSelectedCall] = useState<any | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [dash, logsRes, kbRes, routeRes, schedRes, campRes, cfgRes] = await Promise.all([
        aiCallingApi.getDashboard(),
        aiCallingApi.getCallLogs(),
        aiCallingApi.getKnowledgeBase(),
        aiCallingApi.getRoutings(),
        aiCallingApi.getScheduledCalls(),
        aiCallingApi.getCampaigns(),
        aiCallingApi.getConfig()
      ]);

      setDashboardData(dash);
      setCallLogs(logsRes.callLogs || []);
      setKnowledgeBase(kbRes.knowledgeBase);
      setRoutings(routeRes.routings || []);
      setScheduledCalls(schedRes.scheduledCalls || []);
      setCampaigns(campRes.campaigns || []);
      setConfig(cfgRes.config);
      setOptOuts(cfgRes.optOuts || []);
      setProviderStatus(cfgRes.providerStatus);
    } catch (err: any) {
      showToast('Sync Notice', err.message || 'Could not load AI Calling backend state.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
            AI Calling Command Suite
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-electric-500/20 text-electric-400 font-mono font-bold">
              Multilingual Voice AI • 6 Indian Languages
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Automated incoming reception, grounded Business Knowledge Base, intelligent employee transfers, outbound campaigns & recordings.
          </p>
        </div>

        <button
          onClick={loadAll}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-electric-500/40 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* 12-Section AI Calling Sub-Navigation */}
      <div className="p-2 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm flex flex-wrap gap-1.5 text-xs">
        {NAV_SECTIONS.map(sec => {
          const Icon = sec.icon;
          const active = activeSection === sec.key;
          return (
            <button
              key={sec.key}
              onClick={() => setActiveSection(sec.key)}
              className={`px-3 py-2 rounded-xl flex items-center gap-1.5 font-semibold transition-all ${
                active
                  ? 'bg-electric-500 text-navy-950 font-bold shadow-glow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-850'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section Content */}
      {(activeSection === 'overview' || activeSection === 'analytics') && (
        <OverviewAnalyticsPanel
          mode={activeSection}
          dashboardData={dashboardData}
          onNavigateTab={tab => setActiveSection(tab as AICallingSection)}
          onSelectCall={call => {
            setSelectedCall(call);
            setActiveSection('history');
          }}
        />
      )}

      {(activeSection === 'incoming' || activeSection === 'outgoing') && (
        <LiveCallConsolePanel
          direction={activeSection === 'incoming' ? 'inbound' : 'outbound'}
          routings={routings}
          knowledgeBase={knowledgeBase}
          onCallFinalized={loadAll}
        />
      )}

      {(activeSection === 'scheduler' || activeSection === 'campaigns') && (
        <SchedulerCampaignPanel
          mode={activeSection}
          scheduledCalls={scheduledCalls}
          campaigns={campaigns}
          onRefresh={loadAll}
        />
      )}

      {activeSection === 'knowledge_base' && (
        <KnowledgeBasePanel
          knowledgeBase={knowledgeBase}
          onUpdated={kb => setKnowledgeBase(kb)}
        />
      )}

      {(activeSection === 'routing' || activeSection === 'agent_config' || activeSection === 'settings') && (
        <RoutingConfigSettingsPanel
          mode={activeSection}
          routings={routings}
          config={config}
          optOuts={optOuts}
          providerStatus={providerStatus}
          onRefresh={loadAll}
        />
      )}

      {(activeSection === 'history' || activeSection === 'recordings') && (
        <CallHistoryRecordingsPanel
          mode={activeSection}
          callLogs={callLogs}
          selectedCall={selectedCall}
          onSelectCall={setSelectedCall}
        />
      )}
    </div>
  );
};
