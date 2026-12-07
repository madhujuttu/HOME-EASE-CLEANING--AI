import React, { useState } from 'react';
import { useCrm } from '../../context/CrmContext';
import { aiCallingApi, SUPPORTED_INDIAN_LANGUAGES } from '../../services/aiCallingApi';
import {
  CalendarClock,
  Megaphone,
  Play,
  XCircle,
  Plus,
  Users,
  ShieldCheck
} from 'lucide-react';

interface SchedulerCampaignPanelProps {
  mode: 'scheduler' | 'campaigns';
  scheduledCalls: any[];
  campaigns: any[];
  onRefresh: () => void;
}

export const SchedulerCampaignPanel: React.FC<SchedulerCampaignPanelProps> = ({
  mode,
  scheduledCalls,
  campaigns,
  onRefresh
}) => {
  const { customers, leads, showToast } = useCrm();

  const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  // Individual Call Scheduler State
  const [schedForm, setSchedForm] = useState({
    customerName: '',
    phone: '',
    purpose: 'appointment_reminder',
    callMode: 'interactive_ai',
    scheduledDate: tomorrowDate,
    scheduledTime: '10:30',
    language: 'en',
    aiInstructions: '',
    maxRetries: 2,
    retryDelayMinutes: 30
  });

  // Campaign Builder State
  const [campForm, setCampForm] = useState({
    name: '',
    purpose: 'festival_greeting',
    callMode: 'interactive_ai',
    scheduledDate: tomorrowDate,
    scheduledTime: '11:00',
    language: 'hi',
    aiInstructions: 'Greet warmly for Diwali and answer any home service questions using verified pricing.',
    maxRetries: 2,
    retryDelayMinutes: 45
  });
  const [selectedRecipients, setSelectedRecipients] = useState<Array<{ customerId?: string; name: string; phone: string }>>([]);
  const [ignoreHoursForTest, setIgnoreHoursForTest] = useState(true);

  const combinedDirectory = [
    ...customers.map(c => ({ id: c.id, name: c.name, phone: c.phone })),
    ...leads
      .filter(l => !customers.some(c => c.phone === l.phone))
      .map(l => ({ id: l.id, name: l.name, phone: l.phone }))
  ];

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await aiCallingApi.scheduleCall(schedForm);
      showToast('Call Scheduled', res.message, 'success');
      setSchedForm(prev => ({ ...prev, customerName: '', phone: '', aiInstructions: '' }));
      onRefresh();
    } catch (err: any) {
      showToast('Schedule Blocked', err.message, 'error');
    }
  };

  const handleExecuteScheduled = async (id: string) => {
    try {
      const res = await aiCallingApi.executeScheduledCall(id, ignoreHoursForTest);
      showToast('Call Executed', res.message, 'success');
      onRefresh();
    } catch (err: any) {
      showToast('Execution Blocked', err.message, 'error');
    }
  };

  const handleCancelScheduled = async (id: string) => {
    try {
      await aiCallingApi.cancelScheduledCall(id);
      showToast('Cancelled', 'Scheduled call cancelled.', 'info');
      onRefresh();
    } catch (err: any) {
      showToast('Cancel Failed', err.message, 'error');
    }
  };

  const toggleRecipient = (cust: { id: string; name: string; phone: string }) => {
    setSelectedRecipients(prev => {
      const exists = prev.some(r => r.phone === cust.phone);
      return exists
        ? prev.filter(r => r.phone !== cust.phone)
        : [...prev, { customerId: cust.id, name: cust.name, phone: cust.phone }];
    });
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRecipients.length === 0) {
      showToast('Select Customers', 'Select at least one customer for the campaign.', 'error');
      return;
    }
    try {
      const res = await aiCallingApi.createCampaign({
        ...campForm,
        recipients: selectedRecipients
      });
      showToast('Campaign Created', res.message, 'success');
      setCampForm(prev => ({ ...prev, name: '' }));
      setSelectedRecipients([]);
      onRefresh();
    } catch (err: any) {
      showToast('Campaign Error', err.message, 'error');
    }
  };

  const handleExecuteCampaign = async (id: string) => {
    try {
      const res = await aiCallingApi.executeCampaign(id, ignoreHoursForTest);
      showToast('Campaign Executed', res.message, 'success');
      onRefresh();
    } catch (err: any) {
      showToast('Campaign Blocked', err.message, 'error');
    }
  };

  if (mode === 'scheduler') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
        {/* Form */}
        <form
          onSubmit={handleScheduleSubmit}
          className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-3.5"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-electric-400" />
            Schedule Individual AI Call
          </h3>

          <div>
            <label className="block text-slate-400 mb-1">Autofill from CRM Customers</label>
            <select
              onChange={e => {
                const c = combinedDirectory.find(x => x.id === e.target.value);
                if (c) setSchedForm(prev => ({ ...prev, customerName: c.name, phone: c.phone }));
              }}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            >
              <option value="">-- Pick Customer / Lead --</option>
              {combinedDirectory.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1">Customer Name *</label>
              <input
                required
                type="text"
                value={schedForm.customerName}
                onChange={e => setSchedForm({ ...schedForm, customerName: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Phone *</label>
              <input
                required
                type="text"
                value={schedForm.phone}
                onChange={e => setSchedForm({ ...schedForm, phone: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1">Call Purpose</label>
              <select
                value={schedForm.purpose}
                onChange={e => setSchedForm({ ...schedForm, purpose: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              >
                <option value="follow_up">Customer Follow-up</option>
                <option value="service_enquiry_followup">Service Enquiry Follow-up</option>
                <option value="appointment_reminder">Appointment Reminder</option>
                <option value="payment_reminder">Payment Reminder</option>
                <option value="renewal_reminder">Renewal Reminder</option>
                <option value="festival_greeting">Festival Greeting</option>
                <option value="birthday_greeting">Birthday Greeting</option>
                <option value="anniversary_greeting">Anniversary Greeting</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Language</label>
              <select
                value={schedForm.language}
                onChange={e => setSchedForm({ ...schedForm, language: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              >
                {SUPPORTED_INDIAN_LANGUAGES.map(l => (
                  <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1">Date *</label>
              <input
                required
                type="date"
                value={schedForm.scheduledDate}
                onChange={e => setSchedForm({ ...schedForm, scheduledDate: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Exact Time (09:00–21:00 IST) *</label>
              <input
                required
                type="time"
                value={schedForm.scheduledTime}
                onChange={e => setSchedForm({ ...schedForm, scheduledTime: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1">Max Retries</label>
              <input
                type="number"
                min={0}
                max={5}
                value={schedForm.maxRetries}
                onChange={e => setSchedForm({ ...schedForm, maxRetries: Number(e.target.value) })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Conversation Mode</label>
              <select
                value={schedForm.callMode}
                onChange={e => setSchedForm({ ...schedForm, callMode: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              >
                <option value="interactive_ai">Interactive AI</option>
                <option value="greeting_only">Simple Greeting</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">AI Conversation Instructions</label>
            <textarea
              rows={2}
              value={schedForm.aiInstructions}
              onChange={e => setSchedForm({ ...schedForm, aiInstructions: e.target.value })}
              placeholder="Specific prompt / goal for this call..."
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold shadow-glow-sm flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Schedule Call (Duplicate-Guarded)
          </button>
        </form>

        {/* Queue */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Scheduled Outgoing Call Queue ({scheduledCalls.length})</h3>
              <p className="text-[11px] text-slate-400">Respects DND opt-outs and TRAI permitted hours</p>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ignoreHoursForTest}
                onChange={e => setIgnoreHoursForTest(e.target.checked)}
                className="accent-electric-500"
              />
              Allow immediate test run outside 9 AM–9 PM IST
            </label>
          </div>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto custom-scrollbar">
            {scheduledCalls.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No scheduled calls in queue.</p>
            ) : (
              scheduledCalls.map(sc => (
                <div key={sc.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-white">{sc.customerName}</span>
                      <span className="font-mono text-slate-400">{sc.phone}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                        sc.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : sc.status === 'cancelled'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-blue-500/15 text-blue-400'
                      }`}>
                        {sc.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300">
                      {sc.purpose.replace(/_/g, ' ').toUpperCase()} • {sc.scheduledDate} at {sc.scheduledTime} • Lang: {String(sc.language).toUpperCase()} • Retries: {sc.retryCount}/{sc.maxRetries}
                    </p>
                  </div>

                  {sc.status === 'scheduled' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleExecuteScheduled(sc.id)}
                        className="px-3 py-1.5 rounded-lg bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold flex items-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Run Now
                      </button>
                      <button
                        onClick={() => handleCancelScheduled(sc.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-semibold flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // CAMPAIGN MANAGEMENT MODE
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
      <form
        onSubmit={handleCreateCampaign}
        className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-3.5"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-electric-400" />
          Create AI Calling Campaign
        </h3>

        <div>
          <label className="block text-slate-400 mb-1">Campaign Name *</label>
          <input
            required
            type="text"
            value={campForm.name}
            onChange={e => setCampForm({ ...campForm, name: e.target.value })}
            placeholder="e.g. Diwali Greeting & Care Check-In"
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-400 mb-1">Purpose</label>
            <select
              value={campForm.purpose}
              onChange={e => setCampForm({ ...campForm, purpose: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            >
              <option value="festival_greeting">Festival Greeting (Diwali, etc.)</option>
              <option value="birthday_greeting">Birthday Greeting</option>
              <option value="anniversary_greeting">Anniversary Greeting</option>
              <option value="appointment_reminder">Appointment Reminders</option>
              <option value="payment_reminder">Payment Reminders</option>
              <option value="renewal_reminder">Renewal Reminders</option>
              <option value="service_enquiry_followup">Service Enquiry Follow-ups</option>
              <option value="promotional">Permitted Informational/Promo</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Language</label>
            <select
              value={campForm.language}
              onChange={e => setCampForm({ ...campForm, language: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            >
              {SUPPORTED_INDIAN_LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-400 mb-1">Scheduled Date *</label>
            <input
              required
              type="date"
              value={campForm.scheduledDate}
              onChange={e => setCampForm({ ...campForm, scheduledDate: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Exact Calling Time *</label>
            <input
              required
              type="time"
              value={campForm.scheduledTime}
              onChange={e => setCampForm({ ...campForm, scheduledTime: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-400 mb-1">Conversation Mode</label>
            <select
              value={campForm.callMode}
              onChange={e => setCampForm({ ...campForm, callMode: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            >
              <option value="interactive_ai">Interactive AI Conversation</option>
              <option value="greeting_only">Simple Greeting Call</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Retry Attempts</label>
            <input
              type="number"
              min={0}
              max={5}
              value={campForm.maxRetries}
              onChange={e => setCampForm({ ...campForm, maxRetries: Number(e.target.value) })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">AI Conversation Instructions</label>
          <textarea
            rows={2}
            value={campForm.aiInstructions}
            onChange={e => setCampForm({ ...campForm, aiInstructions: e.target.value })}
            className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-slate-400 font-medium flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> Select Customers ({selectedRecipients.length})
            </label>
            <button
              type="button"
              onClick={() => setSelectedRecipients(combinedDirectory.slice(0, 10).map(c => ({ customerId: c.id, name: c.name, phone: c.phone })))}
              className="text-electric-400 hover:underline font-semibold"
            >
              Select All
            </button>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
            {combinedDirectory.map(c => (
              <label key={c.id} className="flex items-center gap-2 cursor-pointer py-0.5">
                <input
                  type="checkbox"
                  checked={selectedRecipients.some(r => r.phone === c.phone)}
                  onChange={() => toggleRecipient(c)}
                  className="accent-electric-500"
                />
                <span className="text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                <span className="text-slate-400 font-mono text-[10px] ml-auto">{c.phone}</span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold shadow-glow-sm"
        >
          Save & Schedule Campaign
        </button>
      </form>

      {/* Existing Campaigns */}
      <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Campaigns ({campaigns.length})</h3>
            <p className="text-[11px] text-slate-400">Protected against duplicate execution & DND opt-outs</p>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreHoursForTest}
              onChange={e => setIgnoreHoursForTest(e.target.checked)}
              className="accent-electric-500"
            />
            Allow immediate execution outside 9 AM–9 PM IST
          </label>
        </div>

        <div className="space-y-3">
          {campaigns.map(c => (
            <div key={c.id} className="p-4 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">{c.name}</h4>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                      c.status === 'completed' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-electric-500/15 text-electric-400'
                    }`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {c.purpose.replace(/_/g, ' ').toUpperCase()} • {c.scheduledDate} {c.scheduledTime} • Lang: {String(c.language).toUpperCase()} • Mode: {c.callMode}
                  </p>
                </div>

                {c.status !== 'completed' && c.status !== 'cancelled' && (
                  <button
                    onClick={() => handleExecuteCampaign(c.id)}
                    className="px-3.5 py-2 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Execute Campaign
                  </button>
                )}
              </div>

              <p className="text-slate-600 dark:text-slate-300">{c.aiInstructions}</p>
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-200 dark:border-navy-800">
                <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-electric-400" /> {c.recipients?.length || 0} Recipients</span>
                <span>Called: {c.recipients?.filter((r: any) => r.status === 'called').length || 0}</span>
                <span>Skipped (DND): {c.recipients?.filter((r: any) => r.status === 'skipped_opt_out').length || 0}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
