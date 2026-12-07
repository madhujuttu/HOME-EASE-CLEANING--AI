import React, { useState, useEffect } from 'react';
import { aiCallingApi, SUPPORTED_INDIAN_LANGUAGES } from '../../services/aiCallingApi';
import { useCrm } from '../../context/CrmContext';
import { Users, Sliders, ShieldCheck, PhoneOff, Save } from 'lucide-react';

interface RoutingConfigSettingsPanelProps {
  mode: 'routing' | 'agent_config' | 'settings';
  routings: any[];
  config: any;
  optOuts: any[];
  providerStatus: any;
  onRefresh: () => void;
}

export const RoutingConfigSettingsPanel: React.FC<RoutingConfigSettingsPanelProps> = ({
  mode,
  routings,
  config,
  optOuts,
  providerStatus,
  onRefresh
}) => {
  const { showToast } = useCrm();
  const [localConfig, setLocalConfig] = useState<any>(config || {});
  const [optOutForm, setOptOutForm] = useState({ phone: '', customerName: '', reason: 'Customer opted out' });

  useEffect(() => {
    if (config) setLocalConfig(config);
  }, [config]);

  const handleUpdateRouting = async (empId: string, patch: any) => {
    try {
      await aiCallingApi.updateRouting(empId, patch);
      showToast('Routing Updated', 'Employee department/availability updated.', 'success');
      onRefresh();
    } catch (err: any) {
      showToast('Routing Error', err.message, 'error');
    }
  };

  const handleSaveConfig = async () => {
    try {
      await aiCallingApi.updateConfig(localConfig);
      showToast('Settings Saved', 'AI Calling parameters & compliance settings updated.', 'success');
      onRefresh();
    } catch (err: any) {
      showToast('Save Failed', err.message, 'error');
    }
  };

  const handleAddOptOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!optOutForm.phone.trim()) return;
    try {
      await aiCallingApi.upsertOptOut({ ...optOutForm, active: true });
      setOptOutForm({ phone: '', customerName: '', reason: 'Customer opted out' });
      showToast('DND Registry Updated', 'Number added to Do-Not-Call opt-out list.', 'warning');
      onRefresh();
    } catch (err: any) {
      showToast('Error', err.message, 'error');
    }
  };

  const handleRemoveOptOut = async (phone: string) => {
    try {
      await aiCallingApi.upsertOptOut({ phone, active: false });
      showToast('Opt-Out Removed', 'Customer re-enabled for permitted calling.', 'info');
      onRefresh();
    } catch (err: any) {
      showToast('Error', err.message, 'error');
    }
  };

  if (mode === 'routing') {
    return (
      <div className="space-y-4 text-xs">
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-electric-400" />
                Employees & Intelligent Call Routing ({routings.length})
              </h3>
              <p className="text-[11px] text-slate-400">
                Reuses existing CRM employees. Configure department (Sales, Support, Accounts, Reception), phone/extension, and live availability for AI transfers.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-800 text-slate-400 font-mono text-[10px] uppercase">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Phone & Ext</th>
                  <th className="py-3 px-3">Availability</th>
                  <th className="py-3 px-3">Languages</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {routings.map(r => (
                  <tr key={r.employeeId}>
                    <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">{r.employeeName}</td>
                    <td className="py-3 px-3">
                      <select
                        value={r.department}
                        onChange={e => handleUpdateRouting(r.employeeId, { ...r, department: e.target.value })}
                        className="p-1.5 rounded-lg bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white capitalize"
                      >
                        <option value="sales">Sales (Pricing)</option>
                        <option value="support">Support (Technical)</option>
                        <option value="accounts">Accounts (Payment)</option>
                        <option value="reception">Reception (General)</option>
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          defaultValue={r.phoneNumber}
                          onBlur={e => {
                            if (e.target.value !== r.phoneNumber) {
                              handleUpdateRouting(r.employeeId, { ...r, phoneNumber: e.target.value });
                            }
                          }}
                          className="w-36 p-1.5 rounded-lg bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 font-mono text-[11px] text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          defaultValue={r.extension}
                          onBlur={e => {
                            if (e.target.value !== r.extension) {
                              handleUpdateRouting(r.employeeId, { ...r, extension: e.target.value });
                            }
                          }}
                          className="w-16 p-1.5 rounded-lg bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 font-mono text-[11px] text-slate-900 dark:text-white"
                          title="Extension"
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={r.availability}
                        onChange={e => handleUpdateRouting(r.employeeId, { ...r, availability: e.target.value })}
                        className={`p-1.5 rounded-lg border font-bold ${
                          r.availability === 'available'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                        }`}
                      >
                        <option value="available">Available</option>
                        <option value="on_call">On Call</option>
                        <option value="busy">Busy</option>
                        <option value="offline">Offline</option>
                      </select>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-300">
                      {(r.languages || ['en']).map((l: string) => l.toUpperCase()).join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'agent_config') {
    return (
      <div className="p-6 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm max-w-3xl space-y-4 text-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sliders className="w-4 h-4 text-electric-400" />
          AI Agent Voice, Language & Handover Configuration
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-400 mb-1">AI Assistant Name</label>
            <input
              type="text"
              value={localConfig.agentName || ''}
              onChange={e => setLocalConfig({ ...localConfig, agentName: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Default Language</label>
            <select
              value={localConfig.defaultLanguage || 'en'}
              onChange={e => setLocalConfig({ ...localConfig, defaultLanguage: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            >
              {SUPPORTED_INDIAN_LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Supported Indian Languages (Extensible)</label>
          <div className="flex flex-wrap gap-3 p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
            {SUPPORTED_INDIAN_LANGUAGES.map(l => {
              const checked = (localConfig.supportedLanguages || []).includes(l.code);
              return (
                <label key={l.code} className="flex items-center gap-1.5 cursor-pointer text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={e => {
                      const prev = localConfig.supportedLanguages || [];
                      setLocalConfig({
                        ...localConfig,
                        supportedLanguages: e.target.checked
                          ? [...prev, l.code]
                          : prev.filter((x: string) => x !== l.code)
                      });
                    }}
                    className="accent-electric-500"
                  />
                  <span>{l.name} ({l.nativeName})</span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            AI Confidence Threshold for Human Handover: {localConfig.confidenceThreshold ?? 75}%
          </label>
          <input
            type="range"
            min={50}
            max={95}
            step={5}
            value={localConfig.confidenceThreshold ?? 75}
            onChange={e => setLocalConfig({ ...localConfig, confidenceThreshold: Number(e.target.value) })}
            className="w-full accent-electric-400"
          />
        </div>

        <button
          onClick={handleSaveConfig}
          className="px-5 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" />
          Save AI Agent Config
        </button>
      </div>
    );
  }

  // CALLING SETTINGS & COMPLIANCE
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
      {/* Compliance & Provider Status */}
      <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-electric-400" />
          Responsible Calling & TRAI Compliance Settings
        </h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-400 mb-1">Permitted Start Hour (IST 24h)</label>
            <input
              type="number"
              min={6}
              max={12}
              value={localConfig.permittedCallingStartHour ?? 9}
              onChange={e => setLocalConfig({ ...localConfig, permittedCallingStartHour: Number(e.target.value) })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Permitted End Hour (IST 24h)</label>
            <input
              type="number"
              min={17}
              max={22}
              value={localConfig.permittedCallingEndHour ?? 21}
              onChange={e => setLocalConfig({ ...localConfig, permittedCallingEndHour: Number(e.target.value) })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 cursor-pointer">
          <span>Disclose AI Assistant Identity at Start of Call</span>
          <input
            type="checkbox"
            checked={Boolean(localConfig.aiDisclosureEnabled)}
            onChange={e => setLocalConfig({ ...localConfig, aiDisclosureEnabled: e.target.checked })}
            className="accent-electric-500"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 cursor-pointer">
          <span>Enable Call Recording & Mandatory Recording Disclosure</span>
          <input
            type="checkbox"
            checked={Boolean(localConfig.recordingEnabled)}
            onChange={e => setLocalConfig({ ...localConfig, recordingEnabled: e.target.checked })}
            className="accent-electric-500"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 cursor-pointer">
          <span>Enforce Customer Opt-Out / DND List</span>
          <input
            type="checkbox"
            checked={Boolean(localConfig.respectOptOuts)}
            onChange={e => setLocalConfig({ ...localConfig, respectOptOuts: e.target.checked })}
            className="accent-electric-500"
          />
        </label>

        <button
          onClick={handleSaveConfig}
          className="px-4 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold"
        >
          Save Compliance Settings
        </button>

        {/* Provider Credentials Diagnostics (Never exposes secret values) */}
        {providerStatus && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 space-y-1.5">
            <h4 className="font-bold text-slate-900 dark:text-white">Provider Integration Status (Environment Variables)</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-300">
              Telephony ({providerStatus.telephony.provider}):{' '}
              <strong className={providerStatus.telephony.configured ? 'text-emerald-400' : 'text-amber-400'}>
                {providerStatus.telephony.configured ? 'Configured' : `Missing: ${providerStatus.telephony.missingEnvVars.join(', ')}`}
              </strong>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-300">
              AI LLM ({providerStatus.aiLlm.provider}):{' '}
              <strong className={providerStatus.aiLlm.configured ? 'text-emerald-400' : 'text-amber-400'}>
                {providerStatus.aiLlm.configured ? 'Configured' : `Missing: ${providerStatus.aiLlm.missingEnvVars.join(', ')} (Using Verified KB Fallback)`}
              </strong>
            </p>
          </div>
        )}
      </div>

      {/* Customer Opt-Out / DND Registry */}
      <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <PhoneOff className="w-4 h-4 text-rose-400" />
          Customer Opt-Out / DND Registry ({optOuts.length})
        </h3>

        <form onSubmit={handleAddOptOut} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="text"
              placeholder="Phone Number *"
              value={optOutForm.phone}
              onChange={e => setOptOutForm({ ...optOutForm, phone: e.target.value })}
              className="p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              placeholder="Customer Name"
              value={optOutForm.customerName}
              onChange={e => setOptOutForm({ ...optOutForm, customerName: e.target.value })}
              className="p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Opt-out reason"
              value={optOutForm.reason}
              onChange={e => setOptOutForm({ ...optOutForm, reason: e.target.value })}
              className="flex-1 p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
            <button type="submit" className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold">
              Add Opt-Out
            </button>
          </div>
        </form>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {optOuts.length === 0 ? (
            <p className="text-slate-400 text-center py-6">No customers currently opted out.</p>
          ) : (
            optOuts.map(o => (
              <div key={o.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{o.customerName} ({o.phone})</p>
                  <p className="text-[11px] text-slate-400">{o.reason}</p>
                </div>
                <button
                  onClick={() => handleRemoveOptOut(o.phone)}
                  className="text-electric-400 hover:underline font-semibold"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
