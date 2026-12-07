import React from 'react';
import { Link } from 'react-router-dom';
import { CallLog } from '../types';
import {
  Mic,
  PhoneIncoming,
  PhoneOutgoing,
  CheckCircle2,
  Bell,
  Wrench,
  ChevronRight,
  Sparkles,
  Clock
} from 'lucide-react';

interface VoiceKeyPointsWidgetProps {
  callLogs: CallLog[];
  studioLink: string;
  followUpLink?: string;
  maxItems?: number;
}

const intentBadgeMap: Record<string, { label: string; cls: string }> = {
  service_enquiry: {
    label: 'Service Enquiry',
    cls: 'bg-blue-500/15 text-blue-500 dark:text-blue-400 border-blue-500/30'
  },
  reminder: {
    label: 'Reminder Captured',
    cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
  },
  booking_status: {
    label: 'Reminder / Status Check',
    cls: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30'
  },
  mixed: {
    label: 'Service + Reminder',
    cls: 'bg-electric-500/15 text-electric-600 dark:text-electric-400 border-electric-500/30'
  },
  general: {
    label: 'Voice Concierge',
    cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-300 border-slate-500/30'
  }
};

export const VoiceKeyPointsWidget: React.FC<VoiceKeyPointsWidgetProps> = ({
  callLogs,
  studioLink,
  followUpLink,
  maxItems = 4
}) => {
  const recentCalls = callLogs.slice(0, maxItems);

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-electric-500/15 text-electric-500">
            <Mic className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              <span>AI Voice Assistant — Key Points in Hand</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-electric-500/20 text-electric-600 dark:text-electric-400 font-bold uppercase">
                Enquiries & Reminders
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-detected service enquiries, scheduled reminders, and key takeaways saved from AI voice calls.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {followUpLink && (
            <Link
              to={followUpLink}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-navy-750 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-electric-500 transition-colors"
            >
              Reminders →
            </Link>
          )}
          <Link
            to={studioLink}
            className="px-3 py-1.5 rounded-xl bg-electric-500/15 hover:bg-electric-500/25 text-electric-600 dark:text-electric-400 text-xs font-bold flex items-center gap-1 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open Voice Studio</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {recentCalls.length === 0 ? (
        <div className="p-6 text-center rounded-2xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 text-xs text-slate-400">
          No AI voice calls recorded yet. Launch a call in AI Voice Studio to capture service enquiries & reminders.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {recentCalls.map(call => {
            const intentKey = call.detectedIntent || (call.reminderScheduled ? 'reminder' : 'service_enquiry');
            const badge = intentBadgeMap[intentKey] || intentBadgeMap.general;
            const points =
              call.keyPoints && call.keyPoints.length > 0
                ? call.keyPoints
                : call.extractedRequirements && call.extractedRequirements.length > 0
                ? call.extractedRequirements
                : [call.summary];

            return (
              <div
                key={call.id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 hover:border-electric-500/40 transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-2 rounded-xl flex-shrink-0 ${
                          call.type === 'inbound'
                            ? 'bg-blue-500/15 text-blue-500'
                            : 'bg-electric-500/15 text-electric-500'
                        }`}
                      >
                        {call.type === 'inbound' ? (
                          <PhoneIncoming className="w-4 h-4" />
                        ) : (
                          <PhoneOutgoing className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {call.customerName}
                        </h3>
                        <p className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                          <span>{call.phone}</span>
                          <span>•</span>
                          <Clock className="w-3 h-3" />
                          <span>{call.timestamp}</span>
                        </p>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border whitespace-nowrap ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Quick Highlight Tags */}
                  {(call.serviceEnquired || call.reminderScheduled) && (
                    <div className="flex flex-wrap gap-1.5">
                      {call.serviceEnquired && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[11px] font-semibold">
                          <Wrench className="w-3 h-3" />
                          {call.serviceEnquired}
                        </span>
                      )}
                      {call.reminderScheduled && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-semibold">
                          <Bell className="w-3 h-3" />
                          {call.reminderScheduled}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Key Points in Hand */}
                  <div className="p-2.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200/80 dark:border-navy-800 space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                      Saved Key Points in Hand
                    </span>
                    <ul className="space-y-1">
                      {points.slice(0, 4).map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-slate-200 leading-snug">
                          <CheckCircle2 className="w-3.5 h-3.5 text-electric-500 flex-shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 dark:border-navy-800 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    <strong className="text-slate-700 dark:text-slate-300">Next:</strong> {call.recommendedAction}
                  </span>
                  <Link
                    to={studioLink}
                    className="text-electric-500 font-bold whitespace-nowrap hover:underline"
                  >
                    Audit →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
