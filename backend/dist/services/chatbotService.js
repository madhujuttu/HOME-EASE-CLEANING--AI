import { isConnected } from '../config/db.js';
import { MemoryStore } from '../data/memoryStore.js';
import { ChatbotConfig, ChatbotConversation, Service, FollowUp, Notification } from '../models/index.js';
import { AICallingService } from './aiCallingService.js';
import { detectLanguageFromText, getLanguagePack, listSupportedLanguages } from './aiCallingLanguages.js';
const LOCALIZED_WELCOMES = {
    en: (bot, comp) => `Hello! I am ${bot} for ${comp}. Ask me about services, verified pricing, timings, bookings, or connect with a human specialist.`,
    hi: (bot, comp) => `नमस्ते! मैं ${comp} का ${bot} हूँ। आप हमारी सेवाओं, पक्की कीमतों, समय, बुकिंग या किसी कर्मचारी से बात करने के बारे में पूछ सकते हैं।`,
    te: (bot, comp) => `నమస్కారం! నేను ${comp} యొక్క ${bot}. మా సేవలు, ధరలు, పని వేళలు, బుకింగ్‌లు లేదా మా ప్రతినిధితో మాట్లాడటానికి నన్ను అడగండి.`,
    ta: (bot, comp) => `வணக்கம்! நான் ${comp}-ன் ${bot}. சேவைகள், கட்டணங்கள், நேரம், முன்பதிவு அல்லது பணியாளருடன் பேசுவது பற்றி கேளுங்கள்.`,
    kn: (bot, comp) => `ನಮಸ್ಕಾರ! ನಾನು ${comp} ನ ${bot}. ನಮ್ಮ ಸೇವೆಗಳು, ದರಗಳು, ಸಮಯ, ಬುಕಿಂಗ್ ಅಥವಾ ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡುವ ಬಗ್ಗೆ ಕೇಳಿ.`,
    ml: (bot, comp) => `നമസ്കാരം! ഞാൻ ${comp}-ന്റെ ${bot} ആണ്. സേവനങ്ങൾ, നിരക്കുകൾ, സമയം, ബുക്കിംഗ് അല്ലെങ്കിൽ ജീവനക്കാരനുമായി സംസാരിക്കുന്നതിനെക്കുറിച്ച് ചോദിക്കൂ.`
};
// In-memory store fallback when MongoDB is not connected
class ChatbotMemoryStore {
    static config = {
        key: 'default',
        enabled: true,
        botName: 'Aria — HomeEase AI Support',
        avatarUrl: '/logo.png',
        welcomeMessage: 'Hello! Welcome to HomeEase Guru. Ask me about services, verified pricing, timings, app help, or connect with our team.',
        isAvailable: true,
        availabilityMessage: 'Online • Instant Verified Support',
        defaultLanguage: 'en',
        supportedLanguages: ['en', 'hi', 'te', 'ta', 'kn', 'ml'],
        suggestedQuestions: [
            'What is the price of Sofa Cleaning?',
            'What are your business timings?',
            'Are your cleaning chemicals safe for pets?',
            'How do I book or track a service?',
            'I want to talk to an employee'
        ],
        faqs: [
            {
                id: 'cfaq-1',
                question: 'How do I book a service in the application?',
                answer: 'Log in as a customer using your Phone Number OTP or Google Sign-In, open "Browse Services", select a package, pick your date/time slot, and confirm your booking.',
                category: 'App Usage'
            },
            {
                id: 'cfaq-2',
                question: 'How can I track my assigned technician or pay my invoice?',
                answer: 'Go to "My Bookings" to view the live 5-stage dispatch tracker and assigned specialist, or open "Payment History" to pay pending invoices and download receipts.',
                category: 'App Usage'
            }
        ],
        knowledgeSources: {
            servicesCatalog: true,
            aiCallingKnowledgeBase: true,
            employeesAndDepartments: true,
            policiesAndTimings: true,
            customNotes: ''
        },
        humanSupportRouting: {
            enabled: true,
            defaultDepartment: 'reception',
            enableCallback: true,
            enableAiCallingConnect: true
        }
    };
    static conversations = [];
}
function nowTimeStr() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
export class ChatbotService {
    // ---------------------------------------------------------------------------
    // 1. CONFIGURATION (Public & Admin)
    // ---------------------------------------------------------------------------
    static async getConfig() {
        if (!isConnected) {
            return { ...ChatbotMemoryStore.config };
        }
        let doc = await ChatbotConfig.findOne({ key: 'default' }).lean();
        if (!doc) {
            const created = await ChatbotConfig.create(ChatbotMemoryStore.config);
            doc = created.toObject();
        }
        return {
            key: doc.key,
            enabled: doc.enabled,
            botName: doc.botName,
            avatarUrl: doc.avatarUrl,
            welcomeMessage: doc.welcomeMessage,
            isAvailable: doc.isAvailable,
            availabilityMessage: doc.availabilityMessage,
            defaultLanguage: doc.defaultLanguage,
            supportedLanguages: doc.supportedLanguages,
            suggestedQuestions: doc.suggestedQuestions,
            faqs: doc.faqs || [],
            knowledgeSources: doc.knowledgeSources,
            humanSupportRouting: doc.humanSupportRouting,
            updatedBy: doc.updatedBy
        };
    }
    static async getPublicConfig() {
        const cfg = await this.getConfig();
        return {
            enabled: cfg.enabled,
            botName: cfg.botName,
            avatarUrl: cfg.avatarUrl,
            welcomeMessage: cfg.welcomeMessage,
            isAvailable: cfg.isAvailable,
            availabilityMessage: cfg.availabilityMessage,
            defaultLanguage: cfg.defaultLanguage,
            supportedLanguages: listSupportedLanguages().filter(l => cfg.supportedLanguages.includes(l.code)),
            suggestedQuestions: cfg.suggestedQuestions,
            humanSupportEnabled: cfg.humanSupportRouting.enabled,
            enableCallback: cfg.humanSupportRouting.enableCallback,
            enableAiCallingConnect: cfg.humanSupportRouting.enableAiCallingConnect
        };
    }
    static async updateConfig(updates, updatedBy) {
        if (!isConnected) {
            ChatbotMemoryStore.config = {
                ...ChatbotMemoryStore.config,
                ...updates,
                knowledgeSources: {
                    ...ChatbotMemoryStore.config.knowledgeSources,
                    ...(updates.knowledgeSources || {})
                },
                humanSupportRouting: {
                    ...ChatbotMemoryStore.config.humanSupportRouting,
                    ...(updates.humanSupportRouting || {})
                },
                updatedBy: updatedBy || 'Administrator'
            };
            return ChatbotMemoryStore.config;
        }
        const current = await this.getConfig();
        const merged = {
            ...current,
            ...updates,
            key: 'default',
            knowledgeSources: {
                ...current.knowledgeSources,
                ...(updates.knowledgeSources || {})
            },
            humanSupportRouting: {
                ...current.humanSupportRouting,
                ...(updates.humanSupportRouting || {})
            },
            updatedBy: updatedBy || 'Administrator'
        };
        const doc = await ChatbotConfig.findOneAndUpdate({ key: 'default' }, { $set: merged }, { new: true, upsert: true }).lean();
        return doc;
    }
    // ---------------------------------------------------------------------------
    // 2. SESSION ISOLATION & MANAGEMENT
    // ---------------------------------------------------------------------------
    static hasAccess(conv, visitorToken, user) {
        if (user && ['admin', 'manager'].includes(user.role))
            return true;
        if (user && conv.userId && conv.userId === user.id)
            return true;
        if (visitorToken && conv.visitorToken === visitorToken)
            return true;
        return false;
    }
    static async getOrCreateSession(params) {
        const config = await this.getConfig();
        const kb = await AICallingService.getKnowledgeBase();
        if (params.sessionId) {
            let existing = null;
            if (isConnected) {
                existing = await ChatbotConversation.findOne({ sessionId: params.sessionId }).lean();
            }
            else {
                existing = ChatbotMemoryStore.conversations.find(c => c.sessionId === params.sessionId);
            }
            if (existing && this.hasAccess(existing, params.visitorToken, params.user)) {
                if (isConnected) {
                    return {
                        ...existing,
                        id: String(existing._id || existing.id || existing.sessionId)
                    };
                }
                existing.id = existing.id || existing.sessionId;
                return existing;
            }
        }
        const lang = params.language && config.supportedLanguages.includes(params.language)
            ? params.language
            : config.defaultLanguage || 'en';
        const welcome = lang === 'en' && config.welcomeMessage
            ? config.welcomeMessage
            : (LOCALIZED_WELCOMES[lang] || LOCALIZED_WELCOMES.en)(config.botName, kb.companyName);
        const sessionId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const nowIso = new Date().toISOString();
        const newConv = {
            sessionId,
            visitorToken: params.visitorToken,
            userId: params.user?.id,
            userName: params.user?.name || 'Website Visitor',
            userRole: params.user?.role || 'visitor',
            userEmail: params.user?.email,
            isAnonymous: !params.user,
            language: lang,
            status: 'active',
            detectedIntents: [],
            popularQuestions: [],
            unresolvedQueries: [],
            humanSupportRequested: false,
            callbackScheduled: false,
            messages: [
                {
                    id: `msg-welcome-${Date.now()}`,
                    sender: 'bot',
                    text: welcome,
                    timestamp: nowTimeStr(),
                    language: lang
                }
            ],
            createdAt: nowIso,
            updatedAt: nowIso
        };
        if (isConnected) {
            const created = await ChatbotConversation.create(newConv);
            return { ...created.toObject(), id: String(created._id) };
        }
        ChatbotMemoryStore.conversations.unshift(newConv);
        return newConv;
    }
    static async getSessionById(params) {
        const conv = isConnected
            ? await ChatbotConversation.findOne({ sessionId: params.sessionId }).lean()
            : ChatbotMemoryStore.conversations.find(c => c.sessionId === params.sessionId);
        if (!conv)
            return { allowed: false };
        if (!this.hasAccess(conv, params.visitorToken, params.user)) {
            return { allowed: false };
        }
        if (isConnected) {
            return { allowed: true, conversation: { ...conv, id: String(conv._id || conv.id || conv.sessionId) } };
        }
        conv.id = conv.id || conv.sessionId;
        return { allowed: true, conversation: conv };
    }
    static async clearSession(params) {
        const check = await this.getSessionById(params);
        if (!check.allowed || !check.conversation)
            return null;
        const config = await this.getConfig();
        const kb = await AICallingService.getKnowledgeBase();
        const lang = check.conversation.language || config.defaultLanguage || 'en';
        const welcome = lang === 'en' && config.welcomeMessage
            ? config.welcomeMessage
            : (LOCALIZED_WELCOMES[lang] || LOCALIZED_WELCOMES.en)(config.botName, kb.companyName);
        const resetMessages = [
            {
                id: `msg-welcome-${Date.now()}`,
                sender: 'bot',
                text: welcome,
                timestamp: nowTimeStr(),
                language: lang
            }
        ];
        if (isConnected) {
            const updated = await ChatbotConversation.findOneAndUpdate({ sessionId: params.sessionId }, {
                $set: {
                    messages: resetMessages,
                    lastServiceTopic: undefined,
                    lastDepartment: undefined,
                    status: 'active',
                    humanSupportRequested: false
                }
            }, { new: true }).lean();
            return updated ? { ...updated, id: String(updated._id) } : null;
        }
        const idx = ChatbotMemoryStore.conversations.findIndex(c => c.sessionId === params.sessionId);
        if (idx >= 0) {
            ChatbotMemoryStore.conversations[idx].messages = resetMessages;
            ChatbotMemoryStore.conversations[idx].lastServiceTopic = undefined;
            ChatbotMemoryStore.conversations[idx].lastDepartment = undefined;
            ChatbotMemoryStore.conversations[idx].status = 'active';
            ChatbotMemoryStore.conversations[idx].humanSupportRequested = false;
            return ChatbotMemoryStore.conversations[idx];
        }
        return null;
    }
    // ---------------------------------------------------------------------------
    // 3. CONTEXT-AWARE GROUNDED MESSAGE PROCESSING
    // ---------------------------------------------------------------------------
    static async tryLiveLlmChat(params) {
        const apiKey = process.env.AI_API_KEY;
        const provider = (process.env.AI_LLM_PROVIDER || 'gemini').toLowerCase();
        if (!apiKey || apiKey.toLowerCase().includes('mock'))
            return null;
        const servicesText = params.config.knowledgeSources.servicesCatalog
            ? params.kb.services
                .filter((s) => s.available)
                .slice(0, 40)
                .map((s) => `- ${s.name} (${s.category}): ${s.price != null ? `₹${s.price}` : 'Quote by specialist'} | ${s.pricingCondition} | Duration: ${s.duration} | ${s.description}`)
                .join('\n')
            : 'Service catalog lookup disabled by admin.';
        const allFaqs = [...(params.config.faqs || []), ...(params.kb.faqs || [])];
        const faqText = allFaqs.map(f => `Q: ${f.question}\nA: ${f.answer}`).join('\n');
        const deptText = params.config.knowledgeSources.employeesAndDepartments
            ? (params.kb.departments || []).map((d) => `${d.department.toUpperCase()}: ${d.description} (${d.contactEmail})`).join('\n')
            : '';
        const systemPrompt = [
            `You are ${params.config.botName} for ${params.kb.companyName}.`,
            `Respond naturally, concisely, and helpfully in ${params.languageName}.`,
            `STRICT ANTI-HALLUCINATION RULE: Answer ONLY from the verified company facts below. NEVER invent prices, unavailable services, fake employees, or policies. If something is missing, say clearly that confirmed details are not available and offer human support or callback.`,
            `Context Tracking: Active service topic so far is "${params.conv.lastServiceTopic || 'None'}". Resolve follow-up pronouns ("it", "that", "how long") using the active topic and prior messages without asking the user to repeat.`,
            params.config.knowledgeSources.policiesAndTimings
                ? `Timings: ${params.kb.businessTimings} | Emergency: ${params.kb.emergencyHours} | Phone: ${params.kb.registeredPhone} | Email: ${params.kb.contactEmail} | Address: ${params.kb.address}\nPolicies: Cancel: ${params.kb.policies.cancellation} | Refund: ${params.kb.policies.refund} | Warranty: ${params.kb.policies.warranty} | Safety: ${params.kb.policies.safetyAndChemicals} | Payment: ${params.kb.policies.paymentTerms}`
                : '',
            deptText ? `Departments:\n${deptText}` : '',
            params.config.knowledgeSources.customNotes ? `Admin Notes: ${params.config.knowledgeSources.customNotes}` : '',
            `Verified Services:\n${servicesText}`,
            `Verified FAQs:\n${faqText}`
        ]
            .filter(Boolean)
            .join('\n\n');
        const history = params.conv.messages
            .slice(-10)
            .map(m => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
            .join('\n');
        try {
            if (provider === 'gemini') {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        systemInstruction: { parts: [{ text: systemPrompt }] },
                        contents: [
                            { role: 'user', parts: [{ text: `Chat history:\n${history}\n\nUser message: ${params.userText}` }] }
                        ],
                        generationConfig: { temperature: 0.25, maxOutputTokens: 280 }
                    })
                });
                if (!res.ok)
                    return null;
                const json = await res.json();
                return json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
            }
            if (provider === 'openai') {
                const res = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        temperature: 0.25,
                        max_tokens: 280,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: `Chat history:\n${history}\n\nUser message: ${params.userText}` }
                        ]
                    })
                });
                if (!res.ok)
                    return null;
                const json = await res.json();
                return json?.choices?.[0]?.message?.content?.trim() || null;
            }
        }
        catch {
            return null;
        }
        return null;
    }
    static async processUserMessage(params) {
        const config = await this.getConfig();
        if (!config.enabled) {
            throw new Error('Chatbot is currently disabled by administrator.');
        }
        const conv = await this.getOrCreateSession({
            sessionId: params.sessionId,
            visitorToken: params.visitorToken,
            language: params.preferredLanguage,
            user: params.user
        });
        const kb = await AICallingService.getKnowledgeBase();
        const routings = await AICallingService.getEmployeeRoutings();
        const userText = params.message.trim();
        const detectedLang = detectLanguageFromText(userText, params.preferredLanguage || conv.language);
        const activeLang = config.supportedLanguages.includes(detectedLang) ? detectedLang : conv.language;
        conv.language = activeLang;
        const pack = getLanguagePack(activeLang);
        const userMsg = {
            id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'user',
            text: userText,
            timestamp: nowTimeStr(),
            language: activeLang
        };
        conv.messages.push(userMsg);
        conv.popularQuestions = [userText.slice(0, 80), ...(conv.popularQuestions || [])].slice(0, 15);
        const q = userText.toLowerCase();
        // Multilingual token normalization
        const multilingualAliases = [
            { pattern: /(सोफा|సోఫా|சோபா|ಸೋಫಾ|സോഫ)/, terms: ['sofa', 'cleaning'] },
            { pattern: /(एसी|ఏసీ|ஏசி|ಎಸಿ|എസി|कूलिंग|కూలింగ్)/, terms: ['ac', 'cooling'] },
            { pattern: /(नल|पाइप|प्लंबिंग|టాప్|పైప్|ప్లంబింగ్|குழாய்|ಪ್ಲಂಬಿಂಗ್|പൈപ്പ്)/, terms: ['plumbing', 'tap', 'pipe'] },
            { pattern: /(बिजली|पंखा|ఫ్యాన్|విద్యుత్|மின்சாரம்|ಫ್ಯಾನ್|വൈദ്യുതി)/, terms: ['electrical', 'fan'] },
            { pattern: /(फ्रिज|ఫ్రిడ్జ్|फ्रीज|ஃபிரிட்ஜ்|ಫ್ರಿಡ್ಜ್|ഫ്രಿഡ്ജ്)/, terms: ['refrigerator'] },
            { pattern: /(वाशिंग|వాషింగ్|வாஷிங்|ವಾಷಿಂಗ್|വാഷിംഗ്)/, terms: ['washing', 'machine'] },
            { pattern: /(प्यूरीफायर|आरओ|వాటర్|ఆర్ఓ|ஆர்ஓ|ಆರ್‌ಒ|വാട്ടർ)/, terms: ['water', 'purifier', 'ro'] },
            { pattern: /(चिमनी|చిమ్నీ|சிம்னி|ಚಿಮಣಿ|ചിമ്മിനി)/, terms: ['chimney'] },
            { pattern: /(कीमत|दाम|चार्ज|ధర|రేటు|விலை|எவ்வளவு|ಬೆಲೆ|ಎಷ್ಟು|നിരക്ക്|വില)/, terms: ['price', 'cost'] },
            { pattern: /(समय|वेळा|வேளை|సమయం|ಸಮಯ|സമയം)/, terms: ['timing', 'hours'] },
            { pattern: /(रद्द|कैंसल|క్యాన్సిల్|ரத்து|ರದ್ದು|റദ്ദാക്കൽ)/, terms: ['cancel'] },
            { pattern: /(वारंटी|వారంటీ|வாரண்டி|ವಾರಂಟಿ|വാറണ്ടി)/, terms: ['warranty'] },
            { pattern: /(सुरक्षित|केमिकल|बच्चों|पालतू|సురక్షితం|కెమికల్స్|பாதுகாப்பான|ಸುರಕ್ಷಿತ|സുരക്ഷിതം)/, terms: ['safe', 'chemical', 'pets'] },
            { pattern: /(बात करनी|कर्मचारी|మాట్లాడాలి|ప్రతినిధి|பேச வேண்டும்|ಮಾತನಾಡಬೇಕು|സംസാരിക്കണം)/, terms: ['human', 'employee'] }
        ];
        const stopWords = new Set([
            'do', 'does', 'did', 'you', 'your', 'is', 'are', 'was', 'the', 'and', 'for', 'how',
            'much', 'what', 'which', 'when', 'where', 'can', 'could', 'would', 'with', 'our',
            'from', 'into', 'about', 'have', 'has', 'please', 'tell', 'give', 'want', 'need',
            'it', 'that', 'this', 'on', 'in', 'at', 'of', 'to', 'by', 'or', 'an', 'we', 'me',
            'my', 'so', 'no', 'up', 'if', 'as', 'be'
        ]);
        const rawTokens = q
            .replace(/[^a-z0-9\s\u0900-\u0DFF]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 2 && !stopWords.has(w));
        const expanded = new Set(rawTokens);
        for (const a of multilingualAliases) {
            if (a.pattern.test(userText))
                a.terms.forEach(t => expanded.add(t));
        }
        const qTokens = Array.from(expanded);
        // Intent flags
        const wantsHuman = /\b(human|agent|employee|representative|person|staff|manager|talk to|speak to|connect me|support team|callback|call back)\b/i.test(q) ||
            qTokens.some(t => t === 'human' || t === 'employee');
        const isFollowUpOnTopic = Boolean(conv.lastServiceTopic) &&
            (/\b(how long|duration|time taken|takes|include|included|details|warranty|safe|price|cost|book it|about it|for it|that service)\b/i.test(q) ||
                /\b(it|that|this)\b/i.test(q));
        const isAppUsage = /\b(book|booking|track|tracking|login|sign in|otp|google|invoice|receipt|app|dashboard|account)\b/i.test(q);
        const isPayment = /\b(payment|pay|upi|card|refund|gst|billing|accounts)\b/i.test(q);
        const isTechnical = /\b(complaint|broken|not working|leak|leaking|late|technician|support|issue|problem)\b/i.test(q);
        const isTimingsOrCompany = /\b(timing|timings|hours|open|close|contact|email|phone|address|location|company|who are you|about homeease)\b/i.test(q) ||
            qTokens.some(t => ['timing', 'hours'].includes(t));
        const isPolicy = /\b(cancel|cancellation|refund policy|warranty|safe|chemical|pet|kids)\b/i.test(q) ||
            qTokens.some(t => ['cancel', 'warranty', 'safe', 'chemical', 'pets'].includes(t));
        const isDepartmentQuery = /\b(department|departments|team|teams|sales team|support team|accounts team|reception|employees)\b/i.test(q);
        // Match verified services from KB (plus live Service model)
        let availableServices = kb.services || [];
        if (isConnected && config.knowledgeSources.servicesCatalog) {
            const dbServices = await Service.find({ status: 'active' }).limit(100).lean();
            const existing = new Set(availableServices.map((s) => s.name.toLowerCase()));
            for (const s of dbServices) {
                if (!existing.has(String(s.name).toLowerCase())) {
                    availableServices.push({
                        id: String(s._id),
                        name: s.name,
                        category: s.categoryName || 'Home Services',
                        description: s.description || '',
                        price: typeof s.price === 'number' ? s.price : null,
                        pricingCondition: `₹${s.price} (${s.pricingType || 'fixed'})`,
                        duration: s.duration || '1 - 2 Hours',
                        available: true
                    });
                }
            }
        }
        const genericVerbs = new Set([
            'cleaning', 'repair', 'service', 'services', 'installation', 'maintenance',
            'inspection', 'washing', 'general', 'deep', 'issue', 'leakage', 'replacement'
        ]);
        let matchedServices = config.knowledgeSources.servicesCatalog
            ? availableServices
                .map((s) => {
                const nameLower = String(s.name).toLowerCase();
                const catLower = String(s.category || '').toLowerCase();
                const hay = `${nameLower} ${catLower} ${String(s.description || '').toLowerCase()}`;
                const nameWords = new Set(nameLower.split(/[^a-z0-9\u0900-\u0DFF]+/).filter(Boolean));
                const catWords = new Set(catLower.split(/[^a-z0-9\u0900-\u0DFF]+/).filter(Boolean));
                const hayWords = new Set(hay.split(/[^a-z0-9\u0900-\u0DFF]+/).filter(Boolean));
                let score = 0;
                if (q.includes(nameLower))
                    score += 20;
                for (const tok of qTokens) {
                    if (nameWords.has(tok) || (tok.length >= 4 && nameLower.includes(tok))) {
                        score += genericVerbs.has(tok) ? 3 : 7;
                    }
                    else if (catWords.has(tok) || (tok.length >= 4 && catLower.includes(tok))) {
                        score += genericVerbs.has(tok) ? 1 : 3;
                    }
                    else if (hayWords.has(tok) || (tok.length >= 5 && hay.includes(tok))) {
                        score += 1;
                    }
                }
                return { s, score };
            })
                .filter((x) => x.score >= 7)
                .sort((a, b) => b.score - a.score)
                .slice(0, 3)
                .map((x) => x.s)
            : [];
        // Context resolution: follow-up question referring to previous service topic!
        if (matchedServices.length === 0 && isFollowUpOnTopic && conv.lastServiceTopic) {
            const topicMatch = availableServices.find((s) => s.name.toLowerCase() === conv.lastServiceTopic.toLowerCase());
            if (topicMatch)
                matchedServices = [topicMatch];
        }
        if (matchedServices.length > 0) {
            conv.lastServiceTopic = matchedServices[0].name;
        }
        // Search combined FAQs (Chatbot Admin FAQs + KB FAQs)
        const combinedFaqs = [...(config.faqs || []), ...(kb.faqs || [])];
        const matchedFaq = combinedFaqs
            .map(f => {
            const hay = `${f.question} ${f.answer}`.toLowerCase();
            const hits = qTokens.filter(t => t.length >= 3 && hay.includes(t)).length;
            return { f, hits };
        })
            .filter(x => x.hits >= 2)
            .sort((a, b) => b.hits - a.hits)[0]?.f;
        // Determine department & intent
        let department = config.humanSupportRouting.defaultDepartment || 'reception';
        let intent = 'general';
        if (wantsHuman) {
            intent = 'human_support';
            if (isPayment)
                department = 'accounts';
            else if (isTechnical)
                department = 'support';
            else if (matchedServices.length > 0 || conv.lastServiceTopic || /\b(price|quote|book)\b/i.test(q))
                department = 'sales';
            else
                department = 'reception';
        }
        else if (isPayment) {
            intent = 'payment_enquiry';
            department = 'accounts';
        }
        else if (isTechnical) {
            intent = 'technical_support';
            department = 'support';
        }
        else if (matchedServices.length > 0) {
            intent = 'service_pricing';
            department = 'sales';
        }
        else if (isAppUsage) {
            intent = 'app_support';
            department = 'support';
        }
        else if (isDepartmentQuery) {
            intent = 'department_info';
            department = 'reception';
        }
        else if (isTimingsOrCompany || isPolicy || matchedFaq) {
            intent = 'company_faq';
            department = 'reception';
        }
        else if (rawTokens.length <= 4 && /\b(clean|cleaning|repair|service|services|price|cost|quote)\b/i.test(q)) {
            intent = 'clarification_needed';
            department = 'sales';
        }
        conv.lastDepartment = department;
        if (!conv.detectedIntents.includes(intent)) {
            conv.detectedIntents.push(intent);
        }
        let replyText = '';
        let confidence = 90;
        let unresolved = false;
        let showHumanOptions = wantsHuman;
        if (wantsHuman) {
            conv.humanSupportRequested = true;
            conv.routedDepartment = department;
            conv.status = 'human_requested';
            const deptRouting = routings.filter(r => r.department === department && r.availability === 'available');
            if (deptRouting.length > 0) {
                conv.routedEmployeeId = deptRouting[0].employeeId;
                conv.routedEmployeeName = deptRouting[0].employeeName;
            }
            conv.contextSummary = `User (${conv.userName}) asked for human support in ${department.toUpperCase()} (${pack.name}). Active topic: ${conv.lastServiceTopic || 'General'}. Recent message: "${userText}"`;
            replyText =
                activeLang === 'en'
                    ? `I am routing you to our ${department.toUpperCase()} team and have saved our conversation context so you will not need to repeat anything.${deptRouting[0] ? ` ${deptRouting[0].employeeName} (Ext #${deptRouting[0].extension}) is currently available.` : ' Our specialists are currently assisting other callers, so you can request an immediate callback below.'}`
                    : `${pack.transferOffer(department)}`;
        }
        else {
            const llmReply = await this.tryLiveLlmChat({
                userText,
                conv,
                config,
                kb,
                languageName: pack.name
            });
            if (llmReply) {
                replyText = llmReply;
            }
            else if (matchedServices.length > 0) {
                const top = matchedServices[0];
                if (!top.available) {
                    confidence = 65;
                    unresolved = true;
                    showHumanOptions = true;
                    replyText = `${top.name} is currently unavailable in our catalog. Let me connect you with our Sales team for alternatives.`;
                }
                else if (top.price == null) {
                    confidence = 60;
                    unresolved = true;
                    showHumanOptions = true;
                    replyText = pack.missingInfoFallback(top.name);
                }
                else if (isFollowUpOnTopic && /\b(how long|duration|time)\b/i.test(q)) {
                    replyText =
                        activeLang === 'en'
                            ? `${top.name} takes approximately ${top.duration}.`
                            : `${top.name}: ${top.duration}.`;
                }
                else if (isFollowUpOnTopic && /\b(include|included|details|description)\b/i.test(q)) {
                    replyText = `${top.name}: ${top.description} (${top.pricingCondition}, Duration: ${top.duration}).`;
                }
                else {
                    replyText =
                        activeLang === 'en'
                            ? `${top.name} (${top.category}): ${top.pricingCondition}. Estimated duration: ${top.duration}. ${top.description}`
                            : `${pack.greeting(kb.companyName, config.botName).split('!')[0]}! ${top.name}: ₹${top.price} (${top.duration}). ${top.pricingCondition}`;
                    if (matchedServices.length > 1) {
                        replyText += ` Related options: ${matchedServices.slice(1).map((x) => `${x.name} (₹${x.price ?? 'Quote'})`).join(', ')}.`;
                    }
                }
            }
            else if (matchedFaq) {
                replyText = matchedFaq.answer;
            }
            else if (isTimingsOrCompany && config.knowledgeSources.policiesAndTimings) {
                replyText =
                    activeLang === 'en'
                        ? `${kb.companyName} — ${kb.tagline}. Business Timings: ${kb.businessTimings} (${kb.emergencyHours}). Phone: ${kb.registeredPhone}, Email: ${kb.contactEmail}, Address: ${kb.address}.`
                        : `${kb.companyName}: ${kb.businessTimings}. ${kb.registeredPhone} / ${kb.contactEmail}.`;
            }
            else if (isPolicy && config.knowledgeSources.policiesAndTimings) {
                if (q.includes('cancel'))
                    replyText = kb.policies.cancellation;
                else if (q.includes('refund'))
                    replyText = kb.policies.refund;
                else if (q.includes('warranty'))
                    replyText = kb.policies.warranty;
                else if (q.includes('safe') || q.includes('chemical') || q.includes('pet'))
                    replyText = kb.policies.safetyAndChemicals;
                else
                    replyText = `${kb.policies.warranty} ${kb.policies.cancellation}`;
            }
            else if (isDepartmentQuery && config.knowledgeSources.employeesAndDepartments) {
                const deptLines = (kb.departments || []).map((d) => `${d.department.toUpperCase()}: ${d.description}`).join(' | ');
                const availCount = routings.filter(r => r.availability === 'available').length;
                replyText = `Our departments: ${deptLines}. Currently ${availCount} specialist(s) are online and available for handoff.`;
            }
            else if (isPayment) {
                replyText = `${kb.policies.paymentTerms} For billing or refund assistance, I can connect you with our Accounts team.`;
                showHumanOptions = true;
            }
            else if (isTechnical) {
                replyText = `${kb.policies.warranty} Let me connect you with our Support team to inspect or resolve your issue quickly.`;
                showHumanOptions = true;
            }
            else if (intent === 'clarification_needed') {
                confidence = 75;
                replyText =
                    'Could you please share which specific service you need (for example: Sofa Cleaning from ₹599, Full Home Deep Cleaning from ₹2,499, AC Cooling Issue ₹299, Plumbing ₹300, or RO Water Purifier)? I can share exact verified pricing and duration right away.';
            }
            else {
                confidence = 45;
                unresolved = true;
                showHumanOptions = true;
                conv.unresolvedQueries = [...(conv.unresolvedQueries || []), userText.slice(0, 120)];
                replyText = pack.missingInfoFallback(userText.slice(0, 50));
            }
        }
        const availableEmployees = routings.filter(r => r.department === department && r.availability === 'available');
        const fallbackEmployees = availableEmployees.length > 0 ? availableEmployees : routings.filter(r => r.department === department);
        const botMsg = {
            id: `msg-b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'bot',
            text: replyText,
            timestamp: nowTimeStr(),
            intent,
            confidence,
            unresolved,
            language: activeLang,
            humanSupportOptions: showHumanOptions && config.humanSupportRouting.enabled
                ? {
                    department,
                    availableEmployees: fallbackEmployees.slice(0, 3),
                    canRequestCallback: config.humanSupportRouting.enableCallback,
                    canConnectCall: config.humanSupportRouting.enableAiCallingConnect
                }
                : undefined
        };
        conv.messages.push(botMsg);
        conv.updatedAt = new Date().toISOString();
        if (isConnected) {
            await ChatbotConversation.findOneAndUpdate({ sessionId: conv.sessionId }, {
                $set: {
                    language: conv.language,
                    status: conv.status,
                    lastServiceTopic: conv.lastServiceTopic,
                    lastDepartment: conv.lastDepartment,
                    detectedIntents: conv.detectedIntents,
                    popularQuestions: conv.popularQuestions,
                    unresolvedQueries: conv.unresolvedQueries,
                    humanSupportRequested: conv.humanSupportRequested,
                    routedDepartment: conv.routedDepartment,
                    routedEmployeeId: conv.routedEmployeeId,
                    routedEmployeeName: conv.routedEmployeeName,
                    contextSummary: conv.contextSummary,
                    messages: conv.messages
                }
            });
        }
        return { conversation: conv, botMessage: botMsg };
    }
    // ---------------------------------------------------------------------------
    // 4. CALLBACK & OPTIONAL AI CALLING CONNECTION (Only on explicit user action)
    // ---------------------------------------------------------------------------
    static async requestHumanCallback(params) {
        const check = await this.getSessionById({
            sessionId: params.sessionId,
            visitorToken: params.visitorToken,
            user: params.user
        });
        if (!check.allowed || !check.conversation) {
            return { success: false, message: 'Conversation not found or access denied.' };
        }
        const conv = check.conversation;
        const dept = params.department || conv.routedDepartment || 'reception';
        const recentMsgs = conv.messages.slice(-6).map(m => `${m.sender}: ${m.text}`).join(' | ');
        const contextSummary = `Chatbot Callback (${dept.toUpperCase()}): ${conv.lastServiceTopic ? `Topic: ${conv.lastServiceTopic}. ` : ''}Chat Context: ${recentMsgs.slice(0, 400)}`;
        const schedTime = params.preferredTime || new Date(Date.now() + 1800000).toISOString().slice(0, 16).replace('T', ' ');
        const resolvedName = params.customerName?.trim() || conv.userName || 'Chat Visitor';
        let followUpId = `flw-chat-${Date.now()}`;
        if (isConnected) {
            const fu = await FollowUp.create({
                customerName: resolvedName,
                customerPhone: params.phone.trim(),
                employeeId: conv.routedEmployeeId || 'emp-1',
                employeeName: conv.routedEmployeeName || `${dept.toUpperCase()} Specialist`,
                type: 'call',
                scheduledDateTime: schedTime,
                status: 'pending',
                priority: 'high',
                purpose: `Chatbot Callback (${dept.toUpperCase()}): ${conv.lastServiceTopic || 'Customer Support'}`,
                notes: contextSummary,
                createdByName: 'Floating AI Chatbot'
            });
            followUpId = String(fu._id);
            await Notification.create({
                title: `Chatbot Callback Requested (${dept.toUpperCase()})`,
                message: `${resolvedName} (${params.phone}) requested a callback for ${schedTime}. Context: ${conv.lastServiceTopic || 'General support'}.`,
                type: 'followup',
                scheduledTime: schedTime,
                timestamp: schedTime,
                read: false,
                recipientRole: 'sales',
                recipientId: conv.routedEmployeeId || 'emp-1',
                relatedEntityId: fu._id,
                relatedEntityType: 'followup',
                link: '/sales/follow-ups'
            }).catch(() => { });
        }
        else {
            MemoryStore.followUps.unshift({
                id: followUpId,
                customerName: resolvedName,
                customerPhone: params.phone.trim(),
                employeeId: conv.routedEmployeeId || 'emp-1',
                employeeName: conv.routedEmployeeName || `${dept.toUpperCase()} Specialist`,
                type: 'call',
                scheduledDateTime: schedTime,
                status: 'pending',
                priority: 'high',
                purpose: `Chatbot Callback (${dept.toUpperCase()}): ${conv.lastServiceTopic || 'Customer Support'}`,
                notes: contextSummary
            });
        }
        const botMsg = {
            id: `msg-cb-${Date.now()}`,
            sender: 'bot',
            text: `Callback confirmed for ${params.phone} (${schedTime}). Our ${dept.toUpperCase()} team has your full chat context saved.`,
            timestamp: nowTimeStr(),
            intent: 'callback_confirmed',
            language: conv.language
        };
        conv.messages.push(botMsg);
        conv.callbackScheduled = true;
        conv.humanSupportRequested = true;
        conv.status = 'callback_scheduled';
        conv.contextSummary = contextSummary;
        conv.callbackDetails = {
            phone: params.phone.trim(),
            preferredTime: schedTime,
            reason: conv.lastServiceTopic || 'Customer support',
            followUpId
        };
        if (isConnected) {
            await ChatbotConversation.findOneAndUpdate({ sessionId: conv.sessionId }, {
                $set: {
                    status: 'callback_scheduled',
                    callbackScheduled: true,
                    humanSupportRequested: true,
                    routedDepartment: dept,
                    contextSummary,
                    callbackDetails: conv.callbackDetails,
                    messages: conv.messages
                }
            });
        }
        return { success: true, message: 'Callback scheduled with conversation context.', followUpId, botMessage: botMsg };
    }
    static async connectToEmployeeViaAICalling(params) {
        const check = await this.getSessionById({
            sessionId: params.sessionId,
            visitorToken: params.visitorToken,
            user: params.user
        });
        if (!check.allowed || !check.conversation) {
            return { success: false, message: 'Conversation not found or access denied.' };
        }
        const conv = check.conversation;
        const dept = params.department || conv.routedDepartment || 'reception';
        const contextText = conv.messages.slice(-4).map(m => `${m.sender}: ${m.text}`).join(' | ');
        const started = await AICallingService.startCallSession({
            direction: 'inbound',
            customerName: params.customerName || conv.userName,
            phone: params.phone || conv.userPhone || '+91 98450 00000',
            language: conv.language,
            aiInstructions: `Chatbot handoff context: ${contextText}`
        });
        const transfer = await AICallingService.transferActiveCall({
            sessionId: started.session.sessionId,
            department: dept,
            reason: `Chatbot handoff: ${conv.lastServiceTopic || contextText.slice(0, 120)}`
        });
        await AICallingService.finalizeCallSession({
            sessionId: started.session.sessionId,
            durationSeconds: 30,
            summary: `Chatbot-initiated employee connection (${dept.toUpperCase()}). ${transfer.summaryForEmployee}`
        });
        const botMsg = {
            id: `msg-call-${Date.now()}`,
            sender: 'bot',
            text: transfer.spokenMessage,
            timestamp: nowTimeStr(),
            intent: 'ai_calling_handoff',
            language: conv.language
        };
        conv.messages.push(botMsg);
        conv.humanSupportRequested = true;
        conv.routedDepartment = dept;
        if (transfer.employeeName)
            conv.routedEmployeeName = transfer.employeeName;
        if (isConnected) {
            await ChatbotConversation.findOneAndUpdate({ sessionId: conv.sessionId }, {
                $set: {
                    humanSupportRequested: true,
                    routedDepartment: dept,
                    routedEmployeeName: conv.routedEmployeeName,
                    messages: conv.messages
                }
            });
        }
        return { success: true, transfer, botMessage: botMsg };
    }
    // ---------------------------------------------------------------------------
    // 5. ADMIN HISTORY & ANALYTICS
    // ---------------------------------------------------------------------------
    static async getAdminConversations(filters) {
        const raw = isConnected
            ? (await ChatbotConversation.find().sort({ updatedAt: -1 }).limit(100).lean())
            : [...ChatbotMemoryStore.conversations];
        return raw.filter(c => {
            if (filters.status && filters.status !== 'all' && c.status !== filters.status)
                return false;
            if (filters.unresolvedOnly && (!c.unresolvedQueries || c.unresolvedQueries.length === 0))
                return false;
            if (filters.humanOnly && !c.humanSupportRequested)
                return false;
            if (filters.search && filters.search.trim()) {
                const q = filters.search.toLowerCase();
                const msgMatch = (c.messages || []).some(m => m.text.toLowerCase().includes(q));
                return (c.userName?.toLowerCase().includes(q) ||
                    c.lastServiceTopic?.toLowerCase().includes(q) ||
                    c.sessionId.toLowerCase().includes(q) ||
                    msgMatch);
            }
            return true;
        });
    }
    static async getAdminAnalytics() {
        const convs = isConnected
            ? (await ChatbotConversation.find().lean())
            : [...ChatbotMemoryStore.conversations];
        const totalConversations = convs.length;
        const totalMessages = convs.reduce((sum, c) => sum + (c.messages?.length || 0), 0);
        const unresolvedQueriesCount = convs.reduce((sum, c) => sum + (c.unresolvedQueries?.length || 0), 0);
        const humanSupportRequestsCount = convs.filter(c => c.humanSupportRequested).length;
        const callbacksScheduledCount = convs.filter(c => c.callbackScheduled).length;
        const questionFreq = new Map();
        for (const c of convs) {
            for (const m of c.messages || []) {
                if (m.sender === 'user') {
                    const normalized = m.text.trim();
                    if (normalized) {
                        questionFreq.set(normalized, (questionFreq.get(normalized) || 0) + 1);
                    }
                }
            }
        }
        const popularQuestions = Array.from(questionFreq.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([question, count]) => ({ question, count }));
        return {
            totalConversations,
            totalMessages,
            unresolvedQueriesCount,
            humanSupportRequestsCount,
            callbacksScheduledCount,
            popularQuestions
        };
    }
}
