import mongoose from 'mongoose';
import { isConnected } from '../config/db.js';
import { MemoryStore } from '../data/memoryStore.js';
import { CallLog, CallConsent, Customer, Employee, Service, FollowUp, Notification, AIKnowledgeBase, AICallingConfig, AIEmployeeRouting, AIScheduledCall, AICampaign, AICallingOptOut } from '../models/index.js';
import { AICallingMemoryStore, buildDefaultKnowledgeBase, buildDefaultRouting } from './aiCallingStore.js';
import { detectLanguageFromText, getLanguagePack, listSupportedLanguages } from './aiCallingLanguages.js';
import { TelephonyService } from './telephonyService.js';
const activeSessions = new Map();
function normalizePhoneDigits(phone) {
    return (phone || '').replace(/\D/g, '').slice(-10);
}
function formatDurationClock(msElapsed) {
    const totalSec = Math.max(0, Math.floor(msElapsed / 1000));
    const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
    const s = (totalSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}
export class AICallingService {
    // ---------------------------------------------------------------------------
    // 1. KNOWLEDGE BASE (Admin-Manageable + Live CRM Services)
    // ---------------------------------------------------------------------------
    static async getKnowledgeBase() {
        let kb;
        if (isConnected) {
            let doc = await AIKnowledgeBase.findOne({ key: 'default' }).lean();
            if (!doc) {
                const defaults = buildDefaultKnowledgeBase();
                const created = await AIKnowledgeBase.create(defaults);
                doc = created.toObject();
            }
            kb = {
                key: doc.key,
                companyName: doc.companyName,
                registeredPhone: doc.registeredPhone,
                tagline: doc.tagline,
                address: doc.address,
                contactEmail: doc.contactEmail,
                website: doc.website,
                businessTimings: doc.businessTimings,
                emergencyHours: doc.emergencyHours,
                policies: doc.policies,
                services: doc.services || [],
                faqs: doc.faqs || [],
                departments: doc.departments || [],
                updatedBy: doc.updatedBy,
                updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined
            };
        }
        else {
            kb = { ...AICallingMemoryStore.knowledgeBase };
        }
        // Also include live CRM Service records from MongoDB if not already overridden in KB
        if (isConnected) {
            const dbServices = await Service.find({ status: 'active' }).limit(100).lean();
            const existingNames = new Set(kb.services.map(s => s.name.toLowerCase()));
            for (const s of dbServices) {
                if (!existingNames.has(String(s.name).toLowerCase())) {
                    kb.services.push({
                        id: String(s._id || s.id),
                        name: s.name,
                        category: s.categoryName || 'Home Services',
                        description: s.description || '',
                        price: typeof s.price === 'number' ? s.price : null,
                        pricingCondition: s.pricingType === 'starting_from'
                            ? `Starting from ₹${s.price}. Final quotation confirmed on inspection.`
                            : `₹${s.price} (${s.pricingType || 'fixed'})`,
                        duration: s.duration || s.estimatedDuration || '1 - 2 Hours',
                        available: s.status === 'active'
                    });
                }
            }
        }
        return kb;
    }
    static async updateKnowledgeBase(updates, updatedBy) {
        if (!isConnected) {
            AICallingMemoryStore.knowledgeBase = {
                ...AICallingMemoryStore.knowledgeBase,
                ...updates,
                policies: {
                    ...AICallingMemoryStore.knowledgeBase.policies,
                    ...(updates.policies || {})
                },
                updatedBy: updatedBy || 'Administrator',
                updatedAt: new Date().toISOString()
            };
            return AICallingMemoryStore.knowledgeBase;
        }
        const current = await this.getKnowledgeBase();
        const merged = {
            ...current,
            ...updates,
            key: 'default',
            policies: {
                ...current.policies,
                ...(updates.policies || {})
            },
            updatedBy: updatedBy || 'Administrator'
        };
        const doc = await AIKnowledgeBase.findOneAndUpdate({ key: 'default' }, { $set: merged }, { new: true, upsert: true }).lean();
        return doc;
    }
    // ---------------------------------------------------------------------------
    // 2. AGENT CONFIG & CALLING COMPLIANCE SETTINGS
    // ---------------------------------------------------------------------------
    static async getConfig() {
        if (!isConnected) {
            return { ...AICallingMemoryStore.config };
        }
        let doc = await AICallingConfig.findOne({ key: 'default' }).lean();
        if (!doc) {
            const created = await AICallingConfig.create(AICallingMemoryStore.config);
            doc = created.toObject();
        }
        return doc;
    }
    static async updateConfig(updates, updatedBy) {
        if (!isConnected) {
            AICallingMemoryStore.config = {
                ...AICallingMemoryStore.config,
                ...updates
            };
            return AICallingMemoryStore.config;
        }
        const current = await this.getConfig();
        const doc = await AICallingConfig.findOneAndUpdate({ key: 'default' }, { $set: { ...current, ...updates, key: 'default', updatedBy: updatedBy || 'Administrator' } }, { new: true, upsert: true }).lean();
        return doc;
    }
    static async getOptOuts() {
        if (!isConnected) {
            return [...AICallingMemoryStore.optOuts];
        }
        const docs = await AICallingOptOut.find({ active: true }).sort({ optedOutAt: -1 }).lean();
        return docs.map((d) => ({
            id: String(d._id),
            phone: d.phone,
            customerName: d.customerName,
            reason: d.reason,
            active: d.active,
            optedOutAt: new Date(d.optedOutAt).toISOString(),
            updatedBy: d.updatedBy
        }));
    }
    static async upsertOptOut(params) {
        const cleanPhone = params.phone.trim();
        const isActive = params.active !== undefined ? params.active : true;
        if (!isConnected) {
            const digits = normalizePhoneDigits(cleanPhone);
            const idx = AICallingMemoryStore.optOuts.findIndex(o => normalizePhoneDigits(o.phone) === digits);
            const item = {
                id: idx >= 0 ? AICallingMemoryStore.optOuts[idx].id : `dnd-${Date.now()}`,
                phone: cleanPhone,
                customerName: params.customerName || 'Customer',
                reason: params.reason || 'Customer requested Do-Not-Call preference',
                active: isActive,
                optedOutAt: new Date().toISOString(),
                updatedBy: params.updatedBy
            };
            if (idx >= 0)
                AICallingMemoryStore.optOuts[idx] = item;
            else
                AICallingMemoryStore.optOuts.unshift(item);
            return item;
        }
        const doc = await AICallingOptOut.findOneAndUpdate({ phone: cleanPhone }, {
            $set: {
                phone: cleanPhone,
                customerName: params.customerName || 'Customer',
                reason: params.reason || 'Customer requested Do-Not-Call preference',
                active: isActive,
                optedOutAt: new Date(),
                updatedBy: params.updatedBy
            }
        }, { new: true, upsert: true }).lean();
        return {
            id: String(doc._id),
            phone: doc.phone,
            customerName: doc.customerName,
            reason: doc.reason,
            active: doc.active,
            optedOutAt: new Date(doc.optedOutAt).toISOString(),
            updatedBy: doc.updatedBy
        };
    }
    static async isPhoneOptedOut(phone) {
        const digits = normalizePhoneDigits(phone);
        if (!digits)
            return false;
        const list = await this.getOptOuts();
        return list.some(o => o.active && normalizePhoneDigits(o.phone) === digits);
    }
    static isWithinPermittedCallingHours(config) {
        const now = new Date();
        const istHourStr = new Intl.DateTimeFormat('en-US', {
            timeZone: config.timezone || 'Asia/Kolkata',
            hour: 'numeric',
            hour12: false
        }).format(now);
        const currentIstHour = parseInt(istHourStr, 10) % 24;
        const allowed = currentIstHour >= config.permittedCallingStartHour &&
            currentIstHour < config.permittedCallingEndHour;
        return { allowed, currentIstHour };
    }
    // ---------------------------------------------------------------------------
    // 3. EMPLOYEES & INTELLIGENT CALL ROUTING
    // ---------------------------------------------------------------------------
    static async getEmployeeRoutings() {
        if (!isConnected) {
            return [...AICallingMemoryStore.routing];
        }
        const [emps, routings] = await Promise.all([
            Employee.find().lean(),
            AIEmployeeRouting.find().lean()
        ]);
        const routingMap = new Map();
        routings.forEach((r) => routingMap.set(String(r.employeeId), r));
        const deptCycle = ['sales', 'support', 'accounts', 'reception'];
        const merged = [];
        emps.forEach((emp, idx) => {
            const empId = String(emp.employeeId || emp._id);
            const existing = routingMap.get(empId);
            if (existing) {
                merged.push({
                    employeeId: empId,
                    employeeName: existing.employeeName || emp.name,
                    department: existing.department,
                    phoneNumber: existing.phoneNumber || emp.phone,
                    extension: existing.extension || String(101 + idx),
                    availability: existing.availability,
                    languages: existing.languages || ['en', 'hi'],
                    priority: existing.priority || idx + 1,
                    acceptTransfers: existing.acceptTransfers !== false
                });
            }
            else {
                merged.push({
                    employeeId: empId,
                    employeeName: emp.name,
                    department: emp.role?.toLowerCase().includes('operations') ? 'support' : deptCycle[idx % deptCycle.length],
                    phoneNumber: emp.phone || '+91 98450 00000',
                    extension: String(101 + idx),
                    availability: emp.status === 'active' ? 'available' : emp.status === 'on_call' ? 'on_call' : 'offline',
                    languages: ['en', 'hi'],
                    priority: idx + 1,
                    acceptTransfers: true
                });
            }
        });
        if (merged.length === 0) {
            return buildDefaultRouting();
        }
        return merged.sort((a, b) => a.priority - b.priority);
    }
    static async upsertEmployeeRouting(data) {
        if (!isConnected) {
            const idx = AICallingMemoryStore.routing.findIndex(r => r.employeeId === data.employeeId);
            if (idx >= 0) {
                AICallingMemoryStore.routing[idx] = { ...AICallingMemoryStore.routing[idx], ...data };
                return AICallingMemoryStore.routing[idx];
            }
            const created = {
                employeeId: data.employeeId,
                employeeName: data.employeeName || 'Staff Member',
                department: data.department || 'sales',
                phoneNumber: data.phoneNumber || '+91 98450 00000',
                extension: data.extension || '105',
                availability: data.availability || 'available',
                languages: data.languages || ['en', 'hi'],
                priority: data.priority || 5,
                acceptTransfers: data.acceptTransfers !== false
            };
            AICallingMemoryStore.routing.push(created);
            return created;
        }
        const doc = await AIEmployeeRouting.findOneAndUpdate({ employeeId: data.employeeId }, { $set: data }, { new: true, upsert: true }).lean();
        return doc;
    }
    static async findAvailableEmployeeForTransfer(department, language = 'en') {
        const routings = await this.getEmployeeRoutings();
        const deptCandidates = routings.filter(r => r.department === department && r.acceptTransfers);
        const pool = deptCandidates.length > 0 ? deptCandidates : routings.filter(r => r.acceptTransfers);
        const availablePool = pool.filter(r => r.availability === 'available');
        const langMatched = availablePool.find(r => r.languages.includes(language));
        const available = langMatched || availablePool[0] || null;
        const fallbackCandidate = pool[0] || routings[0] || null;
        return { available, fallbackCandidate };
    }
    // ---------------------------------------------------------------------------
    // 4. INCOMING & OUTGOING CONVERSATION ENGINE (Grounded KB + Optional Live LLM)
    // ---------------------------------------------------------------------------
    static async startCallSession(params) {
        const kb = await this.getKnowledgeBase();
        const config = await this.getConfig();
        const lang = params.language || config.defaultLanguage || 'en';
        const pack = getLanguagePack(lang);
        // Resolve existing customer by phone if not supplied
        let resolvedName = params.customerName?.trim() || '';
        let resolvedCustomerId = params.customerId;
        const phone = params.phone?.trim() || '+91 98450 12345';
        if (!resolvedName || resolvedName === 'Valued Customer') {
            const digits = normalizePhoneDigits(phone);
            if (isConnected && digits) {
                const foundCust = await Customer.findOne({ phone: new RegExp(digits + '$') }).lean();
                if (foundCust) {
                    resolvedName = foundCust.name;
                    resolvedCustomerId = String(foundCust._id);
                }
            }
            else if (digits) {
                const foundMem = MemoryStore.customers.find(c => normalizePhoneDigits(c.phone) === digits);
                if (foundMem) {
                    resolvedName = foundMem.name;
                    resolvedCustomerId = foundMem.id;
                }
            }
        }
        if (!resolvedName)
            resolvedName = 'Valued Customer';
        const sessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const callRef = `call-${Math.floor(10000 + Math.random() * 89999)}`;
        let openingMessage = '';
        if (params.direction === 'outbound' && params.purpose && pack.campaignTemplates[params.purpose]) {
            const templateMsg = pack.campaignTemplates[params.purpose](resolvedName, kb.companyName);
            openingMessage = config.aiDisclosureEnabled
                ? `${pack.aiDisclosure(config.agentName, kb.companyName)} ${config.recordingEnabled ? pack.recordingDisclosure + ' ' : ''}${templateMsg}`
                : templateMsg;
        }
        else {
            const greet = pack.greeting(kb.companyName, config.agentName, resolvedName);
            openingMessage = config.recordingEnabled ? `${greet} ${pack.recordingDisclosure}` : greet;
        }
        const session = {
            sessionId,
            callRef,
            direction: params.direction,
            customerId: resolvedCustomerId,
            customerName: resolvedName,
            phone,
            language: lang,
            callMode: params.callMode || 'interactive_ai',
            purpose: params.purpose,
            aiInstructions: params.aiInstructions,
            campaignId: params.campaignId,
            scheduledCallId: params.scheduledCallId,
            recordingEnabled: config.recordingEnabled,
            consentGiven: true,
            startedAt: Date.now(),
            transcript: [
                { speaker: `${config.agentName} (AI Voice)`, text: openingMessage, time: '00:00' }
            ],
            keyPoints: [],
            detectedIntent: params.purpose?.includes('greeting') ? 'greeting' : 'general',
            interestedInService: false,
            transferred: false,
            transferStatus: 'none'
        };
        activeSessions.set(sessionId, session);
        return {
            session,
            openingMessage,
            providerStatus: TelephonyService.getProviderReadiness()
        };
    }
    static async tryLiveLlmAnswer(params) {
        const apiKey = process.env.AI_API_KEY;
        const provider = (process.env.AI_LLM_PROVIDER || 'gemini').toLowerCase();
        if (!apiKey || apiKey.toLowerCase().includes('mock'))
            return null;
        const servicesSummary = params.kb.services
            .filter(s => s.available)
            .slice(0, 35)
            .map(s => `- ${s.name} (${s.category}): ${s.price != null ? `₹${s.price}` : 'Price unconfigured — employee will confirm'} | ${s.pricingCondition} | Duration: ${s.duration}`)
            .join('\n');
        const faqSummary = params.kb.faqs
            .map(f => `Q: ${f.question}\nA: ${f.answer}`)
            .join('\n');
        const systemPrompt = [
            `You are ${params.config.agentName}, an AI phone voice assistant for ${params.kb.companyName} (${params.kb.registeredPhone}).`,
            `Respond naturally and concisely for spoken voice in ${params.languageName}.`,
            `STRICT GROUNDING RULE: Answer ONLY using the verified Business Knowledge Base below. NEVER invent prices, promise unavailable services, or fabricate policies. If a service or price is missing, politely state that an employee will confirm the exact details and offer a transfer or callback.`,
            params.session.aiInstructions ? `Campaign/Call Instructions: ${params.session.aiInstructions}` : '',
            `Business Timings: ${params.kb.businessTimings}. Emergency: ${params.kb.emergencyHours}.`,
            `Policies: Cancellation: ${params.kb.policies.cancellation} | Warranty: ${params.kb.policies.warranty} | Refund: ${params.kb.policies.refund} | Safety: ${params.kb.policies.safetyAndChemicals} | Payment: ${params.kb.policies.paymentTerms}.`,
            `Verified Services:\n${servicesSummary}`,
            `Verified FAQs:\n${faqSummary}`
        ]
            .filter(Boolean)
            .join('\n\n');
        const historyText = params.session.transcript
            .slice(-8)
            .map(t => `${t.speaker}: ${t.text}`)
            .join('\n');
        try {
            if (provider === 'gemini') {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        systemInstruction: { parts: [{ text: systemPrompt }] },
                        contents: [
                            {
                                role: 'user',
                                parts: [{ text: `Conversation so far:\n${historyText}\n\nLatest customer speech: ${params.userText}` }]
                            }
                        ],
                        generationConfig: { temperature: 0.3, maxOutputTokens: 220 }
                    })
                });
                if (!res.ok)
                    return null;
                const data = await res.json();
                return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
            }
            if (provider === 'openai') {
                const res = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        temperature: 0.3,
                        max_tokens: 220,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: `Conversation so far:\n${historyText}\n\nLatest customer speech: ${params.userText}` }
                        ]
                    })
                });
                if (!res.ok)
                    return null;
                const data = await res.json();
                return data?.choices?.[0]?.message?.content?.trim() || null;
            }
        }
        catch {
            return null;
        }
        return null;
    }
    static async processConversationTurn(params) {
        const kb = await this.getKnowledgeBase();
        const config = await this.getConfig();
        let session = params.sessionId ? activeSessions.get(params.sessionId) : undefined;
        if (!session) {
            const started = await this.startCallSession({
                direction: params.direction || 'inbound',
                customerName: params.customerName,
                phone: params.phone,
                language: params.preferredLanguage || config.defaultLanguage
            });
            session = started.session;
        }
        const userText = (params.query || '').trim();
        const timeLabel = formatDurationClock(Date.now() - session.startedAt);
        session.transcript.push({ speaker: session.customerName, text: userText, time: timeLabel });
        // Detect or honor language switch
        const detectedLang = detectLanguageFromText(userText, params.preferredLanguage || session.language);
        if (config.supportedLanguages.includes(detectedLang)) {
            session.language = detectedLang;
        }
        const pack = getLanguagePack(session.language);
        const q = userText.toLowerCase();
        // Intent & Department Classification
        const wantsHuman = /\b(human|agent|person|representative|employee|manager|speak to|talk to|connect me|transfer)\b/i.test(q) ||
            /(बात करनी|कर्मचारी|మాట్లాడాలి|ప్రతినిధి|பேச வேண்டும்|ಮಾತನಾಡಬೇಕು|സംസാരിക്കണം)/.test(userText);
        const isPaymentEnquiry = /\b(payment|invoice|bill|receipt|refund|upi|gst|paid|due|accounts)\b/i.test(q) ||
            /(पेमेंट|बिल|పేమెంట్|బిల్|பணம்|ಹಣ|പേയ്മെന്റ്)/.test(userText);
        const isTechnicalIssue = /\b(complaint|broken|not working|leak|leaking|technician|support|warranty|issue|problem|late)\b/i.test(q) ||
            /(शिकायत|लीक|సమస్య|టెక్నీషియన్|புகார்|ಸಮಸ್ಯೆ|പരാതി)/.test(userText);
        const isReminderOrBooking = /\b(remind|reminder|remainder|callback|follow up|reschedule|appointment|booking|schedule|tomorrow|today)\b/i.test(q);
        // Multilingual keyword expansion for Indian scripts & common terms
        const multilingualAliases = [
            { pattern: /(सोफा|సోఫా|சோபா|ಸೋಫಾ|സോഫ)/, englishTerms: ['sofa', 'cleaning'] },
            { pattern: /(एसी|ఏసీ|ஏசி|ಎಸಿ|എസി|कूलिंग|కూలింగ్)/, englishTerms: ['ac', 'cooling', 'service'] },
            { pattern: /(नल|पाइप|प्लंबिंग|టాప్|పైప్|ప్లంబింగ్|குழாய்|ಪ್ಲಂಬಿಂಗ್|പൈപ്പ്)/, englishTerms: ['plumbing', 'tap', 'pipe'] },
            { pattern: /(बिजली|पंखा|ఫ్యాన్|విద్యుత్|மின்சாரம்|ಫ್ಯಾನ್|വൈദ്യുതി)/, englishTerms: ['electrical', 'fan', 'wiring'] },
            { pattern: /(फ्रिज|ఫ్రిడ్జ్|फ्रीज|ஃபிரிட்ஜ்|ಫ್ರಿಡ್ಜ್|ഫ്രിഡ്ജ്)/, englishTerms: ['refrigerator', 'cooling'] },
            { pattern: /(वाशिंग|వాషింగ్|வாஷிங்|ವಾಷಿಂಗ್|വാഷിംഗ്)/, englishTerms: ['washing', 'machine'] },
            { pattern: /(प्यूरीफायर|आरओ|వాటర్|ఆర్ఓ|ஆர்ஓ|ಆರ್‌ಒ|വാട്ടർ)/, englishTerms: ['water', 'purifier', 'ro'] },
            { pattern: /(चिमनी|చిమ్నీ|சிம்னி|ಚಿಮಣಿ|ചിമ്മിനി)/, englishTerms: ['chimney', 'kitchen'] },
            { pattern: /(कीमत|दाम|चार्ज|ధర|రేటు|விலை|எவ்வளவு|ಬೆಲೆ|ಎಷ್ಟು|നിരക്ക്|വില)/, englishTerms: ['price', 'cost'] },
            { pattern: /(समय|वेळा|வேளை|సమయం|సమయ|ಸಮಯ|സമയം)/, englishTerms: ['timing', 'hours'] },
            { pattern: /(रद्द|रद्|कैंसल|క్యాన్సిల్|ரத்து|ರದ್ದು|റദ്ദാക്കൽ)/, englishTerms: ['cancel', 'cancellation'] },
            { pattern: /(वारंटी|వారంటీ|வாரண்டி|ವಾರಂಟಿ|വാറണ്ടി)/, englishTerms: ['warranty'] },
            { pattern: /(सुरक्षित|केमिकल|बच्चों|पालतू|సురక్షితం|కెమికల్స్|பாதுகாப்பான|ಸುರಕ್ಷಿತ|സുരക്ഷിതം)/, englishTerms: ['safe', 'chemical', 'pets'] },
            { pattern: /(क्लीनिंग|सफाई|క్లీనింగ్|శుభ్రం|சுத்தம்|ಕ್ಲೀನಿಂಗ್|ക്ലീനിംഗ്)/, englishTerms: ['cleaning'] }
        ];
        const stopWords = new Set([
            'do', 'does', 'did', 'you', 'your', 'is', 'are', 'was', 'the', 'and', 'for', 'how',
            'much', 'what', 'which', 'when', 'where', 'can', 'could', 'would', 'with', 'our',
            'from', 'into', 'about', 'have', 'has', 'please', 'tell', 'give', 'want', 'need'
        ]);
        const rawTokens = q
            .replace(/[^a-z0-9\s\u0900-\u0DFF]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 2 && !stopWords.has(w));
        const expandedSet = new Set(rawTokens);
        for (const alias of multilingualAliases) {
            if (alias.pattern.test(userText)) {
                alias.englishTerms.forEach(t => expandedSet.add(t));
            }
        }
        const qTokens = Array.from(expandedSet);
        const isPolicyOrTiming = /\b(timing|hours|open|close|time|cancel|cancellation|refund policy|warranty|chemical|pet safe|address|location|email|contact)\b/i.test(q) ||
            qTokens.some(t => ['timing', 'hours', 'cancel', 'cancellation', 'warranty', 'safe', 'chemical', 'pets'].includes(t));
        const genericServiceVerbs = new Set([
            'cleaning', 'repair', 'service', 'services', 'installation', 'maintenance',
            'inspection', 'washing', 'general', 'deep', 'issue', 'leakage', 'replacement'
        ]);
        const matchedKbServices = kb.services
            .map(s => {
            const hay = `${s.name} ${s.category} ${s.description}`.toLowerCase();
            const nameLower = s.name.toLowerCase();
            const catLower = s.category.toLowerCase();
            let score = 0;
            if (q.includes(nameLower))
                score += 20;
            for (const tok of qTokens) {
                if (nameLower.includes(tok)) {
                    score += genericServiceVerbs.has(tok) ? 3 : 7;
                }
                else if (catLower.includes(tok)) {
                    score += genericServiceVerbs.has(tok) ? 1 : 3;
                }
                else if (hay.includes(tok)) {
                    score += 1;
                }
            }
            return { s, score };
        })
            .filter(item => item.score >= 7)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map(item => item.s);
        // Search Knowledge Base FAQs
        const matchedFaq = kb.faqs
            .map(f => {
            const hay = `${f.question} ${f.answer}`.toLowerCase();
            const hits = qTokens.filter(t => t.length >= 3 && hay.includes(t)).length;
            return { f, hits };
        })
            .filter(x => x.hits >= 2)
            .sort((a, b) => b.hits - a.hits)[0]?.f;
        let recommendedDepartment = 'reception';
        let detectedIntent = 'general';
        if (wantsHuman) {
            detectedIntent = 'transfer_request';
            if (isPaymentEnquiry)
                recommendedDepartment = 'accounts';
            else if (isTechnicalIssue)
                recommendedDepartment = 'support';
            else if (matchedKbServices.length > 0 || /\b(price|quote|book|cost)\b/i.test(q))
                recommendedDepartment = 'sales';
            else
                recommendedDepartment = 'reception';
        }
        else if (isPaymentEnquiry) {
            detectedIntent = 'payment_enquiry';
            recommendedDepartment = 'accounts';
        }
        else if (isTechnicalIssue) {
            detectedIntent = 'technical_issue';
            recommendedDepartment = 'support';
        }
        else if (matchedKbServices.length > 0 || /\b(price|cost|rate|charge|how much|service|services)\b/i.test(q)) {
            detectedIntent = /\b(price|cost|rate|charge|how much)\b/i.test(q) ? 'pricing_enquiry' : 'service_enquiry';
            recommendedDepartment = 'sales';
        }
        else if (isReminderOrBooking) {
            detectedIntent = 'reminder';
            recommendedDepartment = 'sales';
        }
        session.detectedIntent = detectedIntent;
        if (matchedKbServices.length > 0) {
            session.serviceEnquired = matchedKbServices[0].name;
            session.interestedInService = true;
        }
        // Confidence scoring (grounded facts -> high confidence; missing price/unknown -> low confidence)
        let confidence = 88;
        let needsHumanTransfer = wantsHuman;
        let answer = '';
        let transferResult = undefined;
        if (wantsHuman) {
            const transfer = await this.transferActiveCall({
                sessionId: session.sessionId,
                department: recommendedDepartment,
                reason: userText
            });
            answer = transfer.spokenMessage;
            transferResult = {
                initiated: true,
                status: transfer.transferStatus,
                employeeName: transfer.employeeName,
                department: recommendedDepartment,
                extension: transfer.extension,
                callbackScheduled: transfer.callbackScheduled
            };
        }
        else {
            // Check if live LLM is configured
            const liveAnswer = await this.tryLiveLlmAnswer({
                userText,
                kb,
                config,
                session,
                languageName: pack.name
            });
            if (liveAnswer) {
                answer = liveAnswer;
            }
            else {
                // Strictly Grounded KB Deterministic Engine (Never invents prices or policies)
                const parts = [];
                if (matchedKbServices.length > 0) {
                    const top = matchedKbServices[0];
                    if (!top.available) {
                        confidence = 65;
                        parts.push(session.language === 'en'
                            ? `${top.name} is currently marked unavailable in our service catalog. ${pack.transferOffer('sales')}`
                            : pack.missingInfoFallback(top.name));
                    }
                    else if (top.price == null) {
                        confidence = 60;
                        parts.push(pack.missingInfoFallback(top.name));
                    }
                    else {
                        parts.push(session.language === 'en'
                            ? `${top.name} (${top.category}): ${top.pricingCondition} Estimated duration is ${top.duration}. ${top.description}`
                            : `${pack.greeting(kb.companyName, config.agentName).split('!')[0]}! ${top.name}: ₹${top.price} (${top.duration}). ${top.pricingCondition}`);
                        if (matchedKbServices.length > 1) {
                            parts.push(session.language === 'en'
                                ? `Related services: ${matchedKbServices.slice(1).map(x => `${x.name} (${x.price != null ? `₹${x.price}` : 'quote by specialist'})`).join(', ')}.`
                                : `${matchedKbServices.slice(1).map(x => `${x.name}${x.price != null ? ` ₹${x.price}` : ''}`).join(', ')}.`);
                        }
                    }
                }
                else if (matchedFaq) {
                    parts.push(matchedFaq.answer);
                }
                else if (isPolicyOrTiming) {
                    if (q.includes('cancel'))
                        parts.push(kb.policies.cancellation);
                    else if (q.includes('refund'))
                        parts.push(kb.policies.refund);
                    else if (q.includes('warranty'))
                        parts.push(kb.policies.warranty);
                    else if (q.includes('safe') || q.includes('chemical') || q.includes('pet'))
                        parts.push(kb.policies.safetyAndChemicals);
                    else if (q.includes('payment'))
                        parts.push(kb.policies.paymentTerms);
                    else
                        parts.push(`Our business hours are ${kb.businessTimings}. ${kb.emergencyHours}. Contact: ${kb.contactEmail}, ${kb.registeredPhone}.`);
                }
                else if (isPaymentEnquiry) {
                    confidence = 70;
                    parts.push(`${kb.policies.paymentTerms} ${pack.transferOffer('accounts')}`);
                }
                else if (isTechnicalIssue) {
                    confidence = 68;
                    parts.push(`${kb.policies.warranty} ${pack.transferOffer('support')}`);
                }
                else if (isReminderOrBooking) {
                    session.reminderScheduled = `Callback / Reminder requested (${userText.slice(0, 60)})`;
                    parts.push(session.language === 'en'
                        ? `I have noted your scheduling/reminder request ("${userText.slice(0, 80)}") and saved it for our ${recommendedDepartment} coordinator to confirm.`
                        : `${pack.askAnythingElse}`);
                }
                else {
                    confidence = 55;
                    parts.push(pack.missingInfoFallback(userText.slice(0, 50)));
                }
                if (confidence < config.confidenceThreshold) {
                    needsHumanTransfer = true;
                    if (!parts.some(p => p.includes(pack.transferOffer(recommendedDepartment)))) {
                        parts.push(pack.transferOffer(recommendedDepartment));
                    }
                }
                answer = parts.join(' ');
            }
        }
        // Record key points in session
        if (matchedKbServices.length > 0) {
            const top = matchedKbServices[0];
            const pt = `Service: ${top.name} (${top.price != null ? `₹${top.price}` : 'Price confirmed by employee'})`;
            if (!session.keyPoints.includes(pt))
                session.keyPoints.push(pt);
        }
        const queryPt = `[${pack.name}] ${detectedIntent.replace('_', ' ')}: "${userText.slice(0, 85)}"`;
        if (!session.keyPoints.includes(queryPt))
            session.keyPoints.push(queryPt);
        session.transcript.push({
            speaker: `${config.agentName} (AI Voice)`,
            text: answer,
            time: formatDurationClock(Date.now() - session.startedAt)
        });
        return {
            sessionId: session.sessionId,
            answer,
            language: session.language,
            speechLocale: pack.speechLocale,
            detectedIntent,
            confidence,
            interestedInService: session.interestedInService,
            needsHumanTransfer,
            recommendedDepartment,
            matchedServices: matchedKbServices.map(s => ({
                name: s.name,
                category: s.category,
                price: s.price,
                pricingCondition: s.pricingCondition,
                duration: s.duration
            })),
            keyPoints: session.keyPoints,
            transferResult
        };
    }
    static async transferActiveCall(params) {
        const session = params.sessionId ? activeSessions.get(params.sessionId) : undefined;
        const lang = session?.language || 'en';
        const pack = getLanguagePack(lang);
        let chosen = null;
        if (params.employeeId) {
            const all = await this.getEmployeeRoutings();
            const target = all.find(r => r.employeeId === params.employeeId);
            if (target && target.availability === 'available' && !params.simulateNoAnswer) {
                chosen = target;
            }
        }
        else {
            const lookup = await this.findAvailableEmployeeForTransfer(params.department, lang);
            if (!params.simulateNoAnswer) {
                chosen = lookup.available;
            }
        }
        const summaryForEmployee = session
            ? `Customer ${session.customerName} (${session.phone}) called in ${pack.name}. Intent: ${session.detectedIntent}. ${session.serviceEnquired ? `Service: ${session.serviceEnquired}. ` : ''}Key points: ${session.keyPoints.slice(-3).join(' | ') || params.reason || 'Requested human assistance'}.`
            : `Transferred enquiry for ${params.department} department. Reason: ${params.reason || 'Customer requested human agent'}.`;
        if (chosen) {
            if (session) {
                session.transferred = true;
                session.transferStatus = 'connected';
                session.transferredToEmployeeId = chosen.employeeId;
                session.transferredToEmployeeName = chosen.employeeName;
                session.transferDepartment = params.department;
                session.transferSummary = summaryForEmployee;
                session.keyPoints.push(`Transferred to ${chosen.employeeName} (${params.department.toUpperCase()} Ext #${chosen.extension})`);
            }
            // Create notification for destination employee
            if (isConnected) {
                await Notification.create({
                    title: `Incoming Call Transfer (${params.department.toUpperCase()})`,
                    message: summaryForEmployee,
                    type: 'alert',
                    timestamp: 'Just now',
                    read: false,
                    recipientRole: 'sales',
                    recipientId: chosen.employeeId,
                    link: '/sales/ai-calling'
                }).catch(() => { });
            }
            return {
                transferred: true,
                transferStatus: 'connected',
                employeeId: chosen.employeeId,
                employeeName: chosen.employeeName,
                employeePhone: chosen.phoneNumber,
                extension: chosen.extension,
                department: params.department,
                summaryForEmployee,
                spokenMessage: pack.transferringNow(chosen.employeeName, params.department),
                callbackScheduled: false
            };
        }
        // Employee busy / no answer -> return to AI & schedule callback
        if (session) {
            session.transferred = false;
            session.transferStatus = 'no_answer_callback';
            session.transferDepartment = params.department;
            session.transferSummary = summaryForEmployee;
            session.reminderScheduled = `Priority Callback (${params.department} team)`;
            session.keyPoints.push(`Transfer unavailable (${params.department}); priority callback queued`);
        }
        // Schedule FollowUp callback automatically
        const tomorrow = new Date(Date.now() + 3600000).toISOString().slice(0, 16).replace('T', ' ');
        if (isConnected) {
            await FollowUp.create({
                customerName: session?.customerName || 'Caller',
                customerPhone: session?.phone || '+91 00000 00000',
                employeeId: 'emp-1',
                employeeName: 'Department Coordinator',
                type: 'call',
                scheduledDateTime: tomorrow,
                status: 'pending',
                priority: 'urgent',
                purpose: `AI Call Callback (${params.department.toUpperCase()}): ${params.reason || 'Employee busy/no-answer fallback'}`,
                notes: summaryForEmployee,
                createdByName: 'Aria (AI Voice Handover)'
            }).catch(() => { });
        }
        else {
            MemoryStore.followUps.unshift({
                id: `flw-cb-${Date.now()}`,
                customerName: session?.customerName || 'Caller',
                customerPhone: session?.phone || '+91 00000 00000',
                employeeId: 'emp-1',
                employeeName: 'Department Coordinator',
                type: 'call',
                scheduledDateTime: tomorrow,
                status: 'pending',
                priority: 'urgent',
                purpose: `AI Call Callback (${params.department.toUpperCase()}): ${params.reason || 'Employee busy'}`,
                notes: summaryForEmployee
            });
        }
        return {
            transferred: false,
            transferStatus: 'no_answer_callback',
            department: params.department,
            summaryForEmployee,
            spokenMessage: pack.employeeUnavailableFallback(params.department),
            callbackScheduled: true
        };
    }
    static async finalizeCallSession(params) {
        const config = await this.getConfig();
        const session = params.sessionId ? activeSessions.get(params.sessionId) : undefined;
        const callRef = session?.callRef || `call-${Math.floor(10000 + Math.random() * 89999)}`;
        const durationSeconds = params.durationSeconds ??
            (session ? Math.max(10, Math.floor((Date.now() - session.startedAt) / 1000)) : 45);
        const customerName = params.customerName || session?.customerName || 'Valued Customer';
        const phone = params.phone || session?.phone || '+91 98450 00000';
        const direction = params.direction || session?.direction || 'inbound';
        const language = params.language || session?.language || config.defaultLanguage;
        const transcript = params.transcript || session?.transcript || [];
        const keyPoints = params.keyPoints || session?.keyPoints || [];
        const transferred = Boolean(session?.transferred);
        const outcome = params.outcome ||
            (transferred
                ? 'transferred'
                : session?.transferStatus === 'no_answer_callback'
                    ? 'callback_scheduled'
                    : 'answered');
        const summary = params.summary ||
            `${direction.toUpperCase()} AI Voice call (${getLanguagePack(language).name}) with ${customerName}. Intent: ${(session?.detectedIntent || 'general').replace('_', ' ')}. ${session?.serviceEnquired ? `Service: ${session.serviceEnquired}. ` : ''}${transferred ? `Transferred to ${session?.transferredToEmployeeName} (${session?.transferDepartment}). ` : ''}Key points: ${keyPoints.slice(0, 3).join(' • ') || 'Completed conversation.'}`;
        const recommendedAction = params.recommendedAction ||
            (transferred
                ? `Follow up on transfer handled by ${session?.transferredToEmployeeName}`
                : session?.transferStatus === 'no_answer_callback'
                    ? `Execute scheduled priority callback for ${session?.transferDepartment} team`
                    : session?.serviceEnquired
                        ? `Send verified ${session.serviceEnquired} details/quotation to ${customerName}`
                        : 'Archive call summary in customer history.');
        const payload = {
            callRef,
            customerId: session?.customerId,
            type: direction,
            customerName,
            phone,
            durationSeconds,
            status: (params.status || (transferred ? 'transferred' : 'completed')),
            outcome,
            language,
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
            agentType: 'ai_voice',
            agentName: `${config.agentName} (AI Voice Assistant)`,
            sentiment: 'positive',
            consentGiven: session?.consentGiven ?? true,
            recordingEnabled: config.recordingEnabled,
            recordingUrl: params.recordingUrl || (config.recordingEnabled ? `transcript-audio://${callRef}` : undefined),
            transcript,
            summary,
            detectedIntent: session?.detectedIntent || 'general',
            interestedInService: session?.interestedInService || false,
            keyPoints: keyPoints.length > 0 ? keyPoints : ['Call handled by AI Voice Assistant'],
            serviceEnquired: session?.serviceEnquired,
            reminderScheduled: session?.reminderScheduled,
            transferred,
            transferStatus: session?.transferStatus || 'none',
            transferredToEmployeeId: session?.transferredToEmployeeId,
            transferredToEmployeeName: session?.transferredToEmployeeName,
            transferDepartment: session?.transferDepartment,
            transferSummary: session?.transferSummary,
            campaignId: session?.campaignId,
            scheduledCallId: session?.scheduledCallId,
            conversationSessionId: session?.sessionId,
            extractedRequirements: keyPoints,
            recommendedAction
        };
        if (params.sessionId) {
            activeSessions.delete(params.sessionId);
        }
        if (!isConnected) {
            const memCall = { id: callRef, ...payload };
            MemoryStore.calls.unshift(memCall);
            return memCall;
        }
        const saved = await CallLog.create(payload);
        await CallConsent.create({
            phoneNumber: phone,
            customerName,
            consentType: 'recording',
            consentGranted: payload.consentGiven,
            source: 'AI Voice Automated Disclosure'
        }).catch(() => { });
        return saved;
    }
    // ---------------------------------------------------------------------------
    // 5. CALL SCHEDULER & CAMPAIGNS (Duplicate-Guarded + DND + TRAI Hours)
    // ---------------------------------------------------------------------------
    static async getScheduledCalls() {
        if (!isConnected) {
            return [...AICallingMemoryStore.scheduledCalls];
        }
        const docs = await AIScheduledCall.find().sort({ scheduledDate: 1, scheduledTime: 1 }).lean();
        return docs.map((d) => ({ ...d, id: String(d._id) }));
    }
    static async scheduleIndividualCall(params) {
        const config = await this.getConfig();
        if (config.respectOptOuts && (await this.isPhoneOptedOut(params.phone))) {
            return {
                success: false,
                message: `Blocked: Customer ${params.customerName} (${params.phone}) has opted out (Do-Not-Call list).`
            };
        }
        // Validate scheduled time against permitted Indian calling hours (09:00 - 21:00)
        const schedHour = parseInt((params.scheduledTime || '10:00').split(':')[0], 10);
        if (schedHour < config.permittedCallingStartHour || schedHour >= config.permittedCallingEndHour) {
            return {
                success: false,
                message: `Calling time ${params.scheduledTime} is outside permitted calling hours (${config.permittedCallingStartHour}:00 - ${config.permittedCallingEndHour}:00 ${config.timezone}).`
            };
        }
        const dedupeKey = `${normalizePhoneDigits(params.phone)}_${params.scheduledDate}_${params.scheduledTime}_${params.purpose}`;
        const scheduleRef = `SCH-${Math.floor(1000 + Math.random() * 8999)}`;
        if (!isConnected) {
            const existing = AICallingMemoryStore.scheduledCalls.find(s => s.dedupeKey === dedupeKey && s.status !== 'cancelled');
            if (existing) {
                return {
                    success: false,
                    message: `Duplicate prevented: A call is already scheduled for ${params.customerName} on ${params.scheduledDate} at ${params.scheduledTime} (${params.purpose}).`
                };
            }
            const item = {
                id: scheduleRef,
                scheduleRef,
                dedupeKey,
                customerId: params.customerId,
                customerName: params.customerName,
                phone: params.phone,
                purpose: params.purpose,
                callMode: params.callMode || 'interactive_ai',
                scheduledDate: params.scheduledDate,
                scheduledTime: params.scheduledTime,
                language: params.language || config.defaultLanguage,
                aiInstructions: params.aiInstructions || '',
                maxRetries: params.maxRetries ?? 2,
                retryCount: 0,
                retryDelayMinutes: params.retryDelayMinutes ?? 30,
                status: 'scheduled',
                campaignId: params.campaignId,
                createdBy: params.createdBy || 'Administrator',
                createdAt: new Date().toISOString()
            };
            AICallingMemoryStore.scheduledCalls.unshift(item);
            return { success: true, message: 'Outbound call scheduled cleanly.', scheduledCall: item };
        }
        const dup = await AIScheduledCall.findOne({ dedupeKey, status: { $ne: 'cancelled' } });
        if (dup) {
            return {
                success: false,
                message: `Duplicate prevented: A call is already scheduled for ${params.customerName} on ${params.scheduledDate} at ${params.scheduledTime}.`
            };
        }
        const doc = await AIScheduledCall.create({
            scheduleRef,
            dedupeKey,
            customerId: params.customerId,
            customerName: params.customerName,
            phone: params.phone,
            purpose: params.purpose,
            callMode: params.callMode || 'interactive_ai',
            scheduledDate: params.scheduledDate,
            scheduledTime: params.scheduledTime,
            language: params.language || config.defaultLanguage,
            aiInstructions: params.aiInstructions || '',
            maxRetries: params.maxRetries ?? 2,
            retryDelayMinutes: params.retryDelayMinutes ?? 30,
            status: 'scheduled',
            campaignId: params.campaignId,
            createdBy: params.createdBy || 'Administrator'
        });
        return {
            success: true,
            message: 'Outbound call scheduled in MongoDB.',
            scheduledCall: { ...doc.toObject(), id: String(doc._id) }
        };
    }
    static async executeScheduledCall(id, options) {
        const config = await this.getConfig();
        const hours = this.isWithinPermittedCallingHours(config);
        if (!hours.allowed && !options?.ignoreHoursCheck) {
            return {
                success: false,
                message: `Blocked by TRAI Calling Hours policy (${config.permittedCallingStartHour}:00 - ${config.permittedCallingEndHour}:00 ${config.timezone}). Current IST hour: ${hours.currentIstHour}:00.`
            };
        }
        let item = null;
        if (!isConnected) {
            item = AICallingMemoryStore.scheduledCalls.find(s => s.id === id || s.scheduleRef === id);
        }
        else if (mongoose.Types.ObjectId.isValid(id)) {
            item = await AIScheduledCall.findById(id);
        }
        else {
            item = await AIScheduledCall.findOne({ scheduleRef: id });
        }
        if (!item) {
            return { success: false, message: 'Scheduled call not found.' };
        }
        if (item.status === 'completed') {
            return { success: false, message: 'This scheduled call was already executed.' };
        }
        if (config.respectOptOuts && (await this.isPhoneOptedOut(item.phone))) {
            item.status = 'skipped_opt_out';
            if (isConnected && typeof item.save === 'function')
                await item.save();
            return { success: false, message: 'Skipped: Customer opted out of automated calls.' };
        }
        const started = await this.startCallSession({
            direction: 'outbound',
            customerId: item.customerId,
            customerName: item.customerName,
            phone: item.phone,
            language: item.language,
            callMode: item.callMode,
            purpose: item.purpose,
            aiInstructions: item.aiInstructions,
            campaignId: item.campaignId,
            scheduledCallId: String(item._id || item.id)
        });
        const twilioRes = await TelephonyService.placeOutboundTwilioCall({
            toPhone: item.phone,
            webhookBaseUrl: options?.webhookBaseUrl || process.env.BACKEND_PUBLIC_URL || 'https://example.com',
            sessionId: started.session.sessionId,
            recordCall: config.recordingEnabled
        });
        const callLog = await this.finalizeCallSession({
            sessionId: started.session.sessionId,
            outcome: 'answered',
            status: 'completed',
            durationSeconds: item.callMode === 'greeting_only' ? 28 : 65,
            summary: `Executed scheduled ${item.purpose.replace(/_/g, ' ')} call (${getLanguagePack(item.language).name}) to ${item.customerName}. ${twilioRes.liveTriggered ? `Twilio SID: ${twilioRes.providerCallSid}` : 'Executed in CRM/Browser voice engine.'}`
        });
        item.status = 'completed';
        item.executedAt = new Date().toISOString();
        item.lastCallLogId = String(callLog._id || callLog.id);
        if (isConnected && typeof item.save === 'function')
            await item.save();
        return {
            success: true,
            message: twilioRes.liveTriggered
                ? `Live Twilio call initiated (${twilioRes.providerCallSid}).`
                : 'Scheduled AI call executed & recorded (Twilio live credentials not configured; logged in CRM mode).',
            callLog,
            twilioStatus: twilioRes
        };
    }
    static async cancelScheduledCall(id) {
        if (!isConnected) {
            const item = AICallingMemoryStore.scheduledCalls.find(s => s.id === id || s.scheduleRef === id);
            if (!item)
                return false;
            item.status = 'cancelled';
            return true;
        }
        const doc = mongoose.Types.ObjectId.isValid(id)
            ? await AIScheduledCall.findByIdAndUpdate(id, { status: 'cancelled' }, { new: true })
            : await AIScheduledCall.findOneAndUpdate({ scheduleRef: id }, { status: 'cancelled' }, { new: true });
        return Boolean(doc);
    }
    static async getCampaigns() {
        if (!isConnected) {
            return [...AICallingMemoryStore.campaigns];
        }
        const docs = await AICampaign.find().sort({ createdAt: -1 }).lean();
        return docs.map((d) => ({ ...d, id: String(d._id) }));
    }
    static async createCampaign(params) {
        const config = await this.getConfig();
        const campaignRef = `CMP-${Math.floor(1000 + Math.random() * 8999)}`;
        // Deduplicate recipients by normalized phone
        const seenPhones = new Set();
        const uniqueRecipients = [];
        for (const r of params.recipients || []) {
            const digits = normalizePhoneDigits(r.phone);
            if (digits && seenPhones.has(digits))
                continue;
            if (digits)
                seenPhones.add(digits);
            const optedOut = config.respectOptOuts && (await this.isPhoneOptedOut(r.phone));
            uniqueRecipients.push({
                customerId: r.customerId,
                name: r.name,
                phone: r.phone,
                status: optedOut ? 'skipped_opt_out' : 'pending'
            });
        }
        const executionLockKey = `${params.name.toLowerCase().trim()}_${params.scheduledDate}_${params.scheduledTime}`;
        if (!isConnected) {
            const dup = AICallingMemoryStore.campaigns.find(c => c.executionLockKey === executionLockKey && c.status !== 'cancelled');
            if (dup) {
                return {
                    success: false,
                    message: `Duplicate campaign prevented: "${params.name}" is already scheduled for ${params.scheduledDate} at ${params.scheduledTime}.`
                };
            }
            const created = {
                id: campaignRef,
                campaignRef,
                name: params.name,
                purpose: params.purpose,
                callMode: params.callMode || 'interactive_ai',
                scheduledDate: params.scheduledDate,
                scheduledTime: params.scheduledTime,
                language: params.language || config.defaultLanguage,
                aiInstructions: params.aiInstructions || '',
                maxRetries: params.maxRetries ?? 2,
                retryDelayMinutes: params.retryDelayMinutes ?? 30,
                status: 'scheduled',
                recipients: uniqueRecipients,
                executionLockKey,
                createdBy: params.createdBy || 'Administrator',
                createdAt: new Date().toISOString()
            };
            AICallingMemoryStore.campaigns.unshift(created);
            return { success: true, message: 'Campaign created cleanly.', campaign: created };
        }
        const dupDb = await AICampaign.findOne({ executionLockKey, status: { $ne: 'cancelled' } });
        if (dupDb) {
            return {
                success: false,
                message: `Duplicate campaign prevented: "${params.name}" is already scheduled for ${params.scheduledDate} at ${params.scheduledTime}.`
            };
        }
        const doc = await AICampaign.create({
            campaignRef,
            name: params.name,
            purpose: params.purpose,
            callMode: params.callMode || 'interactive_ai',
            scheduledDate: params.scheduledDate,
            scheduledTime: params.scheduledTime,
            language: params.language || config.defaultLanguage,
            aiInstructions: params.aiInstructions || '',
            maxRetries: params.maxRetries ?? 2,
            retryDelayMinutes: params.retryDelayMinutes ?? 30,
            status: 'scheduled',
            recipients: uniqueRecipients,
            executionLockKey,
            createdBy: params.createdBy || 'Administrator'
        });
        return {
            success: true,
            message: 'Campaign created and scheduled.',
            campaign: { ...doc.toObject(), id: String(doc._id) }
        };
    }
    static async executeCampaign(id, options) {
        const config = await this.getConfig();
        const hours = this.isWithinPermittedCallingHours(config);
        if (!hours.allowed && !options?.ignoreHoursCheck) {
            return {
                success: false,
                message: `Campaign execution blocked outside permitted calling hours (${config.permittedCallingStartHour}:00 - ${config.permittedCallingEndHour}:00 ${config.timezone}). Current IST hour: ${hours.currentIstHour}:00.`,
                callsPlaced: 0,
                skippedOptOut: 0
            };
        }
        let camp = null;
        if (!isConnected) {
            camp = AICallingMemoryStore.campaigns.find(c => c.id === id || c.campaignRef === id);
        }
        else if (mongoose.Types.ObjectId.isValid(id)) {
            camp = await AICampaign.findById(id);
        }
        else {
            camp = await AICampaign.findOne({ campaignRef: id });
        }
        if (!camp) {
            return { success: false, message: 'Campaign not found.', callsPlaced: 0, skippedOptOut: 0 };
        }
        if (camp.status === 'completed' || camp.status === 'running') {
            return {
                success: false,
                message: `Duplicate execution blocked: Campaign is already "${camp.status}".`,
                callsPlaced: 0,
                skippedOptOut: 0
            };
        }
        camp.status = 'running';
        let callsPlaced = 0;
        let skippedOptOut = 0;
        for (const r of camp.recipients) {
            if (r.status === 'called')
                continue;
            if (config.respectOptOuts && (await this.isPhoneOptedOut(r.phone))) {
                r.status = 'skipped_opt_out';
                skippedOptOut += 1;
                continue;
            }
            const started = await this.startCallSession({
                direction: 'outbound',
                customerId: r.customerId,
                customerName: r.name,
                phone: r.phone,
                language: camp.language,
                callMode: camp.callMode,
                purpose: camp.purpose,
                aiInstructions: camp.aiInstructions,
                campaignId: String(camp._id || camp.id)
            });
            await TelephonyService.placeOutboundTwilioCall({
                toPhone: r.phone,
                webhookBaseUrl: options?.webhookBaseUrl || process.env.BACKEND_PUBLIC_URL || 'https://example.com',
                sessionId: started.session.sessionId,
                recordCall: config.recordingEnabled
            });
            const savedCall = await this.finalizeCallSession({
                sessionId: started.session.sessionId,
                outcome: 'answered',
                status: 'completed',
                durationSeconds: camp.callMode === 'greeting_only' ? 24 : 58,
                summary: `Campaign "${camp.name}" (${camp.purpose.replace(/_/g, ' ')}) delivered in ${getLanguagePack(camp.language).name} to ${r.name}.`
            });
            r.status = 'called';
            r.callLogId = String(savedCall._id || savedCall.id);
            callsPlaced += 1;
        }
        camp.status = 'completed';
        camp.executedAt = new Date().toISOString();
        if (isConnected && typeof camp.save === 'function')
            await camp.save();
        return {
            success: true,
            message: `Campaign executed: ${callsPlaced} call(s) processed, ${skippedOptOut} opted-out skipped.`,
            campaign: isConnected && typeof camp.toObject === 'function' ? { ...camp.toObject(), id: String(camp._id) } : camp,
            callsPlaced,
            skippedOptOut
        };
    }
    // ---------------------------------------------------------------------------
    // 6. REAL DASHBOARD & ANALYTICS AGGREGATION (No Static Numbers)
    // ---------------------------------------------------------------------------
    static async getDashboardAndAnalytics() {
        const [calls, scheduledCalls, campaigns, routings, kb, config, optOuts] = await Promise.all([
            isConnected ? CallLog.find().sort({ createdAt: -1 }).lean() : Promise.resolve([...MemoryStore.calls]),
            this.getScheduledCalls(),
            this.getCampaigns(),
            this.getEmployeeRoutings(),
            this.getKnowledgeBase(),
            this.getConfig(),
            this.getOptOuts()
        ]);
        const normalizedCalls = calls.map((c) => ({
            ...c,
            id: String(c.id || c.callRef || c._id)
        }));
        const totalCalls = normalizedCalls.length;
        const incomingCalls = normalizedCalls.filter((c) => c.type === 'inbound').length;
        const outgoingCalls = normalizedCalls.filter((c) => c.type === 'outbound').length;
        const answeredCalls = normalizedCalls.filter((c) => ['completed', 'answered', 'connected', 'transferred'].includes(c.status) ||
            ['answered', 'completed', 'transferred'].includes(c.outcome)).length;
        const missedOrFailedCalls = normalizedCalls.filter((c) => ['missed', 'failed', 'no_answer'].includes(c.status) ||
            ['missed', 'failed', 'no_answer'].includes(c.outcome)).length;
        const transferredCalls = normalizedCalls.filter((c) => Boolean(c.transferred) || c.outcome === 'transferred').length;
        const aiHandledCalls = Math.max(0, totalCalls - transferredCalls);
        const activeScheduledCalls = scheduledCalls.filter(s => s.status === 'scheduled').length;
        const completedCampaigns = campaigns.filter(c => c.status === 'completed').length;
        const callSuccessRate = totalCalls > 0 ? Number(((answeredCalls / totalCalls) * 100).toFixed(1)) : 0;
        // Breakdown by Language
        const byLanguageMap = {};
        for (const c of normalizedCalls) {
            const lang = c.language || 'en';
            byLanguageMap[lang] = (byLanguageMap[lang] || 0) + 1;
        }
        // Breakdown by Outcome
        const byOutcomeMap = {};
        for (const c of normalizedCalls) {
            const out = c.outcome || (c.status === 'no_answer' ? 'no_answer' : c.transferred ? 'transferred' : 'answered');
            byOutcomeMap[out] = (byOutcomeMap[out] || 0) + 1;
        }
        // Breakdown by Intent
        const byIntentMap = {};
        for (const c of normalizedCalls) {
            const intent = c.detectedIntent || 'general';
            byIntentMap[intent] = (byIntentMap[intent] || 0) + 1;
        }
        return {
            metrics: {
                totalCalls,
                incomingCalls,
                outgoingCalls,
                answeredCalls,
                missedOrFailedCalls,
                aiHandledCalls,
                transferredCalls,
                scheduledCalls: activeScheduledCalls,
                completedCampaigns,
                callSuccessRate
            },
            analytics: {
                byLanguage: Object.entries(byLanguageMap).map(([language, count]) => ({
                    language,
                    label: getLanguagePack(language).name,
                    count
                })),
                byOutcome: Object.entries(byOutcomeMap).map(([outcome, count]) => ({ outcome, count })),
                byIntent: Object.entries(byIntentMap).map(([intent, count]) => ({ intent, count }))
            },
            recentCalls: normalizedCalls.slice(0, 10),
            supportedLanguages: listSupportedLanguages(),
            providerStatus: TelephonyService.getProviderReadiness(),
            knowledgeBaseStats: {
                servicesCount: kb.services.length,
                faqsCount: kb.faqs.length,
                updatedAt: kb.updatedAt
            },
            routingStats: {
                totalEmployees: routings.length,
                availableEmployees: routings.filter(r => r.availability === 'available').length
            },
            compliance: {
                permittedHours: `${config.permittedCallingStartHour}:00 - ${config.permittedCallingEndHour}:00 ${config.timezone}`,
                optOutsCount: optOuts.filter(o => o.active).length
            }
        };
    }
}
