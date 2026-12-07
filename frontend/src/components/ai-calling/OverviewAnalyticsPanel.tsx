import React from 'react';
import {
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  CheckCircle2,
  PhoneMissed,
  Bot,
  UserCheck,
  CalendarClock,
  Megaphone,
  TrendingUp,
  Globe,
  ShieldAlert
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

interface OverviewAnalyticsPanelProps {
  mode: 'overview' | 'analytics';
  dashboardData: any;
  onNavigateTab: (tab: string) => void;
  onSelectCall?: (call: any) => void;
}

const CHART_COLORS = ['#00F59B', '#3B82F6', '#F59E0B', '#A855F7', '#06B6D4', '#F43F5E'];

export const OverviewAnalyticsPanel: React.FC<OverviewAnalyticsPanelProps> = ({
  mode,
  dashboardData,
  onNavigateTab,
  onSelectCall
}) => {
  const m = dashboardData?.metrics || {
    totalCalls: 0,
    incomingCalls: 0,
    outgoingCalls: 0,
    answeredCalls: 0,
    missedOrFailedCalls: 0,
    aiHandledCalls: 0,
    transferredCalls: 0,
    scheduledCalls: 0,
    completedCampaigns: 0,
    callSuccessRate: 0
  };
  const analytics = dashboardData?.analytics || { byLanguage: [], byOutcome: [], byIntent: [] };
  const recentCalls = dashboardData?.recentCalls || [];
  const providerStatus = dashboardData?.providerStatus;

  const kpis = [
    { label: 'Total Calls', value: m.totalCalls, icon: PhoneCall, color: 'text-electric-400', bg: 'bg-electric-500/10' },
    { label: 'Incoming Calls', value: m.incomingCalls, icon: PhoneIncoming, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Outgoing Calls', value: m.outgoingCalls, icon: PhoneOutgoing, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { label: 'Answered Calls', value: m.answeredCalls, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Missed / Failed', value: m.missedOrFailedCalls, icon: PhoneMissed, color: 'text-rose-400', bg: 'bg-rose-500/10' },
    { label: 'Handled by AI', value: m.aiHandledCalls, icon: Bot, color: 'text-electric-400', bg: 'bg-electric-500/10' },
    { label: 'Transferred to Staff', value: m.transferredCalls, icon: UserCheck, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Scheduled Calls', value: m.scheduledCalls, icon: CalendarClock, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Completed Campaigns', value: m.completedCampaigns, icon: Megaphone, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Call Success Rate', value: `${m.callSuccessRate}%`, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-500/10' }
  ];

  return (
    <div className="space-y-6">
      {/* Honest Provider Readiness Banner */}
      {providerStatus && (
        <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className={`p-2 rounded-xl flex-shrink-0 ${providerStatus.telephony?.configured ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                Telephony: {providerStatus.telephony?.configured ? 'Twilio Live PSTN Active' : 'Interactive Browser Voice & Webhook Sandbox (Twilio Credentials Pending)'}
                {' • '}
                AI Engine: {providerStatus.aiLlm?.configured ? `${providerStatus.aiLlm.provider.toUpperCase()} Live LLM` : 'Verified Knowledge Base Grounded Engine'}
              </p>
              {!providerStatus.telephony?.configured && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  To dial real PSTN phone numbers, configure {providerStatus.telephony?.missingEnvVars?.join(', ')} in backend environment variables. Webhooks, Knowledge Base, Transfers & Browser Speech work immediately.
                </p>
              )}
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('settings')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 dark:hover:bg-navy-700 font-semibold text-slate-700 dark:text-slate-200 self-start md:self-auto whitespace-nowrap"
          >
            Calling Settings →
          </button>
        </div>
      )}

      {/* 10 Real Database KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpis.map(item => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm hover:border-electric-500/40 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</span>
                <div className={`p-1.5 rounded-lg ${item.bg} ${item.color}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <p className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-2">{item.value}</p>
            </div>
          );
        })}
      </div>

      {/* Analytics Charts (Prominent in Analytics mode & Overview) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calls by Outcome */}
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Call Outcomes Breakdown</h3>
          <p className="text-xs text-slate-400 mb-4">Real persisted call results</p>
          <div className="h-56">
            {analytics.byOutcome.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No call data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byOutcome}>
                  <XAxis dataKey="outcome" stroke="#64748B" fontSize={10} />
                  <YAxis stroke="#64748B" fontSize={10} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0A1128', borderColor: '#1D2E62', borderRadius: '0.75rem', color: '#fff', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#00F59B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Multilingual Breakdown */}
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-electric-400" />
              Calls by Indian Language
            </h3>
          </div>
          <p className="text-xs text-slate-400 mb-4">English, Hindi, Telugu, Tamil, Kannada, Malayalam</p>
          <div className="h-56">
            {analytics.byLanguage.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No language metrics yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.byLanguage}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    label={(entry: any) => `${entry.label}: ${entry.count}`}
                  >
                    {analytics.byLanguage.map((_: any, idx: number) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0A1128', borderColor: '#1D2E62', borderRadius: '0.75rem', color: '#fff', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Intent Distribution */}
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Detected Customer Intents</h3>
          <p className="text-xs text-slate-400 mb-4">Service, pricing, support, billing & transfers</p>
          <div className="space-y-2.5 text-xs">
            {analytics.byIntent.length === 0 ? (
              <p className="text-slate-400 py-8 text-center">No intent records yet</p>
            ) : (
              analytics.byIntent.map((item: any, idx: number) => {
                const pct = m.totalCalls > 0 ? Math.round((item.count / m.totalCalls) * 100) : 0;
                return (
                  <div key={item.intent} className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="capitalize text-slate-700 dark:text-slate-300">{item.intent.replace(/_/g, ' ')}</span>
                      <span className="font-bold text-slate-900 dark:text-white">{item.count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-navy-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Recent Call Activity (shown in overview) */}
      {mode === 'overview' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent AI Calling Activity</h3>
              <p className="text-xs text-slate-400">Latest incoming & outgoing sessions with outcomes and transfers</p>
            </div>
            <button
              onClick={() => onNavigateTab('history')}
              className="text-xs font-bold text-electric-400 hover:underline"
            >
              Full Call History →
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-navy-800 text-xs">
            {recentCalls.slice(0, 5).map((call: any) => (
              <div
                key={call.id}
                onClick={() => onSelectCall && onSelectCall(call)}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-navy-850/60 px-2 rounded-xl cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                    call.type === 'inbound' ? 'bg-blue-500/15 text-blue-400' : 'bg-electric-500/15 text-electric-400'
                  }`}>
                    {call.type}
                  </span>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{call.customerName} <span className="font-mono font-normal text-slate-400">({call.phone})</span></p>
                    <p className="text-slate-500 dark:text-slate-400 line-clamp-1">{call.summary}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800 font-mono text-[10px] uppercase text-slate-600 dark:text-slate-300">
                    {(call.language || 'en').toUpperCase()}
                  </span>
                  {call.transferred && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 font-mono text-[10px] font-bold">
                      → {call.transferredToEmployeeName || call.transferDepartment}
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-slate-400">{call.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
