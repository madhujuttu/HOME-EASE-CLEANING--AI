import React, { useState, useEffect } from 'react';
import { aiCallingApi } from '../../services/aiCallingApi';
import { useCrm } from '../../context/CrmContext';
import { BookOpen, Plus, Trash2, Save, ShieldCheck } from 'lucide-react';

interface KnowledgeBasePanelProps {
  knowledgeBase: any;
  onUpdated: (kb: any) => void;
}

export const KnowledgeBasePanel: React.FC<KnowledgeBasePanelProps> = ({ knowledgeBase, onUpdated }) => {
  const { showToast } = useCrm();
  const [form, setForm] = useState<any>(knowledgeBase || null);
  const [saving, setSaving] = useState(false);

  const [newFaq, setNewFaq] = useState({ question: '', answer: '', category: 'General' });
  const [newService, setNewService] = useState({
    name: '',
    category: 'Home Cleaning Services',
    description: '',
    price: '',
    pricingCondition: '',
    duration: '1 - 2 Hours',
    available: true
  });

  useEffect(() => {
    if (knowledgeBase) setForm(knowledgeBase);
  }, [knowledgeBase]);

  if (!form) {
    return <div className="p-8 text-center text-xs text-slate-400">Loading Business Knowledge Base...</div>;
  }

  const handleSaveAll = async () => {
    try {
      setSaving(true);
      const res = await aiCallingApi.updateKnowledgeBase(form);
      onUpdated(res.knowledgeBase);
      showToast('Knowledge Base Saved', 'AI Voice Agent will immediately use updated verified info.', 'success');
    } catch (err: any) {
      showToast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = () => {
    if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
    setForm((prev: any) => ({
      ...prev,
      faqs: [...(prev.faqs || []), { id: `faq-${Date.now()}`, ...newFaq }]
    }));
    setNewFaq({ question: '', answer: '', category: 'General' });
  };

  const handleAddService = () => {
    if (!newService.name.trim()) return;
    const parsedPrice = newService.price.trim() ? Number(newService.price) : null;
    setForm((prev: any) => ({
      ...prev,
      services: [
        {
          id: `kb-srv-${Date.now()}`,
          name: newService.name.trim(),
          category: newService.category,
          description: newService.description.trim(),
          price: parsedPrice,
          pricingCondition: newService.pricingCondition.trim() || (parsedPrice != null ? `₹${parsedPrice} standard` : 'Price confirmed by employee'),
          duration: newService.duration,
          available: newService.available
        },
        ...(prev.services || [])
      ]
    }));
    setNewService({
      name: '',
      category: 'Home Cleaning Services',
      description: '',
      price: '',
      pricingCondition: '',
      duration: '1 - 2 Hours',
      available: true
    });
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Header Save Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-electric-500/15 text-electric-400">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Business Knowledge Base (Verified AI Grounding Source)
            </h3>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              AI never invents prices or policies — missing fields automatically trigger employee confirmation / callback.
            </p>
          </div>
        </div>
        <button
          onClick={handleSaveAll}
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold flex items-center gap-1.5 shadow-glow-sm self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Knowledge Base'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Info & Timings */}
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 space-y-3">
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">Company Details, Timings & Contact</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">Company Name</label>
              <input
                type="text"
                value={form.companyName || ''}
                onChange={e => setForm({ ...form, companyName: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Registered Business Phone</label>
              <input
                type="text"
                value={form.registeredPhone || ''}
                onChange={e => setForm({ ...form, registeredPhone: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">Business Timings</label>
              <input
                type="text"
                value={form.businessTimings || ''}
                onChange={e => setForm({ ...form, businessTimings: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Contact Email</label>
              <input
                type="text"
                value={form.contactEmail || ''}
                onChange={e => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Address</label>
            <input
              type="text"
              value={form.address || ''}
              onChange={e => setForm({ ...form, address: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Policies & Terms */}
        <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 space-y-3">
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">Verified Policies & Terms</h4>
          {[
            { key: 'cancellation', label: 'Cancellation Policy' },
            { key: 'refund', label: 'Refund Policy' },
            { key: 'warranty', label: 'Service Warranty' },
            { key: 'safetyAndChemicals', label: 'Safety & Chemicals Policy' },
            { key: 'paymentTerms', label: 'Payment Terms' }
          ].map(item => (
            <div key={item.key}>
              <label className="block text-slate-400 mb-1">{item.label}</label>
              <input
                type="text"
                value={form.policies?.[item.key] || ''}
                onChange={e =>
                  setForm({
                    ...form,
                    policies: { ...(form.policies || {}), [item.key]: e.target.value }
                  })
                }
                className="w-full p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Services & Pricing Conditions */}
      <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 space-y-4">
        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
          Services, Pricing & Conditions ({form.services?.length || 0})
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800">
          <input
            type="text"
            placeholder="Service Name *"
            value={newService.name}
            onChange={e => setNewService({ ...newService, name: e.target.value })}
            className="p-2 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <input
            type="text"
            placeholder="Category"
            value={newService.category}
            onChange={e => setNewService({ ...newService, category: e.target.value })}
            className="p-2 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <input
            type="number"
            placeholder="Price ₹ (leave empty if quote)"
            value={newService.price}
            onChange={e => setNewService({ ...newService, price: e.target.value })}
            className="p-2 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <input
            type="text"
            placeholder="Pricing condition"
            value={newService.pricingCondition}
            onChange={e => setNewService({ ...newService, pricingCondition: e.target.value })}
            className="p-2 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <input
            type="text"
            placeholder="Description"
            value={newService.description}
            onChange={e => setNewService({ ...newService, description: e.target.value })}
            className="p-2 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={handleAddService}
            className="px-3 py-2 rounded-lg bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Service
          </button>
        </div>

        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-navy-800">
          {(form.services || []).map((srv: any, idx: number) => (
            <div key={srv.id || idx} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  {srv.name} <span className="font-normal text-slate-400">({srv.category})</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {srv.price != null ? `₹${srv.price}` : 'Price unconfigured (AI asks employee)'} • {srv.pricingCondition} • {srv.duration}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    services: form.services.filter((_: any, i: number) => i !== idx)
                  })
                }
                className="text-rose-400 hover:text-rose-300 p-1 self-end sm:self-auto"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* FAQs */}
      <div className="p-5 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 space-y-4">
        <h4 className="font-bold text-sm text-slate-900 dark:text-white">Approved FAQs & Customer Answers ({form.faqs?.length || 0})</h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="text"
            placeholder="Customer Question *"
            value={newFaq.question}
            onChange={e => setNewFaq({ ...newFaq, question: e.target.value })}
            className="p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <input
            type="text"
            placeholder="Approved Answer *"
            value={newFaq.answer}
            onChange={e => setNewFaq({ ...newFaq, answer: e.target.value })}
            className="md:col-span-2 p-2 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-750 text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={handleAddFaq}
            className="px-3 py-2 rounded-xl bg-electric-500 hover:bg-electric-400 text-navy-950 font-bold flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add FAQ
          </button>
        </div>

        <div className="space-y-2">
          {(form.faqs || []).map((faq: any, idx: number) => (
            <div key={faq.id || idx} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Q: {faq.question}</p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">A: {faq.answer}</p>
              </div>
              <button
                type="button"
                onClick={() => setForm({ ...form, faqs: form.faqs.filter((_: any, i: number) => i !== idx) })}
                className="text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
